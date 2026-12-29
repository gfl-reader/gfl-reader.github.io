import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';
import {
  NATIVE_SHOOT_PANEL_CUES, SHOOT_PANEL_PREFAB, createShootPanelAim,
  getNativeShootPanelCue, parseShootPanelTagBody, resolveShootPanelMotion,
  shootPanelFirstShotActions, shootPanelGamepadVector, shootPanelInitActions,
  shootPanelManualForShot, shootPanelMotionToken, stepShootPanelAim,
} from '../src/story/shootPanel';
import {
  SHOOT_PANEL_FX_EMITTERS, SHOOT_PANEL_FX_MESH_SIZE, SHOOT_PANEL_FX_PLANE_FLASH,
  SHOOT_PANEL_FX_PLANE_SHADER, SHOOT_PANEL_FX_SOFT_BLEND_MODE,
  SHOOT_PANEL_FX_SOFT_PARTICLE, SHOOT_PANEL_FX_VISUAL_DURATION_MS,
  SHOOT_PANEL_TWEEN_GROUPS, createShootPanelFxParticles, createShootPanelFxRandom,
  sampleShootPanelFx, sampleShootPanelFxCurve, sampleShootPanelFxGeometry,
  sampleShootPanelFxGradient, sampleShootPanelFxMinMax, sampleShootPanelFxParticles,
  sampleShootPanelFxPlaneFlash, sampleShootPanelFxPlaneFragment,
  sampleShootPanelFxPlaneGrabUv,
  sampleShootPanelFxSoftDepthFade, sampleShootPanelEase, sampleShootPanelTweenRow,
} from '../src/story/shootPanelFx';
import {
  SHOOT_PANEL_ASSETS, SHOOT_PANEL_FX_TEXTURE_URLS, SHOOT_PANEL_FX_TEXTURES,
  SHOOT_PANEL_LIVE2D_LAYOUT,
} from '../src/story/shootPanelAssets';
import {
  addShootPanelPostProcess203, destroyShootPanelPostProcess,
  disableShootPanelPostProcessOnComplete, initShootPanelPostProcess,
  isShootPanelPostProcessActive, resetShootPanelPostProcess,
  shootPanelPostProcessComponentExists,
} from '../src/story/shootPanelPostProcess';
import {
  SHOOT_PANEL_POSTPROCESS_PROFILE, shootPanelNeutralParams,
} from '../src/story/shootPanelPostProcessProfile';

