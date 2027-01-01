import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import {
  defaultReaderTextHeight,
  isCompactViewport,
  READER_DIALOG_MIN_VMIN_PX,
  readerDialogVmin,
  readerUsesNormalizedLayout,
} from '../src/story/readerLayout';
import {
  readerViewportScale, rotatedScreenToContainerClientPoint,
  UI_REFERENCE_SHORT_EDGE, UI_REFERENCE_VMIN,
} from '../src/story/viewport';
import {
  CHART_INERTIA_MIN_SPEED, chartInertiaStep, smoothPanVelocity,
} from '../src/story/chartInertia';
import {
  TIMELINE_COMPACT_NODE_WIDTH,
  TIMELINE_NODE_WIDTH,
  timelineNodeWidthForViewport,
  timelineProgressWidth,
  timelineUsesCompactLayout,
} from '../src/story/timelineProgress';

const read = (path: string) => fs.readFileSync(path, 'utf8');
const scene = read('src/components/viewer/StoryScene.vue');
const teller = read('src/components/viewer/StoryTeller.vue');
const videoLayer = read('src/components/viewer/StoryVideoLayer.vue');
const list = read('src/components/simulator/StoryList.vue');
const simulator = read('src/components/simulator/StorySimulator.vue');
const chart = read('src/components/simulator/StoryChart.vue');
const chartSrc = chart;
const sprite = read('src/components/media/SpriteImage.vue');
const nativeFx = read('src/components/viewer/NativeCommonFxOverlay.vue');
const dirtyFx = read('src/components/viewer/CgEffectsLayer.vue');

