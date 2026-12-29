import { readFileSync } from 'node:fs';
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import { forceLandscapeActive, readerViewportScale } from '../src/story/viewport';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const videoLayer = read('../src/components/viewer/StoryVideoLayer.vue');
const teller = read('../src/components/viewer/StoryTeller.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const cgEffects = read('../src/components/viewer/CgEffectsLayer.vue');

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubLandscapeDom(
  transform: string | undefined,
  portrait: boolean,
  forced: boolean,
) {
  vi.stubGlobal('document', {
    documentElement: {
      classList: { contains: (name: string) => forced && name === 'force-landscape' },
    },
    getElementById: (id: string) => (id === 'app' ? { id } : null),
  });
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({ matches: query === '(orientation: portrait)' && portrait }),
    innerWidth: portrait ? 390 : 844,
    innerHeight: portrait ? 844 : 390,
  });
  if (transform === undefined) {
    vi.stubGlobal('getComputedStyle', undefined);
  } else {
    vi.stubGlobal('getComputedStyle', () => ({ transform }));
  }
}

describe('cross-engine render audit', () => {
  it('F3: keeps clipped backdrop-filter out of negative z-index stacking', () => {
    expect(videoLayer).toContain('<span class="timeline-toggle-backdrop" aria-hidden="true"></span>');
    expect(teller).toContain('<span class="timeline-toggle-backdrop" aria-hidden="true"></span>');
    expect(videoLayer).not.toContain('.timeline-toggle::before {');
    expect(videoLayer).not.toContain('.timeline-toggle:hover::before');
    const backdrop = videoLayer.slice(
      videoLayer.indexOf('.timeline-toggle > .timeline-toggle-backdrop {'),
      videoLayer.indexOf('.timeline-toggle::after'),
    );
    expect(backdrop).toContain('z-index: 0;');
    expect(backdrop).toContain('clip-path: polygon(');
    expect(backdrop).toContain('backdrop-filter: blur(3px) saturate(0.88);');
    const frame = videoLayer.slice(
      videoLayer.indexOf('.timeline-toggle svg.timeline-frame {'),
      videoLayer.indexOf('.timeline-toggle svg.timeline-frame path'),
    );
    expect(frame).toContain('z-index: 1;');
    const volume = videoLayer.slice(
      videoLayer.indexOf('.video-volume-widget::before {'),
      videoLayer.indexOf('.video-volume-widget:hover,'),
    );
    expect(volume).toContain('z-index: 2;');
  });

  it('avoids the duplicate StoryScene webfont import', () => {
    expect(scene).not.toContain('fonts.font.im');
  });

  it('M4/M5: tries native fullscreen/orientation lock before the CSS fallback', () => {
    expect(teller).toContain('isIosDevice, logicalViewportSize, readerViewportScale');
    const apply = teller.slice(
      teller.indexOf('async function applyLandscapeLock(locked: boolean)'),
      teller.indexOf('async function toggleLandscape()'),
    );
    expect(apply.indexOf('await html.requestFullscreen')).toBeLessThan(
      apply.indexOf("await orientation.lock('landscape')"),
    );
    expect(apply.indexOf("await orientation.lock('landscape')")).toBeLessThan(
      apply.lastIndexOf("html.classList.add('force-landscape')"),
    );
    expect(apply).toContain(
      "if (isIosDevice()) {\n    html.classList.add('force-landscape');",
    );
    const toggle = teller.slice(
      teller.indexOf('async function toggleLandscape()'),
      teller.indexOf('function releaseLandscapeMode()'),
    );
    expect(toggle).toContain('await applyLandscapeLock(next);');
    expect(teller).toContain('applyLandscapeLock(locked).catch(() => undefined);');
  });

  it('M5: prefers computed #app transform over orientation media queries', () => {
    stubLandscapeDom('matrix(0, 1, -1, 0, 711, 0)', false, true);
    expect(forceLandscapeActive()).toBe(true);
    stubLandscapeDom('matrix(1, 0, 0, 1, 0, 0)', true, true);
    expect(forceLandscapeActive()).toBe(false);
    stubLandscapeDom('none', true, true);
    expect(forceLandscapeActive()).toBe(false);
    stubLandscapeDom(undefined, true, false);
    expect(forceLandscapeActive()).toBe(false);
    stubLandscapeDom(undefined, true, true);
    expect(forceLandscapeActive()).toBe(true);
  });

  it('A2/A3: cover-scales the grunge matte and aligns the pan crop', () => {
    const grunge = cgEffects.slice(
      cgEffects.indexOf('function drawGrungeFrame()'),
      cgEffects.indexOf('function applyPanTransform('),
    );
    expect(grunge).toContain('const stageScale = Math.max(');
    expect(grunge).not.toContain("ctx.fillStyle = '#000';");
    expect(grunge).not.toContain('ctx.fillRect(');
    expect(cgEffects).toContain('backgroundZoom?: number;');
    expect(cgEffects).toContain('backgroundPosition?: readonly [number, number];');
    const pan = cgEffects.slice(
      cgEffects.indexOf('function applyPanTransform('),
      cgEffects.indexOf('function stopPan()'),
    );
    expect(pan).toContain('const stageScale = coverScale * alignZoom;');
    expect(pan).toContain('const offsetX = (cssWidth - CG_STAGE_WIDTH * stageScale) / 2 + alignX * cssWidth;');
    expect(pan).toContain('const offsetY = (cssHeight - CG_STAGE_HEIGHT * stageScale) / 2 + alignY * cssHeight;');
    expect(scene).toContain(':background-zoom="backgroundPanAlign.zoom"');
    expect(scene).toContain(':background-position="[backgroundPanAlign.x, backgroundPanAlign.y]"');
    expect(scene).toContain('const referenceWidth = Math.max(boxWidth, (boxHeight * 16) / 9);');
  });

  it('scales toolbox and timeline controls with the unified 1920x1080 UI unit', () => {
    expect(scene).toContain('--toolbar-scale: var(\n    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))\n  );');
    expect(scene).toContain('--toolbar-button: calc(78px * var(--toolbar-scale));');
    expect(scene).toContain('--toolbar-icon: calc(39px * var(--toolbar-scale));');
    expect(scene).toContain('--toolbar-label-size: calc(30px * var(--toolbar-scale));');
    expect(scene).toContain('width: calc(39px * var(--toolbar-scale));');
    expect(scene).toContain('height: calc(31.5px * var(--toolbar-scale));');
    expect(videoLayer).toContain('--timeline-scale: var(\n    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))\n  );');
    expect(videoLayer).toContain('height: calc(37.5px * var(--timeline-scale));');
    expect(videoLayer).toContain('font-size: calc(33px * var(--timeline-scale));');
    expect(videoLayer).toContain('height: calc(30px * var(--timeline-scale));');
    expect(videoLayer).toContain(
      "getComputedStyle(document.documentElement).getPropertyValue('--reader-control-scale')",
    );
    expect(teller).toContain(
      "getComputedStyle(document.documentElement).getPropertyValue('--reader-control-scale')",
    );
    expect(teller).toContain('root.dataset.logicalCompact = String(isCompactViewport(');
  });

  it('uses one 1920x1080 reference scale across aspect ratios and rotation', () => {
    expect(readerViewportScale(1920, 1080)).toBe(1);
    expect(readerViewportScale(3840, 2160)).toBe(2);
    expect(readerViewportScale(2560, 1600)).toBeCloseTo(1600 / 1080, 8);
    expect(readerViewportScale(1280, 720)).toBeCloseTo(2 / 3, 8);
    expect(readerViewportScale(390, 844)).toBeCloseTo(readerViewportScale(844, 390), 8);
    expect(readerViewportScale(390, 844)).toBeCloseTo(390 / 1080, 8);
    expect(teller).toContain('const viewportScale = readerViewportScale(logical.width, logical.height);');
  });

  it('scales G.F. System mark and textbox from one rotation-consistent unit', () => {
    expect(scene).toContain('--dialog-vmin: calc(10.8px * var(--reader-viewport-scale, 1));');
    expect(scene).not.toContain('html[data-logical-compact="true"] .dialog {');
    expect(scene).toContain(
      'width: calc(85px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)));',
    );
    expect(scene).toContain(
      'height: calc(15px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)));',
    );
  });
});
