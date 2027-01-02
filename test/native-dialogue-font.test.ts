import crypto from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const sha256 = (relative: string) => crypto.createHash('sha256')
  .update(fs.readFileSync(new URL(relative, import.meta.url)))
  .digest('hex');

/** Exact m_FontData binaries from installed resources.assets (magic, size, SHA-256). */
const NATIVE_FONTS = {
  'public/fonts/old-ed/OldEd-NotoDemi.otf': {
    pid: 3191,
    name: 'NotoSansHans-DemiLight',
    magic: '4f54544f',
    size: 8389940,
    sha: '25033438cfa41f1873d4902b8555956557b765117756bcef96406e023e49578c',
  },
  'public/fonts/slow-shock/SlowShock-NotoRegular.otf': {
    pid: 3197,
    name: 'NOTOSANSHANS-REGULAR',
    magic: '4f54544f',
    size: 8364644,
    sha: '7db3c634bbd0301b3082a80ffcac2f422e8ef9ce0730f8b279c3e8f756598f68',
  },
  'public/fonts/native/Novecentowide-Medium.otf': {
    pid: 3196,
    name: 'Novecentowide-Medium',
    magic: '4f54544f',
    size: 45684,
    sha: '2ce34a99841a653f6a830a33a50df0b156795b9cc1e4f413156477b28a9a9ffa',
  },
  'public/fonts/native/MicrogrammaDMedExt.ttf': {
    pid: 3192,
    name: 'MICROGME',
    magic: '00010000',
    size: 55796,
    sha: '525a6b89b6cb58b459af00156c7fdf06f93d0705c8fa9649018e6538667e4897',
  },
  'public/fonts/old-ed/OldEd-Mohave.otf': {
    pid: 3185,
    name: 'Mohave',
    magic: '4f54544f',
    size: 17608,
    sha: 'a88cc961ad9aaa7d691feef8cba92a0e2d46c4960295c95fac6c4f6961eae422',
  },
  'public/fonts/old-ed/OldEd-Borda.otf': {
    pid: 3193,
    name: 'BORDA MEDIUM',
    magic: '4f54544f',
    size: 38836,
    sha: 'e4e66691d5d86feb25b1171c7cb0b41605d06454b367a98f15ebce3d5cd4ae69',
  },
  'public/fonts/old-ed/OldEd-FZYaSong.ttf': {
    pid: 3198,
    name: '方正特雅宋_GBK',
    magic: '00010000',
    size: 11246520,
    sha: '9e4cbd789cee0ce2f7df20eb74ab62f365a07755a1117c950d983ee567f94cd7',
  },
  'public/fonts/native/JDJSCU-Cusong.ttf': {
    pid: 3186,
    name: 'JDJSCU / 经典粗宋简',
    magic: '00010000',
    size: 4154592,
    sha: '4e7459911f0442943c2e6d457841e7775f5b79811d8fa8f320eff8c9d5722758',
  },
  'public/fonts/native/Novecentowide-Book.otf': {
    pid: 3189,
    name: 'NOVECENTOWIDE-BOOK',
    magic: '4f54544f',
    size: 46728,
    sha: '629f4a526044aaa4182cbf4f0a38ca373d49543da8c8c8670907acb4192648b3',
  },
  'public/fonts/native/JDJYX-Xiyuan.ttf': {
    pid: 3194,
    name: 'JDJYX / 经典细圆简',
    magic: '00010000',
    size: 4468696,
    sha: 'fd10bc73263ac835c85851b88133675a4ccbc61e14731da48945256b8a18443a',
  },
  'public/fonts/native/EngraversMT.ttf': {
    pid: 'assetfonts.ab ENGR',
    name: 'Engravers MT',
    magic: '00010000',
    size: 40800,
    sha: 'f816e3204644af88abd5f2d94241257bd566c6eadbccc993fda502f005e0cc12',
  },
} as const;