describe('device-normalized dialogue sizing', () => {
  test('desktop 1264x711 keeps the exact native design unit and text height', () => {
    assert.equal(readerDialogVmin(1264, 711).toFixed(4), '7.1100');
    assert.equal(defaultReaderTextHeight(1264, 711).toFixed(2), (19 * 7.11).toFixed(2));
    assert.equal(defaultReaderTextHeight(1264, 711).toFixed(2), '135.09');
  });

  test('both phone orientations share one short-edge logical size', () => {
    const portrait = readerDialogVmin(390, 844);
    const landscape = readerDialogVmin(844, 390);
    assert.ok(Math.abs(portrait - landscape) < 1e-9);
    assert.equal(portrait.toFixed(4), '3.9000');
    assert.equal((3.646 * portrait).toFixed(2), '14.22');
    assert.equal(defaultReaderTextHeight(390, 844).toFixed(2), '74.10');
  });

  test('degenerate viewports keep a readability floor', () => {
    assert.equal(readerDialogVmin(0, 0), READER_DIALOG_MIN_VMIN_PX);
    assert.ok(readerDialogVmin(320, 480) >= READER_DIALOG_MIN_VMIN_PX);
    assert.ok(defaultReaderTextHeight(320, 480) > 55);
  });

  test('all orientations and aspect ratios share the 1920x1080 short-edge reference', () => {
    assert.equal(UI_REFERENCE_SHORT_EDGE, 1080);
    assert.equal(UI_REFERENCE_VMIN, 10.8);
    assert.equal(readerViewportScale(1920, 1080), 1);
    assert.equal(readerViewportScale(3840, 2160), 2);
    assert.equal(readerViewportScale(2560, 1600), 1600 / 1080);
    assert.equal(readerViewportScale(844, 390), readerViewportScale(390, 844));
    assert.ok(readerViewportScale(390, 844) < 844 / 1920);
    assert.equal(readerUsesNormalizedLayout(), true);
    assert.equal(readerUsesNormalizedLayout(), true);
    assert.ok(teller.includes('readerViewportScale(logical.width, logical.height)'));
    assert.ok(teller.includes('root.dataset.logicalCompact = String(isCompactViewport(logical.width, logical.height));'));
    assert.ok(teller.includes("'--reader-control-scale',\n    String(Math.max(0.55, viewportScale) * controlScale),"));
  });

  test('dialogue and UI scale uniformly from the 1920x1080 base', () => {
    assert.ok(Math.abs(readerDialogVmin(1920, 1080) - 10.8) < 1e-9);
    assert.ok(Math.abs(readerDialogVmin(3840, 2160) - 21.6) < 1e-9);
    assert.ok(Math.abs(readerDialogVmin(2560, 1600) - 16) < 1e-9);
    assert.equal(defaultReaderTextHeight(1920, 1080).toFixed(2), (19 * 10.8).toFixed(2));
    assert.ok(scene.includes('--dialog-vmin: calc(10.8px * var(--reader-viewport-scale, 1)\n    * var(--reader-textbox-scale, 1));'));
    assert.ok(scene.includes('--dialog-layout-width: min('));
    assert.ok(scene.includes('width: var(--dialog-layout-width);'));
    assert.ok(scene.includes('calc(100% - var(--dialog-safe-left) - var(--dialog-safe-right))'));
    assert.ok(scene.includes('env(safe-area-inset-left, 0px)'));
    assert.ok(scene.includes('font-size: calc(\n    3.646 * var(--dialog-vmin)'));
    assert.ok(!scene.includes('width: min(120vmin'));
    assert.ok(!scene.includes('calc(3.646vmin'));

    assert.ok(scene.includes('--toolbar-scale: var(\n    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))\n  );'));
    assert.ok(scene.includes('--toolbar-button: calc(78px * var(--toolbar-scale));'));
    assert.ok(scene.includes('--toolbar-icon: calc(39px * var(--toolbar-scale));'));
    assert.ok(scene.includes('--toolbar-label-size: calc(26px * var(--toolbar-scale));'));
    assert.ok(scene.includes('width: var(--toolbar-button);'));
    assert.ok(scene.includes('font-size: var(--toolbar-label-size);'));
    assert.ok(scene.includes('--reader-control-scale'));
  });

  test('right-edge pill resizes width and vertical resizing stays on the speaker tab', () => {
    assert.ok(scene.includes('resize-handle-side'));
    assert.ok(scene.includes('startWidthResize'));
    assert.ok(scene.includes('moveWidthResize'));
    assert.ok(scene.includes('endWidthResize'));
    assert.ok(scene.includes('props.textWidth'));
    assert.ok(scene.includes('update:textWidth'));
    assert.ok(scene.includes('@pointerdown="startBoxResize"'));
    assert.ok(scene.includes('@pointermove="moveBoxResize"'));
    assert.ok(scene.includes('@pointerup="endBoxResize"'));
    assert.ok(scene.includes('@pointercancel="endBoxResize"'));
    assert.ok(scene.includes('width: min(100%, var(--dialog-bevel-end));'));
    assert.ok(scene.includes('touch-action: none;'));
    assert.ok(scene.includes('cursor: ns-resize;'));
    assert.ok(scene.includes('cursor: ew-resize;'));
    assert.ok(!scene.includes('Drag vertically to resize the textbox'));
    assert.ok(!scene.includes('Drag horizontally to resize the textbox'));
    assert.ok(teller.includes(':text-width="settings.textWidth"'));
    assert.ok(teller.includes('@update:text-width="updateTextWidth"'));
    assert.ok(teller.includes('@reset:text-width="resetTextWidth"'));
  });

  test('JS measurements share the unified UI unit and react to orientation/viewport', () => {
    assert.ok(scene.includes('readerViewportScale, UI_REFERENCE_VMIN'));
    assert.ok(scene.includes('UI_REFERENCE_VMIN * readerViewportScale(width, height)'));
    assert.ok(scene.includes('viewportSize.value = logicalViewportSize();'));
    assert.ok(scene.includes('new ResizeObserver(measureStage)'));
    assert.ok(scene.includes("window.addEventListener('orientationchange', countViewportResize);"));
    assert.ok(scene.includes("window.visualViewport?.addEventListener('resize', countViewportResize);"));
    assert.ok(teller.includes('UI_REFERENCE_VMIN * readerViewportScale(width, height)'));
    assert.ok(!teller.includes('17.914 * vmin'));
    assert.ok(teller.includes("window.addEventListener('orientationchange', updateViewport);"));
  });
});

