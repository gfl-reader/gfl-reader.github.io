import { describe, expect, it } from 'vitest';

import {
  ANIMATION_EFFECTS,
  ANIMATION_EFFECT_BY_ID,
  ANIMATION_EFFECT_IDS,
  DEFAULT_ANIMATION_EFFECT_SETTINGS,
  NATIVE_ANIMATION_SPEED,
  animationCssVariables,
  effectiveEffectDurationMs,
  effectiveTypewriterIntervalMs,
  normalizeAnimationEffects,
  resolveAnimationControls,
  type AnimationControlPreferences,
  type AnimationEffectId,
  type AnimationEffectSettings,
} from '../src/story/animationControls';
import {
  DEFAULT_SETTINGS, normalizeSettings, resolveMotion, type MotionPreferences,
} from '../src/story/settings';

const legacy: AnimationControlPreferences = {
  reduceMotion: false,
  animateTextbox: true,
  animatePortraits: true,
  ambientEffects: true,
};

type AnimationEffectPreferences = Pick<AnimationControlPreferences, 'animationEffects'>;

const disabled = (id: AnimationEffectId): AnimationEffectPreferences => ({
  animationEffects: { [id]: { enabled: false } },
});

function legacyCss(prefs: {
  reduceMotion: boolean;
  animateTextbox: boolean;
  animatePortraits: boolean;
}) {
  const enabled = !prefs.reduceMotion;
  return {
    '--reader-animation-scale': enabled ? '1' : '0',
    '--reader-portrait-duration': enabled && prefs.animatePortraits ? '266.667ms' : '0ms',
    '--reader-portrait-focus-delay': enabled && prefs.animatePortraits ? '233.333ms' : '0ms',
    '--reader-portrait-move-duration': enabled && prefs.animatePortraits ? '233.333ms' : '0ms',
    '--reader-textbox-duration': enabled && prefs.animateTextbox ? '333.333ms' : '0ms',
  };
}

describe('per-effect animation registry', () => {
  it('lists the nine simple motion toggles once with plain labels', () => {
    expect(new Set(ANIMATION_EFFECT_IDS).size).toBe(ANIMATION_EFFECT_IDS.length);
    expect(ANIMATION_EFFECTS.map((effect) => effect.id)).toEqual([...ANIMATION_EFFECT_IDS]);
    expect(ANIMATION_EFFECT_IDS).toEqual([
      'textbox',
      'typewriter',
      'portraits',
      'comm',
      'comm-brackets',
      'cg-fx',
      'camera-shake',
      'masks',
      'ambient-particles',
    ]);
    expect(ANIMATION_EFFECTS.map((effect) => effect.label)).toEqual([
      'Textbox motion',
      'Text reveal',
      'Portrait motion',
      'Comm motion',
      'Comm bracket motion',
      'CG effects',
      'Camera & background motion',
      'Screen masks',
      'Ambient particles',
    ]);
    ANIMATION_EFFECTS.forEach((effect) => {
      expect(ANIMATION_EFFECT_BY_ID[effect.id]).toBe(effect);
      expect(effect.label.length).toBeGreaterThan(0);
      // No helper descriptions or speed metadata are exposed to the UI.
      expect('description' in effect).toBe(false);
      expect('speedScaled' in effect).toBe(false);
    });
    expect(DEFAULT_ANIMATION_EFFECT_SETTINGS).toEqual({});
    // Video/PV and credits rolls are no longer user-configurable effects.
    expect(ANIMATION_EFFECT_IDS as readonly string[]).not.toContain('video');
    expect(ANIMATION_EFFECT_IDS as readonly string[]).not.toContain('credits');
    expect(NATIVE_ANIMATION_SPEED).toBe(100);
  });

  it('maps legacy coarse flags only to the categories they already governed', () => {
    expect(ANIMATION_EFFECTS.filter((effect) => effect.legacyFlag !== null).map((effect) => (
      [effect.id, effect.legacyFlag]
    ))).toEqual([
      ['textbox', 'animateTextbox'],
      ['portraits', 'animatePortraits'],
      ['ambient-particles', 'ambientEffects'],
    ]);
  });
});