describe('AVG dialogue font', () => {
  it('ships exact native font binaries (no CDN dependency, no duplicate copies)', () => {
    Object.entries(NATIVE_FONTS).forEach(([file, spec]) => {
      const data = fs.readFileSync(new URL(`../${file}`, import.meta.url));
      expect(data.subarray(0, 4).toString('hex'), `PID ${spec.pid} ${spec.name} magic`).toBe(spec.magic);
      expect(data.length, `PID ${spec.pid} ${spec.name} size`).toBe(spec.size);
      expect(sha256(`../${file}`), `PID ${spec.pid} ${spec.name} SHA-256`).toBe(spec.sha);
    });
    // Every installed font with a real binary used by AVG/UI/InputBox has one
    // canonical local copy; the three JDJSTE/Bold/Medium aliases are
    // byte-identical to Novecentowide-Medium and must not be duplicated.
    const nativeDir = fs.readdirSync(new URL('../public/fonts/native/', import.meta.url)).sort();
    expect(nativeDir).toEqual([
      'EngraversMT.ttf',
      'JDJSCU-Cusong.ttf',
      'JDJYX-Xiyuan.ttf',
      'MicrogrammaDMedExt.ttf',
      'Novecentowide-Book.otf',
      'Novecentowide-Medium.otf',
    ]);

    const theme = read('../src/assets/ui-theme.css');
    expect(theme).toContain("font-family: 'GFNotoSansHansMedium';\n  src: url('/fonts/old-ed/OldEd-NotoDemi.otf') format('opentype');");
    expect(theme).toContain("font-family: 'GFNotoSansHans';\n  src: url('/fonts/slow-shock/SlowShock-NotoRegular.otf') format('opentype');");
    expect(theme).toContain("font-family: 'GFNovecentowideMedium';\n  src: url('/fonts/native/Novecentowide-Medium.otf') format('opentype');");
    expect(theme).toContain("font-family: 'GFMicrogrammaDMedExt';\n  src: url('/fonts/native/MicrogrammaDMedExt.ttf') format('truetype');");
    expect(theme).toContain("font-family: 'GFNovecentowideBook';\n  src: url('/fonts/native/Novecentowide-Book.otf') format('opentype');");
    expect(theme).toContain("font-family: 'GFJDJSCUCusong';\n  src: url('/fonts/native/JDJSCU-Cusong.ttf') format('truetype');");
    expect(theme).toContain("font-family: 'GFJDJYXXiyuan';\n  src: url('/fonts/native/JDJYX-Xiyuan.ttf') format('truetype');");
    expect(theme).toContain("font-family: 'GFEngraversMT';\n  src: url('/fonts/native/EngraversMT.ttf') format('truetype');");
    expect(theme).toContain("'GFNovecentowideBook'");
    expect(theme).toContain("font-family: 'Nunito Sans Condensed';");
    const scene = read('../src/components/viewer/StoryScene.vue');
    expect(scene).toContain('--stage-safe-left: env(safe-area-inset-top, 0px);');
    expect(scene).toContain("font-family: 'Barlow', sans-serif;");
    expect(theme).toContain("--font-ui: 'Barlow', sans-serif;");
    expect(theme).toContain("url('/fonts/free/Barlow-Medium.ttf')");
    expect(theme).not.toContain("font-family: 'D-DIN';");
    expect(theme).toContain('font-family: var(--font-body);');
    expect(theme).not.toContain('cdn.jsdelivr.net');

    const box = read('../src/components/viewer/NativeInputBox.vue');
    expect(box).not.toContain('@font-face {');
    expect(box).toContain("font-family: 'GFNovecentowideMedium', 'Barlow', sans-serif;");
    expect(box).toContain("'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;");

    const settings = read('../src/story/settings.ts');
    expect(scene).not.toContain('cdn.jsdelivr.net');
    expect(scene).not.toContain('/fonts/native/');

    const dialog = scene.slice(scene.indexOf('.dialog {'), scene.indexOf('.dialog-bg {'));
    expect(dialog).toContain("'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;");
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
    expect(scene).not.toContain('fonts.font.im');
    expect(html).not.toContain('fonts.font.im');
    expect(html).not.toContain('cdn.jsdelivr.net');
    expect(html).toContain('href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap"');
    expect(scene).not.toContain('Mohave');
    expect(simulator).not.toContain('BUNDLED_NATIVE_FONTS');
    expect(simulator).not.toContain('GFNotoSansHans');
    expect(simulator).not.toContain('Native Noto Sans SC');
    expect(simulator).toContain('<option value="">Default — Noto Sans SC Medium</option>');
    expect(settings).not.toContain('Native');
    const toolbarStart = scene.indexOf('.button-slot button > span {');
    const toolbar = scene.slice(toolbarStart, scene.indexOf('.story-background .button-slot button.toggled > span {', toolbarStart));
    expect(toolbar).toContain("font-family: 'Barlow', sans-serif;");
    expect(toolbar).toContain('font-weight: 300;');
    expect(toolbar).toContain('font-stretch: condensed;');
    expect(toolbar).not.toContain('transform: scaleX(0.8);');
    expect(scene).toContain('@media (min-width: 701px) and (min-height: 541px)');
    expect(scene).toContain('right: calc(4.5px * var(--toolbar-scale));');
    expect(scene).toContain('bottom: calc(1.5px * var(--toolbar-scale));');
    expect(read('../src/assets/ui-theme.css')).toContain('size-adjust: 101%;');
  });

  it('applies proportional punctuation widths to English story text only', () => {
    const scene = read('../src/components/viewer/StoryScene.vue');
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(scene).toContain("language?: 'en' | 'zh',");
    expect(scene).toContain(':lang="language"');
    expect(teller).toContain(':language="storyLanguage"');
    const ruleStart = scene.indexOf('.story-background[lang="en"] {');
    expect(ruleStart).toBeGreaterThan(0);
    expect(scene.slice(ruleStart, ruleStart + 160))
      .toContain('font-feature-settings: "pwid" 1;');
  });
});
