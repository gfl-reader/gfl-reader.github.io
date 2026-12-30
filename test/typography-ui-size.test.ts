import { readFileSync } from 'node:fs';
import {
  afterEach, describe, expect, it,
} from 'vitest';

import {
  defaultReaderTextHeight,
  READER_HEADER_VMIN,
  readerDialogVmin,
} from '../src/story/readerLayout';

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
    settings.uiSize = DEFAULT_SETTINGS.uiSize;
    settings.readingFont = DEFAULT_SETTINGS.readingFont;
    delete (globalThis as { document?: unknown }).document;
  });

  it('normalizes the UI size setting with a 100% default and sane bounds', () => {
    expect(DEFAULT_SETTINGS.uiSize).toBe(100);
    expect(normalizeSettings(undefined).uiSize).toBe(100);
    expect(normalizeSettings({ uiSize: 75 }).uiSize).toBe(75);
    expect(normalizeSettings({ uiSize: 1 }).uiSize).toBe(50);
    expect(normalizeSettings({ uiSize: 999 }).uiSize).toBe(150);
    expect(normalizeSettings({ uiSize: 'large' }).uiSize).toBe(100);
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
    settings.uiSize = 60;
    settings.readingFont = 'Georgia';
    applyAppearance();
    expect(properties.get('--reader-text-scale')).toBe('0.8');
    expect(properties.get('--reader-ui-scale')).toBe('0.6');
    expect(properties.get('--reader-font')).toBe('"Georgia", \'Noto Sans SC\', sans-serif');
    expect(settingsSource).toMatch(/applyAppearance[\s\S]*'--reader-ui-scale'/);
  });

  it('wires a UI size slider, keeps it in the reset, and refits on change', () => {
    expect(simulator).toContain('<span>Speaker name size</span>');
    expect(simulator).toMatch(/<span>Speaker name size<\/span>[\s\S]*?v-model\.number="settings\.uiSize"/);
    expect(simulator).toContain('<span>Toolbox / Timeline size</span>');
    expect(simulator).toMatch(/<span>Toolbox \/ Timeline size<\/span>[\s\S]*?v-model\.number="settings\.controlSize"/);
    expect(simulator).toContain('<span>Textbox size</span>');
    expect(simulator).toMatch(/<span>Textbox size<\/span>[\s\S]*?v-model\.number="settings\.textboxSize"/);
    expect(simulator).toMatch(/function resetAppearance\(\) \{[\s\S]*?settings\.uiSize = 100;/);
    expect(teller).toMatch(/settings\.textSize\}:\$\{settings\.uiSize\}:\$\{settings\.controlSize\}:\$\{settings\.textboxSize\}/);
    expect(teller).toContain('settings.uiSize / 100');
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
    expect(narratorRule).toContain('3.75 * var(--dialog-vmin) * var(--reader-text-scale, 1)');
    expect(narratorRule).not.toContain('--reader-ui-scale');
    expect(narratorRule).toContain('display: flex;');
    expect(narratorRule).toContain('align-items: center;');
    expect(scene).toContain('transform: translateY(calc(2.2 * var(--dialog-ui-vmin)));');
    expect(scene).toContain('const naturalHeight = Math.max(1, span?.offsetHeight || element.scrollHeight);');
    expect(scene).toContain(
      '--dialog-ui-vmin: calc(var(--dialog-vmin) * var(--reader-ui-scale, 1));',
    );
  });

  it('scales the speaker tab, its hitbox and the orange accent with the UI size', () => {
    const narratorCorner = scene.slice(
      scene.indexOf('.dialog-bg .narrator-corner {'),
      scene.indexOf('.dialog .corner {'),
    );
    expect(narratorCorner).toContain('calc(45.08 * var(--dialog-ui-vmin))');
    expect(narratorCorner).toContain('calc(3.657 * var(--dialog-ui-vmin))');
    expect(narratorCorner).toContain('calc(5.345 * var(--dialog-ui-vmin))');
    expect(narratorCorner).toContain('calc(46.77 * var(--dialog-ui-vmin))');
    expect(scene).toContain('height: calc(3.657 * var(--dialog-ui-vmin));');
    expect(scene).toContain('width: min(100%, calc(45.08 * var(--dialog-ui-vmin)));');
    expect(scene).toContain('margin-left: calc(4.3 * var(--dialog-vmin));');
    // The SVG outline keeps matching the CSS-derived tab bevel.
    expect(scene).toContain('const uiScale = settings.uiSize / 100;');
    expect(scene).toContain('const bevelStart = unit * 41.42 * uiScale;');
    expect(scene).toContain('const bevelEnd = unit * 45.08 * uiScale;');
    expect(scene).toContain('const bevelY = unit * 3.657 * uiScale;');
    // Name fitting keeps the speaker anchored at its original left offset
    // while bounding long names by the scaled tab bevel.
    expect(scene).toContain('(45.08 * uiScale - 4.3 - 2.8) * vmin');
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
    expect(glyphRule).toContain('width: calc(20px * var(--reader-control-scale, var(--reader-ui-scale, 1)));');
    expect(glyphRule).toContain(
      'margin: calc(-4px * var(--reader-control-scale, var(--reader-ui-scale, 1))) 0 0\n'
      + '    calc(-4px * var(--reader-control-scale, var(--reader-ui-scale, 1)));',
    );
  });

  it('gives the dialogue text back the header space when the UI size shrinks', () => {
    const width = 1280;
    const height = 800;
    const vmin = readerDialogVmin(width, height, 'native');
    const normal = defaultReaderTextHeight(width, height, 'native', 1);
    const small = defaultReaderTextHeight(width, height, 'native', 0.6);
    expect(small - normal).toBeCloseTo(READER_HEADER_VMIN * 0.4 * vmin, 6);
    expect(defaultReaderTextHeight(width, height, 'native', 1.5))
      .toBeCloseTo(normal - READER_HEADER_VMIN * 0.5 * vmin, 6);
    expect(defaultReaderTextHeight(width, height, 'normalized', 0.6))
      .toBeGreaterThan(defaultReaderTextHeight(width, height, 'normalized', 1));

    const textRule = scene.slice(
      scene.indexOf('.dialog .text {'),
      scene.indexOf('.dialog .text::-webkit-scrollbar'),
    );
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