describe('legacy behavior compatibility', () => {
  it('resolves default settings to every effect enabled with no overrides', () => {
    const controls = resolveAnimationControls(DEFAULT_SETTINGS);
    expect(controls.enabled).toBe(true);
    expect('animationSpeed' in controls).toBe(false);
    expect(Object.keys(controls.effects).sort()).toEqual([...ANIMATION_EFFECT_IDS].sort());
    ANIMATION_EFFECT_IDS.forEach((id) => {
      const effect = controls.effects[id];
      expect(effect.id).toBe(id);
      expect(effect.enabled).toBe(true);
      expect(effect.enabledOverridden).toBe(false);
      expect('speed' in effect).toBe(false);
      expect('durationScale' in effect).toBe(false);
    });
  });

  it('matches the old resolveMotion result for every legacy flag combination at native timing', () => {
    const booleans = [false, true];
    booleans.forEach((reduceMotion) => {
      booleans.forEach((animateTextbox) => {
        booleans.forEach((animatePortraits) => {
          booleans.forEach((ambientEffects) => {
            const prefs: MotionPreferences = {
              reduceMotion, animationSpeed: 100, animateTextbox, animatePortraits, ambientEffects,
            };
            const oldMotion = resolveMotion(prefs);
            const controls = resolveAnimationControls({
              reduceMotion, animateTextbox, animatePortraits, ambientEffects,
            });
            expect({
              enabled: controls.enabled,
              textbox: controls.effects.textbox.enabled,
              portraits: controls.effects.portraits.enabled,
              ambient: controls.effects['ambient-particles'].enabled,
            }).toEqual({
              enabled: oldMotion.enabled,
              textbox: oldMotion.textbox,
              portraits: oldMotion.portraits,
              ambient: oldMotion.ambient,
            });
          });
        });
      });
    });
  });

  it('drops legacy animation speed values: motion runs at native timing unless disabled', () => {
    [0, 25, 50, 200, 300, -10, Number.NaN].forEach((animationSpeed) => {
      const raw = {
        reduceMotion: false,
        animateTextbox: true,
        animatePortraits: true,
        ambientEffects: true,
        animationSpeed,
      };
      const controls = resolveAnimationControls(raw);
      expect(controls.enabled).toBe(true);
      ANIMATION_EFFECT_IDS.forEach((id) => {
        expect(controls.effects[id].enabled).toBe(true);
      });
      const normalized = normalizeSettings(raw);
      expect('animationSpeed' in normalized).toBe(false);
      expect(normalized.animationEffects).toEqual({});
    });
    // The legacy resolveMotion helper still evaluates an explicitly passed speed.
    expect(resolveMotion({ ...legacy, animationSpeed: 0 }).enabled).toBe(false);
    expect(resolveMotion({ ...legacy, animationSpeed: 200 })).toMatchObject({
      enabled: true, animationSpeed: 200,
    });
  });

  it('keeps effects independent when their legacy category is switched off', () => {
    const textboxOff = resolveAnimationControls({ ...legacy, animateTextbox: false });
    expect(textboxOff.effects.textbox.enabled).toBe(false);
    ANIMATION_EFFECT_IDS.filter((id) => id !== 'textbox').forEach((id) => {
      expect(textboxOff.effects[id].enabled).toBe(true);
    });

    const portraitsOff = resolveAnimationControls({ ...legacy, animatePortraits: false });
    expect(portraitsOff.effects.portraits.enabled).toBe(false);
    ANIMATION_EFFECT_IDS.filter((id) => id !== 'portraits').forEach((id) => {
      expect(portraitsOff.effects[id].enabled).toBe(true);
    });

    const ambientOff = resolveAnimationControls({ ...legacy, ambientEffects: false });
    expect(ambientOff.effects['ambient-particles'].enabled).toBe(false);
    ANIMATION_EFFECT_IDS.filter((id) => id !== 'ambient-particles').forEach((id) => {
      expect(ambientOff.effects[id].enabled).toBe(true);
    });
  });

  it('treats missing or null per-effect settings as legacy behavior', () => {
    const withoutMap = resolveAnimationControls({ ...legacy, animatePortraits: false });
    expect(resolveAnimationControls({ ...legacy, animatePortraits: false, animationEffects: null }))
      .toEqual(withoutMap);
    expect(resolveAnimationControls({
      ...legacy, animatePortraits: false, animationEffects: undefined,
    })).toEqual(withoutMap);
    expect(resolveAnimationControls({
      ...legacy, animatePortraits: false, animationEffects: {},
    })).toEqual(withoutMap);
  });

  it('lets explicit per-effect toggles override the legacy flag in both directions', () => {
    const forcedOn = resolveAnimationControls({
      ...legacy,
      animatePortraits: false,
      animateTextbox: false,
      ambientEffects: false,
      animationEffects: {
        portraits: { enabled: true },
        textbox: { enabled: true },
        'ambient-particles': { enabled: true },
      },
    });
    ['portraits', 'textbox', 'ambient-particles'].forEach((id) => {
      const effect = forcedOn.effects[id as AnimationEffectId];
      expect(effect.enabled).toBe(true);
      expect(effect.enabledOverridden).toBe(true);
    });

    const forcedOff = resolveAnimationControls({
      ...legacy,
      animationEffects: {
        portraits: { enabled: false },
        textbox: { enabled: false },
        'ambient-particles': { enabled: false },
      },
    });
    expect(forcedOff.effects.portraits.enabled).toBe(false);
    expect(forcedOff.effects.textbox.enabled).toBe(false);
    expect(forcedOff.effects['ambient-particles'].enabled).toBe(false);
    expect(forcedOff.effects.portraits.enabledOverridden).toBe(true);
  });
});

