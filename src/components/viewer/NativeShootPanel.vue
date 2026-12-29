<script setup lang="ts">
/**
 * Native Quantum Fluctuations / Journey's End shooting minigame
 * (AVGShootPanelController + AVGPicPrefabs/BlazarBackscatter_SpecialAVG).
 *
 * Prefab layers are reproduced in native 2048x1152 stage units. The two Cubism
 * models (William Destroy + first-person hand/gun Normal) are rendered with
 * pixi-live2d-display behind the DOM prefab layers; TweenPlay rows, timing,
 * joystick aiming, audio and motion ids follow the recovered native data in
 * .scratch/shootpanel-research/controller-spec.md and assets-report.md.
 */
import {
  computed, onBeforeUnmount, onMounted, ref, watch,
} from 'vue';
import type {
  Application, BLEND_MODES, Container, Sprite, Texture,
} from 'pixi.js';
import type { Live2DModel as Live2DModelInstance } from 'pixi-live2d-display/cubism4';
import {
  SHOOT_PANEL_PREFAB, createShootPanelAim, resolveShootPanelMotion,
  shootPanelFirstShotActions, shootPanelInitActions, shootPanelManualForShot,
  shootPanelGamepadVector, shootPanelMotionToken, stepShootPanelAim,
  type NativeShootPanelCue, type ShootPanelAimState, type ShootPanelModel,
} from '../../story/shootPanel';
import { findUsableGamepad } from '../../story/gamepad';
import { effectiveSfxVolume, settings } from '../../story/settings';
import {
  SHOOT_PANEL_ASSETS, SHOOT_PANEL_FX_TEXTURE_URLS, SHOOT_PANEL_LIVE2D_LAYOUT,
} from '../../story/shootPanelAssets';
import {
  SHOOT_PANEL_FX_EMITTERS, SHOOT_PANEL_FX_DEFAULT_SEED, SHOOT_PANEL_FX_PLANE_FLASH,
  SHOOT_PANEL_FX_SOFT_BLEND_MODE, SHOOT_PANEL_FX_SOFT_PARTICLE,
  SHOOT_PANEL_FX_UNIT_PX, SHOOT_PANEL_TWEEN_GROUPS, SHOOT_PANEL_BASE_TRANSFORM,
  createShootPanelFxParticles, sampleShootPanelFxParticles, sampleShootPanelFxPlaneFlash,
  sampleShootPanelEase, shootPanelFxStagePosition,
  type ShootPanelEase, type ShootPanelFxParticleSample, type ShootPanelTweenTarget,
} from '../../story/shootPanelFx';
import { loadShootPanelRuntime, type ShootPanelRuntime } from '../../story/shootPanelRuntime';
import {
  addShootPanelPostProcess203,
  destroyShootPanelPostProcess,
  disableShootPanelPostProcessOnComplete,
  initShootPanelPostProcess,
  isShootPanelPostProcessActive,
} from '../../story/shootPanelPostProcess';
import { ShootPanelPostProcessRenderer } from '../../story/shootPanelPostProcessRenderer';

const props = defineProps<{
  cue: NativeShootPanelCue;
  reduceMotion?: boolean;
  enableGamepad?: boolean;
}>();
const emit = defineEmits<{ solved: [] }>();

interface ActiveTween {
  order: number;
  target: ShootPanelTweenTarget;
  property: 'scale' | 'rotation' | 'alpha';
  from: number;
  to: number;
  delayMs: number;
  durationMs: number;
  loopType: 0 | 1;
  loopTime: number;
  ease: number;
  startAt: number;
}
type MotionManagerLike = {
  startMotion: (group: string, index: number, priority?: number) => Promise<boolean>;
  on: (event: string, listener: () => void) => void;
};

const assets = SHOOT_PANEL_ASSETS;
const stageRef = ref<HTMLDivElement>();
const bgEl = ref<HTMLImageElement>();
const canvasHostEl = ref<HTMLDivElement>();
const whiteMaskEl = ref<HTMLDivElement>();
const crosshairEl = ref<HTMLImageElement>();
const joystickEl = ref<HTMLDivElement>();
const knobEl = ref<HTMLImageElement>();
const fireBtnEl = ref<HTMLButtonElement>();
const postprocessEl = ref<HTMLCanvasElement>();

const ready = ref(false);
const fallback = ref(false);
const joystickVisible = ref(false);
const firePressed = ref(false);
const fireHovered = ref(false);
const knobTransform = ref('translate(0px, 0px)');
const crosshairVisible = ref(false);

const fireBrightness = computed(() => {
  if (props.reduceMotion) return '1';
  if (firePressed.value) return String(0.7843137);
  if (fireHovered.value) return String(0.9607843);
  return '1';
});

const JOYSTICK_RADIUS = 80; // Joystick.mRadius set in Start (0x42a00000 = 80.0f).
const CROSSHAIR_RANGE_OFFSET_Y = -50; // ShootingRange anchoredPosition.y.

let disposed = false;
let runtime: ShootPanelRuntime | null = null;
let app: Application | null = null;
let williamModel: Live2DModelInstance | null = null;
let gunModel: Live2DModelInstance | null = null;
let pictureContainer: Container | null = null;
let gunContainer: Container | null = null;
let shootEffectSprite: Sprite | null = null;
let shootFxLayer: Container | null = null;
let fxSprites: Sprite[] = [];
let fxParticles: ReturnType<typeof createShootPanelFxParticles> = [];
let fxPlaneFlashSprite: Sprite | null = null;
let fxFrameTextures = new Map<string, Texture>();
const fxBaseTextures = new Map<string, Texture>();

let aim: ShootPanelAimState = createShootPanelAim();
let gamepadVector = { x: 0, y: 0 };
let gamepadRaf = 0;
let pendingInitTweens: number[] = [];
let shotCount = 0;
let isInEffect = false;
let isComplete = false;
let completed = false;

