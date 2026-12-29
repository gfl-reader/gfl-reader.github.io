import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATIVE_FX, nativeFxAbovePortraits } from '../src/story/nativeCommonFx';
import ORDERS from '../src/data/native-common-fx-orders.json';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('AVG FX and overlay stacking', () => {
  it('places rain/fire ambient FX between background and portraits, below dialogue and controls', () => {
    const scene = read('../src/components/viewer/StoryScene.vue');
    const common = read('../src/components/viewer/CommonEffectsLayer.vue');
    const dirty = scene.indexOf('<cg-effects-layer');
    const ambient = scene.indexOf('<slot name="ambientFx"');
    const sprites = scene.indexOf('<transition-group name="sprite"');
    const effectUi = scene.indexOf('<slot name="effectUi"></slot>');
    const options = scene.indexOf('<div class="options"');
    const dialog = scene.indexOf('<div ref="dialogRoot" class="dialog"');
    expect(dirty).toBeGreaterThan(-1);
    expect(ambient).toBeGreaterThan(dirty);
    expect(sprites).toBeGreaterThan(ambient);
    expect(effectUi).toBeGreaterThan(sprites);
    expect(options).toBeGreaterThan(effectUi);
    expect(dialog).toBeGreaterThan(effectUi);
    const spritesCss = scene.slice(scene.indexOf('\n.sprites {'), scene.indexOf('\n.sprites {') + 180);
    expect(spritesCss).toContain('z-index: 1;');
    const dialogCss = scene.slice(scene.indexOf('\n.dialog {'), scene.indexOf('\n.dialog {') + 2200);
    expect(dialogCss).toContain('position: absolute;\n  z-index: 4;');
    const optionsCss = scene.slice(scene.indexOf('\n.story .options {'), scene.indexOf('\n.story .options {') + 230);
    expect(optionsCss).toContain('z-index: 5;');
    const toolbarCss = scene.slice(scene.indexOf('\n.story-background .button-slot {'), scene.indexOf('\n.story-background .button-slot {') + 1200);
    expect(toolbarCss).toContain('z-index: 10;');
    expect(common).toContain('Native ambient PSR orders 41-49');
    expect(common).not.toContain('z-index: 4;');
    expect(common).not.toContain('z-index: 5;');
    expect(common).not.toContain('z-index: 6;');
    const maskCss = scene.slice(scene.indexOf('\n.prologue-black-mask {'), scene.indexOf('\n.prologue-black-mask {') + 130);
    expect(maskCss).toContain('z-index: 3;');
    const globalFx = read('../src/components/viewer/GlobalVisualEffectOverlay.vue');
    expect(globalFx).toContain('z-index: 4;');
    expect(10).toBeGreaterThan(4);
  });

  it('splits native descriptors into below-portrait ambient and above-portrait UI tiers', () => {
    const teller = read('../src/components/viewer/StoryTeller.vue');
    const native = read('../src/components/viewer/NativeCommonFxOverlay.vue');
    expect(teller).toContain('const nativeAbovePortraitFxCodes = computed(\n  () => nativeFxCodes.value.filter(nativeFxAbovePortraits),\n);');
    expect(teller).not.toContain('NATIVE_ABOVE_PORTRAIT_CODES');
    expect(teller).toContain('const nativeBelowPortraitFxCodes = computed(() => nativeFxCodes.value.filter(');
    const ambientFxStart = teller.indexOf('<template #ambientFx="');
    expect(ambientFxStart).toBeLessThan(teller.indexOf('<template #effectUi>'));
    expect(teller.indexOf('<template #effectUi>')).toBeLessThan(teller.indexOf('<template #overlay>'));
    expect(teller.slice(ambientFxStart, teller.indexOf('<template #effectUi>'))).toContain('z-layer="belowPortraits"');
    expect(teller.slice(teller.indexOf('<template #effectUi>'), teller.indexOf('<template #overlay>'))).toContain('z-layer="abovePortraits"');
    expect(native).toContain("zLayer?: 'belowPortraits' | 'abovePortraits';");
    expect(native).toContain("'native-fx-above': zLayer === 'abovePortraits'");
    expect(native).toContain('.native-fx-ui.native-fx-above,\n.native-fx-canvas.native-fx-above {\n  z-index: 2;');
    expect(NATIVE_FX.CJ_fire.layers).toHaveLength(0);
    expect(NATIVE_FX.CJ_WC_piaofu.layers).toHaveLength(0);
    expect(NATIVE_FX['202406_Hit'].layers.length).toBeGreaterThan(0);
    expect(ORDERS.codes.CJ_rain.particleOrders).toEqual([43]);
    expect(NATIVE_FX.CJ_fire.particleOrders).toEqual([42, 41, 42]);
    expect(NATIVE_FX.CJ_fire.particles.map((p) => p.sortingOrder)).toEqual([42, 41, 42]);
    expect(NATIVE_FX.CJ_WC_piaofu.particleOrders).toEqual([55, 55]);
    expect(NATIVE_FX.CJ_piaodai.particleOrders).toEqual([50, 50]);
    expect(NATIVE_FX.AVG_xiaxue.particleOrders).toEqual([70]);
    expect(NATIVE_FX.changjing_huafen.particleOrders).toEqual([100]);
    expect(NATIVE_FX.Medal_item.layerOrder).toBe(60);
    expect(NATIVE_FX.Medal_item.particleOrders).toEqual([63, 64]);
    expect(NATIVE_FX.Medal_item.particles.map((p) => p.sortingOrder)).toEqual([63, 64]);
    expect(NATIVE_FX['202406_Hit'].layerOrder).toBe(50);
    expect(NATIVE_FX['202410_City_2'].layerOrder).toBe(55);
    expect(NATIVE_FX.NPC_TV_0.layerOrder).toBe(60);
    expect(NATIVE_FX['202412_LIVE'].layerOrder).toBe(60);
    ['CJ_rain', 'CJ_fire', 'AVG_qipao', 'CJX_avg_hb'].forEach((code) => {
      expect(nativeFxAbovePortraits(code), code).toBe(false);
    });
    expect(nativeFxAbovePortraits('CJ_snow')).toBe(false);
    expect(native).toContain('const orderedPools = [...rt.pools].sort((a, b) => a.spec.sortingOrder - b.spec.sortingOrder);');
    expect(native).toContain('const orderedCodes = [...visibleCodes.value].sort((a, b) => (');
    expect(native).toContain('(descriptor(a)?.layerOrder ?? 0) - (descriptor(b)?.layerOrder ?? 0)');
    ['CJ_WC_piaofu', 'CJ_piaodai', 'AVG_xiaxue', 'changjing_huafen', 'Medal_item',
      '202406_Hit', '202410_City_2', 'NPC_TV_0', '202412_LIVE', 'Saga_Ai_item'].forEach((code) => {
      expect(nativeFxAbovePortraits(code), code).toBe(true);
    });
  });

  it('puts the CG frame matte above portraits and UI cut-ins but below dialogue', () => {
    const dirty = read('../src/components/viewer/CgEffectsLayer.vue');
    const template = dirty.slice(dirty.indexOf('<template>'), dirty.indexOf('<style scoped>'));
    const frame = template.indexOf('ref="frameCanvas"');
    const backgroundRootEnd = template.indexOf('</div>', template.indexOf('ref="scratchCanvas"'));
    expect(frame).toBeGreaterThan(backgroundRootEnd);
    expect(template).toContain('class="cg-effects-layer__frame"');
    const frameCss = dirty.slice(dirty.indexOf('.cg-effects-layer__frame {'));
    expect(frameCss).toContain('z-index: 3;');
    const native = read('../src/components/viewer/NativeCommonFxOverlay.vue');
    expect(native).toContain('.native-fx-canvas.native-fx-above {\n  z-index: 2;');
    const scene = read('../src/components/viewer/StoryScene.vue');
    const spritesCss = scene.slice(scene.indexOf('\n.sprites {'), scene.indexOf('\n.sprites {') + 180);
    expect(spritesCss).toContain('z-index: 1;');
  });

  it('keeps native masks/transition overlays above dialogue while moving common FX out of overlay', () => {
    const teller = read('../src/components/viewer/StoryTeller.vue');
    const overlayStart = teller.indexOf('<template #overlay>');
    const overlay = teller.slice(overlayStart, teller.indexOf('</template>', overlayStart));
    expect(overlay).toContain('<global-visual-effect-overlay');
    expect(overlay).not.toContain('<common-effects-layer');
    expect(overlay).not.toContain('<native-common-fx-overlay');
    expect(overlay).toContain('node-transition-veil');
  });
});
