import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');

describe('WebGL context hardening across browsers', () => {
  it('uses plain fallbacks and handles context loss across WebGL consumers', () => {
    ['src/components/media/CommBoxArt.vue',
      'src/components/viewer/NativeOldEdLightCanvas.vue',
      'src/story/shootPanelPostProcessRenderer.ts'].forEach((file) => {
      const source = read(file);
      expect(source, file).not.toContain('desynchronized');
      expect(source, file).not.toContain('powerPreference');
      expect(source, file).toMatch(/\|\| canvas\.getContext\('webgl2?'\)/);
    });
    expect(read('src/components/viewer/NativeOldEdLightCanvas.vue'))
      .toContain("canvas.addEventListener('webglcontextlost', handleContextLost)");
    expect(read('src/story/shootPanelPostProcessRenderer.ts'))
      .toContain("canvas.addEventListener('webglcontextrestored', this.handleContextRestored)");
  });
});