let bgScale: number = SHOOT_PANEL_BASE_TRANSFORM.backgroundScale;
let bgRotation = 0;
let picScale: number = SHOOT_PANEL_BASE_TRANSFORM.pictureScale;
let picRotation = 0;
let whiteMaskAlpha = 0;
let shootEffectScale = 1;
let shootEffectAlpha = 0;
let shootEffectVisible = false;
let ppStrength = 0;
let ppRenderer: ShootPanelPostProcessRenderer | null = null;
let ppRaf = 0;
let knobOffsetX = 0;
let knobOffsetY = 0;
const ppImages = new Map<string, HTMLImageElement>();

let tweenRaf = 0;
let tweenNow = 0;
const activeTweens: ActiveTween[] = [];
const timers: ReturnType<typeof setTimeout>[] = [];
const audios: HTMLAudioElement[] = [];
const motionTokens: Record<ShootPanelModel, { token: string | null; loop: boolean }> = {
  william: { token: null, loop: false },
  gun: { token: null, loop: false },
};

function schedule(ms: number, fn: () => void) {
  const id = setTimeout(() => {
    if (!disposed) fn();
  }, Math.max(0, ms));
  timers.push(id);
}

watch([() => settings.volume, () => settings.sfxVolume], () => {
  const clamped = effectiveSfxVolume();
  for (let i = 0; i < audios.length; i += 1) {
    audios[i].volume = clamped;
  }
  // pixi-live2d-display's SoundManager owns motion3.json audio at a fixed
  // internal volume; forward the same master x SFX bus to it.
  if (runtime) runtime.SoundManager.volume = clamped;
});

function playSe(name: string) {
  const url = assets.se[name];
  if (!url) return;
  try {
    const audio = new Audio(url);
    audio.volume = effectiveSfxVolume();
    audios.push(audio);
    const release = () => {
      const index = audios.indexOf(audio);
      if (index >= 0) audios.splice(index, 1);
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // Detached or already-closed audio element.
      }
    };
    audio.addEventListener('ended', release, { once: true });
    audio.addEventListener('error', release, { once: true });
    audio.play().catch(() => { /* blocked audio is ignored */ });
  } catch {
    // Missing audio must not interrupt the minigame.
  }
}

function applyDomTransforms() {
  if (bgEl.value) {
    bgEl.value.style.transform = `translate(-50%, -50%) translate(calc(var(--sp-u) * ${aim.background.x}), calc(var(--sp-u) * ${-aim.background.y})) rotate(${-bgRotation}deg) scale(${bgScale})`;
  }
  if (whiteMaskEl.value) {
    whiteMaskEl.value.style.opacity = String(whiteMaskAlpha);
  }
  if (crosshairEl.value) {
    crosshairEl.value.style.left = `calc(50% + calc(var(--sp-u) * ${aim.crosshair.x}))`;
    crosshairEl.value.style.top = `calc(50% + calc(var(--sp-u) * ${CROSSHAIR_RANGE_OFFSET_Y - aim.crosshair.y}))`;
  }
  if (postprocessEl.value) {
    postprocessEl.value.style.opacity = String(ppStrength);
  }
  if (pictureContainer) {
    pictureContainer.position.set(1024 + aim.picture.x, 576 - aim.picture.y);
    pictureContainer.scale.set(picScale, picScale);
    pictureContainer.rotation = (-picRotation * Math.PI) / 180;
  }
  if (gunContainer) {
    gunContainer.position.set(1024 + 370 + aim.gun.x, 576 + 353.5 - aim.gun.y);
  }
  if (shootEffectSprite) {
    shootEffectSprite.visible = shootEffectVisible;
    shootEffectSprite.alpha = shootEffectAlpha;
    shootEffectSprite.scale.set(shootEffectScale, shootEffectScale);
  }
}

let fxRaf = 0;
/**
 * Descriptor-driven XDZY_TY2 muzzle/blood/shock FX under ShootEffectHolder.
 * All 23 native particle systems (burst/rate/maxNum, lifetimes, size/colour
 * curves, UV flipbooks, additive/alpha blend and sortingOrder) are emitted by
 * the deterministic pure core in `shootPanelFx.ts` (including exact Stretch
 * velocity-aligned/negative-lengthScale geometry and the 2.5x2.5 `plane_1`
 * Mesh quad). `PriorityParticleAddSoft` uses its recovered One OneMinusSrcColor
 * blend. `LD/daoguang_rongjie`'s exact DXBC fragment math is ported in
 * `shootPanelFx.ts` (including `plane.grabDistortionScale` = `_4_ * 0.1 *
 * vertexColor.a`), but its GrabPass samples the scene behind the quad, which
 * this DOM + Pixi stage cannot supply, so the plane stays an honest alpha-fade
 * approximation; the native 3800 ms isInEffect lifecycle is unchanged.
 */
function clearFxSprites() {
  if (fxRaf) {
    cancelAnimationFrame(fxRaf);
    fxRaf = 0;
  }
  fxSprites.forEach((sprite) => sprite.destroy());
  fxSprites = [];
  fxPlaneFlashSprite?.destroy();
  fxPlaneFlashSprite = null;
  fxFrameTextures.forEach((texture) => texture.destroy(false));
  fxFrameTextures = new Map<string, Texture>();
  fxParticles = [];
}

