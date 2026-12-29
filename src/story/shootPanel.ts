import DATA from '../data/native-shoot-panel-cues.json';

/**
 * Native AVG <ShootPanel> minigame (EP 15.9 Quantum Fluctuations, -77-a-44).
 * Recovered from AVGShootPanelController (GameAssembly.dll) + prefab
 * AVGPicPrefabs/BlazarBackscatter_SpecialAVG; see
 * .scratch/shootpanel-research/controller-spec.md and assets-report.md.
 */
export interface ShootPanelAudioEntry {
  readonly name: string;
  readonly time: number;
}

export interface ShootPanelTweenEntry {
  readonly order: number;
  readonly time: number;
}

export interface ShootPanelParams {
  readonly shootingCount: number;
  readonly path: string;
  readonly picturename: string;
  readonly bgnum: number;
  readonly manualCount: readonly boolean[];
  readonly waitMotion: readonly string[];
  readonly shootMotion: readonly string[];
  readonly gunShootMotion: readonly string[];
  readonly gunWaitMotion: readonly string[];
  readonly audio: readonly ShootPanelAudioEntry[];
  readonly tween: readonly ShootPanelTweenEntry[];
}

export interface NativeShootPanelCue {
  readonly story: string;
  readonly rawLine: number;
  readonly compiledLine: number;
  readonly params: ShootPanelParams;
}

/** Serialized prefab fields of BlazarBackscatter_SpecialAVG (not C# defaults). */
export const SHOOT_PANEL_PREFAB = Object.freeze({
  narrowAdaption: true,
  inputScale: 5,
  bgMoveScale: -1,
  picMoveScale: -1,
  gunMoveScale: 1,
  crosshairMoveScale: 1.5,
  gunPrefabName: 'NPC_William_live2d_New_Live2D',
  /** Delay before the spawned XDZY_TY2 muzzle FX is destroyed. */
  delayDestoryTimeMs: 3800,
  /** Delay after the final shot before CompleteDestory resumes the story. */
  delayShootCompleteTimeMs: 3800,
  /** Delay before the 2024WinterAVG post process is destroyed. */
  delayDestroyPostProcessEffectMs: 800,
  /** ShootingRange RectTransform (position 0,-50; size 200x150). */
  range: Object.freeze({
    left: -100, right: 100, up: 25, down: -125,
  }),
});

/** Live2DData (stc 5014/5037) motion type -> motion3 group per model. */
export const SHOOT_PANEL_MOTION_MAP = Object.freeze({
  /** picturename NPC_William_live2d_2_New_Live2D (Live2DNew/Gun/William_1/Destroy). */
  william: Object.freeze({
    110: 'daiji1',
    111: 'daiji2',
    112: 'daiji3',
    201: 'combo1',
    202: 'combo2',
    203: 'combo3',
  } as Readonly<Record<string, string>>),
  /** gunPrefabName NPC_William_live2d_New_Live2D (Live2DNew/Gun/William_1/Normal). */
  gun: Object.freeze({
    110: 'daiji', 201: 'combo2', 202: 'combo3', 203: 'combo1',
  } as Readonly<Record<string, string>>),
});

export type ShootPanelModel = keyof typeof SHOOT_PANEL_MOTION_MAP;

export interface ShootPanelResolvedMotion {
  readonly model: ShootPanelModel;
  readonly group: string;
  readonly loop: boolean;
}

/**
 * Native PlayMotion: token is a motion type id; a negative token loops.
 * Unknown ids have no Live2DData row and play nothing here.
 */
export function resolveShootPanelMotion(
  model: ShootPanelModel,
  token: string | undefined,
): ShootPanelResolvedMotion | null {
  if (!token) return null;
  const parsed = Number.parseInt(token, 10);
  if (!Number.isFinite(parsed)) return null;
  const group = SHOOT_PANEL_MOTION_MAP[model][String(Math.abs(parsed))];
  if (!group) return null;
  return Object.freeze({ model, group, loop: parsed < 0 });
}

export interface ShootPanelAimState {
  readonly crosshair: { readonly x: number; readonly y: number };
  readonly background: { readonly x: number; readonly y: number };
  readonly picture: { readonly x: number; readonly y: number };
  readonly gun: { readonly x: number; readonly y: number };
}

const ZERO_POINT = Object.freeze({ x: 0, y: 0 });

export function createShootPanelAim(): ShootPanelAimState {
  return {
    crosshair: ZERO_POINT, background: ZERO_POINT, picture: ZERO_POINT, gun: ZERO_POINT,
  };
}

export interface ShootPanelJoystickInput {
  /** Joystick drag angle in radians (JoystickInput.eulerAngle). */
  readonly eulerAngle: number;
  /** 0..1 drag magnitude (JoystickInput.value). */
  readonly value: number;
}

