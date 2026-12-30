export const LIKE_TARGET = 'tololo';
export const TURNSTILE_SITE_KEY = '0x4AAAAAAHKCkLPMkjD0g_FC';

const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TURNSTILE_ACTION = 'tololo-like';
const API_BASE = (import.meta.env.VITE_LIKE_API_BASE ?? '').replace(/\/$/, '');

export interface LikeStatus {
  count: number;
  liked: boolean;
}

export interface LikeSubmission extends LikeStatus {
  added: boolean;
}

interface TurnstileWidget {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  execute: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileWidget;
  }
}

let scriptPromise: Promise<TurnstileWidget> | undefined;

export function loadTurnstile(): Promise<TurnstileWidget> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (!scriptPromise) {
    scriptPromise = new Promise<TurnstileWidget>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          scriptPromise = undefined;
          reject(new Error('Turnstile failed to initialize.'));
        }
      };
      script.onerror = () => {
        scriptPromise = undefined;
        reject(new Error('Turnstile could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** Run an invisible Turnstile challenge and resolve with its one-use token. */
export async function solveTurnstile(): Promise<string> {
  const turnstile = await loadTurnstile();
  const container = document.createElement('div');
  container.className = 'tololo-turnstile-host';
  document.body.appendChild(container);

  let widgetId: string | undefined;
  let settled = false;
  try {
    return await new Promise<string>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error('Verification timed out.'));
      }, 30000);
      const cleanup = () => {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timeout);
        if (widgetId) {
          turnstile.remove(widgetId);
        }
        container.remove();
      };
      const succeed = (token: string) => {
        cleanup();
        resolve(token);
      };
      const fail = (message: string) => {
        cleanup();
        reject(new Error(message));
      };
      try {
        widgetId = turnstile.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          size: 'invisible',
          action: TURNSTILE_ACTION,
          callback: succeed,
          'error-callback': () => fail('Verification failed. Please try again.'),
          'expired-callback': () => fail('Verification expired. Please try again.'),
        });
        turnstile.execute(widgetId);
      } catch {
        fail('Verification could not start.');
      }
    });
  } catch (error) {
    if (!settled) {
      settled = true;
      if (widgetId) {
        turnstile.remove(widgetId);
      }
      container.remove();
    }
    throw error;
  }
}

export async function fetchLikeStatus(signal?: AbortSignal): Promise<LikeStatus> {
  const response = await fetch(`${API_BASE}/api/likes?target=${LIKE_TARGET}`, { signal });
  if (!response.ok) {
    throw new Error('Like counter is unavailable.');
  }
  const data = await response.json() as Partial<LikeStatus>;
  if (typeof data.count !== 'number') {
    throw new Error('Invalid like counter response.');
  }
  return { count: data.count, liked: Boolean(data.liked) };
}

export async function submitLike(token: string): Promise<LikeSubmission> {
  const response = await fetch(`${API_BASE}/api/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ target: LIKE_TARGET, token }),
  });
  const data = await response.json().catch(() => ({})) as Partial<LikeSubmission> & {
    error?: string,
  };
  if (!response.ok) {
    throw new Error(data.error ?? 'Could not leave a like.');
  }
  if (typeof data.count !== 'number') {
    throw new Error('Invalid like counter response.');
  }
  return { count: data.count, liked: true, added: Boolean(data.added) };
}