describe('fixed toolbar/timeline controls and compact mobile timeline', () => {
  test('timeline toggle scales with the unified 1920x1080 UI unit', () => {
    assert.ok(videoLayer.includes('--timeline-scale: var(\n    --reader-control-scale, var(--reader-ui-unit-scale, var(--reader-ui-scale, 1))\n  );'));
    assert.ok(videoLayer.includes('height: calc(37.5px * var(--timeline-scale));'));
    assert.ok(videoLayer.includes('font-size: calc(33px * var(--timeline-scale));'));
    assert.ok(videoLayer.includes('padding: 0 max(calc(18px * var(--timeline-scale)),'));
    assert.ok(teller.includes('const chamfer = parseFloat('));
    assert.ok(teller.includes(') || 10.5;'));
  });

  test('mobile timeline is a compact border-box panel with 92px nodes', () => {
    assert.ok(teller.includes('@media (max-width: 900px), (max-height: 540px) {'));
    assert.ok(teller.includes(
      'width: min(360px, calc(var(--viewport-width, 100dvw) - 16px));',
    ));
    assert.ok(teller.includes('box-sizing: border-box;'));
    assert.ok(teller.includes('padding: 6px 8px 8px;'));
    assert.ok(teller.includes('font-size: 10.5px;'));
    assert.ok(teller.includes('width: 10px;\n    height: 10px;'));
    assert.ok(teller.includes('flex: 0 0 var(--timeline-node-width, 92px);'));
    assert.ok(teller.includes('max-width: calc(100% - var(--timeline-node-width, 92px));'));
    assert.ok(teller.includes('min-height: 0;'));
    assert.ok(!teller.includes('min-height: 4.8em;'));
    assert.ok(!teller.includes('-webkit-line-clamp: 3;'));
    // Narrow portrait puts the fixed-size timeline toggle on its own row.
    assert.ok(videoLayer.includes('top: calc(calc(72px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)))'));
    assert.ok(videoLayer.includes('html.force-landscape .timeline-widget {'));
    assert.ok(videoLayer.indexOf('html.force-landscape .timeline-widget {')
      > videoLayer.indexOf('top: calc(calc(72px * var(--reader-ui-unit-scale, var(--reader-ui-scale, 1)))'));
    assert.match(teller, /:style="\{ '--timeline-node-width': `\$\{timelineNodeWidth\}px` \}"/);
    assert.match(teller, /'--timeline-progress-width': `\$\{timelineProgressPx\}px`,/);
    assert.ok(teller.includes('background: #fdb300;'));
  });

  test('timeline node width and orange progress rail agree across viewports', () => {
    assert.equal(TIMELINE_NODE_WIDTH, 132);
    assert.equal(TIMELINE_COMPACT_NODE_WIDTH, 92);
    assert.equal(timelineNodeWidthForViewport(1264, false), 132);
    assert.equal(timelineNodeWidthForViewport(1024, false), 132);
    assert.equal(timelineNodeWidthForViewport(1024, true), 92);
    assert.equal(timelineNodeWidthForViewport(390, false), 92);
    assert.equal(timelineNodeWidthForViewport(844, true), 92);
    const parts = [{ key: 'a' }, { key: 'b' }, { key: 'c', current: true }];
    assert.equal(timelineProgressWidth(parts, 'x'), 264);
    assert.equal(timelineProgressWidth(parts, 'x', 92), 184);
    assert.equal(timelineProgressWidth(parts, 'x', TIMELINE_COMPACT_NODE_WIDTH), 92 * 2);
  });
});