/**
 * Native OnMoveJoyStick: polar delta from inputScale, then clamped crosshair
 * with the other layers compensated to the clamped crosshair displacement
 * (native layer scale ratios). No smoothing.
 */
export function stepShootPanelAim(
  state: ShootPanelAimState,
  input: ShootPanelJoystickInput,
): ShootPanelAimState {
  if (!(input.value > 0)) return state;
  const config = SHOOT_PANEL_PREFAB;
  const dx = -input.value * config.inputScale * Math.sin(input.eulerAngle);
  const dy = input.value * config.inputScale * Math.cos(input.eulerAngle);
  const rawCrossX = state.crosshair.x + dx * config.crosshairMoveScale;
  const rawCrossY = state.crosshair.y + dy * config.crosshairMoveScale;
  const {
    left, right, up, down,
  } = config.range;
  const crossX = Math.min(right, Math.max(left, rawCrossX));
  const crossY = Math.min(up, Math.max(down, rawCrossY));
  const clampedDx = crossX - state.crosshair.x;
  const clampedDy = crossY - state.crosshair.y;
  const picture = Object.freeze({
    x: state.picture.x + (clampedDx / config.crosshairMoveScale) * config.picMoveScale,
    y: state.picture.y + (clampedDy / config.crosshairMoveScale) * config.picMoveScale,
  });
  const gun = Object.freeze({
    x: state.gun.x + (clampedDx / config.crosshairMoveScale) * config.gunMoveScale,
    y: state.gun.y + (clampedDy / config.crosshairMoveScale) * config.gunMoveScale,
  });
  const backgroundPoint = Object.freeze({
    x: state.background.x + (clampedDx / config.crosshairMoveScale) * config.bgMoveScale,
    y: state.background.y + (clampedDy / config.crosshairMoveScale) * config.bgMoveScale,
  });
  return Object.freeze({
    crosshair: Object.freeze({ x: crossX, y: crossY }),
    background: backgroundPoint,
    picture,
    gun,
  });
}

/** UpdateJoyStick: joystick visible when manualCount[shootCount] is truthy. */
export function shootPanelManualForShot(params: ShootPanelParams, shootCount: number): boolean {
  if (shootCount < 0 || shootCount >= params.manualCount.length) return false;
  return params.manualCount[shootCount] === true;
}

export function shootPanelMotionToken(
  params: ShootPanelParams,
  kind: 'wait' | 'shoot' | 'gunShoot' | 'gunWait',
  index: number,
): string | undefined {
  let list: readonly string[];
  if (kind === 'wait') list = params.waitMotion;
  else if (kind === 'shoot') list = params.shootMotion;
  else if (kind === 'gunShoot') list = params.gunShootMotion;
  else list = params.gunWaitMotion;
  return index >= 0 && index < list.length ? list[index] : undefined;
}

/** Init executes time-0 audio/tween entries immediately. */
export function shootPanelInitActions(params: ShootPanelParams): {
  readonly audio: readonly string[];
  readonly tweens: readonly number[];
} {
  const audio: string[] = [];
  const tweens: number[] = [];
  params.audio.forEach((entry) => {
    if (entry.time === 0) audio.push(entry.name);
  });
  params.tween.forEach((entry) => {
    if (entry.time === 0) tweens.push(entry.order);
  });
  return { audio, tweens };
}

/** PlayShootAudio/PlayShootTween run only on the first shot (shootCount==1). */
export function shootPanelFirstShotActions(params: ShootPanelParams): {
  readonly audio: readonly ShootPanelAudioEntry[];
  readonly tweens: readonly ShootPanelTweenEntry[];
} {
  return {
    audio: params.audio.filter((entry) => entry.time !== 0),
    tweens: params.tween.filter((entry) => entry.time !== 0),
  };
}

export interface ShootPanelGamepadSnapshot {
  readonly axes?: ArrayLike<number> | null;
  readonly buttons?: ArrayLike<{
    readonly pressed?: boolean;
    readonly value?: number;
  } | null | undefined> | null;
}

function gamepadButtonDown(buttons: ShootPanelGamepadSnapshot['buttons'], index: number): boolean {
  const button = buttons?.[index];
  if (!button) return false;
  if (button.pressed === true) return true;
  return typeof button.value === 'number' && Number.isFinite(button.value)
    && button.value >= 0.5;
}

/**
 * Map a standard gamepad left stick + D-pad to the ShootPanel joystick vector
 * (stage x right, y up, magnitude 0..1). Mirrors the on-screen joystick drag:
 * the aim loop feeds this vector through the native stepShootPanelAim math.
 */
