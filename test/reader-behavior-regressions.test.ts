import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sanitizeNarratorName } from '../src/story/storyTextLines';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const readBytes = (path: string) => readFileSync(new URL(path, import.meta.url));
const teller = read('../src/components/viewer/StoryTeller.vue');
const scene = read('../src/components/viewer/StoryScene.vue');
const orderView = read('../src/components/simulator/ReadingOrderView.vue');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const spriteImage = read('../src/components/media/SpriteImage.vue');
const dirtyEffect = read('../src/components/viewer/CgEffectsLayer.vue');
const circleOriginal = read('../src/assets/circle.svg');
const circleOuter = read('../src/assets/circle-outer.svg');
const circleInner = read('../src/assets/circle-inner.svg');

describe('reader interaction regressions', () => {
  it('keeps the history log modal until the LOG control closes it', () => {
    const requestStart = teller.slice(teller.indexOf('function requestNextLine(option?: number) {'));
    expect(requestStart.slice(0, 700)).toContain('if (showingHistory.value) {\n    cancelAuto();\n    return;\n  }');
    expect(teller).toContain('watch(showingHistory, (open) => {');
    const nextLineStart = teller.slice(teller.indexOf('async function nextLine(option?: number) {'));
    expect(nextLineStart.slice(0, 300)).toContain('if (showingHistory.value) {\n    return;\n  }');
    expect(teller).toContain('@close-history="showHistory"');
    expect(teller).toContain('<button @click.stop="showHistory">');
    expect(scene).toContain("emit('close-history');");
    expect(scene).toContain('class="button-slot" v-show="!history"');
    expect(scene).not.toContain('log-button');
    expect(scene).toContain("target.closest('.dialog.is-history')");
    expect(scene).toContain("target.closest('.button-slot')");
  });

  it('opens the last-read node and asks once before restoring or discarding its point', () => {
    expect(orderView).toContain("import { unfinishedReadingTarget } from '../../story/readingCheckpoint';");
    expect(orderView).toContain('const unfinished = unfinishedReadingTarget(flowKeys, progress.stories);');
    expect(orderView).toContain("if (unfinished) {\n    emit('select', unfinished.key);\n    return;\n  }");
    expect(orderView).toContain('navigation.chapterStartKey(chapter)');
    expect(orderView).not.toContain('function recommendedStart');
    expect(orderView).not.toContain('emit(\'select\', resumeKey.value)');
    expect(simulator).toContain('@select="openStoryFromMenu"');
    expect(simulator).toContain('const resume = isResumableReadingRecord(progress.stories[key]);');
    expect(simulator).toContain('autoResumeNext.value = false;');
    expect(simulator).toContain('openStory(key, false, resume);');
    expect(simulator).toContain('resumePromptAllowed.value = true;');
    expect(simulator).not.toContain('autoResumeNext.value = resume;');
    // The prompt is modal to advancing, auto, held skim, and keyboard.
    expect(teller).toContain('if (showResumePrompt.value) {\n    cancelAuto();\n    return;\n  }');
    expect(teller).toContain('if (showingHistory.value || showResumePrompt.value) {\n    cancelAuto();\n    return;\n  }');
    expect(teller).toContain('if (showingHistory.value || showResumePrompt.value) {\n    return false;\n  }');
    expect(teller).toContain('if (showResumePrompt.value) {\n    // The prompt owns focus; never advance the node hidden underneath it.');
    // Choosing Start over forgets the saved point immediately.
    const startOverBody = teller.slice(
      teller.indexOf('function startOver()'),
      teller.indexOf('function resumeStory()'),
    );
    expect(startOverBody).toContain('clearSavedPosition(loadedStoryKey.value);');
    expect(startOverBody).toContain('canPersist.value = persistenceEnabled.value;');
    expect(startOverBody).not.toContain('saveProgressNow()');
    expect(teller).toContain('watch(showResumePrompt, async (shown) => {');
    expect(teller).toContain('<button ref="resumeButtonEl" @click="resumeStory">Resume</button>');
    // A save that has not moved past the opening line is not a resume prompt.
    expect(teller).toContain(
      "import { isStartingLineReadingRecord } from '../../story/readingCheckpoint';",
    );
    expect(teller).toMatch(
      /props\.allowResume && record\?\.status === 'reading'[\s\S]*?&& !isStartingLineReadingRecord\(record\)\) \{/,
    );
  });

  it('offers Resume and Next chapter together with an unfinished-aware target', () => {
    // Next chapter is selected from the whole reading order, never from the
    // last-read chapter's position; an unfinished Resume chapter is excluded.
    expect(orderView).toContain(
      'const skip = resumeTarget.value ? resumeReadingEntry.value : undefined;',
    );
    expect(orderView).toContain(
      'nextUnfinishedReadingEntry(entries, isStoryRead, skip)',
    );
    expect(orderView).toContain(
      'const entries = offlineMode.value\n'
      + '    ? navigation.readingOrder.filter((item) => readingEntrySavedOffline(item))\n'
      + '    : navigation.readingOrder;',
    );
    expect(orderView).not.toContain('const nextUnreadAfterLast');
    // The banner offers Resume for an unfinished last-read chapter, restores
    // its target through the resume event, and keeps Next chapter rendered.
    expect(orderView).toContain(
      'const flowKeys = navigation.flowOrderForChapter(entry.chapter)\n'
      + '    .map((item) => item.key);\n'
      + '  return unfinishedReadingTarget(flowKeys, progress.stories);',
    );
    expect(orderView).toContain("{{ resumeTarget ? 'Continue reading' : 'Last read' }}");
    expect(orderView).toContain(':disabled="resumeOfflineUnavailable" @click="resume">');
    expect(orderView).toContain('<button v-if="nextUnfinishedChapter" ref="resumeNextButton"');
    expect(orderView).toContain("emit('resume', resumeTarget.value.key)");
    // Home Resume auto-restores the saved line without the extra prompt, while
    // card/menu opens still ask once.
    expect(simulator).toMatch(
      /function resumeStoryFromHome\(key: string\) \{[\s\S]*?autoResumeNext\.value = true;[\s\S]*?resumePromptAllowed\.value = true;[\s\S]*?openStory\(key, false, true\);\n\}/,
    );
    expect(simulator).toMatch(
      /function openStoryKeyDirect\(key: string\) \{[\s\S]*?autoResumeNext\.value = false;[\s\S]*?resumePromptAllowed\.value = true;/,
    );
    expect(teller).toContain('if (props.autoResume) {');
  });

  it('adds a settings-aware node veil and limits vertical resizing to the speaker tab', () => {
    expect(teller).toContain('class="node-transition-veil"');
    expect(teller).toContain('const switchingNode = !restart && loadedStoryKey.value !== \'\' && !props.instantNodeChanges;');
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
    expect(scene).toContain('const fadeMs = masksEnabled.value ? 280 : 0;');
    // The right-edge pill extends the textbox horizontally; vertical resizing
    // stays on the raised speaker/name tab, and neither shows a tooltip.
    expect(scene).toContain('resize-handle-side');
    expect(scene).toContain('startWidthResize');
    expect(scene).toContain('moveWidthResize');
    expect(scene).not.toContain('Drag vertically to resize the textbox');
    expect(scene).not.toContain('Drag horizontally to resize the textbox');
    expect(scene).toContain('width: min(100%, var(--dialog-bevel-end));');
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
    expect(teller).toContain('class="timeline-track" @wheel="scrollTimelineWheel"');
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

  it('fades the textbox with the scene, keeps blank backgrounds hidden, and spins only the continue ring', () => {
    expect(scene).toContain('.fade-in.story-background:not(.blank) .background-image,');
    expect(scene).toContain('.fade-in.story-background .dialog {');
    expect(scene).toContain('animation: fade-in 1s linear 0s 1;');
    expect(scene).toContain("import circleOuterSvg from '../../assets/circle-outer.svg?raw';");
    expect(scene).toContain("import circleInnerSvg from '../../assets/circle-inner.svg?raw';");
    expect(scene).toContain('class="loaded-circle continue-ring"');
    expect(scene).toContain('<span class="continue-ring__outer" v-html="circleOuterSvg"></span>');
    expect(scene).toContain('<span class="continue-ring__inner" v-html="circleInnerSvg"></span>');
    expect(scene).toContain('animation: continue-spin 6s linear infinite;');
    expect(scene).toContain('animation: continue-spin 2s linear infinite;');
    expect(scene).not.toContain('animation: continue-spin 4s linear infinite;');
    expect(scene).toContain('@keyframes continue-spin {');
    expect(scene).toContain("'motion-disabled': reduceMotion");
    expect(scene).toContain('.story-background.motion-disabled .dialog .corner .loaded-circle svg,');
    expect(scene).toContain('.story-background.motion-disabled .loading-spinner svg {');
  });

  it('keeps the dialogue box hidden until its first reveal animation starts', () => {
    expect(scene).toContain('const dialogPreReveal = ref(true);');
    expect(scene).toContain("'dialog-pre-reveal': dialogPreReveal");
    expect(scene).toContain('.story-background.dialog-awaiting-reveal .dialog,\n.story-background.dialog-pre-reveal .dialog {');
    expect(scene).toContain('dialogPreReveal.value = false;');
    // The pre-reveal flag clears immediately before the WAAPI keyframes start.
    expect(scene).toMatch(
      /dialogPreReveal\.value = false;\s+const keyframes = dialogAnimationKeyframes\('in'\);/,
    );
  });

  it('splits the continue ring into outer and inner paths without altering geometry', () => {
    const originalPaths = [...circleOriginal.matchAll(/\bd="([^"]+)"/g)].map((m) => m[1]);
    const outerPath = /\bd="([^"]+)"/.exec(circleOuter)?.[1];
    const innerPath = /\bd="([^"]+)"/.exec(circleInner)?.[1];
    expect(originalPaths).toHaveLength(1);
    expect(outerPath).toBeTruthy();
    expect(innerPath).toBeTruthy();
    expect(outerPath).not.toBe(innerPath);
    // Both split paths must match the original source byte-for-byte so no arc
    // flags drift during future edits (the inner return arc uses sweep=1).
    expect(originalPaths[0]).toContain(outerPath!);
    expect(originalPaths[0]).toContain(innerPath!);
    expect(innerPath).toContain('A 2.3812521,2.3812505 0 1 1 6.4463371,6.4463243');
  });

  it('clears the previous compiled story before remounting the reader', () => {
    expect(simulator).toContain('function clearCompiledStory() {\n  chunk.value = \'\';\n}');
    expect((simulator.match(/clearCompiledStory\(\);/g) ?? []).length).toBe(3);
    expect(simulator).toContain('showHome.value = true;\n    showMenu.value = false;\n    homeTab.value = \'reading\';\n    clearCompiledStory();');
    expect(simulator).toContain('pendingReset.value = [];\n    clearCompiledStory();');
  });

  it('opens the eyes on the background before revealing dialogue and portrait', () => {
    expect(teller).toContain("import { EYE_OPEN_DURATION_MS } from '../../story/eyeOpenEffect';");
    expect(teller).toContain('EYE_OPEN_DURATION_MS, motionControls.value, \'masks\'');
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

  it('keeps the night blue tint luminance-preserving and background-only', () => {
    expect(scene).toContain('background-color: #58a0ff;\n  isolation: isolate;');
    expect(scene).toContain('mix-blend-mode: multiply;');
    expect(scene).not.toContain('mix-blend-mode: color;');
    expect(scene).not.toContain('mix-blend-mode: luminosity;');
    expect(scene).not.toMatch(/\.night\.story-background[^{]*\.sprite/);
    expect(scene).not.toMatch(/\.night\.story-background[^{]*\.dialog/);
  });

  it('draws native scratch plates and covers wide stages without stretching', () => {
    expect(dirtyEffect).toMatch(/getCachedImage\(`\.\/cg-fx\/scratch-plate-\$\{plateFile\}\.png`\)/);
    expect(dirtyEffect).not.toMatch(/new Image\([\s\S]{0,300}scratch-plate/);
    expect(dirtyEffect).toContain('Math.max(\n    fitted.width / CG_STAGE_WIDTH,');
    expect(dirtyEffect).toContain('ctx.drawImage(sprite, offsetX, offsetY, drawWidth, drawHeight);');
    expect(dirtyEffect).toContain('const stageScale = Math.max(\n    fitted.width / CG_STAGE_WIDTH,');
    expect(dirtyEffect).not.toContain("ctx.fillStyle = '#000';");
    // Dirty canvases may not escape above the dialogue box's stacking order.
    expect(dirtyEffect).toContain('  z-index: 0;\n  isolation: isolate;');
    [0, 2, 3, 4].forEach((index) => {
      const png = readBytes(`../public/cg-fx/scratch-plate-${index}.png`);
      expect(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
      expect(png.readUInt32BE(16)).toBe(512);
      expect(png.readUInt32BE(20)).toBe(286);
    });
  });

  it('cleans malformed duplicate Speaker tags from compiled narrator names', () => {
    expect(sanitizeNarratorName('Ange</Speaker>Ange')).toBe('Ange');
    expect(sanitizeNarratorName('???</Speaker>UMP45')).toBe('UMP45');
    expect(sanitizeNarratorName('Alma</Speaker><Speaker>')).toBe('Alma');
    expect(sanitizeNarratorName('M4A1</Speaker><Speaker>M4A1')).toBe('M4A1');
    expect(sanitizeNarratorName('Commander</Speaker><通讯框><Speaker>Commander')).toBe('Commander');
    expect(sanitizeNarratorName('</Speaker>')).toBe('');
    expect(sanitizeNarratorName('Commander')).toBe('Commander');
    expect(teller).toContain('sanitizeNarratorName(toText(tags.narrator ?? \'\'))');
    expect(read('../src/story/compiler.ts')).toContain("narrator: sanitizeNarratorName(tags.narrator ?? '')");
    expect(read('../public/stories/-17-1-1.txt').split('\n')[13]).toContain(':narrator[Ange]');
    expect(read('../public/stories-cn/-17-1-1.txt').split('\n')[13]).toContain(':narrator[安洁]');
  });

  it('renders the gray dialogue line as the native #A9A9A9 color span', () => {
    const en = read('../public/stories/-72-a-18.txt').split('\n')[497];
    const cn = read('../public/stories-cn/-72-a-18.txt').split('\n')[503];
    expect(en).toContain('<span style="color: #A9A9A9">Stop... stop...</span>');
    expect(cn).toContain('<span style="color: #A9A9A9">停下……停下……</span>');
    expect(en).not.toContain('<gray>');
  });

  it('keeps the repaired -38-4-1first comm line free of embedded raw tags', () => {
    const en = read('../public/stories/-38-4-1first.txt').split('\n')[347];
    expect(en).toContain(':sprites[Triela/1/通讯框]');
    expect(en).toContain(':narrator[Commander]');
    expect(en).not.toContain('<通讯框>');
    expect(en).not.toContain('</Speaker>');
    const cn = read('../public/stories-cn/-38-4-1first.txt').split('\n')[347];
    expect(cn).toContain(':sprites[Triela/1/通讯框]');
    expect(cn).toContain(':narrator[指挥官]');
    expect(cn).not.toContain('<通讯框>');
    expect(cn).not.toContain('</Speaker>');
  });
});