describe('master "Disable animations" switch', () => {
  it('turns every effect off while reduceMotion is on, then restores stored choices', () => {
    const prefs = Object.freeze({
      ...legacy,
      animatePortraits: false,
      animationEffects: Object.freeze({
        'camera-shake': Object.freeze({ enabled: true }),
        typewriter: Object.freeze({ enabled: false }),
        textbox: Object.freeze({ enabled: true }),
      }) as AnimationEffectSettings,
    });
    const reduced = resolveAnimationControls({ ...prefs, reduceMotion: true });
    expect(reduced.enabled).toBe(false);
    ANIMATION_EFFECT_IDS.forEach((id) => {
      const effect = reduced.effects[id];
      expect(effect.enabled).toBe(false);
    });
    // The resolver is pure and never erases the persisted choices.
    expect(prefs.reduceMotion).toBe(false);
    expect(prefs.animationEffects.typewriter).toEqual({ enabled: false });

    const restored = resolveAnimationControls(prefs);
    expect(restored.enabled).toBe(true);
    expect(restored.effects.portraits.enabled).toBe(false);
    expect(restored.effects.textbox.enabled).toBe(true);
    expect(restored.effects['camera-shake']).toMatchObject({
      enabled: true, enabledOverridden: true,
    });
    expect(restored.effects.typewriter.enabled).toBe(false);
  });

  it('never lets a per-effect override bypass the disabled-animations master', () => {
    const controls = resolveAnimationControls({
      ...legacy,
      reduceMotion: true,
      animationEffects: Object.fromEntries(
        ANIMATION_EFFECT_IDS.map((id) => [id, { enabled: true }]),
      ),
    });
    ANIMATION_EFFECT_IDS.forEach((id) => {
      expect(controls.effects[id].enabled).toBe(false);
    });
  });
});

