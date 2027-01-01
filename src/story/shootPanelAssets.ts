/**
 * Extracted native ShootPanel assets (installed game build) served from public/.
 * Live2D models: Live2DNew/Gun/William_1/{Destroy,Normal}; UI prefab
 * AVGPicPrefabs/BlazarBackscatter_SpecialAVG; background AVGTexture/202509_Inside_a.
 */
export const SHOOT_PANEL_LIVE2D_RUNTIME = '/vendor/live2dcubismcore.min.js';

/** Every file the two Cubism models load (model3.json references them all). */
export const SHOOT_PANEL_LIVE2D_FILES: readonly string[] = Object.freeze([
  '/live2d/gun/model.moc3',
  '/live2d/gun/model3.json',
  '/live2d/gun/motions/combo1.motion3.json',
  '/live2d/gun/motions/combo3.motion3.json',
  '/live2d/gun/motions/daiji.motion3.json',
  '/live2d/gun/texture_00.png',
  '/live2d/william/model.moc3',
  '/live2d/william/model3.json',
  '/live2d/william/motions/combo1.motion3.json',
  '/live2d/william/motions/combo2.motion3.json',
  '/live2d/william/motions/combo3.motion3.json',
  '/live2d/william/motions/daiji1.motion3.json',
  '/live2d/william/motions/daiji2.motion3.json',
  '/live2d/william/motions/daiji3.motion3.json',
  '/live2d/william/texture_00.png',
]);

export const SHOOT_PANEL_ASSETS = Object.freeze({
  background: '/cg-fx/shootpanel/bg_202509_Inside_a.png',
  shootEffect: '/cg-fx/shootpanel/shoot_effect_SpecialAVGImg.png',
  fireButton: '/cg-fx/shootpanel/fire_button_shoot.png',
  joystickBase: '/cg-fx/shootpanel/joystick_base_yaogan2.png',
  joystickKnob: '/cg-fx/shootpanel/joystick_knob_yaogan1.png',
  crosshair: '/cg-fx/shootpanel/crosshair.png',
  whiteBlock: '/credits/old-ed/sprites/crop_16_8405904068841269323.png',
  fallbackWilliam: '/images/npc-william/NPC-William_20.png',
  live2d: Object.freeze({
    william: '/live2d/william/model3.json',
    gun: '/live2d/gun/model3.json',
  }),
  se: Object.freeze({
    AVG_Pistol: '/audio/se/AVG_Pistol.m4a',
    AVG_Tinnitus: '/audio/se/AVG_Tinnitus.m4a',
    AVG_tinnitus_0: '/audio/se/AVG_tinnitus_0.m4a',
  } as Readonly<Record<string, string>>),
});

/** Native XDZY_TY2 texture key -> public URL (all 10 descriptor textures). */
export const SHOOT_PANEL_FX_TEXTURE_URLS: Readonly<Record<string, string>> = Object.freeze({
  fire_7_2: '/cg-fx/shootpanel/fx/fire_7_2.png',
  fire_7_2_1: '/cg-fx/shootpanel/fx/fire_7_2_1.png',
  qi_7_1_1: '/cg-fx/shootpanel/fx/qi_7_1_1.png',
  qi_7_2: '/cg-fx/shootpanel/fx/qi_7_2.png',
  quan_7_1: '/cg-fx/shootpanel/fx/quan_7_1.png',
  quan_7_11: '/cg-fx/shootpanel/fx/quan_7_11.png',
  quan_7_12: '/cg-fx/shootpanel/fx/quan_7_12.png',
  white_smoke: `/cg-fx/shootpanel/fx/${encodeURIComponent('白色烟雾.png')}`,
  xulie_17: '/cg-fx/shootpanel/fx/xulie_17.png',
  xulie_28: '/cg-fx/shootpanel/fx/xulie_28.png',
});

export const SHOOT_PANEL_FX_TEXTURES = Object.freeze(
  Object.values(SHOOT_PANEL_FX_TEXTURE_URLS),
);

/** Raster images preloaded with the node (nodeAssets manifest). */
export const SHOOT_PANEL_PRELOAD_IMAGES: readonly string[] = Object.freeze([
  SHOOT_PANEL_ASSETS.background,
  SHOOT_PANEL_ASSETS.shootEffect,
  SHOOT_PANEL_ASSETS.fireButton,
  SHOOT_PANEL_ASSETS.joystickBase,
  SHOOT_PANEL_ASSETS.joystickKnob,
  SHOOT_PANEL_ASSETS.crosshair,
  SHOOT_PANEL_ASSETS.whiteBlock,
  SHOOT_PANEL_ASSETS.fallbackWilliam,
  ...SHOOT_PANEL_FX_TEXTURES,
]);

/** Sound effects preloaded with the node. */
export const SHOOT_PANEL_PRELOAD_AUDIO: readonly string[] = Object.freeze(
  Object.values(SHOOT_PANEL_ASSETS.se),
);

export interface ShootPanelLive2DLayout {
  /** Scale applied to the pixi-live2d-display model (stage units per canvas px). */
  readonly scale: number;
  /** Model offset in stage units, y-up, relative to its holder center. */
  readonly offsetX: number;
  readonly offsetY: number;
}

/** Placement recovered from the native Live2DModelController prefabs
 *  (see shootPanel-pack notes). */
/**
 * Native scale chain: shell localScale (Destroy 70 / Normal 66) x inner model prefab
 * localScale 24 = 1680 / 1584 stage px per Cubism model unit. pixi-live2d-display
 * maps 1 model unit to moc3 PixelsPerUnit (2910) px, so the pixi scale is
 * unityScale / 2910 (canvasinfo PixelsPerUnit from both moc3 files).
 */
export const SHOOT_PANEL_LIVE2D_LAYOUT: Readonly<Record<'william' | 'gun', ShootPanelLive2DLayout>> = Object.freeze({
  william: Object.freeze({ scale: 1680 / 2910, offsetX: 0, offsetY: 0 }),
  gun: Object.freeze({ scale: 1584 / 2910, offsetX: 0, offsetY: 0 }),
});
