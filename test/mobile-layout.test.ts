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
const sprite = read('src/components/media/SpriteImage.vue');
const nativeFx = read('src/components/viewer/NativeCommonFxOverlay.vue');
const dirtyFx = read('src/components/viewer/CgEffectsLayer.vue');

describe('device-normalized dialogue sizing', () => {
  test('desktop 1264x711 keeps the exact native design unit and text height', () => {
    assert.equal(readerDialogVmin(1264, 711).toFixed(4), '7.1100');
    assert.equal(defaultReaderTextHeight(1264, 711).toFixed(2), (17.914 * 7.11).toFixed(2));
    assert.equal(defaultReaderTextHeight(1264, 711).toFixed(2), '127.37');
  });

  test('both phone orientations share one logical size larger than vmin', () => {
    const portrait = readerDialogVmin(390, 844);
    const landscape = readerDialogVmin(844, 390);
    assert.equal(portrait, landscape);
    assert.equal(portrait.toFixed(4), '4.7475');
    assert.ok(portrait > Math.min(390, 844) / 100, 'long-edge scaling exceeds tiny portrait vmin');
    assert.equal((3.646 * portrait).toFixed(2), '17.31');
    assert.equal(defaultReaderTextHeight(390, 844).toFixed(2), '85.05');
  });

  test('very small viewports keep a readability floor', () => {
    assert.equal(readerDialogVmin(320, 480), READER_DIALOG_MIN_VMIN_PX);
    assert.equal(readerDialogVmin(0, 0), READER_DIALOG_MIN_VMIN_PX);
    assert.ok(defaultReaderTextHeight(320, 480) > 80);
  });

  test('landscape phones use native horizontal dialogue sizing in landscape lock', () => {
    assert.equal(readerUsesNormalizedLayout(844, 390), false);
    assert.equal(readerDialogVmin(844, 390, 'native'), 3.9);
    assert.equal(readerUsesNormalizedLayout(390, 844), true);
    assert.ok(teller.includes(
      'readerUsesNormalizedLayout(logical.width, logical.height)',
    ));
    assert.ok(scene.includes('html[data-logical-compact="false"] .dialog {'));
  });

  test('desktop aspects keep native vmin geometry instead of long-edge shrinking', () => {
    assert.equal(readerDialogVmin(2560, 1600, 'native'), 16);
    assert.equal(defaultReaderTextHeight(2560, 1600, 'native').toFixed(2), (17.914 * 16).toFixed(2));
    assert.equal(readerDialogVmin(1920, 1080, 'native'), 10.8);
    assert.ok(scene.includes('--dialog-vmin: 1vmin;'));
    assert.ok(scene.includes("readerUsesNormalizedLayout(width, height) ? 'normalized' : 'native'"));
  });

  test('StoryScene uses the normalized CSS vars, safe insets and fixed toolbar px', () => {
    assert.ok(scene.includes('--dialog-vmin: max(4.6215px, calc(max(100vw, 100vh) * 0.005625));'));
    assert.ok(scene.includes('--dialog-layout-width: min('));
    assert.ok(scene.includes('width: var(--dialog-layout-width);'));
    assert.ok(scene.includes('calc(100% - var(--dialog-safe-left) - var(--dialog-safe-right))'));
    assert.ok(scene.includes('env(safe-area-inset-left, 0px)'));
    assert.ok(scene.includes('--dialog-min-inset: 12px;'));
    assert.ok(scene.includes('font-size: calc(\n    3.646 * var(--dialog-vmin)'));
    assert.ok(scene.includes('18.23 * var(--dialog-vmin) * var(--reader-text-scale, 1)'));
    assert.ok(scene.includes('- 8.107 * var(--dialog-ui-vmin) * var(--reader-text-scale, 1)'));
    assert.ok(!scene.includes('width: min(120vmin'));
    assert.ok(!scene.includes('calc(3.646vmin'));

    assert.ok(scene.includes('--toolbar-button: 52px;'));
    assert.ok(scene.includes('--toolbar-icon: 26px;'));
    assert.ok(scene.includes('--toolbar-label-size: 20px;'));
    assert.ok(scene.includes('width: var(--toolbar-button);'));
    assert.ok(scene.includes('font-size: var(--toolbar-label-size);'));
    assert.ok(!scene.includes('width: 38px;'));
    assert.ok(!scene.includes('height: 38px;'));
    assert.ok(!scene.includes('font-size: 9px;'));
    assert.ok(!scene.includes('max-width: 23px;'));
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
    assert.ok(scene.includes('width: min(100%, calc(45.08 * var(--dialog-ui-vmin)));'));
    assert.ok(scene.includes('touch-action: none;'));
    assert.ok(scene.includes('cursor: ns-resize;'));
    assert.ok(scene.includes('cursor: ew-resize;'));
    assert.ok(!scene.includes('Drag vertically to resize the textbox'));
    assert.ok(!scene.includes('Drag horizontally to resize the textbox'));
    assert.ok(teller.includes(':text-width="settings.textWidth"'));
    assert.ok(teller.includes('@update:text-width="updateTextWidth"'));
    assert.ok(teller.includes('@reset:text-width="resetTextWidth"'));
  });

  test('JS measurements share the normalized unit and react to orientation/viewport', () => {
    assert.ok(scene.includes(
      "import { readerDialogVmin, readerUsesNormalizedLayout } from '../../story/readerLayout';",
    ));
    assert.ok(scene.includes('viewportSize.value = logicalViewportSize();'));
    assert.ok(scene.includes(
      'readerUsesNormalizedLayout(width, height) ? \'normalized\' : \'native\'',
    ));
    assert.ok(scene.includes('new ResizeObserver(measureStage)'));
    assert.ok(scene.includes("window.addEventListener('orientationchange', countViewportResize);"));
    assert.ok(scene.includes("window.visualViewport?.addEventListener('resize', countViewportResize);"));
    assert.ok(teller.includes("readerUsesNormalizedLayout(width, height) ? 'normalized' : 'native'"));
    assert.ok(!teller.includes('17.914 * vmin'));
    assert.ok(teller.includes("window.addEventListener('orientationchange', updateViewport);"));
  });
});

