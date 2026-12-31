import { readFileSync } from 'node:fs';
import {
  afterEach, describe, expect, it,
} from 'vitest';

import { defaultReaderTextHeight } from '../src/story/readerLayout';

import {
  applyAppearance,
  DEFAULT_SETTINGS,
  normalizeSettings,
  settings,
} from '../src/story/settings';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const scene = read('../src/components/viewer/StoryScene.vue');
const teller = read('../src/components/viewer/StoryTeller.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const gamepad = read('../src/components/simulator/GamepadControls.vue');
const settingsSource = read('../src/story/settings.ts');

describe('reader UI size and speaker typography', () => {
  afterEach(() => {
    settings.textSize = DEFAULT_SETTINGS.textSize;
    settings.controlSize = DEFAULT_SETTINGS.controlSize;
    settings.textboxSize = DEFAULT_SETTINGS.textboxSize;
    settings.readingFont = DEFAULT_SETTINGS.readingFont;
    delete (globalThis as { document?: unknown }).document;
  });

  it('normalizes Controls size and Textbox size and migrates legacy UI size', () => {
    expect(DEFAULT_SETTINGS.controlSize).toBe(100);
    expect(DEFAULT_SETTINGS.textboxSize).toBe(100);
    expect(normalizeSettings(undefined).controlSize).toBe(100);
    expect(normalizeSettings(undefined).textboxSize).toBe(100);
    expect(normalizeSettings({ controlSize: 75, textboxSize: 125 }))
      .toMatchObject({ controlSize: 75, textboxSize: 125 });
    expect(normalizeSettings({ controlSize: 1, textboxSize: 999 }))
      .toMatchObject({ controlSize: 50, textboxSize: 150 });
    // Old backups with one UI size slider seed both split sliders.
    expect(normalizeSettings({ uiSize: 75 }))
      .toMatchObject({ controlSize: 75, textboxSize: 75 });
  });

  it('publishes the UI scale and reading font/text scale as CSS variables', () => {
    const properties = new Map<string, string>();
    (globalThis as { document?: unknown }).document = {
      documentElement: {
        style: {
          setProperty: (name: string, value: string) => properties.set(name, value),
        },
      },
    };
    settings.textSize = 80;
    settings.textboxSize = 60;
    settings.readingFont = 'Georgia';
    applyAppearance();
    expect(properties.get('--reader-text-scale')).toBe('0.8');
    expect(properties.get('--reader-ui-scale')).toBe('0.6');
    expect(properties.get('--reader-textbox-scale')).toBe('0.6');
    expect(properties.get('--reader-font')).toBe('"Georgia", \'Gelasio\', sans-serif');
    expect(settingsSource).toMatch(/applyAppearance[\s\S]*'--reader-ui-scale'/);
  });

  it('wires only Controls size and Textbox size sliders and keeps both in reset', () => {
    expect(simulator).not.toContain('settings.uiSize');
    expect(simulator).toContain('<span>Controls size</span>');
    expect(simulator).toMatch(/<span>Controls size<\/span>[\s\S]*?v-model\.number="settings\.controlSize"/);
    expect(simulator).toContain('<span>Textbox size</span>');
    expect(simulator).toMatch(/<span>Textbox size<\/span>[\s\S]*?v-model\.number="settings\.textboxSize"/);
    expect(simulator).toContain('Object.assign(settings, normalizeSettings(undefined));');
    expect(teller).toMatch(/settings\.textSize\}:\$\{settings\.textboxSize\}/);
    expect(teller).toContain('settings.controlSize / 100');
    expect(teller).toContain('settings.textboxSize / 100');
    expect(simulator).toContain('<input type="range" min="60" max="180" step="5" v-model.number="settings.textSize" />');
    expect(normalizeSettings({ textSize: 30 }).textSize).toBe(60);
  });

  it('applies the reading font and text scale to the speaker name', () => {
    const narratorRule = scene.slice(
      scene.indexOf('.narrator-box .narrator {'),
      scene.indexOf('.narrator-box.box-resizable {'),
    );
    expect(narratorRule).toContain("var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);");
    expect(narratorRule).toContain('4.4 * var(--dialog-vmin) * var(--reader-text-scale, 1)');
    expect(narratorRule).not.toContain('--reader-ui-scale');
    expect(narratorRule).toContain('display: flex;');
    expect(narratorRule).toContain('align-items: flex-start;');
    expect(scene).toContain('margin-top: calc(1.2 * var(--dialog-ui-vmin));');
    expect(scene).toContain('height: calc(6.2 * var(--dialog-ui-vmin));');
    expect(scene).toContain('const naturalHeight = Math.max(1, span?.offsetHeight || element.scrollHeight);');
    expect(scene).toContain('--dialog-ui-vmin: var(--dialog-vmin);');
    expect(scene).toContain("rootStyle.getPropertyValue('--reader-viewport-scale')");
    expect(scene).toContain("rootStyle.getPropertyValue('--reader-textbox-scale')");
  });

  it('scales the speaker tab, its hitbox and the orange accent with the UI size', () => {
    const narratorCorner = scene.slice(
      scene.indexOf('.dialog .narrator-corner {'),
      scene.indexOf('.dialog .corner {'),
    );
    expect(narratorCorner).toContain('var(--dialog-bevel-end) var(--dialog-bevel-y)');
    expect(narratorCorner).toContain('background: rgba(255, 178, 0, 0.702);');
    expect(scene).toContain('--dialog-bevel-y: min(calc(3.657 * var(--dialog-ui-vmin)), 22%);');
    expect(scene).toContain('height: calc(6.2 * var(--dialog-ui-vmin));');
    expect(scene).toContain('width: min(100%, var(--dialog-bevel-end));');
    expect(scene).toContain('margin-left: calc(4.3 * var(--dialog-vmin));');
    // The SVG outline uses the exact same single-scaled CSS unit as the clip.
    expect(scene).toContain('const bevelEnd = Math.min(unit * 45.08, width * 0.45);');
    expect(scene).toContain('const bevelStart = Math.min(unit * 41.42, bevelEnd - unit * 3.66);');
    expect(scene).toContain('const bevelY = Math.min(unit * 3.657, height * 0.22);');
    expect(scene).not.toContain('const uiScale = settings.textboxSize / 100;');
    // Name fitting keeps the speaker anchored at its original left offset
    // while bounding long names by the scaled tab bevel.
    expect(scene).toContain('(45.08 - 4.3 - 2.8) * vmin');
  });

  it('scales the G.F.System mark with the UI size', () => {
    const logoRule = scene.slice(
      scene.indexOf('.dialog-bg .dialog-logo {'),
      scene.indexOf('.dialog-bg .narrator-corner {'),
    );
    expect(logoRule).toContain('width: calc(127.5px * var(--gfs-scale));');
    expect(logoRule).toContain('height: calc(22.5px * var(--gfs-scale));');
    expect(logoRule).toContain('width: 100%;');
    expect(logoRule).toContain('height: 100%;');
  });

  it('caps dialogue text above the G.F.System mark with the same inset as the top', () => {
    const text = scene.slice(
      scene.indexOf('.dialog .text {'),
      scene.indexOf('.dialog .text::-webkit-scrollbar'),
    );
    expect(text).toContain('calc(4.45 * var(--dialog-ui-vmin))');
    expect(text).toContain('padding-bottom: calc(4.45 * var(--dialog-ui-vmin));');
    // 4.45 vmin bottom inset (48.06px at reference) sits above the mark's
    // 17.1px bottom + 22.5px height = 39.6px top at the same chrome scale.
    const logo = scene.slice(
      scene.indexOf('.dialog-bg .dialog-logo {'),
      scene.indexOf('.dialog-bg .dialog-logo svg {'),
    );
    expect(logo).toContain('bottom: calc(17.1px * var(--gfs-scale));');
    expect(logo).toContain('height: calc(22.5px * var(--gfs-scale));');
    const measure = scene.slice(
      scene.indexOf('.dialog .text-measure {'),
      scene.indexOf('.dialog .text.is-typing {'),
    );
    expect(measure).not.toContain('padding');
  });

  it('scales the continue circle and gamepad A badge with the UI size', () => {
    const cornerRule = scene.slice(
      scene.indexOf('.dialog .corner {'),
      scene.indexOf('.dialog .corner .loaded-circle {'),
    );
    expect(cornerRule).toContain('right: calc(9px * var(--corner-scale));');
    expect(cornerRule).toContain('bottom: calc(35.1px * var(--corner-scale));');
    const circleRule = scene.slice(
      scene.indexOf('.dialog .corner .loaded-circle {'),
      scene.indexOf('.dialog .corner .continue-ring {'),
    );
    expect(circleRule).toContain('width: calc(18px * var(--corner-scale));');
    const glyphRule = gamepad.slice(
      gamepad.indexOf('.dialog .corner .loaded-circle.gamepad-advance-glyph {'),
      gamepad.indexOf('.gamepad-advance-glyph .gamepad-key {'),
    );
    expect(glyphRule).toContain('--badge-scale: var(--corner-scale, var(--reader-textbox-scale, 1));');
    expect(glyphRule).toContain('width: calc(20px * var(--badge-scale));');
    expect(glyphRule).toContain('margin: calc(-4px * var(--badge-scale)) 0 0 calc(-4px * var(--badge-scale));');
    expect(scene).toContain('--corner-scale: var(--reader-textbox-unit-scale, var(--reader-textbox-scale, 1));');
  });

  it('keeps the default dialogue height proportional to the viewport', () => {
    const width = 1280;
    const height = 800;
    const unit = 10.8 * (height / 1080);
    expect(defaultReaderTextHeight(width, height, 'normalized', 1))
      .toBeCloseTo(19 * unit, 6);
    // Shrinking the UI header reclaims its height for the text viewport.
    expect(defaultReaderTextHeight(width, height, 'normalized', 0.6))
      .toBeCloseTo((19 + 8.107 * 0.4) * unit, 6);
    expect(defaultReaderTextHeight(width, height, 'native', 1))
      .toBeGreaterThan(0);

    const textRule = scene.slice(
      scene.indexOf('.dialog .text {'),
      scene.indexOf('.dialog .text::-webkit-scrollbar'),
    );
    expect(textRule).toContain('3.646 * var(--dialog-vmin) * var(--reader-text-scale, 1)');
    expect(textRule).toContain('calc(4.45 * var(--dialog-ui-vmin))');
    expect(textRule).toContain('8.107 * var(--dialog-vmin) * var(--reader-text-scale, 1)');
    expect(textRule).toContain('- 8.107 * var(--dialog-ui-vmin) * var(--reader-text-scale, 1)');
  });

  it('uses the exact native Noto face for InputBox error and hint text', () => {
    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).toContain("font-family: 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;");
    expect(box).not.toContain('font-family: var(--font-body);');
  });
});
