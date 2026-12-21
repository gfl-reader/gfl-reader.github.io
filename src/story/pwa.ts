import { onBeforeUnmount, onMounted, ref } from 'vue';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'gfstory-install-dismissed';

function detectStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function detectIos() {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua);
  const ipadOs = /macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return ios || ipadOs;
}

/**
 * Offers to install the reader as a progressive web app.
 *
 * Chromium browsers fire `beforeinstallprompt`; iOS Safari does not, so on iOS
 * we show the Share -> Add to Home Screen instructions instead.
 */
// eslint-disable-next-line import/prefer-default-export
export function useInstallPrompt() {
  const deferred = ref<BeforeInstallPromptEvent>();
  const installed = ref(false);
  const standalone = ref(detectStandalone());
  const ios = detectIos();
  const dismissed = ref(false);
  try {
    dismissed.value = localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    dismissed.value = false;
  }

  function onBeforeInstallPrompt(event: Event) {
    event.preventDefault();
    deferred.value = event as BeforeInstallPromptEvent;
  }

  function onInstalled() {
    installed.value = true;
    deferred.value = undefined;
  }

  async function install() {
    const prompt = deferred.value;
    if (!prompt) {
      return;
    }
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        installed.value = true;
      }
    } catch {
      // Ignore: the browser refused the prompt.
    }
    deferred.value = undefined;
  }

  function dismiss() {
    dismissed.value = true;
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Private mode: dismissal lasts for this page view only.
    }
  }

  onMounted(() => {
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', onInstalled);
  });

  return {
    canPrompt: deferred,
    ios,
    standalone,
    dismissed,
    installed,
    install,
    dismiss,
  };
}