describe('fixed toolbar/timeline controls and compact mobile timeline', () => {
  test('timeline toggle keeps fixed desktop height, padding and font', () => {
    assert.ok(videoLayer.includes('--timeline-chamfer: 7px;'));
    assert.ok(videoLayer.includes('height: 25px;'));
    assert.ok(videoLayer.includes('font-size: 22px;'));
    assert.ok(videoLayer.includes('padding: 0 max(12px, calc(var(--timeline-chamfer) + 4px)) 0 12px;'));
    assert.ok(videoLayer.includes('height: 20px;'));
    assert.ok(!teller.includes('3.516vmin'));
    assert.ok(!teller.includes('3.094vmin'));
    assert.ok(!teller.includes('2.813vmin'));
    assert.ok(teller.includes('const chamfer = parseFloat('));
    assert.ok(teller.includes(') || 7;'));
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
    assert.ok(videoLayer.includes('top: calc(72px + var(--stage-safe-top, 0px));'));
    assert.ok(videoLayer.includes('html.force-landscape .timeline-widget {'));
    assert.ok(videoLayer.indexOf('html.force-landscape .timeline-widget {')
      > videoLayer.indexOf('top: calc(72px + var(--stage-safe-top, 0px));'));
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
    const home = read('src/components/simulator/ReadingOrderView.vue');
    const card = read('src/components/simulator/StoryCard.vue');
    const chartSrc = read('src/components/simulator/StoryChart.vue');
    const viewport = read('src/story/viewport.ts');
    assert.ok(home.includes('@media (max-width: 700px), (max-height: 540px)'));
    assert.ok(home.includes('font-size: clamp(11px, min(3.2vw, 3.6vh), 15px);'));
    assert.ok(home.includes('.brand-tololo {\n    display: none;'));
    assert.ok(home.includes('grid-template-areas:\n      "brand lang"\n      "stores data";'));
    assert.ok(home.includes('.topbar-data {\n    grid-area: data;'));
    assert.ok(home.includes('.reading-nav {\n    position: static;\n    width: auto;\n    max-width: 100%;'));
    assert.ok(home.includes('overflow-x: hidden;'));
    assert.ok(card.includes('container-type: inline-size;'));
    assert.ok(card.slice(card.indexOf('.card-title {'), card.indexOf('.card-title.chapter-banner {'))
      .includes('font-size: inherit;'));
    assert.ok(card.slice(card.indexOf('/* Only narrow portrait cards'))
      .includes('@media (max-width: 700px) {'));
    assert.ok(card.slice(card.indexOf('/* Only narrow portrait cards'))
      .includes('font-size: clamp(6px, 1.05cqw, 12px);'));
    assert.ok(home.includes('@media (min-width: 701px) and (max-height: 540px) {\n  .reading-home {\n    font-size: 16px;'));
    assert.ok(teller.includes('html.force-landscape .timeline-track {\n    touch-action: pan-y;'));
    assert.ok(simulator.includes('html.force-landscape body > .n-modal-container'));
    assert.ok(chartSrc.includes('adaptRotatedPointer'));
    assert.ok(viewport.includes('export function rotatedScreenToLogicalPoint('));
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
    assert.ok(simulator.includes('max-width: calc(var(--viewport-width, 100vw) - 16px);'));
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
    assert.equal(readerUsesNormalizedLayout(390, 844), true);
    assert.equal(readerUsesNormalizedLayout(1366, 768), false);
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