describe('mobile stage selection', () => {
  test('homescreen logo, titlecards and stage map scale in landscape lock', () => {
    // CSS may be formatted or minified by build tooling; compare whitespace-free.
    const compact = (text: string) => text.replace(/\s+/g, '');
    const has = (source: string, snippet: string) => compact(source).includes(compact(snippet));
    const home = read('src/components/simulator/ReadingOrderView.vue');
    const card = read('src/components/simulator/StoryCard.vue');
    const viewport = read('src/story/viewport.ts');
    assert.ok(has(home, '@media (max-width: 700px), (max-height: 540px)'));
    assert.ok(has(home, 'font-size: clamp(11px, min(3.2vw, 3.6vh), 15px);'));
    assert.ok(has(home, '.brand-tololo { display:block;'));
    assert.ok(has(home, '.brand-title { flex-direction:row;'));
    assert.ok(has(home, '.reading-nav { gap:.25em .45em; margin-bottom:.8em; overflow-x: clip; scrollbar-width: none;'));
    assert.ok(has(home, 'content:"\u25c6";'));
    assert.ok(has(home, '.nav-item:before { content:""; position:absolute; left:calc(-.35em - 1px);'));
    assert.ok(home.includes('class="nav-divider"'));
    assert.ok(has(home, '.topbar-tabs { margin-top:.45em; flex-wrap:wrap;'));
    assert.ok(has(home, '.reading-topbar { position:relative; padding:.6em max(.75em, var(--stage-safe-right, 0px)) 0 max(.75em, var(--stage-safe-left, 0px));'));
    assert.ok(has(home, '.reading-body { padding:.9em max(.8em, var(--stage-safe-right, 0px)) calc(4em + var(--stage-safe-bottom, 0px)) max(1.6em, var(--stage-safe-left, 0px));'));
    assert.ok(has(home, '.next-unread-fab { right:max(.7rem, var(--stage-safe-right, 0px)); bottom:max(.7rem, var(--stage-safe-bottom, 0px));'));
    assert.ok(!home.includes('env(safe-area-inset'));
    assert.ok(has(home, '.topbar-tabs::-webkit-scrollbar { display:none; }'));
    assert.ok(has(card, '.story-card::before { left: -1.25em; }'));
    assert.ok(has(home, 'grid-template-areas: "brand lang" "stores data";'));
    assert.ok(has(home, '.topbar-data { grid-area: data;'));
    assert.ok(has(home, '.reading-nav { position: static; width: auto; max-width: 100%;'));
    assert.ok(has(home, 'overflow-x: hidden;'));
    assert.ok(card.includes('container-type: inline-size;'));
    const titleBase = card.slice(
      card.indexOf('.card-title {'),
      card.indexOf('.card-title.chapter-banner {'),
    );
    assert.ok(has(titleBase, 'font-size: inherit;'));
    const compactCard = card.slice(card.indexOf('@media (max-width: 700px), (max-height: 540px) {'));
    assert.ok(has(compactCard, 'font-size: clamp(0.7em, 1.8cqw, 1em);'));
    assert.ok(has(home, '@media (min-width: 701px) and (max-height: 540px) { .reading-home { font-size: 16px;'));
    assert.ok(has(teller, 'html.force-landscape .timeline-track {'));
    assert.ok(has(teller, 'touch-action: pan-x pan-y;'));
    assert.ok(simulator.includes('html.force-landscape body > .n-modal-container'));
    assert.ok(chartSrc.includes('adaptRotatedEvent'));
    assert.ok(chartSrc.includes('ref="chartRoot"'));
    assert.ok(viewport.includes('export function rotatedScreenToLogicalPoint('));
  });

  test('rotated stage-map gestures pan along logical horizontal from physical vertical drags', () => {
    // Measured rotated .vue-flow screen AABB on a 390x844 forced-landscape phone.
    const rect = { left: 54.546875, top: 18, right: 288.546875 };
    const point = (clientX: number, clientY: number) => {
      const synthetic = rotatedScreenToContainerClientPoint(clientX, clientY, rect);
      // d3-zoom and Vue Flow subtract the rotated container's screen AABB.
      return { x: synthetic.x - rect.left, y: synthetic.y - rect.top };
    };
    const start = point(171.5, 423);
    assert.equal(start.x, 405);
    assert.equal(start.y, 117.046875);
    // Dragging down the physical portrait screen pans the logical landscape X axis.
    const down = point(171.5, 523);
    assert.equal(down.x - start.x, 100);
    assert.equal(down.y - start.y, 0);
    // Dragging left across the physical screen pans the logical landscape Y axis.
    const left = point(71.5, 423);
    assert.equal(left.x - start.x, 0);
    assert.equal(left.y - start.y, 100);

    // Cover touch/mouse/wheel gestures, not just pointer events, with view set
    // so d3-zoom's dragDisable(event.view) works on synthetic mouse events.
    const compact = (text: string) => text.replace(/\s+/g, '');
    const has = (source: string, snippet: string) => compact(source).includes(compact(snippet));
    assert.ok(has(chartSrc, "'touchstart', 'touchmove', 'touchend', 'touchcancel'"));
    assert.ok(has(chartSrc, "'mousedown', 'mousemove', 'mouseup', 'dblclick'"));
    assert.ok(has(chartSrc, "'wheel'"));
    assert.ok(chartSrc.includes('new TouchEvent('));
    assert.ok(chartSrc.includes('new MouseEvent('));
    assert.ok(chartSrc.includes('new WheelEvent('));
    assert.ok(chartSrc.includes('new PointerEvent('));
    assert.ok(has(chartSrc, 'view: window,'));
    assert.ok(has(chartSrc, 'window.addEventListener(type, adaptRotatedEvent, true)'));
    assert.ok(has(chartSrc, 'rotatedScreenToContainerClientPoint('));
  });

  test('stage-map flick inertia decays smoothly and minimap scales from 1920x1080', () => {
    const flick = smoothPanVelocity(null, 80, 0, 40);
    assert.deepEqual(flick, { x: 2, y: 0 });
    const smoothed = smoothPanVelocity(flick, 40, 0, 40);
    assert.ok(smoothed && smoothed.x > 1 && smoothed.x < 2);
    assert.equal(smoothPanVelocity(flick, 100, 0, 120), null);
    // A released flick keeps moving for several frames before settling.
    if (!flick) throw new Error('expected initial pan velocity');
    let velocity = { ...flick };
    let distance = 0;
    let frames = 0;
    while (frames < 300) {
      const { delta, next, active } = chartInertiaStep(velocity, 16);
      distance += delta.x;
      velocity = next;
      frames += 1;
      if (!active) break;
    }
    assert.ok(frames > 20 && frames < 200);
    assert.ok(distance > 200);
    assert.ok(Math.hypot(velocity.x, velocity.y) < CHART_INERTIA_MIN_SPEED);

    const compact = (text: string) => text.replace(/\s+/g, '');
    const has = (source: string, snippet: string) => compact(source).includes(compact(snippet));
    assert.ok(has(chartSrc, 'constMINIMAP_BASE_WIDTH=360;'));
    assert.ok(has(chartSrc, 'constMINIMAP_BASE_HEIGHT=270;'));
    assert.ok(has(chartSrc, 'Math.max(0.48,readerViewportScale(width,height))'));
    assert.ok(has(chartSrc, 'opacity:0.65;'));
    assert.ok(has(chartSrc, 'mask-color="#00000088"'));
    assert.ok(has(chartSrc, ':width="minimapSize.width":height="minimapSize.height"'));
    assert.ok(has(chartSrc, 'chartInertiaStep(velocity,now-last)'));
    assert.ok(has(chartSrc, 'panBy({x:delta.x,y:delta.y})'));
  });

  test('map modal lives at the always-mounted simulator root, outside the lazy drawer', () => {
    assert.ok(simulator.includes(
      "const StoryChart = defineAsyncComponent(() => import('./StoryChart.vue'));",
    ));
    assert.ok(simulator.includes('const showStageMap = ref(false);'));
    assert.ok(simulator.includes('stageMapEp.value = ep;'));
    assert.ok(simulator.includes('showStageMap.value = true;'));
    assert.ok(simulator.includes('v-model:show="showStageMap"'));
    assert.ok(simulator.includes('class="story-map-modal"'));
    assert.ok(simulator.includes('<span>Stage selection</span>'));
    assert.ok(simulator.includes('v-if="showStageMap" :ep-name="stageMapEp"'));
    assert.ok(simulator.includes(':focus-key="stageMapFocus" @update:value="selectStageFromMap"'));
    assert.ok(simulator.includes('@open-map="openMap"'));
    assert.ok(!simulator.includes('storyList.value?.openMap'));
    // The modal must not be nested inside the drawer content.
    const drawerEnd = simulator.indexOf('</n-drawer>');
    const modalIndex = simulator.indexOf('v-model:show="showStageMap"');
    assert.ok(modalIndex > drawerEnd && modalIndex > 0);
  });

  test('drawer menu mirrors the home tabs and no longer owns the chart modal', () => {
    assert.ok(list.includes('homeMenu(props.section ?? \'all\')'));
    assert.ok(!list.includes("'Stage selection']"));
    assert.ok(!list.includes('chapterPresets'));
    assert.ok(!list.includes('story-map-modal'));
    assert.ok(!list.includes('showMap'));
    assert.ok(!list.includes('StoryChart'));
    [list, simulator, teller, chart].forEach((source) => {
      const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
      const visibleText = withoutBlockComments.replace(/^\s*\/\/.*$/gm, '');
      assert.ok(!visibleText.includes('Storyline Connections'), 'visible legacy label remains');
      assert.ok(!visibleText.includes('Stage selection interface'));
    });
  });

  test('stage chart supports touch panning and fits short landscape modals', () => {
    assert.ok(chart.includes('touch-action: none;'));
    assert.ok(chart.includes(
      'height: clamp(220px, calc(var(--viewport-height, 100dvh) * 0.6), 520px);',
    ));
    assert.ok(simulator.includes('max-width: calc(var(--viewport-width, 100vw)\n    - var(--stage-safe-left, 0px) - var(--stage-safe-right, 0px) - 16px);'));
    assert.ok(simulator.includes('width: calc(var(--viewport-width, 100vw) - 16px);'));
  });
});