function spawnMuzzleFx() {
  if (!runtime || !shootFxLayer || props.reduceMotion) return;
  const { PIXI } = runtime;
  clearFxSprites();
  // Register PriorityParticleAddSoft's native Blend One OneMinusSrcColor pass
  // on the WebGL renderer state (Pixi has no built-in enum for this blend).
  const glRenderer = app?.renderer as unknown as {
    gl?: WebGLRenderingContext;
    state?: { blendModes?: number[][] };
  } | null;
  if (glRenderer?.gl && glRenderer.state?.blendModes) {
    glRenderer.state.blendModes[SHOOT_PANEL_FX_SOFT_BLEND_MODE] = [
      glRenderer.gl.ONE,
      glRenderer.gl.ONE_MINUS_SRC_COLOR,
    ];
  }
  fxParticles = createShootPanelFxParticles(SHOOT_PANEL_FX_DEFAULT_SEED);
  const burstAt = performance.now();
  const layer = shootFxLayer;
  layer.sortableChildren = true;
  const baseTexture = (url: string): Texture => {
    let base = fxBaseTextures.get(url);
    if (!base) {
      base = PIXI.Texture.from(url);
      fxBaseTextures.set(url, base);
    }
    return base;
  };
  Object.values(SHOOT_PANEL_FX_TEXTURE_URLS).forEach((url) => baseTexture(url));
  const planeUrl = SHOOT_PANEL_FX_TEXTURE_URLS[SHOOT_PANEL_FX_PLANE_FLASH.texture] ?? '';
  if (planeUrl) {
    const planeSprite = new PIXI.Sprite(baseTexture(planeUrl));
    planeSprite.anchor.set(0.5);
    planeSprite.visible = false;
    planeSprite.zIndex = 0;
    layer.addChild(planeSprite);
    fxPlaneFlashSprite = planeSprite;
  }
  fxParticles.forEach((particle) => {
    const emitter = SHOOT_PANEL_FX_EMITTERS[particle.emitterIndex];
    if (!emitter) return;
    const url = SHOOT_PANEL_FX_TEXTURE_URLS[emitter.texture] ?? '';
    const sprite = new PIXI.Sprite(baseTexture(url));
    sprite.anchor.set(0.5);
    sprite.visible = false;
    sprite.zIndex = emitter.render.sortingOrder;
    if (emitter.shader === SHOOT_PANEL_FX_SOFT_PARTICLE.shader) {
      sprite.blendMode = SHOOT_PANEL_FX_SOFT_BLEND_MODE as BLEND_MODES;
    } else {
      sprite.blendMode = emitter.blend === 'additive'
        ? PIXI.BLEND_MODES.ADD
        : PIXI.BLEND_MODES.NORMAL;
    }
    layer.addChild(sprite);
    fxSprites.push(sprite);
  });
  const frameTexture = (sample: ShootPanelFxParticleSample): Texture => {
    const url = SHOOT_PANEL_FX_TEXTURE_URLS[sample.texture] ?? '';
    const base = baseTexture(url);
    if (sample.tilesX <= 1 && sample.tilesY <= 1) return base;
    const key = `${sample.texture}:${sample.tilesX}x${sample.tilesY}:${sample.uvFrame}`;
    const cached = fxFrameTextures.get(key);
    if (cached) return cached;
    const sourceWidth = base.width > 0 ? base.width : sample.textureWidth;
    const sourceHeight = base.height > 0 ? base.height : sample.textureHeight;
    const frameW = sourceWidth / sample.tilesX;
    const frameH = sourceHeight / sample.tilesY;
    const texture = new PIXI.Texture(
      base.baseTexture,
      new PIXI.Rectangle(
        sample.uvColumn * frameW,
        sample.uvRow * frameH,
        frameW,
        frameH,
      ),
    );
    fxFrameTextures.set(key, texture);
    return texture;
  };
  const step = () => {
    if (disposed) return;
    const elapsedMs = performance.now() - burstAt;
    const samples = sampleShootPanelFxParticles(fxParticles, elapsedMs);
    const active = new Map<number, ShootPanelFxParticleSample>();
    samples.forEach((sample) => active.set(sample.particleIndex, sample));
    for (let index = 0; index < fxSprites.length; index += 1) {
      const sprite = fxSprites[index];
      const particle = fxParticles[index];
      const sample = particle ? active.get(particle.particleIndex) : undefined;
      if (!sample) {
        sprite.visible = false;
      } else {
        const position = shootPanelFxStagePosition(sample.x, sample.y);
        sprite.position.set(position.x, position.y);
        sprite.rotation = sample.rotation;
        sprite.texture = frameTexture(sample);
        const frameW = Math.max(1, sample.textureWidth / sample.tilesX);
        const frameH = Math.max(1, sample.textureHeight / sample.tilesY);
        const widthPx = Math.max(0, sample.widthUnits * SHOOT_PANEL_FX_UNIT_PX);
        // Signed Stretch height mirrors the quad along its velocity Y axis
        // when native lengthScale is negative (xulie_17_add); Mesh stays 2.5x.
        const heightPx = sample.heightUnits * SHOOT_PANEL_FX_UNIT_PX;
        sprite.scale.set(widthPx / frameW, heightPx / frameH);
        sprite.alpha = sample.alpha;
        const red = Math.round(Math.min(1, Math.max(0, sample.color[0])) * 255);
        const green = Math.round(Math.min(1, Math.max(0, sample.color[1])) * 255);
        const blue = Math.round(Math.min(1, Math.max(0, sample.color[2])) * 255);
        sprite.tint = (red * 65536) + (green * 256) + blue;
        sprite.visible = sample.alpha > 0;
      }
    }
    const plane = sampleShootPanelFxPlaneFlash(elapsedMs);
    if (fxPlaneFlashSprite) {
      if (plane.active) {
        const planeX = SHOOT_PANEL_FX_PLANE_FLASH.position[0] ?? 0;
        const planeY = SHOOT_PANEL_FX_PLANE_FLASH.position[1] ?? 0;
        const planePosition = shootPanelFxStagePosition(planeX, planeY);
        fxPlaneFlashSprite.position.set(planePosition.x, planePosition.y);
        fxPlaneFlashSprite.rotation = (
          (SHOOT_PANEL_FX_PLANE_FLASH.rotationDeg[2] ?? 0) * Math.PI
        ) / 180;
        const planeWidth = SHOOT_PANEL_FX_PLANE_FLASH.meshSize
          * SHOOT_PANEL_FX_UNIT_PX * plane.scale;
        fxPlaneFlashSprite.scale.set(
          planeWidth / SHOOT_PANEL_FX_PLANE_FLASH.textureWidth,
          planeWidth / SHOOT_PANEL_FX_PLANE_FLASH.textureHeight,
        );
        // Exact native GrabPass UV displacement amplitude is
        // `plane.grabDistortionScale` (0.02 * vertexColor.a at _4_ = 0.2),
        // with opaque output (o.a = 1); without a scene grab texture the
        // fallback keeps the textured quad's alpha fade instead.
        fxPlaneFlashSprite.alpha = plane.alpha;
        fxPlaneFlashSprite.visible = true;
      } else {
        fxPlaneFlashSprite.visible = false;
      }
    }
    if (samples.length > 0 || plane.active) {
      fxRaf = requestAnimationFrame(step);
    } else {
      fxRaf = 0;
    }
  };
  fxRaf = requestAnimationFrame(step);
}