describe('individual effect toggles', () => {
  it('can disable any single effect without touching the others', () => {
    ANIMATION_EFFECT_IDS.forEach((disabledId) => {
      const controls = resolveAnimationControls({ ...legacy, ...disabled(disabledId) });
      expect(controls.enabled).toBe(true);
      ANIMATION_EFFECT_IDS.forEach((id) => {
        const effect = controls.effects[id];
        if (id === disabledId) {
          expect(effect.enabled).toBe(false);
          expect(effect.enabledOverridden).toBe(true);
        } else {
          expect(effect.enabled).toBe(true);
          expect(effect.enabledOverridden).toBe(false);
        }
      });
    });
  });
});

describe('persisted per-effect override normalization', () => {
  it('returns an empty map for missing or malformed input', () => {
    [undefined, null, 'broken', 5, true, [], () => undefined].forEach((raw) => {
      expect(normalizeAnimationEffects(raw)).toEqual({});
    });
  });

  it('keeps only valid known ids and boolean enabled fields, dropping legacy speeds', () => {
    const raw = {
      textbox: { enabled: false, speed: 50, injected: 'ignored' },
      portraits: { enabled: true, speed: null },
      'camera-shake': { speed: 9999 },
      credits: { enabled: false, speed: 5 },
      video: { enabled: false },
      comm: { enabled: 'yes', speed: Number.NaN },
      masks: { speed: 25 },
      'cg-fx': { enabled: false, speed: 'fast' },
      typewriter: null,
      unknown: { enabled: false },
      animateTextbox: false,
    };
    const normalized = normalizeAnimationEffects(raw);
    expect(normalized).toEqual({
      textbox: { enabled: false },
      portraits: { enabled: true },
      'cg-fx': { enabled: false },
    });
    expect(Object.keys(normalized).sort()).toEqual(['cg-fx', 'portraits', 'textbox']);
  });

  it('is idempotent, non-mutating and survives a backup JSON round trip', () => {
    const raw = Object.freeze({
      portraits: Object.freeze({ enabled: false, speed: 60 }),
      credits: Object.freeze({ enabled: true }),
      ignored: Object.freeze({ enabled: false }),
    });
    const normalized = normalizeAnimationEffects(raw);
    expect(normalized).toEqual({ portraits: { enabled: false } });
    expect(raw.portraits).toEqual({ enabled: false, speed: 60 });
    expect(raw.ignored).toEqual({ enabled: false });
    const roundTripped = normalizeAnimationEffects(JSON.parse(JSON.stringify(normalized)));
    expect(roundTripped).toEqual(normalized);
    expect(normalizeAnimationEffects(normalized)).toEqual(normalized);
  });

  it('keeps an old backup without per-effect data on the legacy flags', () => {
    const oldBackupSettings = {
      reduceMotion: false,
      animationSpeed: 100,
      animateTextbox: false,
      animatePortraits: true,
      ambientEffects: false,
    };
    const rawAnimationEffects = (
      oldBackupSettings as { animationEffects?: unknown }
    ).animationEffects;
    const controls = resolveAnimationControls({
      ...oldBackupSettings,
      animationEffects: normalizeAnimationEffects(rawAnimationEffects),
    });
    expect(controls.effects.textbox.enabled).toBe(false);
    expect(controls.effects['ambient-particles'].enabled).toBe(false);
    expect(controls.effects.portraits.enabled).toBe(true);
    ['typewriter', 'comm', 'cg-fx', 'camera-shake', 'masks'].forEach(
      (id) => expect(controls.effects[id as AnimationEffectId].enabled).toBe(true),
    );
  });
});

