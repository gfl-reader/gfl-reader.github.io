import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  ANIMATION_EFFECT_IDS,
  NATIVE_ANIMATION_SPEED,
  effectiveEffectDurationMs,
  effectiveTypewriterIntervalMs,
  normalizeAnimationEffects,
  resolveAnimationControls,
  type AnimationEffectId,
} from '../src/story/animationControls';
import {
  DEFAULT_SETTINGS,
  animationCssVariables,
  normalizeSettings,
  resolveAnimationControls as settingsResolveAnimationControls,
  type ViewerSettings,
} from '../src/story/settings';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const teller = read('../src/components/viewer/StoryTeller.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const animatedText = read('../src/components/viewer/AnimatedText.vue');
const spriteImage = read('../src/components/media/SpriteImage.vue');
const commBox = read('../src/components/media/CommBoxArt.vue');
const dirty = read('../src/components/viewer/CgEffectsLayer.vue');
const globalFx = read('../src/components/viewer/GlobalVisualEffectOverlay.vue');
const credits = read('../src/components/viewer/StoryCreditsLayer.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const settingsSource = read('../src/story/settings.ts');
const animationSource = read('../src/story/animationControls.ts');

const allOn = {
  reduceMotion: false,
  animationSpeed: 100,
  animateTextbox: true,
  animatePortraits: true,
  ambientEffects: true,
  animationEffects: {},
};

function withEffects(overrides: Record<string, { enabled?: boolean }>) {
  return resolveAnimationControls({
    ...allOn,
    animationEffects: overrides as Parameters<typeof resolveAnimationControls>[0]['animationEffects'],
  });
}

describe('resolved controls propagate to the reader', () => {
  it('settings exports the resolver, has no speed config, and keeps native CSS parity', () => {
    expect(settingsResolveAnimationControls).toBe(resolveAnimationControls);
    const css = animationCssVariables(DEFAULT_SETTINGS);
    expect(css).toEqual({
      '--reader-animation-scale': '1',
      '--reader-portrait-duration': '266.667ms',
      '--reader-portrait-focus-delay': '233.333ms',
      '--reader-portrait-move-duration': '233.333ms',
      '--reader-textbox-duration': '333.333ms',
    });
    expect(settingsSource).toContain('animationCssVariables(settings)');
    expect(settingsSource).not.toContain("'--reader-animation-scale',");
    expect(settingsSource).toContain('animationEffects: normalizeAnimationEffects(value.animationEffects)');
    expect(settingsSource).toContain('animationEffects: normalizeAnimationEffects(settings.animationEffects)');
    const stored: ViewerSettings = normalizeSettings({
      ...DEFAULT_SETTINGS,
      animationEffects: { typewriter: { enabled: false, speed: 50 } },
      animationSpeed: 175,
      injected: 'ignored',
    } as unknown as Partial<ViewerSettings>);
    expect(stored.animationEffects).toEqual({ typewriter: { enabled: false } });
    expect('animationSpeed' in stored).toBe(false);
    expect('animationSpeed' in DEFAULT_SETTINGS).toBe(false);
    expect(normalizeAnimationEffects({ typewriter: { enabled: false, speed: 50 } }))
      .toEqual({ typewriter: { enabled: false } });
    expect(normalizeAnimationEffects({})).toEqual({});
    // No speed API remains in the animation-controls module.
    expect(animationSource).not.toContain('ANIMATION_SPEED_MIN');
    expect(animationSource).not.toContain('ANIMATION_SPEED_MAX');
    expect(animationSource).not.toContain('durationScale');
    expect(animationSource).not.toContain('speedScaled');
    expect(animationSource).toContain('export const NATIVE_ANIMATION_SPEED = 100;');
  });

  it('StoryTeller computes resolved toggles and feeds every child/overlay with fixed native timing', () => {
    expect(teller).toContain('const motionControls = computed(() => resolveAnimationControls(settings));');
    expect(teller).toContain('const resolvedEffects = computed(() => motionControls.value.effects);');
    expect(teller).toContain(':pop-char-animation-interval="popCharAnimationInterval"');
    expect(teller).toContain(':typewriter-enabled="typewriterEnabled"');
    expect(teller).toContain(':animate-textbox="resolvedEffects.textbox.enabled"');
    expect(teller).toContain(':effect-controls="resolvedEffects"');
    expect(teller).not.toContain('settings.animationSpeed');
    expect(teller).not.toContain(':animation-speed=');
    // Common, native and global visual overlays receive resolved ambient
    // enable state; native overlay itself is untouched (lead-owned).
    const commonIdx = teller.indexOf('<common-effects-layer');
    const nativeIdx = teller.indexOf('<native-common-fx-overlay');
    const globalIdx = teller.indexOf('<global-visual-effect-overlay');
    [commonIdx, nativeIdx, globalIdx].forEach((index) => expect(index).toBeGreaterThan(-1));
    expect(teller.slice(commonIdx, nativeIdx)).toContain(
      ":ambient-effects=\"resolvedEffects['ambient-particles'].enabled\"",
    );
    expect(teller.slice(nativeIdx, globalIdx)).toContain(
      ":ambient-effects=\"resolvedEffects['ambient-particles'].enabled\"",
    );
    expect(teller.slice(globalIdx, globalIdx + 400)).toContain(':effect-controls="resolvedEffects"');
    expect(teller).toMatch(/:style="\{ transitionDuration: `\$\{nodeTransitionDurationMs\}ms` \}"/);
    expect(teller).toContain('const nodeTransitionDurationMs = computed(() => {');
    expect(teller).toContain('return nodeTransitionActive.value ? 170 : 280;');
  });

  it('textbox reveal/hide and log panel motion use effects.textbox at native timing', () => {
    expect(scene).toContain('const textboxEnabled = computed(() => {');
    expect(scene).toContain('return props.animateTextbox !== false && props.reduceMotion !== true;');
    expect(scene).toContain('return textboxEnabled.value && !props.history && !skimReading.value;');
    expect(scene.match(/dialogAnimationDurationMs\(NATIVE_ANIMATION_SPEED\)/g)).toHaveLength(2);
    expect(scene).not.toContain('props.animationSpeed');
    expect(scene).not.toContain('animationSpeed?: number');
    expect(scene).toContain('props.effectControls?.textbox');
    expect(scene).toContain("{ duration: 1000 / 3, easing: 'linear' },");
    expect(scene).toContain('if (!dialog || !textboxEnabled.value) {');
    expect(teller).toContain('function dialogMotionEnabled() {\n  const { textbox } = resolvedEffects.value;\n  return textbox.enabled;\n}');
  });

  it('typewriter renders instantly when disabled/zero interval and uses only Text speed', () => {
    const defaults = resolveAnimationControls(DEFAULT_SETTINGS);
    expect(effectiveTypewriterIntervalMs(42, 100, defaults)).toBe(42);
    expect(effectiveTypewriterIntervalMs(42, 200, defaults)).toBe(21);
    expect(effectiveTypewriterIntervalMs(42, 50, defaults)).toBe(84);
    const disabled = withEffects({ typewriter: { enabled: false } });
    expect(effectiveTypewriterIntervalMs(42, 100, disabled)).toBe(0);
    const masterOff = resolveAnimationControls({ ...allOn, reduceMotion: true });
    expect(effectiveTypewriterIntervalMs(42, 100, masterOff)).toBe(0);
    expect(effectiveTypewriterIntervalMs(0, 100, defaults)).toBe(0);
    expect(effectiveTypewriterIntervalMs(42, 0, defaults)).toBe(0);
    expect(effectiveTypewriterIntervalMs(42, Number.NaN, defaults)).toBe(0);
    expect(teller).toContain('const popCharAnimationInterval = computed(() => (\n  effectiveTypewriterIntervalMs(42, settings.textSpeed, motionControls.value)\n));');
    expect(teller).toContain('const typewriterEnabled = computed(() => resolvedEffects.value.typewriter.enabled);');
    expect(animatedText).toContain('const instant = props.enabled === false || props.instant === true');
    expect(animatedText).toContain('instantDiv.innerHTML = props.html;');
    expect(animatedText).toContain("emit('update:animating', false);");
    expect(animatedText).toContain('if (!instant) return;');
    expect(scene).toContain(':enabled="typewriterEnabled"');
    expect(scene).toContain('if (props.typewriterEnabled !== undefined) return props.typewriterEnabled;');
  });

  it('starts pop-char only when the dialogue word is visible and shows whole lines while skimming', () => {
    expect(animatedText).toContain('start?: boolean,');
    expect(animatedText).toContain('instant?: boolean,');
    expect(animatedText).toContain('if (props.start === false) {');
    expect(animatedText).toContain('watch(() => props.start, (start) => {');
    expect(scene).toContain('dialogWordRevealDelayMs(NATIVE_ANIMATION_SPEED)');
    expect(scene).toContain('const typewriterStart = computed(() => (');
    expect(scene).toContain(':start="typewriterStart"');
    expect(scene).toContain(':instant="skimReading"');
    expect(scene).toContain('dialogWordVisible.value = true;');
  });

  it('portrait PicDelay, CSS vars, PicShake and gradients use the portraits toggle at native speed', () => {
    expect(teller).toContain('const { portraits } = resolvedEffects.value;');
    expect(teller).toContain('animatePortraits: portraits.enabled,');
    expect(teller).toContain('animationSpeed: portraits.enabled ? NATIVE_ANIMATION_SPEED : 0,');
    expect(teller).toMatch(
      /\(\) => \[resolvedEffects\.value\.portraits\.enabled, settings\.reduceMotion\]/,
    );
    expect(teller).toContain('if (portraits.enabled && !settings.reduceMotion) {');
    expect(spriteImage).toContain('resolveAnimationControls(settings).effects.portraits');
    expect(spriteImage).toContain('animatePortraits: control.enabled,');
    expect(spriteImage).toContain('animationSpeed: control.enabled ? NATIVE_ANIMATION_SPEED : 0,');
    expect(spriteImage).not.toContain('control.speed');
    expect(spriteImage).toContain('finalPortraitGradientBrightness');
    expect(spriteImage).toContain('function skipPortraitMotion(): boolean {');
    expect(spriteImage).toContain('defineExpose({ skipPortraitMotion });');
    expect(spriteImage).toContain('function finishPortraitCssTransitions(): boolean {');
    expect(spriteImage).toContain('root.getAnimations()');
    expect(spriteImage).not.toContain('sprite-skip-motion');
    // Comm entrance glitch/CSS lifecycle is never advance-skipped.
    expect(spriteImage).not.toContain('skipMotion');
    expect(spriteImage).not.toContain('commRef');
    expect(scene).toContain('function skipPortraitMotions(): boolean {');
    expect(scene).toContain('if (view?.skipPortraitMotion?.()) {');
    expect(animationSource).toContain('--reader-portrait-duration');
  });

  it('CommBoxArt lifecycle, focus/slide, scan and glitch use its own toggle and variables at native timing', () => {
    expect(commBox).toContain('const commEffect = computed(() => resolveAnimationControls(settings).effects.comm);');
    expect(commBox).toContain('const motionReduced = computed(() => prefersReducedMotion()\n  || !commEffect.value.enabled);');
    expect(commBox).toContain("resolveAnimationControls(settings).effects['comm-brackets']");
    expect(commBox).toContain('const durationScale = motionReduced.value ? 0 : 1;');
    expect(commBox).toContain("'--comm-move-duration':");
    expect(commBox).toContain("'--comm-height-duration':");
    expect(commBox).toContain("'--comm-focus-duration':");
    expect(commBox).toContain("'--comm-focus-delay':");
    expect(commBox).toMatch(
      /'--comm-fallback-scan-duration': `\$\{\(FALLBACK_SCAN_SWEEP_SECONDS \* durationScale\)\.toFixed\(3\)\}s`,/,
    );
    expect(commBox).toContain('var(--comm-move-duration, 233.333ms)');
    expect(commBox).toContain('var(--comm-focus-duration, 0.266667s)');
    expect(commBox).not.toContain('var(--reader-portrait-move-duration');
    expect(commBox).not.toContain('var(--reader-portrait-duration');
    expect(commBox).not.toContain('var(--reader-portrait-focus-delay');
    expect(commBox).toContain('const shaderVisible = computed(() => webglReady.value);');
    expect(commBox).toContain('uniform float u_scanMix;');
    expect(commBox).toContain('gl.uniform1f(uniforms.u_scanMix, reduced ? 0 : 1);');
    expect(commBox).toContain('reducedFrameTime = now;');
    expect(commBox).toContain('if (disposed || motionReduced.value) {\n    glitchBurst = null;\n    return;\n  }');
    expect(commBox).toContain('if (!state) {\n    return;\n  }');
    expect(commBox).toContain('(reduced && reducedFrameTime !== null ? reducedFrameTime : now) / 1000,');
    expect(commBox).toContain('startedAt: performance.now(),');
    expect(commBox).toContain('durationSeconds: burst.frames / COMM_GLITCH_REFERENCE_FPS,');
    expect(commBox).toContain('const elapsedMs = Math.max(0, now - glitchBurst.startedAt);');
    expect(commBox).toContain('offsets = sampleCommGlitchFrame(glitchBurst.burst, step);');
    expect(commBox).toContain('idleGlitch = sampleCommIdleGlitch();');
    expect(commBox).not.toContain('skipMotion');
    expect(commBox).not.toContain('comm-skip-motion');
    expect(commBox).not.toContain('scanSpeedScale');
    expect(commBox).not.toContain('commEffect.value.speed');
  });

  it('CG-FX gets the resolved toggle and keeps the static frame', () => {
    expect(scene).toContain('const cgFxControl = computed(() => props.effectControls?.[\'cg-fx\']);');
    expect(scene).toContain(':enabled="cgFxEnabled"');
    expect(scene).not.toContain('cgFxSpeed');
    expect(scene).not.toContain(':speed="cgFxSpeed');
    expect(dirty).toContain('const frameVisible = computed(() => props.frame);');
    expect(dirty).toContain('const motionEnabled = computed(() => props.enabled && !props.reduceMotion');
    expect(dirty).toContain('const activeSpeed = computed(() => Math.max(0.01, props.speed));');
  });

  it('advancing never stops, cancels or fast-forwards an active CG 6s pan', () => {
    // No skipPan hook is exposed by the CG effect, referenced by the scene, or
    // invoked by requestNextLine / the hold loop / skip paths.
    expect(dirty).not.toContain('skipPan');
    expect(dirty).not.toContain('defineExpose');
    expect(scene).not.toContain('skipPan');
    expect(scene).not.toContain('cgDirtyRef');
    expect(teller).not.toContain('skipPan');
    const skipSource = scene.slice(
      scene.indexOf('function skipPresentationAnimation()'),
      scene.indexOf('function stopActivePrologueMotion()'),
    );
    expect(skipSource).not.toMatch(/skipPan|panActive|panFrameRequest|panImage|applyPanTransform/);
    const requestSource = teller.slice(
      teller.indexOf('function requestNextLine'),
      teller.indexOf('async function getGlobalStory'),
    );
    expect(requestSource).not.toMatch(/skipPan|panActive|panFrameRequest|panStartTime|applyPanTransform|CgEffectsLayer/);
    const holdSource = teller.slice(
      teller.indexOf('function advanceHoldTick'),
      teller.indexOf('const advanceHold = new AdvanceHoldLoop'),
    );
    expect(holdSource).not.toContain('pan');
    // The pan's own rAF loop still runs to its native 6s end pose when lines
    // advance during it; only its own completion/finish frame ends it.
    expect(dirty).toContain('const elapsed = ((now - panStartTime) / 1000) * activeSpeed.value;');
    expect(dirty).toContain('const centerX = panCenterXAt(elapsed);');
    expect(dirty).toContain('panFrameRequest = window.requestAnimationFrame(animatePan);');
    expect(dirty).toContain('if (elapsed >= CG_PAN_NATIVE.defaultDurationSeconds) {');
    expect(dirty).toContain('if (!panVisible.value) {\n    stopPan();\n    return;\n  }');
  });

  it('camera-shake owns bg_move, camera fx clips, ControllerShake and NewShake at native timing', () => {
    expect(teller).toContain("const camera = resolvedEffects.value['camera-shake'];");
    expect(teller).toContain('enabled: camera.enabled,\n    reduceMotion: settings.reduceMotion,\n    animationSpeed: NATIVE_ANIMATION_SPEED,');
    expect(teller).toContain("if (name === 'RunFast' && cameraMotionOn) {");
    expect(teller).toContain("if (name === 'BlackMask1' && motionOn) {");
    expect(teller).toContain('const motionOn = masks.enabled;');
    expect(teller).toContain('const cameraMotionOn = camera.enabled;');
    expect(teller).not.toContain('camera.speed');
    expect(teller).not.toContain('masks.speed');
    expect(teller).toContain("const fireMs = fxClips.value.slice(-2, -1).some((clip) => clip.name === 'Fire')\n      ? wallMs('Fire', 1) : 0;");
    expect(teller).toContain('const control = /^(BlackMask1|BlackMask2|BlackPoint1|BlackPoint2)$/.test(clipName)\n      ? masks : camera;');
    expect(teller).toContain('if (!control.enabled) {\n      return 0;\n    }\n    return nativeClipWallDuration(clipName, clipSpeed) * 1000;');
    expect(teller).toMatch(
      /watch\(\s+\(\) => resolvedEffects\.value\['camera-shake'\]\.enabled,\s+\(\) => \{\s+const camera = resolvedEffects\.value\['camera-shake'\];\s+if \(!camera\.enabled\) \{\s+finishBackgroundMove\(\);/,
    );
    expect(scene).toContain('const control = clipControl(request.name);');
    expect(scene).toContain('if (!control.enabled) {');
    expect(scene).toContain('const resolved = MASK_FX_CLIP_NAMES.has(name) ? masksControl.value : cameraControl.value;');
    expect(scene).toContain('samplePrologueClip(clip, now - started, request.speed, NATIVE_ANIMATION_SPEED)');
    expect(scene).toContain('enabled: camera ? camera.enabled : undefined,\n    reduceMotion: props.reduceMotion === true,\n    animationSpeed: NATIVE_ANIMATION_SPEED,');
    expect(scene).toContain('watch(() => [props.reduceMotion, cameraEnabled.value], () => {');
    expect(teller).toContain("queueFxClip('Shake', 1, 0)");
  });

  it('masks own eye-open, BlackMask/BlackPoint clips, node veil and white-mask overlay at native timing', () => {
    expect(teller).toContain("effectiveEffectDurationMs(EYE_OPEN_EYELID_OPEN_MS, motionControls.value, 'masks');");
    expect(teller).toContain('animationSpeed: NATIVE_ANIMATION_SPEED,\n      enabled: masks.enabled,');
    expect(scene).toContain('if (!masksEnabled.value) {\n    eyeRevealPending.value = false;\n    return;\n  }');
    // Eye-open still plays during skim and finishes on the next fast advance.
    expect(scene).toContain('function skipEyeOpen(): boolean {');
    const eyeWatcherSource = scene.slice(
      scene.indexOf('watch(() => props.eyeOpenRevision'),
      scene.indexOf('/** Native beveled outline'),
    );
    expect(eyeWatcherSource).not.toContain('skimReading');
    const advanceFastSource = scene.slice(
      scene.indexOf('function advanceFast(): boolean {'),
      scene.indexOf('defineExpose({'),
    );
    expect(advanceFastSource).toContain('skipEyeOpen();');
    expect(scene).toContain('enabled: masksEnabled.value,\n      animationSpeed: NATIVE_ANIMATION_SPEED,');
    expect(scene).toContain('watch(masksEnabled, () => {');
    expect(scene).toContain('cancelEyeOpen();\n  stopActiveFxClipFor(\'BlackMask1\');');
    expect(teller).toContain('if (!masks.enabled) {\n    return;\n  }');
    expect(teller).not.toContain('masks.durationScale');
    expect(teller).toContain('}, 170);');
    expect(teller).toContain('if (!masks.enabled) {\n      // Release an in-flight node veil immediately instead of fading it out.');
    expect(globalFx).toContain('visualCommandEffectId');
    expect(globalFx).toContain('effectControls?: EffectControls;');
    expect(globalFx).toContain('return props.effectControls?.[visualCommandEffectId(command.kind)];');
    expect(globalFx).toContain('enabled: control.enabled,\n      animationSpeed: 100,');
    expect(globalFx).toContain('return control.enabled ? 1 : 0;');
    expect(globalFx).toContain('function skipVisualEffect(): boolean {');
    expect(globalFx).toContain('defineExpose({ skipVisualEffect });');
    expect(teller).toContain('visualFxOverlay.value?.skipVisualEffect?.();');
  });

  it('ambient procedural/native overlays receive the resolved ambient toggle only', () => {
    expect(teller).toContain("resolvedEffects['ambient-particles'].enabled");
    expect(teller).not.toContain("resolvedEffects['ambient-particles'].speed");
    // Global overlay uses masks for white masks and ambient for flicker/pulse.
    expect(globalFx).toContain('return props.effectControls?.[visualCommandEffectId(command.kind)];');
    expect(globalFx).toContain('const scale = commandScale(command);');
    expect(globalFx).toContain('if (!(scale > 0)) {\n    clearVisual();\n    return;\n  }');
  });

  it('native videos always play via the shared overlay at real-time, never time-scaled', () => {
    expect(teller).toContain('} else if (kind.startsWith(\'video:\')) {\n      // Playback is always real-time and controlled by the shared overlay;\n      // nextLine holds script progress while any movie overlay is still up.\n      const request = parseStoryVideoDirective(entry);');
    expect(teller).toContain('videoRuntime.startFromDirective(entry);');
    expect(teller).not.toContain('resolvedEffects.value.video');
    expect(ANIMATION_EFFECT_IDS as readonly string[]).not.toContain('video');
    expect(teller).not.toContain('playbackRate');
    const videoLayer = read('../src/components/viewer/StoryVideoLayer.vue');
    expect(videoLayer).not.toContain('playbackRate');
    expect(videoLayer).not.toContain('animationSpeed');
  });

  it('credits keep fixed base roll timing; only the master disable switch makes them static', () => {
    // No credits-specific control/speed is exposed; the shared master resolver
    // only decides whether the roll is static, while timing stays fixed base.
    expect(credits).not.toContain('effects.credits');
    expect(credits).not.toContain('creditsControl');
    expect(credits).toContain('const controls = computed(() => resolveAnimationControls(settings));');
    expect(credits).toContain('const creditsStatic = computed(() => !controls.value.enabled);');
    expect(credits).toContain('const durationMs = computed(() => baseDurationSeconds.value * 1000);');
    expect(credits).toContain(':class="{ static: creditsStatic, held }"');
    expect(credits).toContain('if (creditsStatic.value) {');
    expect(credits).toContain('waitForEnd(scrollEndsAt);');
    expect(credits).toContain('watch(creditsStatic, (staticRoll) => {');
    expect(credits).toContain('waitForEnd(scrollEndsAt);\n});');
    expect(credits).toContain('const span = scrollEndsAt - startedAt;');
    expect(credits).toContain('const progress = span > 0 ? Math.min(1, Math.max(0, (now - startedAt) / span)) : 1;');
    expect(credits).toContain("typeof props.songEndsAt === 'number'");
    expect(ANIMATION_EFFECT_IDS as readonly string[]).not.toContain('credits');
    // Timing is fixed to the credit song / bounded base pace; no speed UI input.
    expect(credits).toContain('const baseDurationSeconds = computed(() => props.durationSeconds');
    expect(credits).toContain('props.credits.bgmDurationSeconds');
    expect(credits).toContain('Math.max(14, props.credits.lines.length * 0.5)');
  });

  it('settings drawer has only the simple master and nine plain toggle labels', () => {
    const start = simulator.indexOf('<n-drawer-content title="Menu"');
    const end = simulator.indexOf('</n-drawer-content>', start);
    const drawer = simulator.slice(start, end);
    const motionStart = drawer.indexOf('>Motion &amp; effects</div>');
    const motionEnd = drawer.indexOf('drawer-reset-appearance', motionStart);
    const motion = drawer.slice(motionStart, motionEnd);
    expect(motion).toContain('v-model="settings.reduceMotion"');
    expect(motion).toContain('<span>Disable animations</span>');
    expect(motion).toContain('v-for="effect in ANIMATION_EFFECTS"');
    expect(motion).toContain('{{ effect.label }}');
    expect(motion).toContain(':checked="effectEnabled(effect.id)"');
    expect(motion).toContain(':disabled="!motionState.enabled"');
    expect(motion).not.toContain('Animation speed');
    expect(motion).not.toContain('type="range"');
    expect(motion).not.toContain('effect.description');
    expect(motion).not.toContain('drawer-motion-note');
    expect(motion).not.toContain('Reduce motion');
    expect(motion).not.toContain('Videos');
    expect(motion).not.toContain('Credits');
    expect(drawer).not.toContain('settings.animationSpeed');
    expect(drawer).not.toContain('>Input</div>');
    // Gamepad toggle moved into Reading, before Audio.
    const readingStart = drawer.indexOf('>Reading</div>');
    const audioStart = drawer.indexOf('>Audio</div>');
    const reading = drawer.slice(readingStart, audioStart);
    expect(reading).toContain('v-model="settings.enableGamepad"');
    expect(reading).toContain('<span>Enable gamepad</span>');
    expect(reading).toContain('v-model="settings.holdToSkim"');
    expect(reading).toContain('<span>Hold Space/Enter to skim</span>');
    expect(drawer).toContain('<span>Video</span>');
    expect(drawer).not.toContain('<span>PV</span>');
    expect(drawer).toContain('drawer-effect-toggle');
  });

  it('disabling textbox/masks/reduce-motion mid-transition never strands advance or display gates', () => {
    const sceneSrc = read('../src/components/viewer/StoryScene.vue');
    expect(sceneSrc).toContain(`if (runningDialog?.direction === 'out') {
      skipDialogTransition();
    } else {
      cancelRunningDialog();
    }`);
    expect(teller).toContain('function clearDisplayGates() {');
    expect(teller).toContain('fxDisplayGateActive.value = false;');
    expect(teller).toContain('  finishBackgroundSlowIn();\n  clearDisplayGates();\n});');
    expect(teller).toContain('() => resolvedEffects.value.textbox.enabled,');
  });

  it('all nine effects resolve independently and default to enabled at native timing', () => {
    expect([...ANIMATION_EFFECT_IDS]).toHaveLength(9);
    expect(NATIVE_ANIMATION_SPEED).toBe(100);
    const defaults = resolveAnimationControls(DEFAULT_SETTINGS);
    ANIMATION_EFFECT_IDS.forEach((id: AnimationEffectId) => {
      expect(defaults.effects[id].enabled).toBe(true);
      expect(effectiveEffectDurationMs(2000, defaults, id)).toBe(2000);
      const controls = withEffects({ [id]: { enabled: false } });
      expect(controls.effects[id].enabled).toBe(false);
      expect(effectiveEffectDurationMs(2000, controls, id)).toBe(0);
      const others = ANIMATION_EFFECT_IDS.filter((other) => other !== id);
      others.forEach((other) => expect(controls.effects[other].enabled).toBe(true));
    });
  });
});