describe('live viewport resize reactivity', () => {
  test('sprite geometry follows container resize, orientation and center changes', () => {
    assert.ok(sprite.includes('new ResizeObserver(updateImageProperties)'));
    assert.ok(sprite.includes("window.addEventListener('orientationchange', updateImageProperties);"));
    assert.ok(sprite.includes('props.center,'));
    assert.ok(sprite.includes('containerObserver.observe(props.container)'));
    assert.ok(sprite.includes('containerObserver?.disconnect();'));
  });

  test('native effects and CG dirt respond to viewport/container changes', () => {
    assert.ok(nativeFx.includes('new ResizeObserver(handleViewportResize)'));
    assert.ok(nativeFx.includes("window.addEventListener('orientationchange', handleViewportResize);"));
    assert.ok(nativeFx.includes('resizeObserver?.disconnect();'));
    assert.ok(dirtyFx.includes('new ResizeObserver(handleResize)'));
    assert.ok(dirtyFx.includes('resizeObserver.observe(root.value)'));
  });
});

describe('viewport geometry does not depend on pointer capability', () => {
  test('compact layout is decided by viewport dimensions only', () => {
    assert.equal(isCompactViewport(390, 844), true);
    assert.equal(isCompactViewport(844, 390), true);
    assert.equal(isCompactViewport(1366, 768), false);
    assert.equal(isCompactViewport(2560, 1600), false);
    assert.equal(readerUsesNormalizedLayout(), true);
    assert.equal(readerUsesNormalizedLayout(), true);
    assert.equal(timelineUsesCompactLayout(844, 390), true);
    assert.equal(timelineUsesCompactLayout(1366, 768), false);
  });

  test('reader components no longer switch layout on pointer: coarse', () => {
    [scene, teller, simulator, chart].forEach((source) => {
      assert.ok(!source.includes('(pointer: coarse)'));
      assert.ok(!source.includes("matchMedia('(pointer: coarse)')"));
    });
    assert.ok(teller.includes('usesLandscapeLockControl(width, height)'));
    assert.ok(teller.includes("window.screen?.orientation?.addEventListener?.('change', updateViewport);"));
  });
});

