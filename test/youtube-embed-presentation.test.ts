import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { youtubeEmbedUrl } from '../src/story/eventMedia';

const videoLayer = fs.readFileSync('src/components/viewer/StoryVideoLayer.vue', 'utf8');

describe('YouTube PV/ED presentation', () => {
  test('the hosted player is mounted oversized and scaled back to collapse YouTube chrome', () => {
    assert.ok(videoLayer.includes('<div class="event-media-stage" :style="{ \'--event-player-scale\': eventPlayerScale }">'));
    assert.ok(videoLayer.includes('? 8 : 128;'));
    assert.ok(videoLayer.includes('--event-player-scale: 128;'));
    assert.ok(videoLayer.includes('width: calc(var(--event-player-scale) * 100%);'));
    assert.ok(videoLayer.includes('height: calc(var(--event-player-scale) * 100%);'));
    assert.ok(videoLayer.includes('transform: scale(calc(1 / var(--event-player-scale)));'));
    assert.ok(videoLayer.includes('transform-origin: 0 0;'));
    assert.ok(videoLayer.includes('overflow: hidden;'));
    assert.ok(videoLayer.includes('pointer-events: none;'));
  });

  test('captions are unloaded through the IFrame API exactly once after playback progress', () => {
    assert.ok(videoLayer.includes("postPlayerCommand('unloadModule', ['captions']);"));
    // Early commands are dropped before the caption module exists; repeated
    // commands can restart playback. Send it once, after playback advances.
    assert.ok(videoLayer.includes('let captionsDisabled = false;'));
    assert.ok(videoLayer.includes('const CAPTION_UNLOAD_AT_SECONDS = 1;'));
    assert.ok(videoLayer.includes("payload.event === 'infoDelivery'"));
    assert.ok(videoLayer.includes('info.currentTime >= CAPTION_UNLOAD_AT_SECONDS'));
    assert.ok(videoLayer.includes('if (captionsDisabled)'));
    assert.ok(!videoLayer.includes('captionUnloadAttempts'));
    assert.ok(!videoLayer.includes('MAX_CAPTION_UNLOAD_ATTEMPTS'));
    assert.ok(videoLayer.includes('resetEmbeddedPlayerState();'));
  });

  test('embed parameters alone are documented as insufficient for captions/chrome', () => {
    const url = youtubeEmbedUrl('https://www.youtube.com/watch?v=QFpj6GdAIAc');
    assert.ok(url);
    const eventMedia = fs.readFileSync('src/story/eventMedia.ts', 'utf8');
    assert.ok(eventMedia.includes("unloadModule('captions')"));
    assert.ok(eventMedia.includes('fixed-pixel chrome'));
    assert.ok(eventMedia.includes('controls=0'));
  });

  test('dev HMR updates are deferred while a hosted YouTube PV/ED owns the overlay', () => {
    const viteConfig = fs.readFileSync('vite.config.ts', 'utf8');
    assert.ok(viteConfig.includes('function deferHmrDuringVideo(): Plugin'));
    assert.ok(viteConfig.includes("apply: 'serve'"));
    assert.ok(viteConfig.includes('window.gflVideoPlaying = false;'));
    assert.ok(viteConfig.includes('window.gflHmrQueue.push'));
    assert.ok(viteConfig.includes('event.stopImmediatePropagation();'));
    assert.ok(viteConfig.includes("payload.type !== 'full-reload'"));
    assert.ok(videoLayer.includes('computed, nextTick, onMounted, onUnmounted, ref, watch,'));
    assert.ok(videoLayer.includes('function deferHotUpdates(active: boolean)'));
    assert.ok(videoLayer.includes('watch([embedUrl, () => embedded.value?.key]'));
    assert.ok(videoLayer.includes('target.gflFlushHmr?.();'));
    assert.ok(videoLayer.includes('deferHotUpdates(false);'));
  });
});
