import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sceneSource = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');

describe('native BlackPoint transition panels', () => {
  it('uses the extracted Transition0.25 halftone sprite, not solid black rectangles', () => {
    const bytes = readFileSync(new URL('../public/cg-fx/Transition0.25.png', import.meta.url));
    expect(bytes.length).toBe(64398);
    expect(createHash('sha256').update(bytes).digest('hex'))
      .toBe('125de20468eaaea803ee60576edf95416f20be8de5a8ebb819aa65abd4470adb');
    // Both native BlackPoint(1) 845x1052 @ x821 and BlackPoint(2) 540x1052
    // @ x3546 reference Sprite 11551 / Texture2D 2358.
    expect(sceneSource).toContain("url('/cg-fx/Transition0.25.png'), linear-gradient(#000, #000)");
    expect(sceneSource).toContain('const patternWidth = (447 / 288) * height;');
    expect(sceneSource).toContain('const opaqueTailWidth = tailWidth + 8;');
    expect(sceneSource).toContain('opaqueTailWidth.toFixed(2)');
    expect(sceneSource).toContain("backgroundPosition: 'left top, right top'");
    expect(sceneSource).toContain('{ offset: 821, width: 845, rotate: 0 }');
    expect(sceneSource).toContain('{ offset: 3546, width: 540, rotate: 180 }');
    expect(sceneSource).toContain('const displayWidth = width * 4 * unit;');
    expect(sceneSource).toContain('window.innerHeight / NATIVE_STAGE_HEIGHT');
    expect(sceneSource).toContain('const height = NATIVE_STAGE_HEIGHT * unit;');
    const pointCss = sceneSource.slice(
      sceneSource.indexOf('.prologue-black-point > div {'),
      sceneSource.indexOf('.prologue-black-point > div {') + 120,
    );
    expect(pointCss).not.toContain('background: #000');
  });
});
