import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveCoverGeometry } from '../src/story/coverGeometry';
import { HIT_SEA_CAT_CUES, injectCgEffectTags } from '../src/story/cgEffects';

describe('native HitSeaCat (打海猫2) cue', () => {
  it('injects the prefab cue on only its three compiled story lines', () => {
    expect(HIT_SEA_CAT_CUES).toEqual({
      'startavg/start0.txt': 64,
      '0-4-1.txt': 64,
      '8-1-2e.txt': 50,
    });
    const line = ':classes[!fade-in] :sprites[/0/] :remote[] :narrator[M16A1] <p>...Sorry, but she won\'t be dying here.</p>';
    const source = Array.from({ length: 70 }, (_, i) => (i === 63 ? line : ':remote[] <p>filler</p>'));
    const out = injectCgEffectTags(source.join('\n'), 'startavg/start0.txt');
    expect(out).toContain('hit-sea-cat');
    expect(out.match(/hit-sea-cat/g)).toHaveLength(1);
    expect(injectCgEffectTags(source.join('\n'), 'startavg/start1.txt')).not.toContain('hit-sea-cat');
  });

  it('ships the extracted opaque 1024-square prefab texture', () => {
    const png = fs.readFileSync('public/cg-fx/haitcat2.png');
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(1024);
    expect(png.length).toBe(592880);
  });

  it('inherits background auto-zoom framing, fades over 500 ms and tears down on background change', () => {
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(teller).toContain("} else if (kind === 'hit-sea-cat') {");
    expect(teller).toMatch(/if \(isUsableAssetPath\(nextBackground\)\) \{[\s\S]*?hitSeaCat\.value = false;/);
    expect(teller).toContain('hitSeaCat.value = false;\n  hitSeaCatKey.value += 1;');
    expect(scene).toContain('src="/cg-fx/haitcat2.png"');
    expect(scene).toContain('animation: hit-sea-cat-fade-in 500ms linear forwards;');
    const overlay = scene.slice(scene.indexOf('src="/cg-fx/haitcat2.png"'), scene.indexOf('src="/cg-fx/haitcat2.png"') + 240);
    expect(overlay).toContain('backgroundImageStyle');
    const css = scene.slice(scene.indexOf('.background-image .hit-sea-cat {'), scene.indexOf('.background-image .hit-sea-cat {') + 360);
    expect(css).toContain('width: 100%;');
    expect(css).toContain('height: 100%;');
    expect(css).not.toContain('min(100vw');
    expect(css).not.toContain('translate(-50%');
    expect(scene).toContain('transform: `scale(');
    expect(scene).toContain('100% { opacity: 1; }');
    expect(overlay).toContain("animation: 'none', opacity: 1");
  });

  it('zooms with the base background outside the artwork aspect', () => {
    const base = {
      url: '/images/background/打海猫.png', crop: { x: 50, y: 50, zoom: 1 }, imageWidth: 1024, imageHeight: 1024,
    };
    const standard = resolveCoverGeometry({ ...base, boxWidth: 1280, boxHeight: 720 });
    const narrow = resolveCoverGeometry({ ...base, boxWidth: 1280, boxHeight: 1000 });
    expect(standard.zoom).toBe(1);
    expect(narrow.zoom).toBeCloseTo(1.386473, 6);
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(scene).toMatch(/class="hit-sea-cat"[\s\S]{0,180}backgroundImageStyle/);
  });
});
