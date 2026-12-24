import { reactive } from 'vue';

/**
 * Live Web Gamepad API connection state shared by the polling component and
 * the settings drawer. `awaitingInput` is true while the API exists and input
 * is enabled but the browser has not exposed a pad yet: Chrome/Edge deliberately
 * hide gamepads from navigator.getGamepads() until the user presses a button.
 */
export interface GamepadConnectionStatus {
  supported: boolean;
  connected: boolean;
  awaitingInput: boolean;
  id: string;
  name: string;
  mapping: string;
  /** True when a pad was accepted without the browser's "standard" mapping. */
  compatibilityLayout: boolean;
  axes: number;
  buttons: number;
  lastConnectedAt: number;
}

export const gamepadStatus = reactive<GamepadConnectionStatus>({
  supported: false,
  connected: false,
  awaitingInput: false,
  id: '',
  name: '',
  mapping: '',
  compatibilityLayout: false,
  axes: 0,
  buttons: 0,
  lastConnectedAt: 0,
});

/** Short human-readable controller name from navigator.getGamepads()[i].id. */
export function friendlyGamepadName(id: string): string {
  const trimmed = id.trim();
  if (trimmed === '') {
    return 'Gamepad';
  }
  const vendorProduct = /^([0-9a-f]{4})-([0-9a-f]{4})-(.+)$/i.exec(trimmed);
  if (vendorProduct) {
    const name = vendorProduct[3].replace(/^[^()]+\([^)]*\)\s*/, '').trim();
    return `${name || 'Gamepad'} [${vendorProduct[1]}:${vendorProduct[2]}]`;
  }
  return trimmed.split(/\s*\(/)[0].trim() || trimmed;
}
