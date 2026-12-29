/**
 * Per-effect animation controls for the reader.
 *
 * The original settings exposed three coarse categories (textbox, portraits,
 * ambient) plus a master reduced-motion switch. This module adds a small, pure
 * registry and resolver so each presentation effect can be switched off on its
 * own, while stored legacy preferences keep their exact meaning:
 *
 * - Missing per-effect entries fall back to the legacy coarse flag of their
 *   category (`animateTextbox`, `animatePortraits`, `ambientEffects`). Old
 *   settings objects and old backups therefore resolve exactly as before.
 * - An explicit per-effect `enabled` value overrides the legacy flag.
 * - `reduceMotion` is the master off switch: every effect resolves to
 *   `enabled: false` while stored choices are left untouched, so switching the
 *   master back off restores them.
 * - All enabled motion runs at native 100% timing. There is no persisted or
 *   UI speed configuration; internal presentation helpers still accept their
 *   legacy speed arguments and receive a fixed 100 constant from consumers.
 *
 * No DOM, Vue reactivity or timers live here; components consume the resolved
 * booleans and are responsible for cancelling their own work.
 */

export const ANIMATION_EFFECT_IDS = [
  'textbox',
  'typewriter',
  'portraits',
  'comm',
  'comm-brackets',
  'cg-fx',
  'camera-shake',
  'masks',
  'ambient-particles',
] as const;

export type AnimationEffectId = (typeof ANIMATION_EFFECT_IDS)[number];

/** Coarse persisted flags that per-effect defaults inherit for old settings. */
export type LegacyMotionSetting = 'animateTextbox' | 'animatePortraits' | 'ambientEffects';

export interface AnimationEffectDefinition {
  readonly id: AnimationEffectId;
  /** Plain drawer label for the per-effect checkbox. */
  readonly label: string;
  /** Legacy coarse flag inherited when no per-effect `enabled` is stored. */
  readonly legacyFlag: LegacyMotionSetting | null;
}

export const ANIMATION_EFFECTS: readonly AnimationEffectDefinition[] = Object.freeze([
  Object.freeze({
    id: 'textbox',
    label: 'Textbox motion',
    legacyFlag: 'animateTextbox',
  }),
  Object.freeze({
    id: 'typewriter',
    label: 'Text reveal',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'portraits',
    label: 'Portrait motion',
    legacyFlag: 'animatePortraits',
  }),
  Object.freeze({
    id: 'comm',
    label: 'Comm motion',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'comm-brackets',
    label: 'Comm bracket motion',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'cg-fx',
    label: 'CG effects',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'camera-shake',
    label: 'Camera & background motion',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'masks',
    label: 'Screen masks',
    legacyFlag: null,
  }),
  Object.freeze({
    id: 'ambient-particles',
    label: 'Ambient particles',
    legacyFlag: 'ambientEffects',
  }),
]);

export const ANIMATION_EFFECT_BY_ID: Readonly<
Record<AnimationEffectId, AnimationEffectDefinition>
> = Object.freeze(Object.fromEntries(
  ANIMATION_EFFECTS.map((effect) => [effect.id, effect]),
) as Record<AnimationEffectId, AnimationEffectDefinition>);

export interface AnimationEffectOverride {
  /** Explicit per-effect on/off; omitted inherits the legacy coarse flag. */
  enabled?: boolean;
}

/** Sparse persisted per-effect overrides; absent entries keep legacy behavior. */
export type AnimationEffectSettings = Partial<Record<AnimationEffectId, AnimationEffectOverride>>;

/** Defaults contain no overrides: legacy flags + master switch apply. */
export const DEFAULT_ANIMATION_EFFECT_SETTINGS: Readonly<AnimationEffectSettings> = Object.freeze(
  {},
);

export interface AnimationControlPreferences {
  reduceMotion: boolean;
  animateTextbox: boolean;
  animatePortraits: boolean;
  ambientEffects: boolean;
  /** Persisted per-effect overrides, optional for legacy settings objects. */
  animationEffects?: AnimationEffectSettings | null;
}

export interface ResolvedEffectControl {
  readonly id: AnimationEffectId;
  /** Whether this effect may animate right now. */
  readonly enabled: boolean;
  /** True when a stored per-effect `enabled` decided `enabled`. */
  readonly enabledOverridden: boolean;
}

export interface EffectiveAnimationControls {
  /** Master result: false whenever reduceMotion is on. */
  readonly enabled: boolean;
  readonly effects: Readonly<Record<AnimationEffectId, ResolvedEffectControl>>;
}

