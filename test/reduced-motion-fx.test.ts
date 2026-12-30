import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  NIUQU_BW_HEAT_SCALE_PX, NIUQU_BW_HEAT_ENCODED_SCALE_PX, niuqubwAlphaAt, niuqubwQuadScaleAt,
} from '../src/story/cgEffects';

import {
  ANIMATION_EFFECTS,
  ANIMATION_EFFECT_IDS,
} from '../src/story/animationControls';
import {
  DEFAULT_SETTINGS, normalizeSettings, resolveAnimationControls, resolveMotion,
} from '../src/story/settings';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dirty = read('../src/components/viewer/CgEffectsLayer.vue');
const comm = read('../src/components/media/CommBoxArt.vue');
const commonFx = read('../src/components/viewer/CommonEffectsLayer.vue');
const nativeFx = read('../src/components/viewer/NativeCommonFxOverlay.vue');
const globalFx = read('../src/components/viewer/GlobalVisualEffectOverlay.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const teller = read('../src/components/viewer/StoryTeller.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const settingsSource = read('../src/story/settings.ts');
const globalFxRules = read('../src/story/globalVisualEffects.ts');

const allEffects = {
  reduceMotion: false,
  animateTextbox: true,
  animatePortraits: true,
  ambientEffects: true,
};

describe('"Disable animations" is the master presentation switch', () => {
  it('turns off every effect while reduceMotion is on, then restores stored choices', () => {
    const stored = Object.freeze({
      ...allEffects,
      animateTextbox: true,
      animatePortraits: false,
      ambientEffects: true,
      animationEffects: Object.freeze({
        typewriter: Object.freeze({ enabled: true }),
        'camera-shake': Object.freeze({ enabled: false }),
        credits: Object.freeze({ enabled: false }),
      }) as Parameters<typeof resolveAnimationControls>[0]['animationEffects'],
    });
    const disabled = resolveAnimationControls({ ...stored, reduceMotion: true });
    expect(disabled.enabled).toBe(false);
    ANIMATION_EFFECT_IDS.forEach((id) => {
      expect(disabled.effects[id].enabled).toBe(false);
    });
    // The resolver is pure: the persisted per-effect choices are untouched.
    expect(stored.animatePortraits).toBe(false);
    expect(stored.animationEffects?.typewriter).toEqual({ enabled: true });
    const restored = resolveAnimationControls({ ...stored, reduceMotion: false });
    expect(restored.enabled).toBe(true);
    expect(restored.effects.textbox.enabled).toBe(true);
    expect(restored.effects.portraits.enabled).toBe(false);
    expect(restored.effects.typewriter.enabled).toBe(true);
    expect(restored.effects['camera-shake'].enabled).toBe(false);
    expect(restored.effects['ambient-particles'].enabled).toBe(true);
  });

  it('keeps the legacy resolveMotion helper compatible for old callers', () => {
    expect(resolveMotion({
      reduceMotion: true,
      animationSpeed: 100,
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
    })).toEqual({
      enabled: false,
      animationSpeed: 0,
      textbox: false,
      portraits: false,
      ambient: false,
    });
    expect(resolveMotion({
      reduceMotion: false,
      animationSpeed: 100,
      animateTextbox: false,
      animatePortraits: true,
      ambientEffects: false,
    })).toEqual({
      enabled: true,
      animationSpeed: 100,
      textbox: false,
      portraits: true,
      ambient: false,
    });
    expect(resolveMotion({
      ...allEffects, animationSpeed: 200,
    })).toMatchObject({ enabled: true, animationSpeed: 200 });
  });

  it('has no persisted animation-speed config and applies native CSS variables', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      reduceMotion: false,
      animationEffects: {},
    });
    expect('animationSpeed' in DEFAULT_SETTINGS).toBe(false);
    const normalized = normalizeSettings({
      reduceMotion: true,
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      animationSpeed: 75,
      animationEffects: { portraits: { enabled: false, speed: 50 } },
    });
    expect(normalized).toMatchObject({
      reduceMotion: true,
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      animationEffects: { portraits: { enabled: false } },
    });
    expect('animationSpeed' in normalized).toBe(false);
    // applyAppearance writes the resolved per-effect CSS variables at native
    // timing: master scale, portrait duration/focus/move, textbox duration.
    expect(settingsSource).toContain('const variables = animationCssVariables(settings);');
    expect(settingsSource).toContain('root.style.setProperty(name, variables[name]);');
    expect(settingsSource).toContain(
      'animationEffects: normalizeAnimationEffects(value.animationEffects)',
    );
    expect(settingsSource).not.toContain('settings.animationSpeed');
    expect(settingsSource).not.toContain('DEFAULT_SETTINGS.animationSpeed');
  });

  it('groups the drawer logically with simple toggles and no speed/description UI', () => {
    const start = simulator.indexOf('<n-drawer-content title="Menu"');
    const end = simulator.indexOf('</n-drawer-content>', start);
    const drawer = simulator.slice(start, end);
    const headings = [...drawer.matchAll(
      /<div class="drawer-setting drawer-appearance-heading">([^<]+)<\/div>/g,
    )].map((match) => match[1].replace(/&amp;/g, '&').trim());
    expect(headings).toEqual([
      'Reading', 'Audio', 'Display', 'Motion & effects', 'Language & data',
    ]);
    expect(headings).not.toContain('Input');

    const section = (name: string) => {
      const marker = `drawer-appearance-heading">${name.replace(/&/g, '&amp;')}</div>`;
      const from = drawer.indexOf(marker);
      expect(from).toBeGreaterThanOrEqual(0);
      const next = drawer.indexOf('drawer-appearance-heading', from + marker.length);
      return drawer.slice(from, next === -1 ? undefined : next);
    };
    const expectOrder = (text: string, labels: string[]) => {
      const positions = labels.map((label) => text.indexOf(label));
      positions.forEach((position) => expect(position).toBeGreaterThanOrEqual(0));
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    };

    expectOrder(section('Reading'), [
      'Text size', 'Line spacing', 'Reading font', 'Text speed', 'Auto delay',
      'Enable gamepad',
    ]);
    expectOrder(section('Audio'), ['Master', 'BGM', 'SFX', 'Video']);
    expect(simulator).toContain('<n-drawer-content title="Menu" :native-scrollbar="false">');
    expect(simulator).toContain('.drawer-setting:has(> input[type="range"]) > span:first-child {\n  flex: 0 0 9.5em;');
    expect(simulator).toContain('.drawer-setting input[type="range"] {\n  flex: 1 1 0;\n  width: 0;');
    expect(simulator).toContain('.drawer-setting-value {\n  flex: 0 0 3.4em;');
    expectOrder(section('Display'), [
      'Auto-zoom scenery backgrounds', 'Auto-zoom CG artwork', 'Keep CG visible',
    ]);
    const motionSection = section('Motion & effects');
    expectOrder(motionSection, [
      'Disable animations',
      'ANIMATION_EFFECTS',
      'effect.label',
    ]);
    // The master toggle has the exact plain label; no speed slider or helper
    // prose remains anywhere in the motion section.
    expect(motionSection).toContain('v-model="settings.reduceMotion"');
    expect(motionSection).toContain('<span>Disable animations</span>');
    expect(motionSection).not.toContain('Reduce motion');
    expect(motionSection).not.toContain('Animation speed');
    expect(motionSection).not.toContain('type="range"');
    expect(motionSection).not.toContain('effect.description');
    expect(motionSection).not.toContain('drawer-motion-note');
    expect(motionSection).not.toContain('drawer-effect-description');
    expect(motionSection).not.toContain('speedScaled');
    expect(motionSection).not.toContain('Speed');
    expect(motionSection).not.toContain('Videos');
    expect(motionSection).not.toContain('Credits');
    expect(drawer).not.toContain('settings.animationSpeed');
    expect(drawer).not.toContain('animationSpeed');
    // Only the 9 remaining effects are rendered as plain checkboxes.
    expect(ANIMATION_EFFECTS.map((effect) => effect.id)).toEqual([
      'textbox', 'typewriter', 'portraits', 'comm', 'comm-brackets', 'cg-fx', 'camera-shake',
      'masks', 'ambient-particles',
    ]);
    expect(ANIMATION_EFFECTS.map((effect) => effect.label)).toEqual([
      'Textbox motion', 'Text reveal', 'Portrait motion', 'Comm motion', 'Comm bracket motion',
      'CG effects', 'Camera & background motion', 'Screen masks', 'Ambient particles',
    ]);
    ANIMATION_EFFECTS.forEach((effect) => {
      expect('description' in effect).toBe(false);
      expect('speedScaled' in effect).toBe(false);
    });
    expect(motionSection).toContain('v-for="effect in ANIMATION_EFFECTS"');
    expect(motionSection).toContain('{{ effect.label }}');
    expect(motionSection).toContain('@change="onEffectToggleChange(effect.id, $event)"');
    // Each per-effect checkbox is bound to resolved state and disabled by the
    // master "Disable animations" switch, so stored choices cannot be rewritten
    // while all motion is off.
    expect(simulator).toContain(':checked="effectEnabled(effect.id)"');
    expect(simulator).toContain(':disabled="!motionState.enabled"');
    expectOrder(section('Language & data'), ['Language', 'Export data', 'Import data']);
    expect(drawer.slice(drawer.indexOf('>Reading</div>'), drawer.indexOf('>Audio</div>')))
      .toContain('v-model="settings.enableGamepad"');

    expect(simulator).toContain(
      "import {\n  loadSettings, resolveAnimationControls, resolveMotion, settings,\n} from '../../story/settings';",
    );
    expect(simulator).toContain(
      "import { ANIMATION_EFFECTS, type AnimationEffectId } from '../../story/animationControls';",
    );
    expect(simulator).toContain('const motionState = computed(() => resolveMotion(settings));');
    expect(simulator).toContain('const effectControls = computed(() => resolveAnimationControls(settings).effects);');
    expect(simulator).toContain('v-model="settings.reduceMotion"');
    expect(simulator).toContain('function updateEffectOverride(id: AnimationEffectId, enabled: boolean) {');
    expect(simulator).toContain('settings.animationEffects = {');
    expect(simulator).toContain('settings.animationEffects = {};');
    // Per-effect toggles never write directly to raw persisted legacy flags.
    expect(simulator).not.toContain('v-model="settings.animateTextbox"');
    expect(simulator).not.toContain('v-model="settings.animatePortraits"');
    expect(simulator).not.toContain('v-model="settings.ambientEffects"');
    expect(simulator).not.toContain('settings.animationSpeed');
    // All remaining speed/description helpers from the earlier draft are gone.
    [
      'effectSpeedValue', 'effectSpeedLabel', 'onEffectSpeedInput',
      'clearEffectSpeed', 'effectHasSpeedOverride', 'setEffectSpeed',
    ].forEach((removed) => expect(simulator).not.toContain(removed));
    expect(simulator).toContain('drawer-master-motion');
    // All existing bindings/controls remain present.
    [
      'textSize', 'uiSize', 'controlSize', 'textboxSize', 'lineSpacing', 'readingFont', 'textSpeed',
      'autoDelay', 'volumePercent',
      'bgmVolumePercent', 'sfxVolumePercent', 'pvVolumePercent',
      'zoomBackgrounds', 'zoomCgs', 'cgVisible', 'reduceMotion',
      'ANIMATION_EFFECTS', 'effectEnabled', 'onEffectToggleChange',
      'enableGamepad', 'language', 'resetAppearance',
    ].forEach((key) => {
      expect(simulator).toContain(key);
    });
    // resetAppearance clears every stored per-effect choice back to {}.
    const resetSource = simulator.slice(
      simulator.indexOf('function resetAppearance()'),
      simulator.indexOf('/**', simulator.indexOf('function resetAppearance()')),
    );
    expect(resetSource).toContain('settings.animationEffects = {};');
    expect(resetSource).not.toContain('animationSpeed');
  });

  it('interrupts in-flight background, prologue and node motion when motion turns off', () => {
    expect(teller).toContain('backgroundMoveTargetRect = backgroundMoveTarget(move);');
    expect(teller).toContain('function finishBackgroundMove()');
    expect(teller).toMatch(
      /watch\(\(\) => settings\.reduceMotion, \(reduced\) => \{\s+if \(!reduced\) return;\s+finishBackgroundMove\(\);\s+\/\/ Release an in-flight node veil/,
    );
    expect(teller).toContain('clearNodeTransitionTimer();');
    expect(teller).toContain('const nodeTransitionDurationMs = computed(() => {');
    expect(teller).toMatch(/:style="\{ transitionDuration: `\$\{nodeTransitionDurationMs\}ms` \}"/);
    expect(scene).toContain('function stopActivePrologueMotion()');
    expect(scene).toMatch(
      /watch\(\(\) => props\.reduceMotion, \(reduced\) => \{\s+if \(reduced\) \{\s+stopActivePrologueMotion\(\);/,
    );
    expect(scene).toContain('const control = clipControl(request.name);');
    expect(scene).toContain('if (!dialog || !textboxEnabled.value) {');
    expect(scene).toContain('return textboxEnabled.value && !props.history && !skimReading.value;');
  });
});

describe('disabled animation removes animated CG and comm overlays instead of freezing them', () => {
  it('CgEffectsLayer hides scratch/spark/pan entirely and keeps only the static frame matte', () => {
    expect(dirty).toContain('const motionEnabled = computed(() => props.enabled && !props.reduceMotion');
    expect(dirty).toContain('const scratchVisible = computed(() => motionEnabled.value && props.scratch);');
    expect(dirty).toContain('const sparkVisible = computed(() => motionEnabled.value && props.spark);');
    expect(dirty).toContain('const panVisible = computed(() => motionEnabled.value && props.pan');
    // The static grunge matte is not motion: it stays for cg-fx off too.
    expect(dirty).toContain('const frameVisible = computed(() => props.frame);');
    expect(dirty).not.toContain('staticMode');
    expect(dirty).not.toContain('SPARK_STATIC_AGE_SECONDS');
    expect(dirty).not.toContain('seededRandom');
    // Hidden scratch/spark canvases are cleared and their timers stopped.
    expect(dirty).toMatch(
      /function startScratch\(\): void \{\s+stopScratchTimer\(\);\s+if \(!scratchVisible\.value\) \{\s+lastScratchFrame = null;\s+clearCanvas\(scratchCanvas\.value\);\s+return;/,
    );
    expect(dirty).toMatch(
      /function startSpark\(\): void \{\s+stopSparkTimer\(\);\s+if \(!sparkVisible\.value\) \{\s+clearCanvas\(sparkCanvas\.value\);\s+return;/,
    );
    expect(dirty).toMatch(
      /function animateSpark\(now: number\): void \{\s+if \(!sparkVisible\.value\) \{\s+sparkFrameRequest = 0;\s+return;/,
    );
    expect(dirty).toContain('if (!panVisible.value) {\n    stopPan();');
    // Visibility watchers stop/restart each layer cleanly.
    expect(dirty).toContain('[scratchVisible, activeSpeed]');
    expect(dirty).toMatch(/\[\s+sparkVisible,\s+activeSpeed,/);
    expect(dirty).toContain('[panVisible, () => props.panKey]');
    expect(scene).toContain(':enabled="cgFxEnabled"');
    expect(scene).not.toContain('cgFxSpeed');
    // The native grunge matte stays a static frame, never animated noise.
    expect(dirty).toContain('<canvas v-show="frameVisible" ref="frameCanvas"');
    expect(dirty).toContain('<canvas v-show="scratchVisible" ref="scratchCanvas"');
    expect(dirty).toContain('<canvas v-show="sparkVisible" ref="sparkCanvas"');
    expect(dirty).toContain('const particles = sparkParticlesAt(ageSeconds, props.seed);');
  });

  it('CommBoxArt freezes scan/glitch motion but keeps the static WebGL tint layers', () => {
    expect(comm).toContain("return settings.reduceMotion === true || (typeof window !== 'undefined'");
    expect(comm).toContain('const motionReduced = computed(() => prefersReducedMotion()\n  || !commEffect.value.enabled);');
    expect(comm).toContain('const shaderVisible = computed(() => webglReady.value);');
    expect(comm).toContain('vec4 scan = texture2D(u_scanTex, scanCoord) * u_vertexColor * u_scanMix;');
    expect(comm).toContain('float lineAmt = clamp(texture2D(u_lineTex, lineUV).r - 0.1, 0.0, 1.0);');
    expect(comm).toContain('gl.uniform1f(uniforms.u_scanMix, reduced ? 0 : 1);');
    expect(comm).toContain('const tint = reduced\n    ? commTintTarget(Boolean(props.dimmed))\n    : commTintAt(now);');
    expect(comm).toContain('<canvas v-show="shaderVisible" ref="canvasRef"');
    expect(comm).toContain('<img v-if="!shaderVisible" class="comm-portrait"');
    expect(comm).toContain('<div v-if="!webglReady && !motionReduced" class="comm-scanlines-fallback"');
    expect(comm).toContain("'comm-reduced-motion': motionReduced,");
    expect(comm).toContain('.comm-reduced-motion .comm-scanlines-fallback {\n  display: none;\n  animation: none;\n}');
    expect(comm).toContain('.comm-tip-motion-off .comm-tip {\n  animation: none;\n}');
    // Glitch bursts are never sampled or drawn while disabled.
    expect(comm).toMatch(
      /function triggerGlitch\(\) \{\s+if \(disposed \|\| motionReduced\.value\) \{\s+glitchBurst = null;\s+return;/,
    );
    expect(comm).toContain('if (!state) {\n    return;\n  }');
    // Shader time is the global Unity-style clock: no per-mount reset and no
    // speed scaling; disabling/re-enabling motion resumes the same phase.
    expect(comm).toContain('let reducedFrameTime: number | null = null;');
    expect(comm).toContain('reducedFrameTime = now;');
    expect(comm).not.toContain('lastScanNow');
    expect(comm).not.toContain('scanPosition');
    expect(comm).not.toContain('scanSpeedScale');
    expect(comm).not.toContain('commEffect.value.speed');
    expect(comm).not.toContain('settings.reduceMotion ? 0 :');
    expect(comm).toContain('const commEffect = computed(() => resolveAnimationControls(settings).effects.comm);');
    expect(comm).toContain("'--comm-move-duration':");
    expect(comm).not.toContain('var(--reader-portrait-move-duration');
    // Stopping cancels rAF and discards a stale burst; reduced motion draws a
    // single static tinted frame; resuming restarts the animation loop.
    expect(comm).toMatch(
      /function stopShaderMotion\(\) \{\s+if \(raf\) \{\s+cancelAnimationFrame\(raf\);\s+raf = 0;\s+\}\s+glitchBurst = null;\s+\}/,
    );
    expect(comm).toMatch(
      /function resumeShaderMotion\(\) \{\s+stopShaderMotion\(\);\s+if \(disposed \|\| !glTexture\) \{\s+return;\s+\}\s+if \(motionReduced\.value\) \{\s+drawFrame\(performance\.now\(\)\);\s+return;\s+\}\s+raf = requestAnimationFrame\(frame\);\s+\}/,
    );
    expect(comm).toMatch(
      /watch\(motionReduced, \(reduced\) => \{\s+if \(reduced\) \{\s+stopShaderMotion\(\);\s+if \(glTexture && webglReady\.value\) \{\s+drawFrame\(performance\.now\(\)\);\s+\}\s+\} else if \(glTexture\) \{\s+resumeShaderMotion\(\);\s+\}\s+\}\);/,
    );
    expect(comm).toContain('loadTexture(state);\n  loadLineTexture(state);\n  loadScanTexture(state);\n  resumeShaderMotion();\n  triggerGlitch();');
  });

  it('draws no ambient, snow/particle or white-flash overlay while disabled', () => {
    expect(commonFx).toContain('if (props.codes.length > 0 && props.ambientEffects !== false\n    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0) {');
    expect(commonFx).toContain('context.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);');
    expect(commonFx).toContain('v-show="ambientEffects !== false && !reduceMotion && (animationSpeed ?? 100) > 0"');
    expect(commonFx).toContain('heatVisible.value = props.codes.includes(\'AVG_niuqubw\') && props.ambientEffects !== false\n    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0;');
    expect(commonFx).toContain('AVG_niuqubw: 3600,');
    expect(commonFx).toContain('Math.round(3600 * (100 / speed))');
    expect(commonFx).toContain('const HEAT_QUADS = [');
    expect(commonFx).toContain('delay: 0.6, rotStart: 203, rotDelta: -118,');
    expect(commonFx).toContain('@keyframes common-heat-quad {');
    expect(commonFx).toContain('image.src = \'/common-fx/jzs_shui_bw02.png\';');
    expect(commonFx).toContain('bytes[i] = Math.round(127.5 + 127.5 * (bytes[i] / 255) * alpha);');
    expect(commonFx).toContain(':id="`common-heat-distort-');
    expect(commonFx).toContain(':scale="heatQuadScales[quad.id]"');
    expect(commonFx).toContain('niuqubwQuadScaleAt(t, quad.delay, vw)');
    expect(commonFx).toContain('heatAxisValues');
    expect(commonFx).toContain(':href="heatNoiseUri" :xlink:href="heatNoiseUri"');
    expect(commonFx).toContain('common-fx/dapai_kpsctx_rj.png');
    expect(commonFx).toContain('heatUsesBackdropSvg');
    expect(commonFx).toContain('class="common-heat-haze-image"');
    expect(commonFx).toContain('result="heatZeroNoise"');
    expect(NIUQU_BW_HEAT_SCALE_PX).toBe(18.624);
    expect(NIUQU_BW_HEAT_ENCODED_SCALE_PX).toBe(37.248);
    expect(niuqubwAlphaAt(-0.1)).toBe(0);
    expect(niuqubwAlphaAt(0)).toBe(0);
    expect(niuqubwAlphaAt(3 * 0.1382)).toBeCloseTo(1, 8);
    expect(niuqubwAlphaAt(1.5)).toBeCloseTo((3 - 1.5) / (3 - 3 * 0.1382), 8);
    expect(niuqubwAlphaAt(3)).toBe(0);
    // Independent per-quad envelopes: quad0 peaks at 0.4146 s, quad1 at 1.0146 s.
    expect(niuqubwQuadScaleAt(3 * 0.1382, 0, 640)).toBeCloseTo(37.248, 8);
    expect(niuqubwQuadScaleAt(3 * 0.1382, 0.6, 640)).toBe(0);
    expect(niuqubwQuadScaleAt(0.6 + 3 * 0.1382, 0.6, 640)).toBeCloseTo(37.248, 8);
    expect(niuqubwQuadScaleAt(1.5, 0.6, 1280)).toBeCloseTo(74.496 * niuqubwAlphaAt(0.9), 8);
    expect(commonFx).not.toContain('feTurbulence');
    expect(commonFx).not.toContain('heatDisplacementScale');
    expect(commonFx).toContain('rotate(calc(var(--heat-rot-start) + var(--heat-rot-delta))) scale(1);');
    expect(nativeFx).toContain('const enabled = computed(() => props.ambientEffects !== false\n  && props.reduceMotion !== true && (props.animationSpeed ?? 100) > 0);');
    expect(nativeFx).toContain('if (!enabled.value) {\n    resetState();');
    expect(nativeFx).toContain('if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);');
    expect(globalFxRules).toContain('if (options.reduceMotion || options.enabled === false) {\n    return 0;\n  }');
    expect(globalFx).toContain('() => [props.resetKey, props.reduceMotion],\n  () => clearVisual(),');
    expect(globalFx).toContain('if (wallMs <= 0) {\n    clearVisual();\n    return;\n  }');
    expect(globalFx).toContain('const control = commandControl(command);');
    expect(globalFx).toContain('enabled: control.enabled,');
  });
});
