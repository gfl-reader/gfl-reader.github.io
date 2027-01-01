<script setup lang="ts">
import {
  closeOfflineYoutubeNotice, offlineYoutubeNotice,
} from '../../story/offlineNotice';
</script>

<template>
  <div v-if="offlineYoutubeNotice.visible" class="offline-youtube-modal"
    role="dialog" aria-modal="true" aria-labelledby="offline-youtube-title"
    @click.self="closeOfflineYoutubeNotice" @mousedown.stop>
    <div class="offline-youtube-popup">
      <span class="offline-youtube-kicker">Offline mode</span>
      <h3 id="offline-youtube-title">{{ offlineYoutubeNotice.title }}</h3>
      <p v-if="offlineYoutubeNotice.label" class="offline-youtube-label">
        {{ offlineYoutubeNotice.label }}
      </p>
      <p class="offline-youtube-text">
        YouTube content is unavailable in offline mode.
      </p>
      <a v-if="offlineYoutubeNotice.url" class="offline-youtube-link"
        :href="offlineYoutubeNotice.url" target="_blank" rel="noopener noreferrer">
        Open on YouTube
      </a>
      <button type="button" class="offline-youtube-close"
        @click="closeOfflineYoutubeNotice">Close</button>
    </div>
  </div>
</template>

<style scoped>
.offline-youtube-modal {
  position: fixed;
  inset: 0;
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: #000a;
}
.offline-youtube-popup {
  width: min(26em, 100%);
  padding: 1em 1.2em;
  border: 1px solid #fdb300c0;
  background: #111d;
  color: #fff;
  font-family: var(--font-body);
  box-shadow: 0 0 12px #000a;
}
.offline-youtube-kicker {
  display: block;
  color: #f0b53b;
  font-family: var(--font-ui);
  font-size: 0.72em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.offline-youtube-popup h3 {
  margin: 0.25em 0 0.3em;
  font-size: 1.05em;
  font-weight: 500;
}
.offline-youtube-label {
  margin: 0 0 0.55em;
  color: #fffa;
  font-size: 0.8em;
}
.offline-youtube-text {
  margin: 0 0 0.9em;
  color: #dfe3e8;
  font-size: 0.84em;
  line-height: 1.5;
}
.offline-youtube-link {
  display: inline-block;
  margin: 0 0.7em 0.6em 0;
  color: #ffb066;
  font-size: 0.84em;
}
.offline-youtube-close {
  display: inline-block;
  padding: 0.35em 0.8em;
  border: 1px solid #c7cbc9;
  background: #171a1d;
  color: #cbcecc;
  font-family: var(--font-ui);
  font-size: 0.8em;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  cursor: pointer;
}
.offline-youtube-close:hover {
  border-color: #f2f4f3;
  color: #fff;
}
</style>
