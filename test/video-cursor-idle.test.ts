import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const layer = readFileSync(
  new URL('../src/components/viewer/StoryVideoLayer.vue', import.meta.url),
  'utf8',
);

describe('idle cursor hiding during video playback', () => {
  it('hides the cursor after inactivity only while overlay media is active', () => {
    expect(layer).toContain('const VIDEO_CURSOR_IDLE_MS = 2500;');
    expect(layer).toContain("const VIDEO_CURSOR_HIDDEN_CLASS = 'video-cursor-hidden';");
    expect(layer).toContain(
      'document.documentElement.classList.toggle(VIDEO_CURSOR_HIDDEN_CLASS, hidden);',
    );
    const watcher = layer.slice(
      layer.indexOf('watch(overlayMedia,'),
      layer.indexOf('function finish('),
    );
    expect(watcher).toContain('startVideoCursorIdle();');
    expect(watcher).toContain('stopVideoCursorIdle();');
  });

  it('restores the cursor on activity and clears idle state on close or unmount', () => {
    expect(layer).toContain("window.addEventListener('pointermove', onVideoCursorActivity");
    expect(layer).toContain("window.addEventListener('pointerdown', onVideoCursorActivity");
    expect(layer).toContain("window.addEventListener('keydown', onVideoCursorActivity");
    expect(layer).toContain("window.removeEventListener('pointermove', onVideoCursorActivity)");
    expect(layer).toContain('setVideoCursorHidden(false);');
    expect(layer).toContain('setVideoCursorHidden(true);');
    const unmounted = layer.slice(
      layer.indexOf('onUnmounted(() => {'),
      layer.indexOf('</script>'),
    );
    expect(unmounted).toContain('stopVideoCursorIdle();');
  });

  it('overrides pointer cursor styles on video controls while hidden', () => {
    expect(layer).toContain('html.video-cursor-hidden,');
    expect(layer).toContain('html.video-cursor-hidden * {');
    expect(layer).toContain('  cursor: none !important;');
  });
});