const read = (relative: string) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const pngSize = (relative: string) => {
  const b = fs.readFileSync(new URL(relative, import.meta.url));
  expect(b.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

const RAW_TAGS = [
  'shootingCount=1%%picturename=NPC_William_live2d_2_New_Live2D%%path=AVGPicPrefabs%%bgnum=890%%manualCount=1,,%%waitMotion=-110%%shootMotion=201%%gunShootMotion=203%%gunWaitMotion=-110%%audio=AVG_Pistol-0.2,AVG_Pistol-0.6,AVG_Pistol-1,AVG_Tinnitus-1%%tween=11-0.1,11-0.4,11-0.7,12-1.55',
  'shootingCount=1%%picturename=NPC_William_live2d_2_New_Live2D%%path=AVGPicPrefabs%%bgnum=890%%manualCount=1%%waitMotion=111%%shootMotion=202%%gunShootMotion=201%%gunWaitMotion=-110%%audio=AVG_Pistol-0.2,AVG_Pistol-0.6,AVG_Pistol-1,AVG_Tinnitus-1%%tween=13-0,11-0.1,11-0.4,11-0.7,12-1.5',
  'shootingCount=1%%picturename=NPC_William_live2d_2_New_Live2D%%path=AVGPicPrefabs%%bgnum=890%%manualCount=1%%waitMotion=112%%shootMotion=203%%gunShootMotion=202%%gunWaitMotion=-110%%audio=AVG_Pistol-0.3,AVG_Pistol-1,AVG_tinnitus_0-1%%tween=13-0,11-0.1,11-0.55,12-1.5',
];

describe('native ShootPanel shooting minigame', () => {
  it('maps the three Quantum Fluctuations ShootPanel lines and matches native tag parsing', () => {
    expect(NATIVE_SHOOT_PANEL_CUES.map((c) => [c.story, c.rawLine, c.compiledLine])).toEqual([
      ['-77-a-44.txt', 41, 152],
      ['-77-a-44.txt', 53, 184],
      ['-77-a-44.txt', 69, 230],
    ]);
    NATIVE_SHOOT_PANEL_CUES.forEach((cue, index) => {
      const parsed = parseShootPanelTagBody(RAW_TAGS[index]);
      expect(parsed).toEqual(cue.params);
    });
    expect(NATIVE_SHOOT_PANEL_CUES[0].params.manualCount).toEqual([true, false, false]);
    expect(getNativeShootPanelCue('public/stories/-77-a-44.txt', 53)?.compiledLine).toBe(184);
    expect(getNativeShootPanelCue('-77-a-44', 69)?.rawLine).toBe(69);
    expect(getNativeShootPanelCue('-77-a-44.txt', 42)).toBeNull();
  });

  it('injects shoot-panel directives onto the mirrored staging lines', () => {
    const lines = injectCgEffectTags(read('../public/stories/-77-a-44.txt'), '-77-a-44.txt').split('\n');
    expect(lines[151]).toContain('shoot-panel:41');
    expect(lines[183]).toContain('shoot-panel:53');
    expect(lines[229]).toContain('shoot-panel:69');
    expect(lines[151]).toContain('hide-dialogue');
    expect(lines[183]).toContain('hide-dialogue');
    expect(lines[229]).toContain('hide-dialogue');
  });

  it('resolves motion type tokens per model and loop flags', () => {
    expect(resolveShootPanelMotion('william', '-110')).toEqual({ model: 'william', group: 'daiji1', loop: true });
    expect(resolveShootPanelMotion('william', '202')).toEqual({ model: 'william', group: 'combo2', loop: false });
    expect(resolveShootPanelMotion('gun', '-110')).toEqual({ model: 'gun', group: 'daiji', loop: true });
    expect(resolveShootPanelMotion('gun', '203')).toEqual({ model: 'gun', group: 'combo1', loop: false });
    expect(resolveShootPanelMotion('william', '999')).toBeNull();
    expect(resolveShootPanelMotion('william', '')).toBeNull();
  });

  it('applies native joystick aim math, bounds and parallax compensation', () => {
    expect(SHOOT_PANEL_PREFAB.range).toEqual({
      left: -100, right: 100, up: 25, down: -125,
    });
    const up = stepShootPanelAim(createShootPanelAim(), { eulerAngle: 0, value: 1 });
    // delta = (0,5); crosshair += 1.5*5 = 7.5; picture/bg -5; gun +5.
    expect(up.crosshair).toEqual({ x: 0, y: 7.5 });
    expect(up.background).toEqual({ x: 0, y: -5 });
    expect(up.picture).toEqual({ x: 0, y: -5 });
    expect(up.gun).toEqual({ x: 0, y: 5 });
    // Hold the stick up until the crosshair clamps at upEdge (25); layers stop.
    let state = createShootPanelAim();
    for (let i = 0; i < 10; i += 1) state = stepShootPanelAim(state, { eulerAngle: 0, value: 1 });
    expect(state.crosshair.y).toBe(25);
    expect(state.background.y).toBeCloseTo(-(25 / 1.5), 6);
    expect(state.picture.y).toBeCloseTo(-(25 / 1.5), 6);
    expect(state.gun.y).toBeCloseTo(25 / 1.5, 6);
    // Drag right maps to +X crosshair movement through the component angle.
    const dragRight = { eulerAngle: Math.atan2(-1, 0), value: 1 };
    expect(stepShootPanelAim(createShootPanelAim(), dragRight).crosshair.x).toBeCloseTo(7.5, 6);
    // value <= 0 leaves the state untouched.
    const initial = createShootPanelAim();
    expect(stepShootPanelAim(initial, { eulerAngle: 1, value: 0 })).toBe(initial);
  });

  it('schedules time-0 and first-shot audio/tweens like the native controller', () => {
    const cue1 = NATIVE_SHOOT_PANEL_CUES[0];
    expect(shootPanelInitActions(cue1.params)).toEqual({ audio: [], tweens: [] });
    expect(shootPanelFirstShotActions(cue1.params).tweens.map((t) => t.time))
      .toEqual([0.1, 0.4, 0.7, 1.55]);
    const cue2 = NATIVE_SHOOT_PANEL_CUES[1];
    expect(shootPanelInitActions(cue2.params).tweens).toEqual([13]);
    expect(shootPanelFirstShotActions(cue2.params).tweens.map((t) => t.order))
      .toEqual([11, 11, 11, 12]);
    expect(shootPanelManualForShot(cue1.params, 0)).toBe(true);
    expect(shootPanelManualForShot(cue1.params, 1)).toBe(false);
    expect(shootPanelMotionToken(cue1.params, 'gunShoot', 0)).toBe('203');
    expect(shootPanelMotionToken(cue1.params, 'wait', 1)).toBeUndefined();
  });

  it('maps gamepad stick and D-pad to the native joystick vector', () => {
    expect(shootPanelGamepadVector({ axes: [0, 0] })).toBeNull();
    expect(shootPanelGamepadVector({ axes: [0.1, 0.05] })).toBeNull();
    const stick = shootPanelGamepadVector({ axes: [0.8, -0.6] });
    expect(stick?.x).toBeCloseTo(0.8, 6);
    expect(stick?.y).toBeCloseTo(0.6, 6);
    const dpadRight = shootPanelGamepadVector({
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: i === 15, value: i === 15 ? 1 : 0,
      })),
    });
    expect(dpadRight).toEqual({ x: 1, y: 0 });
    const dpadUpLeft = shootPanelGamepadVector({
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 12 || i === 14, value: 0 })),
    });
    expect(dpadUpLeft?.x).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(dpadUpLeft?.y).toBeCloseTo(Math.SQRT1_2, 6);
    expect(shootPanelGamepadVector(null)).toBeNull();
  });

  it('opens panels 2/3 blacked out at 0.8 and fades out over 1 s OutQuad', () => {
    const maskFade = SHOOT_PANEL_TWEEN_GROUPS[13][0];
    expect(maskFade).toMatchObject({
      target: 'whiteMask', property: 'alpha', ease: 6, duration: 1, from: 0.8, to: 0,
    });
    const cue3 = NATIVE_SHOOT_PANEL_CUES[2];
    expect(shootPanelInitActions(cue3.params).tweens).toEqual([13]);
    const panel = read('../src/components/viewer/NativeShootPanel.vue');
    expect(panel).toContain('pendingInitTweens');
    expect(panel).toContain('whiteMaskAlpha = row.from;');
    expect(panel).toContain('--sp-u: max(');
    expect(panel).toContain('z-index: 2;');
    expect(panel).toContain('pollGamepad');
    expect(panel).toContain('findUsableGamepad');
    expect(panel).toContain("'motionFinish'");
  });

  it('wires gamepad confirm to the fire button and passes the gamepad setting', () => {
    const pad = read('../src/components/simulator/GamepadControls.vue');
    expect(pad).toContain('.native-shootpanel__fire');
    expect(pad).toContain("visibleIn<HTMLElement>(background, '.native-shootpanel')");
    const teller = read('../src/components/viewer/StoryTeller.vue');
    expect(teller).toContain(':enable-gamepad="settings.enableGamepad"');
  });

  it('samples DOTween ease rows and group durations exactly', () => {
    expect(sampleShootPanelEase(0, 0.5)).toBeCloseTo(0.75, 6);
    expect(sampleShootPanelEase(5, 0.5)).toBeCloseTo(0.25, 6);
    expect(sampleShootPanelEase(6, 0.5)).toBeCloseTo(0.75, 6);
    expect(sampleShootPanelEase(9, 0.5)).toBeCloseTo(0.875, 6);
    expect(sampleShootPanelEase(25, 0)).toBe(0);
    expect(sampleShootPanelEase(25, 1)).toBe(1);
    expect(sampleShootPanelTweenRow({
      target: 'whiteMask',
      property: 'alpha',
      ease: 6,
      duration: 1,
      delay: 0.1,
      loopType: 0,
      loopTime: 1,
      from: 0.8,
      to: 0,
    }, 50)).toBeNull();
    expect(sampleShootPanelTweenRow(SHOOT_PANEL_TWEEN_GROUPS[13][0], 500)).toBeCloseTo(0.2, 6);
    expect(sampleShootPanelTweenRow(SHOOT_PANEL_TWEEN_GROUPS[13][0], 1000)).toBe(0);
  });

  it('resolves the native PostProcessing/2024WinterAVG profile state', () => {
    expect(SHOOT_PANEL_POSTPROCESS_PROFILE.bloom.enabled).toBe(true);
    expect(shootPanelNeutralParams().p1).toHaveLength(4);
    resetShootPanelPostProcess();
    expect(shootPanelPostProcessComponentExists()).toBe(false);
    expect(isShootPanelPostProcessActive()).toBe(false);
    addShootPanelPostProcess203();
    expect(shootPanelPostProcessComponentExists()).toBe(true);
    expect(isShootPanelPostProcessActive()).toBe(true);
    disableShootPanelPostProcessOnComplete();
    expect(isShootPanelPostProcessActive()).toBe(false);
    expect(initShootPanelPostProcess()).toBe(true);
    expect(isShootPanelPostProcessActive()).toBe(true);
    destroyShootPanelPostProcess();
    expect(shootPanelPostProcessComponentExists()).toBe(false);
    expect(isShootPanelPostProcessActive()).toBe(false);
  });

  it('resolves all 10 native FX textures and Live2D asset URLs', () => {
    expect(Object.keys(SHOOT_PANEL_FX_TEXTURE_URLS)).toHaveLength(10);
    SHOOT_PANEL_FX_TEXTURES.forEach((url) => {
      expect(fs.existsSync(new URL(`../public${url}`, import.meta.url))).toBe(true);
    });
    expect(pngSize('../public/cg-fx/shootpanel/fx/quan_7_11.png')).toEqual([256, 256]);
    expect(SHOOT_PANEL_LIVE2D_LAYOUT.william.scale).toBeGreaterThan(0);
    expect(SHOOT_PANEL_ASSETS.background).toContain('/cg-fx/shootpanel/');
  });

  it('reproduces deterministic XDZY_TY2 particle emission and sampling', () => {
    const first = createShootPanelFxParticles();
    expect(first.length).toBeGreaterThan(50);
    expect(createShootPanelFxParticles().length).toBe(first.length);
    const rng = createShootPanelFxRandom(0x5eed1234);
    expect([rng(), rng(), rng()].every((v) => v >= 0 && v < 1)).toBe(true);
    expect(SHOOT_PANEL_FX_VISUAL_DURATION_MS).toBe(1600);
    const at0 = sampleShootPanelFxParticles(first, 0);
    expect(at0.length).toBeGreaterThan(0);
    expect(sampleShootPanelFxParticles(first, 5000)).toHaveLength(0);
    const smoke600 = sampleShootPanelFx(600).filter((s) => s.emitterId === 'white_smoke');
    expect(smoke600.length).toBeGreaterThan(0);
    smoke600.forEach((sample) => {
      const spec = first.find((p) => p.particleIndex === sample.particleIndex);
      if (!spec) return;
      const distance = Math.hypot(sample.x - spec.startX, sample.y - spec.startY);
      expect(distance).toBeLessThanOrEqual(0.6);
    });
    const glowAt0 = sampleShootPanelFx(0).filter((s) => s.emitterId === 'qi_7_1_1ab');
    expect(glowAt0).toHaveLength(1);
    expect(glowAt0[0].alpha).toBe(1);
    const glow400 = sampleShootPanelFx(400).filter((s) => s.emitterId === 'qi_7_1_1ab');
    expect(glow400[0].alpha).toBe(1);
    const glow750 = sampleShootPanelFx(750).filter((s) => s.emitterId === 'qi_7_1_1ab');
    expect(glow750[0].alpha).toBeGreaterThan(0);
    expect(glow750[0].alpha).toBeLessThan(0.25);

    expect(sampleShootPanelFxCurve([{ t: 0, v: 0 }, { t: 1, v: 10 }], 0.25)).toBeCloseTo(2.5, 6);
    expect(sampleShootPanelFxMinMax({
      state: 3, scalar: 3, minScalar: 1,
    }, 0, 0.5)).toBe(2);
    expect(sampleShootPanelFxGradient({
      state: 2, minColor: [0, 0, 0, 1], maxColor: [1, 1, 1, 1],
    }, 0, 0.5)).toEqual([0.5, 0.5, 0.5, 1]);
  });

  it('hardens Pixi texture/loading, delayed tweens and reduceMotion reset paths', () => {
    const panel = read('../src/components/viewer/NativeShootPanel.vue');
    expect(panel).toContain('const fxBaseTextures = new Map<string, Texture>();');
    expect(panel).toContain('const baseTexture = (url: string): Texture => {');
    expect(panel).toContain('Object.values(SHOOT_PANEL_FX_TEXTURE_URLS).forEach((url) => baseTexture(url));');
    expect(panel).toContain('const sourceWidth = base.width > 0 ? base.width : sample.textureWidth;');
    expect(panel).toContain('const sourceHeight = base.height > 0 ? base.height : sample.textureHeight;');
    expect(panel).toContain('if (elapsed < tween.delayMs) return;');
    const play = panel.slice(
      panel.indexOf('function playTweenGroup('),
      panel.indexOf('function startTweenGroup('),
    );
    expect(play).not.toContain('existing.target === row.target');
    expect(play).not.toContain('activeTweens.splice(i, 1);\n      }\n    }\n    activeTweens.push');
    expect(panel).toContain('if (props.reduceMotion) {\n    shootEffectVisible = false;');
    expect(panel).toContain('watch(() => props.reduceMotion, (reduced) => {');
    expect(panel).toContain('clearFxSprites();\n  if (tweenRaf) {');
    expect(panel).toContain('activeTweens.length = 0;');
  });

  it('samples and cleans up the niuqu_yuanhuan plane flash (600 ms Hermite)', () => {
    expect(SHOOT_PANEL_FX_PLANE_FLASH).toMatchObject({
      gameObject: 'niuqu_yuanhuan',
      meshName: 'plane_1',
      meshSize: 2.5,
      material: 'niuqu_yuanhuan',
      shader: 'LD/daoguang_rongjie',
      texture: 'quan_7_11',
      textureFile: 'quan_7_11.png',
      durationMs: 600,
      delayMs: 0,
      autoDestruct: true,
    });
    expect(SHOOT_PANEL_FX_PLANE_FLASH.curves.map((c) => [
      c.applyType, c.applyTypeName, c.valueScale, c.applyOption[3],
    ])).toEqual([
      [3, 'SCALE', 2, 1],
      [6, 'MESH_COLOR', 1, 1],
    ]);
    expect(SHOOT_PANEL_FX_PLANE_FLASH.curves[0].keyframes[0]).toMatchObject({
      time: 0, value: 0, inSlope: 2, outSlope: 2,
    });
    expect(SHOOT_PANEL_FX_PLANE_FLASH.curves[0].keyframes[1]).toMatchObject({
      time: 1, value: 1, inSlope: 0, outSlope: 0,
    });
    const url = SHOOT_PANEL_FX_TEXTURE_URLS[SHOOT_PANEL_FX_PLANE_FLASH.texture];
    expect(url).toBe('/cg-fx/shootpanel/fx/quan_7_11.png');
    expect(fs.existsSync(new URL(`../public${url}`, import.meta.url))).toBe(true);

    const before = sampleShootPanelFxPlaneFlash(-1);
    expect(before).toMatchObject({ active: false, scale: 0, alpha: 1 });
    const start = sampleShootPanelFxPlaneFlash(0);
    expect(start).toMatchObject({
      active: true, normalizedTime: 0, curveValue: 0, scale: 0, alpha: 1,
    });
    const mid = sampleShootPanelFxPlaneFlash(300);
    expect(mid.active).toBe(true);
    expect(mid.normalizedTime).toBeCloseTo(0.5, 6);
    expect(mid.curveValue).toBeCloseTo(0.75, 6);
    expect(mid.scale).toBeCloseTo(1.5, 6);
    expect(mid.alpha).toBeCloseTo(0.25, 6);
    const late = sampleShootPanelFxPlaneFlash(450);
    expect(late.curveValue).toBeCloseTo(0.9375, 6);
    expect(late.scale).toBeCloseTo(1.875, 6);
    expect(late.alpha).toBeCloseTo(0.0625, 6);
    expect(sampleShootPanelFxPlaneFlash(599.999).active).toBe(true);
    expect(sampleShootPanelFxPlaneFlash(600)).toMatchObject({
      active: false, normalizedTime: 1, curveValue: 1, scale: 2, alpha: 0,
    });

    const panel = read('../src/components/viewer/NativeShootPanel.vue');
    expect(panel).toContain('let fxPlaneFlashSprite: Sprite | null = null;');
    expect(panel).toContain('sampleShootPanelFxPlaneFlash(elapsedMs)');
    expect(panel).toContain('SHOOT_PANEL_FX_PLANE_FLASH.meshSize');
    expect(panel).toContain('fxPlaneFlashSprite?.destroy();\n  fxPlaneFlashSprite = null;');
    const clear = panel.slice(
      panel.indexOf('function clearFxSprites()'),
      panel.indexOf('function spawnMuzzleFx()'),
    );
    expect(clear).toContain('fxPlaneFlashSprite?.destroy();');
    expect(clear).toContain('fxPlaneFlashSprite = null;');
  });

  it('uses exact Unity Stretch/Mesh/Billboard quad geometry', () => {
    expect(SHOOT_PANEL_FX_MESH_SIZE).toBe(2.5);
    const view = {
      sortingOrder: 3,
      alignment: 'View' as const,
      maxParticleSize: 0.5,
      minParticleSize: 0,
      cameraVelocityScale: 0,
      velocityScale: 0,
      lengthScale: 2,
    };
    // Fire streak: lengthScale 3 along view-space velocity (-24 deg from +Y).
    const fireDir = (-24 * Math.PI) / 180;
    expect(sampleShootPanelFxGeometry(
      { ...view, mode: 'Stretch', lengthScale: 3 },
      1,
      Math.sin(fireDir) * 0.01,
      Math.cos(fireDir) * 0.01,
      0,
    )).toEqual({
      widthUnits: 1,
      heightUnits: 3,
      rotation: fireDir,
    });
    // xulie_17_add: lengthScale -1 mirrors V along the velocity axis.
    expect(sampleShootPanelFxGeometry(
      { ...view, mode: 'Stretch', lengthScale: -1 },
      1.1,
      0.3,
      0.4,
      0,
    )).toEqual({
      widthUnits: 1.1, heightUnits: -1.1, rotation: Math.atan2(0.3, 0.4),
    });
    // velocityScale adds speed-proportional stretch; zero lengthScale collapses.
    expect(sampleShootPanelFxGeometry(
      {
        ...view, mode: 'Stretch', lengthScale: 2, velocityScale: 0.5,
      },
      1.5,
      0,
      2,
      0,
    )).toMatchObject({ widthUnits: 1.5, heightUnits: 4.5 });
    expect(sampleShootPanelFxGeometry(
      { ...view, mode: 'Stretch', lengthScale: 0 },
      1,
      0,
      1,
      0,
    ).heightUnits).toBe(0);
    // Mesh: plane_1 2.5 x 2.5 local quad, rotation unaffected by velocity.
    expect(sampleShootPanelFxGeometry(
      {
        ...view, mode: 'Mesh', alignment: 'Local', lengthScale: 2,
      },
      3.5,
      5,
      -3,
      Math.PI / 2,
    )).toEqual({
      widthUnits: 8.75, heightUnits: 8.75, rotation: Math.PI / 2,
    });
    expect(sampleShootPanelFxGeometry(
      { ...view, mode: 'Billboard', lengthScale: 2 },
      2,
      5,
      3,
      0.7,
    )).toEqual({
      widthUnits: 2, heightUnits: 2, rotation: 0.7,
    });

    // Every sampled emitter agrees with the pure geometry helper.
    const particles = createShootPanelFxParticles();
    [0, 40, 250, 600].forEach((ms) => {
      sampleShootPanelFxParticles(particles, ms).forEach((sample) => {
        const emitter = SHOOT_PANEL_FX_EMITTERS[sample.emitterIndex];
        if (!emitter) return;
        expect(sample).toMatchObject(sampleShootPanelFxGeometry(
          emitter.render,
          sample.size,
          sample.velocityX,
          sample.velocityY,
          ((emitter.transform.rotDeg[2] ?? 0) * Math.PI) / 180
            + (emitter.initial.rotation.scalar ?? 0),
        ));
      });
    });
    const atZero = sampleShootPanelFx(0);
    const stretchBurst = atZero.filter((s) => (
      s.emitterId === 'xulie_17_add' && s.renderMode === 'Stretch'
    ));
    expect(stretchBurst.length).toBeGreaterThan(0);
    stretchBurst.forEach((s) => {
      expect(s.heightUnits).toBeCloseTo(-s.size, 6);
      expect(s.widthUnits).toBeCloseTo(s.size, 6);
      expect(s.rotation).toBeCloseTo(Math.atan2(s.velocityX, s.velocityY), 6);
    });
    // Cone shape spreads the stretch direction beyond the emitter rotZ = 0.
    expect(stretchBurst.some((s) => Math.abs(s.rotation) > 0.05)).toBe(true);
    const meshRing = atZero.find((s) => s.emitterId === 'quan_7_1_ab (1)');
    expect(meshRing?.renderMode).toBe('Mesh');
    expect(meshRing?.widthUnits).toBeCloseTo(3.5 * 2.5, 6);
    expect(meshRing?.heightUnits).toBeCloseTo(3.5 * 2.5, 6);
    expect(meshRing?.rotation).toBeCloseTo(Math.PI / 2, 5);
  });

  it('applies the exact PriorityParticleAddSoft blend and _InvFade depth math', () => {
    expect(SHOOT_PANEL_FX_SOFT_PARTICLE).toEqual({
      shader: 'Particles/Priority Additive (Soft)',
      invFade: 1,
      blend: 'One OneMinusSrcColor',
      softParticlesKeyword: 'SOFTPARTICLES_ON',
    });
    expect(SHOOT_PANEL_FX_SOFT_BLEND_MODE).toBe(100);
    const softEmitters = SHOOT_PANEL_FX_EMITTERS.filter(
      (e) => e.shader === SHOOT_PANEL_FX_SOFT_PARTICLE.shader,
    );
    expect(softEmitters.map((e) => e.id)).toEqual(['quan_7_1_ab (2)']);
    expect(sampleShootPanelFxSoftDepthFade(1, -1, 0)).toBe(0);
    expect(sampleShootPanelFxSoftDepthFade(1, 1, 0)).toBe(1);
    expect(sampleShootPanelFxSoftDepthFade(1, 0.35, 0)).toBeCloseTo(0.35, 6);
    expect(sampleShootPanelFxSoftDepthFade(2, 0.35, 0)).toBeCloseTo(0.7, 6);

    const panel = read('../src/components/viewer/NativeShootPanel.vue');
    expect(panel).toContain('glRenderer.gl.ONE_MINUS_SRC_COLOR');
    expect(panel).toContain('SHOOT_PANEL_FX_SOFT_BLEND_MODE as BLEND_MODES');
    expect(panel).toContain('const heightPx = sample.heightUnits * SHOOT_PANEL_FX_UNIT_PX;');
  });

  it('uses the exact parsed Particles/Alpha Blended descriptor string on all six emitters', () => {
    const alphaEmitters = SHOOT_PANEL_FX_EMITTERS.filter(
      (e) => e.shader === 'Particles/Alpha Blended',
    );
    expect(alphaEmitters.map((e) => e.id)).toEqual([
      'qi_7_2_ab', 'xulie_17_add', 'xulie_28ab',
      'quan_7_1_ab (1)', 'white_smoke', 'qi_7_2_ab',
    ]);
    expect(SHOOT_PANEL_FX_EMITTERS.some((e) => e.shader === 'Particle Alpha Blend')).toBe(false);
    const fx = read('../src/story/shootPanelFx.ts');
    expect(fx).not.toContain('"shader":"Particle Alpha Blend"');
    expect(fx).not.toContain('not reconstructable from bytecode');
  });

  it('ports the exact LD/daoguang_rongjie ps_4_0 GrabPass distortion and dissolve math', () => {
    expect(SHOOT_PANEL_FX_PLANE_SHADER).toMatchObject({
      name: 'LD/daoguang_rongjie',
      pathId: '8795761292877886163',
      bundle: 'asset_shader.ab',
      shaderModel: 'vs_4_0 / ps_4_0 DXBC',
      grabPassBlend: 'One Zero',
      blend: 'SrcAlpha OneMinusSrcAlpha',
      blendState: {
        srcBlend: 5, destBlend: 10, srcBlendAlpha: 5, destBlendAlpha: 10,
      },
      zWrite: false,
      cull: 'Off',
      renderQueue: 'Overlay',
      keywords: ['DIRECTIONAL'],
    });
    expect(SHOOT_PANEL_FX_PLANE_SHADER.properties).toEqual({
      _0_: -1,
      _1_: 0,
      _2_diffuse: 0,
      _3_color: [0.8, 0.3, 0.1, 1],
      _4_: 0.2,
      _Cutoff: 0.5,
      _InvFade: 1.91,
      distortionScale: 0.02,
    });

    // grabUV = screenUV + baseUV * _Diffuse.a * v7.a * (_4_ * 0.1)
    const grabUv = sampleShootPanelFxPlaneGrabUv([0.3, 0.7], [0.5, 0.5], 1, 1);
    expect(grabUv[0]).toBeCloseTo(0.31, 6);
    expect(grabUv[1]).toBeCloseTo(0.71, 6);
    const halfUv = sampleShootPanelFxPlaneGrabUv([0.3, 0.7], [0.5, 0.5], 0.5, 0.5);
    expect(halfUv[0]).toBeCloseTo(0.3025, 6);
    expect(halfUv[1]).toBeCloseTo(0.7025, 6);

    // With _Noise = white, _1_ = 0, _2_diffuse = 0, v7.r = 1, _0_ = -1:
    // alpha = 0 and o.rgb is exactly the distorted GrabPass color (o.a = 1).
    const base = sampleShootPanelFxPlaneFragment({
      screenUv: [0.3, 0.7],
      baseUv: [0.5, 0.5],
      diffuse: [1, 1, 1, 1],
      vertexColor: [1, 1, 1, 1],
      grabbedRgb: [0.2, 0.4, 0.6],
    });
    expect(base.grabUv[0]).toBeCloseTo(0.31, 6);
    expect(base.grabUv[1]).toBeCloseTo(0.71, 6);
    expect(base.alpha).toBe(0);
    expect(base.rgb).toEqual([0.2, 0.4, 0.6]);

    // _Noise = 0 with v7.r = 1 makes step(noise, v7.r + _0_) = 1 and
    // alpha = _Diffuse.a * v7.a = 0.25; _2_diffuse = 0 darkens rgb to
    // (1 - alpha) * grabbed = 0.75 * grabbed.
    const edge = sampleShootPanelFxPlaneFragment({
      screenUv: [0.3, 0.7],
      baseUv: [0.5, 0.5],
      diffuse: [1, 1, 1, 0.5],
      noise: [0, 0, 0, 1],
      vertexColor: [1, 1, 1, 0.5],
      grabbedRgb: [0.2, 0.4, 0.6],
    });
    expect(edge.alpha).toBeCloseTo(0.25, 6);
    expect(edge.grabUv[0]).toBeCloseTo(0.3025, 6);
    expect(edge.rgb[0]).toBeCloseTo(0.15, 6);
    expect(edge.rgb[1]).toBeCloseTo(0.3, 6);
    expect(edge.rgb[2]).toBeCloseTo(0.45, 6);

    // Six Hermite curve drives the exact _4_ * 0.1 * vertexColor.a amplitude.
    expect(sampleShootPanelFxPlaneFlash(0).grabDistortionScale).toBeCloseTo(0.02, 6);
    expect(sampleShootPanelFxPlaneFlash(300).grabDistortionScale).toBeCloseTo(0.005, 6);
    expect(sampleShootPanelFxPlaneFlash(600).grabDistortionScale).toBe(0);

    const panel = read('../src/components/viewer/NativeShootPanel.vue');
    expect(panel).toContain('plane.grabDistortionScale');
    expect(panel).toContain('fxPlaneFlashSprite.alpha = plane.alpha;');
  });
});