function sampleTweenValue(tween: ActiveTween, elapsed: number): number {
  const local = elapsed - tween.delayMs;
  if (local < 0) return tween.from;
  const durationMs = Math.max(1e-3, tween.durationMs);
  const loops = Math.max(1, tween.loopTime);
  const total = durationMs * loops;
  if (local >= total - 1e-6) {
    return tween.loopType === 1 && loops % 2 === 0 ? tween.from : tween.to;
  }
  const loopIndex = Math.floor(local / durationMs);
  const raw = (local - loopIndex * durationMs) / durationMs;
  const reverse = tween.loopType === 1 && loopIndex % 2 === 1;
  const eased = sampleShootPanelEase(tween.ease as ShootPanelEase, raw);
  return reverse
    ? tween.to + (tween.from - tween.to) * eased
    : tween.from + (tween.to - tween.from) * eased;
}

function applyActiveTweens() {
  const now = tweenNow;
  const values: Record<string, number> = {};
  activeTweens.forEach((tween) => {
    if (tween.startAt > now) return;
    const elapsed = now - tween.startAt;
    if (elapsed < tween.delayMs) return;
    values[`${tween.target}.${tween.property}`] = sampleTweenValue(tween, elapsed);
  });
  if (values['background.scale'] !== undefined) bgScale = values['background.scale'];
  if (values['background.rotation'] !== undefined) bgRotation = values['background.rotation'];
  if (values['picture.scale'] !== undefined) picScale = values['picture.scale'];
  if (values['picture.rotation'] !== undefined) picRotation = values['picture.rotation'];
  if (values['whiteMask.alpha'] !== undefined) whiteMaskAlpha = values['whiteMask.alpha'];
  if (values['shootEffect.scale'] !== undefined) shootEffectScale = values['shootEffect.scale'];
  if (values['shootEffect.alpha'] !== undefined) shootEffectAlpha = values['shootEffect.alpha'];
  applyDomTransforms();
}

function playTweenGroup() {
  tweenNow = performance.now();
  tweenRaf = 0;
  for (let i = activeTweens.length - 1; i >= 0; i -= 1) {
    const tween = activeTweens[i];
    if (tweenNow - tween.startAt >= tween.delayMs
      + tween.durationMs * Math.max(1, tween.loopTime) - 1e-6) {
      activeTweens.splice(i, 1);
    }
  }
  applyActiveTweens();
  if (activeTweens.length > 0) tweenRaf = requestAnimationFrame(playTweenGroup);
}

function startTweenGroup(order: number) {
  if (props.reduceMotion) return;
  const rows = SHOOT_PANEL_TWEEN_GROUPS[order];
  if (!rows) return;
  const startAt = performance.now();
  for (let i = activeTweens.length - 1; i >= 0; i -= 1) {
    if (activeTweens[i].order === order) activeTweens.splice(i, 1);
  }
  rows.forEach((row) => {
    activeTweens.push({
      order,
      target: row.target,
      property: row.property,
      from: row.from,
      to: row.to,
      delayMs: row.delay * 1000,
      durationMs: row.duration * 1000,
      loopType: row.loopType,
      loopTime: row.loopTime,
      ease: row.ease,
      startAt,
    });
    if (row.target === 'whiteMask' && row.property === 'alpha' && row.delay === 0) {
      whiteMaskAlpha = row.loopTime > 0 ? row.from : whiteMaskAlpha;
    }
  });
  if (tweenRaf === 0) {
    tweenNow = startAt;
    tweenRaf = requestAnimationFrame(playTweenGroup);
  }
}

