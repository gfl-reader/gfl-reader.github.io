import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => fs.readFileSync(path.resolve(relative), 'utf8');

describe('WebGL context hardening across browsers', () => {
  it('avoids risky context hints and plain-fallbacks every WebGL context', () => {
    const files = [
      'src/components/media/CommBoxArt.vue',
      'src/components/viewer/NativeOldEdLightCanvas.vue',
      'src/story/shootPanelPostProcessRenderer.ts',
    ];
    files.forEach((file) => {
      const source = read(file);
      expect(source, file).not.toContain('desynchronized');
      expect(source, file).not.toContain('powerPreference');
      expect(source, file).toMatch(/\|\| canvas\.getContext\('webgl2?'\)/);
    });
  });

  it('recovers from context loss and guards texture uploads', () => {
    const light = read('src/components/viewer/NativeOldEdLightCanvas.vue');
    expect(light).toContain("canvas.addEventListener('webglcontextlost', handleContextLost)");
    expect(light).toContain("canvas.addEventListener('webglcontextrestored', handleContextRestored)");
    expect(light).toContain('event.preventDefault();');
    expect(light).toContain('gl.isContextLost()');
    expect(light).toContain('image.crossOrigin =');
    expect(light).toContain('<canvas v-show="!failed"');
    expect(light).toContain('<img v-if="failed"');

    const pp = read('src/story/shootPanelPostProcessRenderer.ts');
    expect(pp).toContain("canvas.addEventListener('webglcontextlost', this.handleContextLost)");
    expect(pp).toContain("canvas.addEventListener('webglcontextrestored', this.handleContextRestored)");
    expect(pp).toContain('available = false;');
    expect(pp).toContain('gl.isContextLost()');
    expect(pp).toContain('this.canvas.removeEventListener');
  });
});
