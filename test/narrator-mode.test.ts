import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags, NATIVE_NARRATOR_CUES } from '../src/story/cgEffects';

function injected(story: string): string[] {
  return injectCgEffectTags(fs.readFileSync(`public/stories/${story}`, 'utf8'), story).split('\n');
}

describe('native <narrator> textboxless centered mode', () => {
  it('maps raw narrator tags to compiled narration lines', () => {
    expect(NATIVE_NARRATOR_CUES.counts).toEqual({
      stories: 253, rawTagLines: 568, compiledLines: 993,
    });
    expect(NATIVE_NARRATOR_CUES.stories['memoir/267_4.txt']).toEqual([358, 454]);
    expect(NATIVE_NARRATOR_CUES.stories['-62-1.txt']).toEqual([16, 20, 22, 24, 26, 28]);
    expect(NATIVE_NARRATOR_CUES.stories['-70-s-4.txt']).toEqual([
      18, 20, 22, 24, 26, 28, 30, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56,
    ]);
    expect(NATIVE_NARRATOR_CUES.stories['-56-1-a.txt']).toEqual([16, 18, 20, 22, 26, 28, 30]);
    // Quantum Fluctuation post-credits live in the split mirror file.
    expect(NATIVE_NARRATOR_CUES.stories['-77-a-46-postcredits.txt']).toEqual([54]);
    expect(injected('-77-a-46-postcredits.txt')[53]).toContain('narrator-mode');
    // Raw <narrator> with a named Speaker still uses centered narration.
    expect(NATIVE_NARRATOR_CUES.stories['-74-a-4.txt']).toEqual([290, 292, 294, 296, 298, 300]);
    expect(injected('-74-a-4.txt')[289]).toContain('narrator-mode');
  });

  it('injects narrator-mode only onto the tagged compiled lines', () => {
    const lines = injected('-70-s-4.txt');
    NATIVE_NARRATOR_CUES.stories['-70-s-4.txt'].forEach((line) => {
      expect(lines[line - 1], `-70-s-4.txt:${line}`).toContain('narrator-mode');
      expect(lines[line - 1]).toContain(':narrator[]');
    });
    // A background line on the same raw node is not a narration paragraph.
    expect(lines[11]).not.toContain('narrator-mode');
    // Ordinary unboxed-looking narrator[] lines without raw <narrator> stay boxed.
    const ordinary = injected('-24-1-1.txt');
    expect(NATIVE_NARRATOR_CUES.stories['-24-1-1.txt']).toBeUndefined();
    expect(ordinary.some((line) => line.includes('narrator-mode'))).toBe(false);
  });

  it('routes narrator mode to centered, chrome-free dialogue rendering', () => {
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(teller).toContain("} else if (kind === 'narrator-mode') {");
    expect(teller).toContain('currentLineNarratorMode = true;');
    expect(teller).toContain('narratorMode.value = currentLineNarratorMode;');
    expect(teller).toContain(':narrator-mode="narratorMode"');
    expect(scene).toContain('narratorMode?: boolean,');
    expect(scene).toContain("'narrator-mode': narratorMode");
    expect(scene).toContain('.dialog.narrator-mode .dialog-bg,');
    expect(scene).toContain('.dialog.narrator-mode .dialog-frame-wrap,');
    expect(scene).toContain('calc(120 * var(--dialog-vmin))');
    expect(scene).toContain('text-align: left;');
    // Narrator mode ignores the textbox width setting and has no width pill.
    expect(scene).toContain('width: !narratorMode && !history && textWidth');
    expect(scene).toContain('maxWidth: !narratorMode && !history && textWidth ?');
    expect(scene).toContain('<div v-if="resizable && !history && !narratorMode" ref="resizeHandleSide"');
  });

  it('dims only the background in narration mode and removes the dim with hide-text', () => {
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(scene).toContain('<div v-if="narratorMode && !history && !hideText && !hideDialogue"\n      :key="lineRevision ?? 0"\n      class="narrator-background-dim" aria-hidden="true"></div>');
    // Direct child of .story-background: above background z0, below .story z2 (text/portraits).
    const dim = scene.indexOf('class="narrator-background-dim"');
    expect(dim).toBeGreaterThan(scene.indexOf('class="background-image"'));
    expect(dim).toBeLessThan(scene.indexOf('ref="backgroundSpace" class="story"'));
    const css = scene.slice(scene.indexOf('\n.narrator-background-dim {'), scene.indexOf('\n.narrator-background-dim {') + 220);
    expect(css).toContain('position: absolute;');
    expect(css).toContain('inset: 0;');
    expect(css).toContain('z-index: 1;');
    expect(css).toContain('background: rgba(0, 0, 0, 0.5);');
    expect(css).toContain('pointer-events: none;');
    expect(css).toContain('animation: native-narrator-fade-in 500ms linear both;');
    // Hide-text also hides .dialog via its existing v-show; both depend on hideText.
    expect(scene).toContain('v-show="(!hideText && !hideDialogue) || history"');
  });

  it('gates narration content and dim for the native 0.5 s lead-in without a second text fade', () => {
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(teller).toContain('const NATIVE_NARRATOR_ENTER_MS = 500;');
    expect(teller).toContain('const narratorLeadMs = effectiveEffectDurationMs(NATIVE_NARRATOR_ENTER_MS, motionControls.value, \'textbox\');');
    expect(teller).toContain('if (narratorLeadMs > 0) {\n        pendingFxDisplayGateMs = Math.max(pendingFxDisplayGateMs, narratorLeadMs);\n      }');
    const gate = teller.indexOf('pendingFxDisplayGateMs = Math.max(pendingFxDisplayGateMs, narratorLeadMs);');
    expect(teller.indexOf('if (pendingFxDisplayGateMs > 0) {', gate)).toBeGreaterThan(gate);
    expect(teller.indexOf('updateLine(line.text, tags, sourceLine);', gate)).toBeGreaterThan(gate);
    expect(scene).toContain('@keyframes native-narrator-fade-in {');
    expect(scene).toContain('@keyframes native-narrator-fade-in {');
    const frames = scene.slice(scene.indexOf('@keyframes native-narrator-fade-in {'), scene.indexOf('@keyframes native-narrator-fade-in {') + 430);
    expect(frames).toContain('25% { opacity: 0.4375; }');
    expect(frames).toContain('50% { opacity: 0.75; }');
    expect(frames).toContain('100% { opacity: 1; }');
    const override = scene.indexOf('.story-background .dialog.narrator-mode {\n  animation: none !important;\n}');
    expect(override).toBeGreaterThan(scene.indexOf('.fade-in.story-background .dialog {'));
    expect(override).toBeGreaterThan(scene.indexOf('.native-mask-transition.story-background .dialog {'));
    expect(override).toBeLessThan(scene.indexOf('.story-background.motion-disabled .dialog,'));
    expect(scene).toContain('.story-background.motion-disabled .narrator-background-dim,');
  });

  it('implements native NarratorExit fade to zero without an extra enter opacity animation', () => {
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(scene).toContain('const NATIVE_NARRATOR_EXIT_MS = 500;');
    expect(scene).toContain('const NATIVE_NARRATOR_OUT_OPACITY = [\n  1, 0.765625, 0.5625, 0.390625, 0.25, 0.140625, 0.0625, 0.015625, 0,\n];');
    expect(scene).toContain('function playNarratorExit(onDone: () => void): boolean {');
    expect(scene).toContain("dialogRoot.value.animate(keyframes, {\n    duration: NATIVE_NARRATOR_EXIT_MS, easing: 'linear', fill: 'forwards',\n  });");
    expect(scene).toContain("runningDialog = { direction: 'out', animations: [animation], onDone };");
    expect(scene).toContain('<div ref="dialogRoot" class="dialog"');
    expect(scene).toContain('playNarratorExit,\n  prepareDialogForVideo,');
    expect(scene).not.toContain('dialog.style.setProperty(\'animation\', \'none\', \'important\');');
    expect(scene).toContain('.story-background .dialog.narrator-mode {\n  animation: none !important;\n}');
    expect(teller).toContain('if (narratorMode.value && sceneRef.playNarratorExit) {');
    expect(teller).toContain('const advanced = sceneRef.playNarratorExit(() => {\n      flushBoxGoneClipsAtAdvance();\n      advanceAfterDialogHide(option);\n    });\n    if (advanced) return;');
    // OutQuad at 25/50/75%: 1 - u(2-u).
    expect([1, 2, 3].map((i) => 1 - (i / 4) * (2 - i / 4))).toEqual([0.5625, 0.25, 0.0625]);
  });

  it('honours the plain Textbox motion toggle for both narration text and its dim', () => {
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(scene).toContain("'textbox-motion-disabled': !textboxEnabled,");
    const dimCss = scene.slice(scene.indexOf('\n.narrator-background-dim {'), scene.indexOf('\n.narrator-background-dim {') + 230);
    expect(dimCss).toContain('opacity: 1;');
    expect(dimCss).toContain('animation: native-narrator-fade-in 500ms linear both;');
    expect(scene).toContain('.story-background.textbox-motion-disabled .dialog.narrator-mode,\n.story-background.textbox-motion-disabled .narrator-background-dim {\n  animation: none !important;\n}');
    // With animation removed, the dim rests at its 1 opacity (rgba alpha .5) and
    // the dialog rests at its normal opacity 1: neither is stuck at keyframe 0.
    const motion = scene.slice(scene.indexOf('.story-background.motion-disabled .background-image,'), scene.indexOf('.story-background.motion-disabled .background-image,') + 430);
    expect(motion).toContain('.story-background.motion-disabled .narrator-background-dim,');
  });
});
