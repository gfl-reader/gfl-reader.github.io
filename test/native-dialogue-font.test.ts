import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const NOTO_CDN = 'https://cdn.jsdelivr.net/gh/frappe/fonts@master/usr_share_fonts/noto';

describe('AVG dialogue font', () => {
  it('loads the exact open-source Noto Hans Medium/Regular builds from jsDelivr', () => {
    const scene = read('../src/components/viewer/StoryScene.vue');
    const settings = read('../src/story/settings.ts');
    const html = read('../index.html');
    // The installed bundle's `NotoSansHans-DemiLight.otf` payload is actually
    // upstream NotoSansHans-Medium.otf (same 8,389,940 bytes; SHA-256
    // 25033438CFA41F1873D4...). Regular is also byte-identical upstream.
    expect(scene).toContain("font-family: 'GFNotoSansHansMedium';");
    expect(scene).toContain(`url('${NOTO_CDN}/NotoSansHans-Medium.otf') format('opentype')`);
    expect(scene).toContain("font-family: 'GFNotoSansHans';");
    expect(scene).toContain(`url('${NOTO_CDN}/NotoSansHans-Regular.otf') format('opentype')`);
    expect(scene).not.toContain('/fonts/native/');
    expect(fs.existsSync('public/fonts/native/NotoSansHans-DemiLight.otf')).toBe(false);
    expect(fs.existsSync('public/fonts/native/NotoSansHans-Regular.otf')).toBe(false);
    expect(html).toContain('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>');
    const dialog = scene.slice(scene.indexOf('.dialog {'), scene.indexOf('.dialog-bg {'));
    expect(dialog).toContain("'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', 'Noto Sans', sans-serif;");
    const textStart = scene.indexOf('.dialog .text {');
    const text = scene.slice(textStart, scene.indexOf('.dialog .text::-webkit-scrollbar', textStart));
    expect(text).toContain("var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);");
    expect(text).toContain('font-weight: 500;');
    const narratorStart = scene.indexOf('.narrator-box .narrator {');
    const narrator = scene.slice(narratorStart, scene.indexOf('.narrator-box.box-resizable {', narratorStart));
    expect(narrator).toContain("var(--reader-font, 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif);");
    expect(settings).toContain('"\'GFNotoSansHansMedium\', \'GFNotoSansHans\', \'Noto Sans SC\', sans-serif"');
  });

  it('keeps the original toolbox and home-screen fonts, avoiding Native labels', () => {
    const scene = read('../src/components/viewer/StoryScene.vue');
    const html = read('../index.html');
    const settings = read('../src/story/settings.ts');
    const simulator = read('../src/components/simulator/StorySimulator.vue');
    expect(scene).toContain("@import url('https://fonts.font.im/css2?family=Noto+Sans+SC&display=swap');");
    expect(scene).not.toContain('Mohave');
    expect(html).toContain('href="https://fonts.font.im/css2?family=Noto+Sans+SC&display=swap"');
    expect(simulator).not.toContain('BUNDLED_NATIVE_FONTS');
    expect(simulator).not.toContain('GFNotoSansHans');
    expect(simulator).not.toContain('Native Noto Sans SC');
    expect(simulator).toContain('<option value="">Default — Noto Sans SC Medium</option>');
    expect(settings).not.toContain('Native');
    const toolbarStart = scene.indexOf('.button-slot button > span {');
    const toolbar = scene.slice(toolbarStart, scene.indexOf('.story-background .button-slot button.toggled > span {', toolbarStart));
    expect(toolbar).toContain("font-family: 'Bahnschrift Light', 'Bahnschrift', 'Roboto Condensed', 'Arial Narrow', sans-serif;");
    expect(toolbar).toContain('font-stretch: condensed;');
    expect(toolbar).toContain('font-weight: 300;');
    expect(toolbar).toContain('transform: scaleX(0.8);');
  });
});