describe('consumer helpers', () => {
  it('leaves enabled durations at native timing and snaps to zero when an effect is off', () => {
    const controls = resolveAnimationControls(legacy);
    expect(effectiveEffectDurationMs(2000, controls, 'camera-shake')).toBe(2000);
    expect(effectiveEffectDurationMs(2000, controls, 'masks')).toBe(2000);
    const cameraOff = resolveAnimationControls({
      ...legacy, animationEffects: { 'camera-shake': { enabled: false } },
    });
    expect(effectiveEffectDurationMs(2000, cameraOff, 'camera-shake')).toBe(0);
    expect(effectiveEffectDurationMs(0, controls, 'camera-shake')).toBe(0);
    expect(effectiveEffectDurationMs(-5, controls, 'camera-shake')).toBe(0);
    expect(effectiveEffectDurationMs(Number.NaN, controls, 'camera-shake')).toBe(0);
  });

  it('multiplies only the reading Text speed setting into typewriter timing', () => {
    const controls = resolveAnimationControls(legacy);
    expect(effectiveTypewriterIntervalMs(42, 100, controls)).toBe(42);
    expect(effectiveTypewriterIntervalMs(42, 200, controls)).toBe(21);
    expect(effectiveTypewriterIntervalMs(42, 50, controls)).toBe(84);
    const typewriterOff = resolveAnimationControls({
      ...legacy, animationEffects: { typewriter: { enabled: false } },
    });
    expect(effectiveTypewriterIntervalMs(42, 100, typewriterOff)).toBe(0);
    expect(effectiveTypewriterIntervalMs(0, 100, controls)).toBe(0);
    expect(effectiveTypewriterIntervalMs(42, 0, controls)).toBe(0);
    expect(effectiveTypewriterIntervalMs(42, Number.NaN, controls)).toBe(0);
    const reduced = resolveAnimationControls({ ...legacy, reduceMotion: true });
    expect(effectiveTypewriterIntervalMs(42, 100, reduced)).toBe(0);
  });

  it('emits native-timing CSS variables for legacy/default prefs and ignores stored speed', () => {
    const variations = [
      legacy,
      { ...legacy, reduceMotion: true },
      { ...legacy, animateTextbox: false },
      { ...legacy, animatePortraits: false },
      { ...legacy, ambientEffects: false },
      {
        ...legacy,
        animateTextbox: false,
        animatePortraits: false,
      },
      {
        ...legacy,
        reduceMotion: true,
        animatePortraits: false,
      },
    ];
    variations.forEach((prefs) => {
      const css = animationCssVariables(prefs);
      expect(css).toEqual(legacyCss(prefs));
      expect(Object.keys(css).sort()).toEqual([
        '--reader-animation-scale',
        '--reader-portrait-duration',
        '--reader-portrait-focus-delay',
        '--reader-portrait-move-duration',
        '--reader-textbox-duration',
      ]);
    });
  });

  it('drives textbox/portrait CSS variables from their own toggles at native values', () => {
    const css = animationCssVariables({
      ...legacy,
      // Legacy speed keys are ignored: enabled toggles still decide, timing
      // stays native.
      animationEffects: {
        portraits: { enabled: false, speed: 50 },
        textbox: { speed: 50 },
        'camera-shake': { enabled: false },
      },
    } as unknown as AnimationControlPreferences);
    expect(css).toEqual({
      '--reader-animation-scale': '1',
      '--reader-portrait-duration': '0ms',
      '--reader-portrait-focus-delay': '0ms',
      '--reader-portrait-move-duration': '0ms',
      '--reader-textbox-duration': '333.333ms',
    });
  });

  it('zeroes every CSS variable while the disabled-animations master is on', () => {
    const css = animationCssVariables({
      ...legacy,
      reduceMotion: true,
      animationEffects: {
        portraits: { enabled: true },
        textbox: { enabled: true },
      },
    });
    expect(css).toEqual({
      '--reader-animation-scale': '0',
      '--reader-portrait-duration': '0ms',
      '--reader-portrait-focus-delay': '0ms',
      '--reader-portrait-move-duration': '0ms',
      '--reader-textbox-duration': '0ms',
    });
  });
});
