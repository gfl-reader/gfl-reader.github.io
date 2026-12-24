import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, normalizeSettings, resolveMotion } from '../src/story/settings';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dirty = read('../src/components/viewer/CgDirtyEffect.vue');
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
  animationSpeed: 100,
  animateTextbox: true,
  animatePortraits: true,
  ambientEffects: true,
};

describe('reduced motion is the master presentation switch', () => {
  it('turns off every effect while reduceMotion is on, then restores stored choices', () => {
    const stored = Object.freeze({
      ...allEffects,
      animateTextbox: true,
      animatePortraits: false,
      ambientEffects: true,
    });
    expect(resolveMotion({ ...stored, reduceMotion: true })).toEqual({
      enabled: false,
      animationSpeed: 0,
      textbox: false,
      portraits: false,
      ambient: false,
    });
    // The resolver is pure: the persisted per-effect preference is untouched.
    expect(stored.animatePortraits).toBe(false);
    expect(stored.ambientEffects).toBe(true);
    expect(resolveMotion({ ...stored, reduceMotion: false })).toEqual({
      enabled: true,
      animationSpeed: 100,
      textbox: true,
      portraits: false,
      ambient: true,
    });
    expect(resolveMotion({ ...stored, reduceMotion: false, animationSpeed: 200 }))
      .toMatchObject({ enabled: true, animationSpeed: 200 });
  });

  it('keeps individual effect toggles independent only while the master is off', () => {
    expect(resolveMotion({
      ...allEffects,
      animateTextbox: false,
      animatePortraits: false,
      ambientEffects: false,
    })).toEqual({
      enabled: true,
      animationSpeed: 100,
      textbox: false,
      portraits: false,
      ambient: false,
    });
    expect(resolveMotion({ ...allEffects, animationSpeed: 0 })).toEqual({
      enabled: false,
      animationSpeed: 0,
      textbox: false,
      portraits: false,
      ambient: false,
    });
    expect(resolveMotion({ ...allEffects, animationSpeed: -10 })).toEqual({
      enabled: false,
      animationSpeed: 0,
      textbox: false,
      portraits: false,
      ambient: false,
    });
  });

  it('keeps persisted keys/defaults and applies the resolved motion to CSS variables', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      reduceMotion: false,
      animationSpeed: 100,
    });
    expect(normalizeSettings({
      reduceMotion: true,
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      animationSpeed: 75,
    })).toMatchObject({
      reduceMotion: true,
      animateTextbox: true,
      animatePortraits: true,
      ambientEffects: true,
      animationSpeed: 75,
    });
    expect(settingsSource).toContain('const motion = resolveMotion(settings);');
    expect(settingsSource).toContain('String(motion.enabled ? speed : 0)');
    expect(settingsSource).toMatch(/motion\.portraits \? `\$\{266\.667 \* speed\}ms` : '0ms'/);
    expect(settingsSource).toMatch(/motion\.portraits \? `\$\{233\.333 \* speed\}ms` : '0ms'/);
    expect(settingsSource).toMatch(/motion\.textbox \? `\$\{333\.333 \* speed\}ms` : '0ms'/);
  });

  it('groups the drawer logically and ties dependent toggles to the master switch', () => {
    const start = simulator.indexOf('<n-drawer-content title="Story Selection"');
    const end = simulator.indexOf('</n-drawer-content>', start);
    const drawer = simulator.slice(start, end);
    const headings = [...drawer.matchAll(
      /<div class="drawer-setting drawer-appearance-heading">([^<]+)<\/div>/g,
    )].map((match) => match[1].replace(/&amp;/g, '&').trim());
    expect(headings).toEqual([
      'Reading', 'Audio', 'Display', 'Motion & effects', 'Input', 'Language & data',
    ]);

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
    ]);
    expectOrder(section('Audio'), ['Volume']);
    expectOrder(section('Display'), [
      'Auto-zoom scenery backgrounds', 'Auto-zoom CG artwork', 'Keep CG visible',
    ]);
    expectOrder(section('Motion & effects'), [
      'Animation speed',
      'Reduce motion (master switch: turn all motion off)',
      'Textbox transitions',
      'Portrait focus &amp; transitions',
      'Ambient particle &amp; overlay effects',
    ]);
    expectOrder(section('Input'), ['Enable gamepad']);
    expectOrder(section('Language & data'), ['Language', 'Export data', 'Import data']);

    expect(simulator).toContain(
      "import { loadSettings, resolveMotion, settings } from '../../story/settings';",
    );
    expect(simulator).toContain('const motionState = computed(() => resolveMotion(settings));');
    expect(simulator).toContain('v-model="settings.reduceMotion"');
    expect(simulator).toContain('v-model="textboxMotionEnabled"');
    expect(simulator).toContain('v-model="portraitMotionEnabled"');
    expect(simulator).toContain('v-model="ambientMotionEnabled"');
    // Per-effect toggles never write directly to raw persisted flags from the UI.
    expect(simulator).not.toContain('v-model="settings.animateTextbox"');
    expect(simulator).not.toContain('v-model="settings.animatePortraits"');
    expect(simulator).not.toContain('v-model="settings.ambientEffects"');
    expect(simulator.match(/:disabled="!motionState\.enabled"/g)).toHaveLength(4);
    expect(simulator).toMatch(
      /motionState\.enabled \? `\$\{motionState\.animationSpeed\}%` : 'Off'/,
    );
    expect(simulator).toContain('drawer-master-motion');
    expect(simulator).toContain('drawer-motion-note');
    // All existing bindings/controls remain present.
    [
      'textSize', 'lineSpacing', 'readingFont', 'textSpeed', 'autoDelay', 'volumePercent',
      'zoomBackgrounds', 'zoomCgs', 'cgVisible', 'animationSpeed', 'reduceMotion',
      'textboxMotionEnabled', 'portraitMotionEnabled', 'ambientMotionEnabled',
      'enableGamepad', 'language', 'resetAppearance',
    ].forEach((key) => {
      expect(simulator).toContain(key);
    });
  });

  it('interrupts in-flight background, prologue and node motion when the master turns on', () => {
    expect(teller).toContain('backgroundMoveTargetRect = backgroundMoveTarget(move);');
    expect(teller).toContain('function finishBackgroundMoveForReducedMotion()');
    expect(teller).toMatch(
      /watch\(\(\) => settings\.reduceMotion, \(reduced\) => \{\s+if \(!reduced\) return;\s+finishBackgroundMoveForReducedMotion\(\);\s+\/\/ Release an in-flight node veil/,
    );
    expect(teller).toContain('clearNodeTransitionTimer();');
    expect(teller).toContain("settings.reduceMotion ? '0ms'");
    expect(scene).toContain('function stopActivePrologueMotion()');
    expect(scene).toMatch(
      /watch\(\(\) => props\.reduceMotion, \(reduced\) => \{\s+if \(reduced\) \{\s+stopActivePrologueMotion\(\);/,
    );
    expect(scene).toContain('const speed = props.reduceMotion ? 0 : (props.animationSpeed ?? 100);');
    expect(scene).toContain('if (!dialog || props.reduceMotion || speed <= 0) {');
  });
});

describe('reduced motion removes animated CG and comm overlays instead of freezing them', () => {
  it('CgDirtyEffect hides scratch/spark/pan entirely and keeps only the static frame matte', () => {
    expect(dirty).toContain('const motionEnabled = computed(() => props.enabled && !props.reduceMotion');
    expect(dirty).toContain('const scratchVisible = computed(() => motionEnabled.value && props.scratch);');
    expect(dirty).toContain('const sparkVisible = computed(() => motionEnabled.value && props.spark);');
    expect(dirty).toContain('const panVisible = computed(() => motionEnabled.value && props.pan');
    expect(dirty).toContain('const frameVisible = computed(() => props.enabled && props.frame);');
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
    // The native grunge matte stays a static frame, never animated noise.
    expect(dirty).toContain('<canvas v-show="frameVisible" ref="frameCanvas"');
    expect(dirty).toContain('<canvas v-show="scratchVisible" ref="scratchCanvas"');
    expect(dirty).toContain('<canvas v-show="sparkVisible" ref="sparkCanvas"');
    expect(dirty).toContain('const particles = sparkParticlesAt(ageSeconds, props.seed);');
  });

  it('CommBoxArt suspends WebGL scan/glitch, shows the plain portrait and removes fallback scanlines', () => {
    expect(comm).toContain("return settings.reduceMotion === true || (typeof window !== 'undefined'");
    expect(comm).toContain('const motionReduced = computed(() => prefersReducedMotion());');
    expect(comm).toContain('const shaderVisible = computed(() => webglReady.value && !motionReduced.value);');
    expect(comm).toContain('<canvas v-show="shaderVisible" ref="canvasRef"');
    expect(comm).toContain('<img v-if="!shaderVisible" class="comm-portrait"');
    expect(comm).toContain('<div v-if="!webglReady && !motionReduced" class="comm-scanlines-fallback"');
    expect(comm).toContain("'comm-reduced-motion': motionReduced,");
    expect(comm).toContain('.comm-reduced-motion .comm-scanlines-fallback {\n  display: none;\n  animation: none;\n}');
    // Glitch bursts are never sampled or drawn while reduced.
    expect(comm).toMatch(
      /function triggerGlitch\(\) \{\s+if \(disposed \|\| prefersReducedMotion\(\)\) \{\s+glitchBurst = null;\s+return;/,
    );
    expect(comm).toContain('if (!state || prefersReducedMotion()) {\n    return;\n  }');
    // The scan is no longer frozen at zero speed; the shader is suspended instead.
    expect(comm).toContain('const scanSpeedScale = Math.max(0.05, settings.animationSpeed / 100);');
    expect(comm).not.toContain('settings.reduceMotion ? 0 :');
    // Stopping cancels rAF and discards a stale burst; resuming restarts cleanly.
    expect(comm).toMatch(
      /function stopShaderMotion\(\) \{\s+if \(raf\) \{\s+cancelAnimationFrame\(raf\);\s+raf = 0;\s+\}\s+glitchBurst = null;\s+\}/,
    );
    expect(comm).toMatch(
      /function resumeShaderMotion\(\) \{\s+stopShaderMotion\(\);\s+if \(disposed \|\| !glTexture \|\| prefersReducedMotion\(\)\) \{\s+return;\s+\}\s+const now = performance\.now\(\);\s+startTime = now;\s+lastScanNow = now;\s+scanPosition = -SCAN_EDGE_MARGIN;\s+scanMode = 'single';\s+scanGapLeft = 0;\s+triggerGlitch\(\);\s+raf = requestAnimationFrame\(frame\);/,
    );
    expect(comm).toMatch(
      /watch\(motionReduced, \(reduced\) => \{\s+if \(reduced\) \{\s+stopShaderMotion\(\);\s+\} else if \(glTexture\) \{\s+resumeShaderMotion\(\);\s+\}\s+\}\);/,
    );
    expect(comm).toContain('loadTexture(state);\n  loadLineTexture(state);\n  resumeShaderMotion();');
  });

  it('draws no ambient, snow/particle or white-flash overlay while reduced', () => {
    expect(commonFx).toContain('if (props.codes.length > 0 && props.ambientEffects !== false\n    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0) {');
    expect(commonFx).toContain('context.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);');
    expect(commonFx).toContain('v-show="ambientEffects !== false && !reduceMotion && (animationSpeed ?? 100) > 0"');
    expect(commonFx).toContain('heatVisible.value = props.codes.includes(\'AVG_niuqubw\') && props.ambientEffects !== false\n    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0;');
    expect(nativeFx).toContain('const enabled = computed(() => props.ambientEffects !== false\n  && props.reduceMotion !== true && (props.animationSpeed ?? 100) > 0);');
    expect(nativeFx).toContain('if (!enabled.value) {\n    resetState();');
    expect(nativeFx).toContain('if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);');
    expect(globalFxRules).toContain('if (options.reduceMotion) {\n    return 0;\n  }');
    expect(globalFx).toContain('() => [props.resetKey, props.reduceMotion],\n  () => clearVisual(),');
    expect(globalFx).toContain('if (wallMs <= 0) {\n    clearVisual();\n    return;\n  }');
  });
});
