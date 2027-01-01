import './assets/main.css';

import { createApp } from 'vue';
import StorySimulator from './components/simulator/StorySimulator.vue';

createApp(StorySimulator).mount('#app');

// Register the service worker in production builds so the reader can be
// installed as a progressive web app and reopen previously read chapters offline.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Offline support is an enhancement; the reader works without it.
    });
    // Cache every self-hosted and Google font face for offline/PWA use.
    import('./story/offlineFonts')
      .then(({ ensureOfflineFonts }) => ensureOfflineFonts())
      .catch(() => undefined);

    // Cache homepage artwork after first paint; keep a failed/offline pass
    // retryable when the browser comes back online.
    const scheduleHomeArtwork = () => {
      const run = () => {
        import('./story/homeArtwork')
          .then(({ ensureHomeArtwork }) => ensureHomeArtwork())
          .catch(() => undefined);
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 4000 });
      } else {
        window.setTimeout(run, 1500);
      }
    };
    scheduleHomeArtwork();
    window.addEventListener('online', scheduleHomeArtwork);
  });
}
