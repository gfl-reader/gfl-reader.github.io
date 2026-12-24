import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const readBytes = (path: string) => readFileSync(new URL(path, import.meta.url));
const teller = read('../src/components/viewer/StoryTeller.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const orderView = read('../src/components/simulator/ReadingOrderView.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const spriteImage = read('../src/components/media/SpriteImage.vue');
const dirtyEffect = read('../src/components/viewer/CgDirtyEffect.vue');

describe('reader interaction regressions', () => {
  it('keeps the history log modal until the LOG control closes it', () => {
    expect(teller).toMatch(/function requestNextLine\(option\?: number\) \{\s+\/\/[^\n]+\n\s+\/\/[^\n]+\n\s+if \(showingHistory\.value\) \{\n\s+cancelAuto\(\);\n\s+return;\n\s+\}/);
    expect(teller).toContain('watch(showingHistory, (open) => {');
    expect(teller).toMatch(/async function nextLine\(option\?: number\) \{\n\s+if \(showingHistory\.value\) \{\n\s+return;\n\s+\}/);
    expect(teller).toContain('@close-history="showHistory"');
    expect(teller).toContain('<button @click.stop="showHistory">');
    expect(scene).toContain("emit('close-history');");
    expect(scene).toContain('<div class="button-slot" v-show="!history">');
    expect(scene).not.toContain('log-button');
    expect(scene).toContain("target.closest('.dialog.is-history')");
    expect(scene).toContain("target.closest('.button-slot')");
  });

  it('starts chapter and entry cards at the first node without a resume prompt', () => {
    expect(orderView).toContain('navigation.storyStartKey(keys[0])');
    expect(orderView).not.toContain('function recommendedStart');
    expect(orderView).not.toContain('emit(\'select\', resumeKey.value)');
    expect(simulator).toContain('@select="openStoryFromMenu"');
    expect(simulator).toContain('function openStoryFromMenu(key: string) {');
    expect(simulator).toContain('resumePromptAllowed.value = false;');
  });

  it('adds a settings-aware node veil and limits vertical resizing to the speaker tab', () => {
    expect(teller).toContain('class="node-transition-veil"');
    expect(teller).toContain('const switchingNode = !restart && loadedStoryKey.value !== \'\';');
    expect(teller).toContain('await coverNodeTransition(generation);');
    expect(teller).toContain('nodeTransitionActive.value = false;');
    expect(teller).toContain(':node-transition-active="nodeTransitionActive"');
    expect(scene).toContain('const nodeRevealPending = ref(false);');
    expect(scene).toContain('nodeRevealPending.value = true;');
    expect(scene).toContain("'dialog-awaiting-reveal': nodeRevealPending");
    expect(scene).toContain("'is-node-switching': nodeTransitionActive");
    expect(scene).toContain('.story-background.is-node-switching .sprites .sprite');
    expect(scene).toContain('.story-background.dialog-awaiting-reveal .dialog');
    expect(scene).toContain('clearNodeRevealTimer();');
    expect(scene).toContain('280 * (100 / Math.max(1, speed))');
    // Width is normalized only; no right-edge pill/width handle or full-width
    // vertical strip. The grab hitbox is the raised speaker/name tab.
    expect(scene).not.toContain('resize-handle-side');
    expect(scene).not.toContain('startWidthResize');
    expect(scene).not.toContain('moveWidthResize');
    expect(scene).toContain('width: min(100%, calc(45.08 * var(--dialog-vmin)));');
    expect(scene).toContain('cursor: ns-resize;');
  });

  it('recomputes sprite geometry whenever an expression asset changes', () => {
    expect(spriteImage).toContain('props.sprite,');
    expect(spriteImage).toContain('props.sprite.image?.src,');
    expect(spriteImage).toContain('props.sprite.scale,');
    expect(spriteImage).toContain('@load="updateImageProperties"');
    expect(spriteImage).toContain('{ immediate: true },');
  });

  it('scrolls an overflowing timeline horizontally with the mouse wheel', () => {
    expect(teller).toContain('function scrollTimelineWheel(event: WheelEvent)');
    expect(teller).toContain('<div class="timeline-track" @wheel="scrollTimelineWheel">');
    expect(teller).toContain('track.scrollLeft += dominant * unit;');
  });

  it('disables textbox text selection and pages long history instead of mounting every row', () => {
    expect(scene).toContain('.story .dialog .text, .story .dialog .text * {');
    expect(scene).not.toContain('user-select: text;');
    expect(scene).toContain('const HISTORY_LOAD_CHUNK = 80;');
    expect(scene).toContain('v-for="entry in visibleHistory"');
    expect(scene).not.toContain('v-for="line, i in history!"');
    expect(scene).toContain('async function loadEarlierHistory()');
    expect(scene).toContain('@scroll.passive="handleHistoryScroll"');
    expect(scene).toContain('nextBox.scrollTop = previousTop + (nextBox.scrollHeight - previousHeight);');
    expect(scene).not.toContain('history-pager');
    expect(scene).not.toContain('history-page-button');
  });

  it('lets a recovered native mask own its fade instead of also replaying the CSS fade', () => {
    expect(teller).toContain('const suppressCompiledClassFade = ref(false);');
    expect(teller).toContain('nextCompiledFadeSuppression(');
    expect(teller).toContain("if (!newClasses.includes('fade-in')) {");
    expect(teller).toContain(':suppress-compiled-fade="suppressCompiledClassFade"');
    expect(scene).toContain("'native-mask-transition': suppressCompiledFade");
    expect(scene).toContain('.native-mask-transition.story-background .background-image,');
    expect(scene).toContain('animation: none !important;');
  });

  it('opens the eyes on the background before revealing dialogue and portrait', () => {
    expect(teller).toContain("import { EYE_OPEN_DURATION_MS } from '../../story/eyeOpenEffect';");
    expect(teller).toContain('EYE_OPEN_DURATION_MS * (100 / settings.animationSpeed)');
    expect(teller).toContain('pendingFxDisplayGateMs = Math.max(');
    // The deferred turn uses the ordinary sprite enter animation and normal
    // dialogue reveal; no eye-specific hiding or custom slide.
    expect(scene).not.toContain('eyeOpening');
    expect(scene).not.toContain('is-eye-opening');
    expect(scene).toContain('const eyeRevealPending = ref(false);');
    expect(scene).toContain("'eye-reveal-pending': eyeRevealPending");
    expect(scene).toContain('.story-background.eye-reveal-pending .dialog');
    // Any advance skips the active presentation clip and then commits the
    // pending turn normally, including box-less run-up gates.
    expect(teller).toContain('scene.value?.skipPresentationAnimation();');
    expect(teller).toMatch(/if \(fxGateResolve\) \{\s*clearFxGate\(\);\s*return;\s*\}/);
    // Skipping an outgoing box collapse completes at the hidden pose and
    // holds that pose through box-less staging instead of snapping to rest.
    expect(scene).toContain('animation.finish();');
    expect(scene).toContain('heldDialogAnimations = state.animations;');
  });

  it('draws native scratch plates and covers wide stages without stretching', () => {
    expect(dirtyEffect).toContain('nativeScratchImages[frame.plate]');
    expect(dirtyEffect).toMatch(/scratch-plate-\$\{index\}\.png/);
    expect(dirtyEffect).toContain('Math.max(\n    fitted.width / CG_STAGE_WIDTH,');
    expect(dirtyEffect).toContain('ctx.drawImage(sprite, offsetX, offsetY, drawWidth, drawHeight);');
    expect(dirtyEffect).toContain('const stageScale = Math.min(\n    fitted.width / CG_STAGE_WIDTH,');
    expect(dirtyEffect).toContain("ctx.fillStyle = '#000';");
    // Dirty canvases may not escape above the dialogue box's stacking order.
    expect(dirtyEffect).toContain('  z-index: 0;\n  isolation: isolate;');
    for (let index = 0; index < 5; index += 1) {
      const png = readBytes(`../public/cg-fx/scratch-plate-${index}.png`);
      expect(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
      expect(png.readUInt32BE(16)).toBe(512);
      expect(png.readUInt32BE(20)).toBe(286);
    }
  });
});