/** Fixed native presentation speed passed to internal timing helpers. */
export const NATIVE_ANIMATION_SPEED = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates persisted per-effect overrides read from settings storage or a
 * backup. Unknown ids/fields are dropped, non-boolean enabled values are
 * ignored and absent entries stay absent so the legacy coarse flag still
 * governs them. Legacy `speed` keys from earlier builds are dropped because
 * motion always runs at native timing. The returned object is fresh and safe
 * to assign to reactive settings.
 */
export function normalizeAnimationEffects(raw: unknown): AnimationEffectSettings {
  if (!isRecord(raw)) {
    return {};
  }
  const normalized: AnimationEffectSettings = {};
  ANIMATION_EFFECT_IDS.forEach((id) => {
    if (!Object.prototype.hasOwnProperty.call(raw, id)) {
      return;
    }
    const entry = raw[id];
    if (!isRecord(entry)) {
      return;
    }
    if (typeof entry.enabled === 'boolean') {
      normalized[id] = { enabled: entry.enabled };
    }
  });
  return normalized;
}

/**
 * Applies the master switch and legacy-fallback rules to produce concrete
 * per-effect capabilities. Pure: `prefs` is never mutated, so turning
 * reduceMotion off restores every stored choice.
 */
export function resolveAnimationControls(
  prefs: AnimationControlPreferences,
): EffectiveAnimationControls {
  const masterEnabled = prefs.reduceMotion !== true;
  const overrides: AnimationEffectSettings = isRecord(prefs.animationEffects)
    ? prefs.animationEffects : {};
  const effects = {} as Record<AnimationEffectId, ResolvedEffectControl>;

  ANIMATION_EFFECTS.forEach((definition) => {
    const entry = overrides[definition.id];
    const override: AnimationEffectOverride = isRecord(entry) ? entry : {};
    const enabledOverride = typeof override.enabled === 'boolean' ? override.enabled : null;
    const legacyEnabled = definition.legacyFlag === null
      ? true
      : prefs[definition.legacyFlag] !== false;
    const enabled = masterEnabled && (enabledOverride ?? legacyEnabled);
    effects[definition.id] = Object.freeze({
      id: definition.id,
      enabled,
      enabledOverridden: enabledOverride !== null,
    });
  });

  return Object.freeze({
    enabled: masterEnabled,
    effects: Object.freeze(effects),
  });
}

/**
 * Wall duration for an authored/native duration under one resolved effect.
 * Returns 0 when the effect is off (skip to the end pose), otherwise the
 * native duration unchanged (all motion runs at native 100% timing).
 */
export function effectiveEffectDurationMs(
  nativeMs: number,
  controls: EffectiveAnimationControls,
  id: AnimationEffectId,
): number {
  const effect = controls.effects[id];
  if (!effect.enabled || !Number.isFinite(nativeMs) || !(nativeMs > 0)) {
    return 0;
  }
  return nativeMs;
}

/**
 * Per-character typewriter interval: the Text speed reading setting multiplies
 * native typewriter timing (native 42 ms at Text speed 100). Returns 0 when
 * the typewriter effect is disabled, which callers treat as an instant
 * full-line render.
 */
export function effectiveTypewriterIntervalMs(
  nativeIntervalMs: number,
  textSpeedPercent: number,
  controls: EffectiveAnimationControls,
): number {
  const effect = controls.effects.typewriter;
  if (!effect.enabled || !(textSpeedPercent > 0) || !Number.isFinite(textSpeedPercent)
    || !(nativeIntervalMs > 0)) {
    return 0;
  }
  return nativeIntervalMs * (100 / textSpeedPercent);
}

export interface AnimationCssVariables {
  '--reader-animation-scale': string;
  '--reader-portrait-duration': string;
  '--reader-portrait-focus-delay': string;
  '--reader-portrait-move-duration': string;
  '--reader-textbox-duration': string;
}

/**
 * Drop-in replacement for the motion variables `applyAppearance()` used to
 * write. With default settings or legacy flags only, every value matches the
 * native-timing output (scale 1); per-effect portrait/textbox overrides drive
 * their own variables independently. Disabled effects collapse to 0ms.
 */
export function animationCssVariables(
  prefs: AnimationControlPreferences,
): AnimationCssVariables {
  const controls = resolveAnimationControls(prefs);
  const { portraits, textbox } = controls.effects;
  return {
    '--reader-animation-scale': controls.enabled ? '1' : '0',
    '--reader-portrait-duration': portraits.enabled ? '266.667ms' : '0ms',
    '--reader-portrait-focus-delay': portraits.enabled ? '233.333ms' : '0ms',
    '--reader-portrait-move-duration': portraits.enabled ? '233.333ms' : '0ms',
    '--reader-textbox-duration': textbox.enabled ? '333.333ms' : '0ms',
  };
}