export function shootPanelGamepadVector(
  pad: ShootPanelGamepadSnapshot | null | undefined,
  deadzone = 0.15,
): { readonly x: number; readonly y: number } | null {
  if (!pad) return null;
  let x = Number(pad.axes?.[0] ?? 0);
  let y = -Number(pad.axes?.[1] ?? 0);
  if (!Number.isFinite(x)) x = 0;
  if (!Number.isFinite(y)) y = 0;
  if (gamepadButtonDown(pad.buttons, 14)) x -= 1;
  if (gamepadButtonDown(pad.buttons, 15)) x += 1;
  if (gamepadButtonDown(pad.buttons, 12)) y += 1;
  if (gamepadButtonDown(pad.buttons, 13)) y -= 1;
  const length = Math.hypot(x, y);
  if (length <= deadzone) return null;
  const clamped = Math.min(1, length);
  const outX = (x / length) * clamped + 0;
  const outY = (y / length) * clamped + 0;
  return Object.freeze({ x: outX, y: outY });
}

const CUES = (DATA.cues as unknown as NativeShootPanelCue[]).map((cue) => Object.freeze({
  story: cue.story,
  rawLine: cue.rawLine,
  compiledLine: cue.compiledLine,
  params: Object.freeze({
    ...cue.params,
    manualCount: Object.freeze([...cue.params.manualCount]),
    waitMotion: Object.freeze([...cue.params.waitMotion]),
    shootMotion: Object.freeze([...cue.params.shootMotion]),
    gunShootMotion: Object.freeze([...cue.params.gunShootMotion]),
    gunWaitMotion: Object.freeze([...cue.params.gunWaitMotion]),
    audio: Object.freeze(cue.params.audio.map((entry) => Object.freeze({ ...entry }))),
    tween: Object.freeze(cue.params.tween.map((entry) => Object.freeze({ ...entry }))),
  }),
}));

export function normalizedShootPanelStory(storyKey: string): string {
  const slash = storyKey.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^public\/stories\//, '');
  return slash.endsWith('.txt') ? slash : `${slash}.txt`;
}

/** Directive `shoot-panel:<rawLine>` carried on the compiled staging line. */
export function getNativeShootPanelCue(
  storyKey: string,
  rawLine: number,
): NativeShootPanelCue | null {
  const story = normalizedShootPanelStory(storyKey);
  return CUES.find((cue) => cue.story === story && cue.rawLine === rawLine) ?? null;
}

/** Parse a raw <ShootPanel> tag body the way AVGShootPanelController.Init does. */
export function parseShootPanelTagBody(body: string): Partial<ShootPanelParams> {
  const values = new Map<string, string>();
  body.split('%%').filter((token) => token !== '').forEach((token) => {
    const parts = token.split('=').filter((part) => part !== '');
    if (parts.length < 2) return;
    const key = parts[0].trim();
    if (!values.has(key)) values.set(key, parts[1].trim());
  });
  const splitList = (key: string): string[] => {
    const value = values.get(key);
    if (value === undefined) return [];
    return value.split(',');
  };
  const result: { -readonly [K in keyof ShootPanelParams]?: ShootPanelParams[K] } = {};
  const shootingCount = values.get('shootingCount');
  if (shootingCount !== undefined) result.shootingCount = Number.parseInt(shootingCount, 10);
  if (values.has('path')) result.path = values.get('path') as string;
  if (values.has('picturename')) result.picturename = values.get('picturename') as string;
  const bgnum = values.get('bgnum');
  if (bgnum !== undefined) result.bgnum = Number.parseInt(bgnum, 10);
  if (values.has('manualCount')) {
    result.manualCount = splitList('manualCount').map((token) => {
      const n = Number.parseInt(token, 10);
      return Number.isFinite(n) && n === 1;
    });
  }
  if (values.has('waitMotion')) result.waitMotion = splitList('waitMotion');
  if (values.has('shootMotion')) result.shootMotion = splitList('shootMotion');
  if (values.has('gunShootMotion')) result.gunShootMotion = splitList('gunShootMotion');
  if (values.has('gunWaitMotion')) result.gunWaitMotion = splitList('gunWaitMotion');
  if (values.has('audio')) {
    result.audio = splitList('audio').flatMap((entry) => {
      if (entry === '') return [];
      const parts = entry.split('-');
      if (parts.length < 2) return [];
      const time = Number.parseFloat(parts[1]);
      return Number.isFinite(time) ? [{ name: parts[0], time }] : [];
    });
  }
  if (values.has('tween')) {
    result.tween = splitList('tween').flatMap((entry) => {
      if (entry === '') return [];
      const parts = entry.split('-');
      if (parts.length < 2) return [];
      const order = Number.parseInt(parts[0], 10);
      const time = Number.parseFloat(parts[1]);
      return Number.isFinite(order) && Number.isFinite(time) ? [{ order, time }] : [];
    });
  }
  return result as Partial<ShootPanelParams>;
}

export const NATIVE_SHOOT_PANEL_CUES = CUES;