function cachedPostProcessImage(url: string | undefined): HTMLImageElement | null {
  if (!url) return null;
  let image = ppImages.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    ppImages.set(url, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

function preloadPostProcessImages() {
  [
    assets.background, assets.fireButton, assets.joystickBase,
    assets.joystickKnob, assets.crosshair, assets.fallbackWilliam,
  ].forEach((url) => cachedPostProcessImage(url));
}

function renderPostProcess(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const scale = width / 2048;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.scale(scale, scale);
  const background = cachedPostProcessImage(assets.background) ?? bgEl.value;
  if (background && background.complete) {
    ctx.save();
    ctx.translate(1024 + aim.background.x, 576 - aim.background.y);
    ctx.rotate((-bgRotation * Math.PI) / 180);
    ctx.scale(bgScale, bgScale);
    ctx.drawImage(background, -1024, -1024, 2048, 2048);
    ctx.restore();
  }
  const view = app?.view;
  if (app && view) {
    try {
      app.renderer.render(app.stage);
    } catch {
      // Ignore transient render failures while the WebGL context initializes.
    }
    ctx.drawImage(view, 0, 0, 2048, 1152);
  } else if (fallback.value) {
    const image = cachedPostProcessImage(assets.fallbackWilliam);
    if (image) {
      const drawnHeight = image.naturalWidth > 0
        ? (980 * image.naturalHeight) / image.naturalWidth : 980;
      ctx.drawImage(image, 1024 - 490, 576 * 0.96 - drawnHeight / 2, 980, drawnHeight);
    }
  }
  if (joystickVisible.value) {
    const base = cachedPostProcessImage(assets.joystickBase);
    const knob = cachedPostProcessImage(assets.joystickKnob);
    if (base) ctx.drawImage(base, 178, 584, 378, 378);
    if (knob) ctx.drawImage(knob, 367 + knobOffsetX - 85, 773 - knobOffsetY - 85, 170, 170);
  }
  if (crosshairVisible.value) {
    const crosshair = cachedPostProcessImage(assets.crosshair);
    if (crosshair) {
      ctx.drawImage(
        crosshair,
        1024 + aim.crosshair.x - 13,
        576 + (CROSSHAIR_RANGE_OFFSET_Y - aim.crosshair.y) - 13,
        26,
        26,
      );
    }
  }
  const fire = cachedPostProcessImage(assets.fireButton);
  if (fire) {
    ctx.save();
    ctx.filter = `brightness(${fireBrightness.value})`;
    ctx.drawImage(fire, 1496, 576, 370, 370);
    ctx.restore();
  }
  if (whiteMaskAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.max(0, whiteMaskAlpha))})`;
    ctx.fillRect(0, 0, 2048, 1152);
  }
  ctx.restore();
}

function postProcessFrame() {
  ppRaf = 0;
  if (!ppRenderer || ppStrength <= 0) return;
  ppRenderer.render(renderPostProcess);
  ppRaf = requestAnimationFrame(postProcessFrame);
}

function startPostProcess() {
  if (ppRenderer && ppRaf === 0) ppRaf = requestAnimationFrame(postProcessFrame);
}

function stopPostProcess() {
  if (ppRaf) {
    cancelAnimationFrame(ppRaf);
    ppRaf = 0;
  }
}

function updatePostProcess() {
  ppStrength = isShootPanelPostProcessActive() && !props.reduceMotion ? 1 : 0;
  if (postprocessEl.value) {
    postprocessEl.value.classList.toggle('native-shootpanel__postprocess--active', ppStrength > 0);
  }
  if (ppStrength > 0) startPostProcess();
  else stopPostProcess();
  applyDomTransforms();
}

function playShootEffect() {
  if (props.reduceMotion) {
    shootEffectVisible = false;
    shootEffectScale = 1;
    shootEffectAlpha = 0;
    applyDomTransforms();
    return;
  }
  shootEffectVisible = true;
  shootEffectScale = 1;
  shootEffectAlpha = 1;
  applyDomTransforms();
  startTweenGroup(0);
  schedule(SHOOT_PANEL_TWEEN_GROUPS[0][0].duration * 1000, () => {
    shootEffectVisible = false;
    shootEffectAlpha = 0;
    applyDomTransforms();
  });
}

function playMotion(model: ShootPanelModel, token: string | undefined) {
  if (!token) return;
  const motion = resolveShootPanelMotion(model, token);
  if (!motion) return;
  motionTokens[model].token = token;
  motionTokens[model].loop = motion.loop;
  const modelInstance = model === 'william' ? williamModel : gunModel;
  if (!modelInstance || !runtime) return;
  const manager = (modelInstance as unknown as {
    internalModel?: { motionManager?: MotionManagerLike };
  }).internalModel?.motionManager;
  if (!manager) return;
  try {
    manager.startMotion(motion.group, 0, runtime.MotionPriority.FORCE).catch(() => {
      // Motion cancellation is expected when the next shot arrives.
    });
  } catch {
    // Ignore motion manager failures during teardown.
  }
}

function onMotionToken(token: string | undefined) {
  if (token !== '203' && token !== '202') return;
  if (token === '203') {
    playShootEffect();
    addShootPanelPostProcess203();
    updatePostProcess();
  } else {
    schedule(SHOOT_PANEL_PREFAB.delayDestroyPostProcessEffectMs, () => {
      destroyShootPanelPostProcess();
      updatePostProcess();
    });
  }
}

function onMotionFinish(model: ShootPanelModel) {
  const state = motionTokens[model];
  if (!state.token) return;
  const finished = state.token;
  if (state.loop) {
    playMotion(model, finished);
    return;
  }
  state.token = null;
  const { params } = props.cue;
  const motions = model === 'william' ? params.shootMotion : params.gunShootMotion;
  const finishedNumber = String(Math.abs(Number.parseInt(finished, 10)));
  if (!motions.includes(finishedNumber)) return;
  const waitToken = shootPanelMotionToken(params, model === 'william' ? 'wait' : 'gunWait', shotCount);
  if (waitToken) playMotion(model, waitToken);
}

let gamepadPointerId: number | null = null;
let gamepadFrameRaf = 0;
let gamepadLastNow = 0;
let gamepadAccumMs = 0;

function currentAimVector(): { readonly x: number; readonly y: number } | null {
  if (gamepadPointerId !== null) {
    return gamepadFrameRaf !== 0 || gamepadRaf !== 0
      ? { x: knobOffsetX, y: knobOffsetY }
      : null;
  }
  if (joystickVisible.value && (gamepadVector.x !== 0 || gamepadVector.y !== 0)) {
    return { x: gamepadVector.x * JOYSTICK_RADIUS, y: gamepadVector.y * JOYSTICK_RADIUS };
  }
  return null;
}

function updateKnob() {
  const vector = currentAimVector();
  const { x, y } = vector ?? { x: 0, y: 0 };
  knobOffsetX = x;
  knobOffsetY = y;
  knobTransform.value = `translate(calc(var(--sp-u) * ${knobOffsetX}), calc(var(--sp-u) * ${-knobOffsetY}))`;
}

function updateJoystickVisibility() {
  joystickVisible.value = shootPanelManualForShot(props.cue.params, shotCount);
  if (!joystickVisible.value) {
    gamepadVector = { x: 0, y: 0 };
    if (gamepadPointerId === null) updateKnob();
  }
}

function refreshAimVisuals() {
  applyDomTransforms();
}

function gamepadAimVector() {
  if (!joystickVisible.value) return null;
  const vector = currentAimVector();
  if (!vector) return null;
  const magnitude = Math.hypot(vector.x, vector.y);
  if (magnitude <= 0) return null;
  const value = Math.min(1, magnitude / JOYSTICK_RADIUS);
  return {
    eulerAngle: Math.atan2(-vector.x / magnitude, vector.y / magnitude),
    value,
  };
}

function pollGamepad(now: number) {
  gamepadFrameRaf = 0;
  const input = gamepadAimVector();
  if (!input) {
    gamepadLastNow = 0;
    gamepadAccumMs = 0;
    return;
  }
  if (gamepadLastNow === 0) gamepadLastNow = now;
  const frameMs = Math.min(100, now - gamepadLastNow);
  gamepadLastNow = now;
  gamepadAccumMs += frameMs;
  const stepMs = 1000 / 60;
  let stepped = false;
  while (gamepadAccumMs >= stepMs) {
    aim = stepShootPanelAim(aim, input);
    gamepadAccumMs -= stepMs;
    stepped = true;
  }
  if (stepped) refreshAimVisuals();
  gamepadFrameRaf = requestAnimationFrame(pollGamepad);
}

function startGamepadPoll() {
  if (gamepadFrameRaf === 0) {
    gamepadLastNow = 0;
    gamepadAccumMs = 0;
    gamepadFrameRaf = requestAnimationFrame(pollGamepad);
  }
}

function pollGamepadFrame() {
  gamepadRaf = 0;
  if (disposed) return;
  let padVector = { x: 0, y: 0 };
  if (props.enableGamepad && typeof navigator !== 'undefined'
    && typeof navigator.getGamepads === 'function' && joystickVisible.value
    && !document.querySelector('.timeline-panel')) {
    const pad = findUsableGamepad(navigator.getGamepads());
    const stick = shootPanelGamepadVector(pad);
    if (stick) padVector = { x: stick.x, y: stick.y };
  }
  if (padVector.x !== gamepadVector.x || padVector.y !== gamepadVector.y) {
    gamepadVector = padVector;
    if (gamepadPointerId === null) {
      updateKnob();
      if (padVector.x !== 0 || padVector.y !== 0) startGamepadPoll();
    }
  }
  gamepadRaf = requestAnimationFrame(pollGamepadFrame);
}

function moveJoystick(event: PointerEvent) {
  const el = joystickEl.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const scale = rect.width > 0 ? rect.width / 378 : 1;
  let x = (event.clientX - (rect.left + rect.width / 2)) / scale;
  let y = -(event.clientY - (rect.top + rect.height / 2)) / scale;
  const magnitude = Math.hypot(x, y);
  if (magnitude > JOYSTICK_RADIUS) {
    x = (x / magnitude) * JOYSTICK_RADIUS;
    y = (y / magnitude) * JOYSTICK_RADIUS;
  }
  knobOffsetX = x;
  knobOffsetY = y;
  updateKnob();
}

function onJoystickDown(event: PointerEvent) {
  if (!joystickVisible.value) return;
  event.preventDefault();
  const el = joystickEl.value;
  if (!el) return;
  gamepadPointerId = event.pointerId;
  el.setPointerCapture(event.pointerId);
  moveJoystick(event);
  startGamepadPoll();
}

function onJoystickMove(event: PointerEvent) {
  if (gamepadPointerId === event.pointerId) moveJoystick(event);
}

function onJoystickUp(event: PointerEvent) {
  if (gamepadPointerId !== event.pointerId) return;
  gamepadPointerId = null;
  knobOffsetX = 0;
  knobOffsetY = 0;
  updateKnob();
  if (gamepadVector.x !== 0 || gamepadVector.y !== 0) startGamepadPoll();
  try {
    joystickEl.value?.releasePointerCapture(event.pointerId);
  } catch {
    // Capture may already have been released by the browser.
  }
}

function onFireEnter() { fireHovered.value = true; }
function onFireLeave() { fireHovered.value = false; }
function onFireDown() { firePressed.value = true; }
function onFireUp() { firePressed.value = false; fireHovered.value = false; }

function completeShootPanel() {
  isComplete = true;
  if (disposed || completed) return;
  completed = true;
  disableShootPanelPostProcessOnComplete();
  updatePostProcess();
  emit('solved');
}

const shootPanelDestroyDelayMs = SHOOT_PANEL_PREFAB.delayDestoryTimeMs;
const shootPanelCompleteDelayMs = SHOOT_PANEL_PREFAB.delayShootCompleteTimeMs;

function onFire() {
  if (!ready.value || isInEffect || isComplete || completed) return;
  const { params } = props.cue;
  isInEffect = true;
  schedule(shootPanelDestroyDelayMs, () => { isInEffect = false; });
  if (!props.reduceMotion) spawnMuzzleFx();
  const shotIndex = shotCount;
  const williamToken = shootPanelMotionToken(params, 'shoot', shotIndex);
  const gunToken = shootPanelMotionToken(params, 'gunShoot', shotIndex);
  if (!props.reduceMotion) {
    playMotion('william', williamToken);
    playMotion('gun', gunToken);
  }
  shotCount += 1;
  updateJoystickVisibility();
  onMotionToken(gunToken);
  if (shotCount >= params.shootingCount) {
    isComplete = true;
    if (props.reduceMotion) schedule(0, completeShootPanel);
    else schedule(shootPanelCompleteDelayMs, completeShootPanel);
  }
  if (shotIndex === 0) {
    const actions = shootPanelFirstShotActions(params);
    if (props.reduceMotion) {
      if (actions.audio[0]) playSe(actions.audio[0].name);
    } else {
      actions.audio.forEach((entry) => {
        schedule(Math.round(entry.time * 1000), () => playSe(entry.name));
      });
      actions.tweens.forEach((entry) => {
        schedule(Math.round(entry.time * 1000), () => startTweenGroup(entry.order));
      });
    }
  }
}

async function initRuntime() {
  const loaded = await loadShootPanelRuntime();
  if (disposed) return;
  runtime = loaded;
  loaded.SoundManager.volume = effectiveSfxVolume();
  const { PIXI } = loaded;
  app = new PIXI.Application({
    width: 2048,
    height: 1152,
    backgroundAlpha: 0,
    antialias: true,
    resolution: 1,
    autoDensity: false,
    preserveDrawingBuffer: true,
  });
  const { view } = app;
  view.style.width = '100%';
  view.style.height = '100%';
  view.style.display = 'block';
  view.setAttribute('aria-hidden', 'true');
  canvasHostEl.value?.appendChild(view);
  pictureContainer = new PIXI.Container();
  shootEffectSprite = new PIXI.Sprite(PIXI.Texture.from(assets.shootEffect));
  shootEffectSprite.anchor.set(0.5);
  shootEffectSprite.width = 2048;
  shootEffectSprite.height = 1536;
  shootEffectSprite.position.set(1024, 576);
  shootEffectSprite.visible = false;
  shootEffectSprite.alpha = 0;
  gunContainer = new PIXI.Container();
  shootFxLayer = new PIXI.Container();
  app.stage.addChild(pictureContainer);
  app.stage.addChild(shootEffectSprite);
  app.stage.addChild(shootFxLayer);
  app.stage.addChild(gunContainer);
  const loadModel = async (model: ShootPanelModel): Promise<Live2DModelInstance | null> => {
    const url = model === 'william'
      ? assets.live2d.william : assets.live2d.gun;
    const layout = SHOOT_PANEL_LIVE2D_LAYOUT[model];
    const instance = await loaded.Live2DModel.from(url, { autoInteract: false });
    if (disposed) {
      instance.destroy();
      return null;
    }
    instance.anchor.set(0.5, 0.5);
    instance.scale.set(layout.scale, layout.scale);
    instance.position.set(layout.offsetX, -layout.offsetY);
    const manager = (instance as unknown as {
      internalModel?: { motionManager?: MotionManagerLike };
    }).internalModel?.motionManager;
    manager?.on('motionFinish', () => onMotionFinish(model));
    return instance;
  };
  try {
    [williamModel, gunModel] = await Promise.all([
      loadModel('william'), loadModel('gun'),
    ]);
    if (disposed) return;
    if (williamModel) pictureContainer.addChild(williamModel);
    if (gunModel) gunContainer.addChild(gunModel);
    applyDomTransforms();
  } catch {
    fallback.value = true;
  }
}

function startPanel() {
  const { params } = props.cue;
  pendingInitTweens.forEach((order) => startTweenGroup(order));
  pendingInitTweens = [];
  updateJoystickVisibility();
  if (!props.reduceMotion) {
    playMotion('william', shootPanelMotionToken(params, 'wait', 0));
    playMotion('gun', shootPanelMotionToken(params, 'gunWait', 0));
  }
  ready.value = true;
}

onMounted(async () => {
  bgScale = SHOOT_PANEL_BASE_TRANSFORM.backgroundScale;
  picScale = SHOOT_PANEL_BASE_TRANSFORM.pictureScale;
  const init = shootPanelInitActions(props.cue.params);
  init.audio.forEach((entry) => playSe(entry));
  pendingInitTweens = [...init.tweens];
  if (!props.reduceMotion) {
    pendingInitTweens.forEach((order) => {
      (SHOOT_PANEL_TWEEN_GROUPS[order] ?? []).forEach((row) => {
        if (row.target === 'whiteMask' && row.property === 'alpha' && row.delay === 0) {
          whiteMaskAlpha = row.from;
        }
      });
    });
  }
  if (postprocessEl.value) {
    const renderer = new ShootPanelPostProcessRenderer(postprocessEl.value);
    if (renderer.available) ppRenderer = renderer;
    else renderer.dispose();
  }
  preloadPostProcessImages();
  initShootPanelPostProcess();
  updatePostProcess();
  if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
    gamepadRaf = requestAnimationFrame(pollGamepadFrame);
  }
  try {
    await initRuntime();
  } catch {
    fallback.value = true;
    runtime = null;
  }
  if (!disposed) startPanel();
});

onBeforeUnmount(() => {
  disposed = true;
  timers.forEach((id) => clearTimeout(id));
  for (let i = 0; i < audios.length; i += 1) {
    try {
      audios[i].pause();
      audios[i].currentTime = 0;
    } catch {
      // Ignore audio elements that failed to load.
    }
  }
  if (tweenRaf) cancelAnimationFrame(tweenRaf);
  if (gamepadFrameRaf) cancelAnimationFrame(gamepadFrameRaf);
  if (gamepadRaf) cancelAnimationFrame(gamepadRaf);
  clearFxSprites();
  if (tweenRaf) {
    cancelAnimationFrame(tweenRaf);
    tweenRaf = 0;
  }
  stopPostProcess();
  ppRenderer?.dispose();
  ppRenderer = null;
  ppImages.clear();
  try {
    williamModel?.destroy();
    gunModel?.destroy();
    app?.destroy(true, { children: true, texture: true, baseTexture: true });
  } catch {
    // Ignore teardown errors from an already-lost WebGL context.
  }
  fxBaseTextures.clear();
  app = null;
  williamModel = null;
  gunModel = null;
});

watch(() => props.reduceMotion, (reduced) => {
  updatePostProcess();
  if (reduced) {
    clearFxSprites();
    if (tweenRaf) {
      cancelAnimationFrame(tweenRaf);
      tweenRaf = 0;
    }
    activeTweens.length = 0;
    bgScale = SHOOT_PANEL_BASE_TRANSFORM.backgroundScale;
    bgRotation = 0;
    picScale = SHOOT_PANEL_BASE_TRANSFORM.pictureScale;
    picRotation = 0;
    whiteMaskAlpha = 0;
    shootEffectScale = 1;
    shootEffectAlpha = 0;
    shootEffectVisible = false;
    applyDomTransforms();
  }
});
</script>

<template>
  <div
    class="native-shootpanel"
    role="dialog"
    aria-label="Shooting panel"
    @click.stop
    @mousedown.stop
    @pointerdown.stop
  >
    <div ref="stageRef" class="native-shootpanel__stage">
      <img
        ref="bgEl"
        class="native-shootpanel__bg"
        :src="assets.background"
        alt=""
        draggable="false"
      >
      <div ref="canvasHostEl" class="native-shootpanel__canvas" />
      <img
        v-if="fallback"
        class="native-shootpanel__fallback"
        :src="assets.fallbackWilliam"
        alt=""
        draggable="false"
      >
      <div class="native-shootpanel__block" aria-hidden="true" />
      <div
        v-show="joystickVisible"
        ref="joystickEl"
        class="native-shootpanel__joystick"
        @pointerdown="onJoystickDown"
        @pointermove="onJoystickMove"
        @pointerup="onJoystickUp"
        @pointercancel="onJoystickUp"
      >
        <img
          class="native-shootpanel__joystick-base"
          :src="assets.joystickBase"
          alt=""
          draggable="false"
        >
        <img
          ref="knobEl"
          class="native-shootpanel__joystick-knob"
          :src="assets.joystickKnob"
          :style="{ transform: knobTransform }"
          alt=""
          draggable="false"
        >
      </div>
      <button
        ref="fireBtnEl"
        type="button"
        class="native-shootpanel__fire"
        aria-label="Fire"
        :disabled="!ready"
        @pointerenter="onFireEnter"
        @pointerleave="onFireLeave"
        @pointerdown="onFireDown"
        @pointerup="onFireUp"
        @pointercancel="onFireUp"
        @click.stop="onFire"
      >
        <img
          class="native-shootpanel__fire-img"
          :src="assets.fireButton"
          :style="{
            filter: `brightness(${fireBrightness})`,
            transition: reduceMotion ? 'none' : undefined,
          }"
          alt=""
          draggable="false"
        >
      </button>
      <img
        v-show="crosshairVisible"
        ref="crosshairEl"
        class="native-shootpanel__crosshair"
        :src="assets.crosshair"
        alt=""
        draggable="false"
      >
      <div
        ref="whiteMaskEl"
        class="native-shootpanel__white-mask"
        aria-hidden="true"
      />
      <canvas
        ref="postprocessEl"
        class="native-shootpanel__postprocess"
        aria-hidden="true"
      />
    </div>
  </div>
</template>

<style scoped>
.native-shootpanel {
  --sp-u: max(
    calc(var(--viewport-width, 100vw) * 0.00048828125),
    calc(var(--viewport-height, 100vh) * 0.00086805556)
  );
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  inset: 0;
  /* No z-index: children join the story stacking context so the native
   * ordering below/above the AVG global BlackMask (z3) is preserved. */
  overflow: hidden;
  display: grid;
  place-items: center;
  pointer-events: auto;
  user-select: none;
  touch-action: none;
}
.native-shootpanel__stage {
  position: relative;
  width: calc(var(--sp-u) * 2048);
  height: calc(var(--sp-u) * 1152);
  overflow: hidden;
  pointer-events: none;
}
.native-shootpanel__stage img {
  max-width: none;
  max-height: none;
  pointer-events: none;
}
.native-shootpanel__bg {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--sp-u) * 2048);
  height: calc(var(--sp-u) * 2048);
  transform-origin: center center;
  transform: translate(-50%, -50%) scale(1.2);
  z-index: 1;
}
/* Every prefab layer stays below the AVG global BlackMask (StoryScene
 * .prologue-black-mask z3): in the native shoot panel the lingering 黑屏
 * overlay covers background, live2d and the shoot UI alike until it fades. */
.native-shootpanel__canvas {
  position: absolute;
  inset: 0;
  z-index: 2;
}
.native-shootpanel__fallback {
  position: absolute;
  left: 50%;
  top: 48%;
  width: calc(var(--sp-u) * 980);
  transform: translate(-50%, -50%);
  z-index: 2;
}
.native-shootpanel__block {
  position: absolute;
  left: calc(50% - var(--sp-u) * 1750);
  top: calc(50% + var(--sp-u) * 1151);
  width: calc(var(--sp-u) * 3500);
  height: calc(var(--sp-u) * 650);
  background: #000;
  z-index: 2;
}
.native-shootpanel__joystick {
  position: absolute;
  left: calc(50% - var(--sp-u) * 846);
  top: calc(50% + var(--sp-u) * 8);
  width: calc(var(--sp-u) * 378);
  height: calc(var(--sp-u) * 378);
  z-index: 2;
  pointer-events: auto;
  touch-action: none;
}
.native-shootpanel__joystick-base {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.native-shootpanel__joystick-knob {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--sp-u) * 170);
  height: calc(var(--sp-u) * 170);
  margin-left: calc(var(--sp-u) * -85);
  margin-top: calc(var(--sp-u) * -85);
}
.native-shootpanel__fire {
  position: absolute;
  left: calc(50% + var(--sp-u) * 472);
  top: calc(50% + var(--sp-u) * 0);
  width: calc(var(--sp-u) * 370);
  height: calc(var(--sp-u) * 370);
  padding: 0;
  border: 0;
  background: transparent;
  z-index: 2;
  pointer-events: auto;
  cursor: pointer;
  touch-action: none;
  appearance: none;
}
.native-shootpanel__fire:disabled {
  cursor: default;
}
.native-shootpanel__fire-img {
  display: block;
  width: 100%;
  height: 100%;
  transition: filter 0.1s linear;
}
.native-shootpanel__crosshair {
  position: absolute;
  width: calc(var(--sp-u) * 26);
  height: calc(var(--sp-u) * 26);
  margin-left: calc(var(--sp-u) * -13);
  margin-top: calc(var(--sp-u) * -13);
  z-index: 2;
}
.native-shootpanel__white-mask {
  position: absolute;
  inset: 0;
  background: #000;
  opacity: 0;
  z-index: 2;
}
.native-shootpanel__postprocess {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
}
.native-shootpanel__postprocess--active {
  opacity: 1;
}
</style>