describe('reading home offline gating and navigation', () => {
  const compact = (text: string) => text.replace(/\s+/g, '');
  const has = (source: string, snippet: string) => compact(source).includes(compact(snippet));
  const home = read('src/components/simulator/ReadingOrderView.vue');
  const card = read('src/components/simulator/StoryCard.vue');

  test('offline home cards gray out unless their download is saved', () => {
    assert.ok(home.includes("import { offlineMode } from '../../story/onlineStatus';"));
    assert.ok(has(home, `function offlineUnavailable(
  status: ReturnType<typeof slotOfflineStatus>,
  slotKey?: string,
): boolean {
  return offlineMode.value && status !== 'saved'
    && !(slotKey && slotSavedOffline(slotKey));
}`));
    assert.equal(
      home.match(/:offline-disabled="entryCardOfflineDisabled\(entry\)"/g)?.length,
      2,
    );
    assert.ok(has(home, ':offline-disabled="skinCardOfflineDisabled(skin)"'));
    assert.ok(has(home, ':offline-disabled="collectionEntryCardOfflineDisabled(entry)"'));
    assert.ok(has(home, `function entryCardOfflineDisabled(entry: ResolvedReadingEntry): boolean {
  const key = entryOfflineKey(entry);
  return offlineUnavailable(entryOfflineStatus(entry), key);
}`));
    assert.ok(has(home, ':offline-disabled="chapterCardOfflineDisabled(chapter)"'));
    assert.ok(has(home, `function collectionChapterOfflineBlocked(chapter: Chapter): boolean {
  return offlineMode.value && !collectionChapterHasSavedEntry(chapter);
}`));
    assert.ok(has(home, `function collectionChapterHasSavedEntry(chapter: Chapter): boolean {
  return collectionChapterSavedOffline(activeTab.value, chapter);
}`));
    assert.ok(has(home, 'const resumeOfflineUnavailable = computed(() => {'));
    assert.ok(home.includes(':disabled="resumeOfflineUnavailable" @click="resume"'));
    assert.ok(has(home, `if (isCollectionTab.value) {
    if (collectionChapterOfflineBlocked(chapter)) {
      return;
    }
    expandedChapter.value = chapter;
    return;
  }`));
    const openEntry = home.slice(home.indexOf('function openEntry('), home.indexOf('function openChapter('));
    assert.ok(has(openEntry, 'const key = entrySlotKey(entry);'));
    assert.ok(has(openEntry, `if (offlineUnavailable(slotOfflineStatus(key), key)) {
    return;
  }`));
    const openSkin = home.slice(home.indexOf('function openSkin('), home.indexOf('function collectionEntryOfflineKey('));
    assert.ok(has(openSkin, 'const key = skinOfflineKey(skin);'));
    assert.ok(has(openSkin, `if (offlineUnavailable(skinOfflineStatus(skin), key)) {
    return;
  }`));
    const openCollection = home.slice(home.indexOf('function openCollectionEntry('), home.indexOf('function coverOfChapters('));
    assert.ok(has(openCollection, 'const key = collectionEntryOfflineKey(entry);'));
    assert.ok(has(openCollection, `if (offlineUnavailable(collectionEntryOfflineStatus(entry), key)) {
    return;
  }`));

    assert.ok(card.includes('offlineDisabled?: boolean,'));
    assert.ok(has(card, `const unavailable = computed(() => (
  props.disabled === true || props.offlineDisabled === true
));`));
    assert.ok(card.includes('{ read, unavailable }'));
    assert.ok(card.includes('<button class="card-hit" :disabled="unavailable"'));
    const media = card.slice(
      card.indexOf('v-for="item in media"'),
      card.indexOf('v-for="item in credits"'),
    );
    assert.ok(has(media, ':disabled="unavailable"'));
    const credits = card.slice(
      card.indexOf('v-for="item in credits"'),
      card.indexOf('<!-- Footer stays'),
    );
    assert.ok(has(credits, ':disabled="unavailable"'));
    assert.ok(has(card, `function openMedia(item: EventMediaLink) {
  if (unavailable.value) {
    return;
  }`));
    assert.ok(has(card, `function openCredits(key: string) {
  if (unavailable.value) {
    return;
  }`));
    assert.ok(has(card, `.story-card.unavailable .card-inner,
.story-card.unavailable .card-inner:hover {
  filter: grayscale(1) brightness(0.78);
}`));
    assert.ok(has(card, `.card-media-link:disabled {
  filter: grayscale(1);
  opacity: 0.45;
  cursor: not-allowed;
}`));
  });

  test('offline mode skips chapter-start PVs', () => {
    const openKeys = home.slice(home.indexOf('function openKeys('), home.indexOf('function entryKicker('));
    const nextChapter = home.slice(
      home.indexOf('const nextUnfinishedChapter = computed('),
      home.indexOf('const resumePreview = computed('),
    );
    [openKeys, nextChapter].forEach((source) => {
      assert.ok(has(source, `const startMedia = !offlineMode.value && chapter
    ? eventStartLinks(chapter.name).find((link) => !isMediaPlayed(link.key))
    : undefined;`));
    });
  });

  test('homepage auto-scrolls to the last-read card only on initial open', () => {
    assert.ok(simulator.includes(`const initialHomeOpen = ref(
  parseReaderRoute(window.location.search, window.location.hash).name === 'home',
);`));
    assert.ok(simulator.includes(':auto-position-last-read="initialHomeOpen"'));
    assert.ok(simulator.includes('@initial-positioned="initialHomeOpen = false"'));
    const position = home.slice(
      home.indexOf('function positionHomeAtLastRead()'),
      home.indexOf('const resumeNextButton'),
    );
    assert.ok(position.includes('const last = container.querySelector<HTMLElement>('));
    assert.ok(position.includes('data-last-read="true"'));
    assert.ok(has(position, 'const offset = logicalTopOffset(container, last);'));
    assert.ok(has(position, 'container.scrollTop = Math.max(0, container.scrollTop + offset - topbarHeight - 140);'));
    const bind = home.slice(home.indexOf('function bindHomeScroll()'), home.indexOf('onMounted(bindHomeScroll)'));
    assert.ok(has(bind, `const shouldPosition = props.autoPositionLastRead === true;
  if (shouldPosition) {
    emit('initial-positioned');
  }`));
    assert.ok(has(bind, `if (!shouldPosition || !container || !content || !resumeKey.value) {
      return;
    }`));
    assert.ok(bind.includes('new ResizeObserver(reposition)'));
    assert.ok(bind.includes("addEventListener('wheel', stop"));
    assert.ok(bind.includes("addEventListener('touchstart', stop"));
    assert.ok(bind.includes("addEventListener('pointerdown', stop"));
    assert.ok(home.includes("addEventListener('scroll', updateTopNextVisibility, { passive: true })"));
    assert.ok(home.includes('nextTick(() => {'));
    assert.ok(home.includes('function updateActiveSection()'));
    assert.ok(home.includes(':data-last-read='));
  });

  test('home PV/ED/credits restores the home tab and scroll position', () => {
    const openMedia = simulator.slice(
      simulator.indexOf('function openMediaFromMenu('),
      simulator.indexOf('function resumeStoryFromHome('),
    );
    assert.ok(has(openMedia, `const home = document.querySelector<HTMLElement>('.reading-home');
  homeMediaReturn = home
    ? { tab: homeTab.value, scrollTop: home.scrollTop }
    : undefined;`));
    const goHome = simulator.slice(
      simulator.indexOf('function goHome()'),
      simulator.indexOf('function onStoryTellerHome('),
    );
    assert.ok(has(goHome, `const homeReturn = standaloneMedia.value ? homeMediaReturn : undefined;
  homeMediaReturn = undefined;`));
    assert.ok(has(goHome, "homeTab.value = homeReturn?.tab ?? 'reading';"));
    assert.ok(has(goHome, `if (homeReturn) {
    nextTick(() => {
      const container = document.querySelector<HTMLElement>('.reading-home');
      if (container) {
        container.scrollTop = homeReturn.scrollTop;
      }
    });
  }`));
  });

  test('fake landscape TOC uses logical rotated offsets and topbar height', () => {
    assert.ok(home.includes("import { forceLandscapeActive, logicalViewportSize } from '../../story/viewport';"));
    assert.ok(has(home, `function logicalTopOffset(container: HTMLElement, element: Element): number {
  const containerRect = container.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();
  return forceLandscapeActive()
    ? containerRect.right - elementRect.right
    : elementRect.top - containerRect.top;
}`));
    assert.ok(has(home, `function logicalTopbarHeight(): number {
  const rect = document.querySelector('.reading-topbar')?.getBoundingClientRect();
  if (!rect) {
    return 0;
  }
  return forceLandscapeActive() ? rect.width : rect.height;
}`));
    const active = home.slice(
      home.indexOf('function updateActiveSection()'),
      home.indexOf('function scrollToNextUnread('),
    );
    assert.ok(has(active, 'const threshold = logicalTopbarHeight() + 140;'));
    assert.ok(has(active, 'let current = headings[0].id;'));
    assert.ok(has(active, 'if (logicalTopOffset(container, heading) <= threshold) {'));
    assert.ok(!active.includes('getBoundingClientRect().top'));
    const next = home.slice(
      home.indexOf('function scrollToNextUnread('),
      home.indexOf('const resumeNextButton'),
    );
    assert.ok(has(next, 'const topbar = logicalTopbarHeight();'));
    assert.ok(has(next, 'const offset = logicalTopOffset(container, entry);'));
    assert.ok(has(next, 'top: Math.max(0, container.scrollTop + offset - topbar - 150),'));
    assert.ok(!next.includes('getBoundingClientRect().top'));
    assert.ok(has(home, 'const viewportHeight = forceLandscapeActive()\n    ? logicalViewportSize().height\n    : window.innerHeight;'));
    assert.ok(has(home, '.reading-home { height:100vh; height:var(--viewport-height, 100dvh);'));
  });
});
