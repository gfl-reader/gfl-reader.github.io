/**
 * Native `<controll_shake>%%type_id=2%%duration=4%%delay=0.1%%range=5</controll_shake>`
 * background/controller shake (AVGEffectType.ControlledShake = 40).
 *
 * Native evidence (installed Steam EN build GameAssembly.dll, IL2CPP v24;
 * `.scratch/avg-reverse/work/ann_DecodeLine_full.txt` + ctrlshake-research):
 * - AVGController.DecodeLine RVA 0x1A3D3C0 requires BOTH `<controll_shake>` and
 *   `</controll_shake>` in the effect segment, then calls
 *   WriteEffectToLineData(RVA 0x1A4C2D0) with typeId=2, AVGEffectType=40,
 *   isDelayOrSpeed=false.
 * - WriteEffectToLineData 0x181A4C2E3..0x181A4C742: a `%%...%%` body is decoded
 *   by AVGEffect.DecodeParams / AVGController.DecodeParamDictionary (RVA
 *   0x1A415D0): split on `%%`, each token split on the first `=`, key and value
 *   trimmed; duplicate keys keep the first value. Only `type_id` (nonzero
 *   overrides the default list 2) and `delay` (stored as AVGEffect.delayTime)
 *   are read there. `duration` and `range` are read later by the effect.
 * - AVGBackgroundController.ControlledShake RVA 0x1A32ED0 (also inlined in
 *   InvokeEffect case 40 at 0x181A3456B): GetFloatParam("duration"),
 *   GetFloatParam("delay"), GetFloatParam("range") (AVGEffect.GetFloatParam RVA
 *   0x181DEC870: missing key or failed Single.TryParse -> 0).
 *   It kills DOTween by `transform.name`, then
 *   `transform.DOShakePosition(duration, strength=(range,range,0), vibrato=10,
 *   randomness=90, snapping=false).SetId(transform.name).SetUpdate(true).SetDelay(delay)`.
 * - Target is the `backGroundController` child RectTransform (GO 15154,
 *   RT 156119) hosting AVGBackgroundController + the background Image. Its
 *   rest local/world position is (0,0,0); portraits, backgroundFrame,
 *   dialogue box and overlays are siblings and do not move.
 * - DOTween.Shake core RVA 0x182F11380 / Vector3ArrayPlugin: for native
 *   duration T (seconds) the keyframe count is N=max(2,trunc(vibrato*T)).
 *   Keyframe i (0..N-2) has magnitude range*sqrt(2)*(1-i/N), angle
 *   angle_0=Random(0,360), angle_i=angle_{i-1}-180+Random(-90,90), rotated
 *   around Y by Random(-90,90); each axis is clamped via Vector3.ClampMagnitude
 *   to the decaying strength (range*(1-i/N), range*(1-i/N), 0). Keyframe N-1 is
 *   Vector3.zero. Segment i has duration 2*T*(i+1)/(N*(N+1)) (sum = T) and
 *   linearly interpolates from offset[i-1] to offset[i] with offset[-1]=0
 *   (Ease.Linear is set by SpecialPluginsUtils.SetShake; snapping=false).
 * - AVGBackgroundController.DequeueAVGBackgroundEffect RVA 0x181A330E0
 *   schedules InvokeEffect after AVGEffect.delayTime with unscaled Invoke, and
 *   ControlledShake then applies SetDelay(delay) again: the tween motion starts
 *   at 2*delay after the line starts. A later ControlledShake kills the earlier
 *   tween by transform.name. The effect does not gate script progression.
 *
 * Reader-only directive format (EN injector + relocated CN cues):
 *   `:ctrl_shake[typeId,duration,delay,range;...]`.
 * Parameters are native values; the runtime scales wall time with
 * settings.animationSpeed and skips when settings.reduceMotion is set.
 */
import cnShakeData from '../data/cn-controller-shake-cues.json';
import shakeData from '../data/global-avg-controller-shake-cues.json';
import { NATIVE_STAGE_HEIGHT, NATIVE_STAGE_WIDTH } from './spriteGeometry';

export const CONTROLLER_SHAKE_EFFECT_TYPE = 40;
export const CONTROLLER_SHAKE_DEFAULT_TYPE_ID = 2;
export const CONTROLLER_SHAKE_VIBRATO = 10;
export const CONTROLLER_SHAKE_RANDOMNESS = 90;
export const CONTROLLER_SHAKE_DIRECTIVE = 'ctrl_shake';
export const CONTROLLER_SHAKE_NATIVE_STAGE_WIDTH = NATIVE_STAGE_WIDTH;
export const CONTROLLER_SHAKE_NATIVE_STAGE_HEIGHT = NATIVE_STAGE_HEIGHT;

export interface ControllerShakeParams {
  readonly typeId: number;
  /** Native DOTween duration in seconds. */
  readonly duration: number;
  /** Native `delay` parameter in seconds; applied by Invoke and DOTween SetDelay. */
  readonly delay: number;
  /** Native strength axis range in 2048x1152 logical stage units. */
  readonly range: number;
}

/** Reactive command handed from StoryTeller to StoryScene for one line. */
export interface ControllerShakeCommand {
  /** Monotonic revision; a new value starts the cue list afresh. */
  readonly revision: number;
  readonly cues: readonly ControllerShakeParams[];
}

export interface ControllerShakeCue extends ControllerShakeParams {
  readonly story: string;
  readonly rawLine: number;
  /** 1-based physical line in public/stories/<story>.txt. */
  readonly firstCompiledLine: number;
  readonly line: number;
  readonly occurrence: number;
  readonly rawTag: string;
  readonly mappingMethod: string;
}

export interface ControllerShakeIgnoredOccurrence {
  readonly story: string;
  readonly rawLine: number;
  readonly count: number;
  readonly reason: string;
}

export interface ControllerShakeTagMeta {
  readonly name: string;
  readonly avgEffectType: number;
  readonly avgEffectTypeName: string;
  readonly defaultTypeId: number;
  readonly typeIdOverrideParam: string;
  readonly phase: string;
  readonly params: readonly string[];
  readonly paramUnits: string;
  readonly vibrato: number;
  readonly randomnessDegrees: number;
  readonly snapping: boolean;
  readonly setUpdateUnscaled: boolean;
  readonly strength: string;
  readonly startDelayNativeSeconds: string;
}

export interface ControllerShakeCounts {
  readonly rawOpenings: number;
  readonly validOccurrences: number;
  readonly invalidMissingCloseOccurrences: number;
  readonly inertOutsideEffectSegmentOccurrences: number;
  readonly rawStories: number;
  readonly validStories: number;
  readonly mappedOccurrences: number;
  readonly mappedStories: number;
  readonly unmappedOccurrences: number;
  readonly mappingMethods: Readonly<Record<string, number>>;
  readonly forms: Readonly<Record<string, number>>;
  readonly typeIds: Readonly<Record<string, number>>;
  readonly durations: Readonly<Record<string, number>>;
  readonly delays: Readonly<Record<string, number>>;
  readonly ranges: Readonly<Record<string, number>>;
  readonly missingOrUnparseableDelay: number;
  readonly missingOrUnparseableDuration: number;
  readonly missingOrUnparseableRange: number;
  readonly unknownParamOccurrences: number;
  readonly duplicateParamOccurrences: number;
  readonly sameCompiledLineCollisions: readonly unknown[];
}

interface ShakeFile {
  readonly schemaVersion: number;
  readonly source: string;
  readonly tag: ControllerShakeTagMeta;
  readonly counts: ControllerShakeCounts;
  readonly ignored: readonly ControllerShakeIgnoredOccurrence[];
  readonly anomalies: readonly unknown[];
  readonly outlierDurations: readonly unknown[];
  readonly cues: readonly ControllerShakeCue[];
}

export interface CnControllerShakeStory {
  /** CN physical line (1-based) -> directive body `typeId,duration,delay,range;...`. */
  readonly lines: Readonly<Record<string, string>>;
  /** EN physical line -> CN physical line for every mapped cue line. */
  readonly lineMap: Readonly<Record<string, number>>;
  readonly unmapped: readonly { enLine: number; tokens: readonly string[]; reason: string }[];
}

export interface CnControllerShakeFile {
  readonly schemaVersion: number;
  readonly source: string;
  readonly counts: Readonly<Record<string, unknown>>;
  readonly stories: Readonly<Record<string, CnControllerShakeStory>>;
}

const shake = shakeData as unknown as ShakeFile;
const cnShake = cnShakeData as unknown as CnControllerShakeFile;

export const CONTROLLER_SHAKE_TAG_META: ControllerShakeTagMeta = shake.tag;
export const CONTROLLER_SHAKE_COUNTS: ControllerShakeCounts = shake.counts;
export const CONTROLLER_SHAKE_IGNORED: readonly ControllerShakeIgnoredOccurrence[] = shake.ignored;
export const CONTROLLER_SHAKE_ANOMALIES: readonly unknown[] = shake.anomalies;
export const CONTROLLER_SHAKE_CUES: readonly ControllerShakeCue[] = Object.freeze(
  shake.cues.map((cue) => Object.freeze({ ...cue, line: cue.firstCompiledLine })),
);
export const CN_CONTROLLER_SHAKE_DATA: CnControllerShakeFile = cnShake;
export const CN_CONTROLLER_SHAKE_STORIES = cnShake.stories;
export const CN_CONTROLLER_SHAKE_COUNTS = cnShake.counts;

function normalizeStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/');
  key = key.replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  while (key.startsWith('public/stories/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  if (key.toLowerCase().endsWith('.txt')) {
    key = key.slice(0, -4);
  }
  return key;
}

function normalizeCnStoryKey(storyKey: string): string {
  let key = storyKey.trim().replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  while (key.startsWith('public/stories-cn/') || key.startsWith('public/stories/')
    || key.startsWith('stories-cn/') || key.startsWith('stories/')) {
    key = key.slice(key.indexOf('/') + 1);
  }
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

const byStory = new Map<string, ControllerShakeCue[]>();
CONTROLLER_SHAKE_CUES.forEach((cue) => {
  const key = normalizeStoryKey(cue.story);
  const list = byStory.get(key) ?? [];
  list.push(cue);
  byStory.set(key, list);
});
byStory.forEach((list) => {
  list.sort((a, b) => a.firstCompiledLine - b.firstCompiledLine || a.rawLine - b.rawLine);
});

/** All mapped cues for a story in compiled-line order; [] when none. */
export function getControllerShakeCues(storyKey: string): readonly ControllerShakeCue[] {
  return byStory.get(normalizeStoryKey(storyKey)) ?? [];
}

/** Mapped cues whose first compiled line is exactly `line` (1-based). */
export function getControllerShakeCuesAtLine(
  storyKey: string,
  line: number,
): readonly ControllerShakeCue[] {
  return getControllerShakeCues(storyKey).filter((cue) => cue.firstCompiledLine === line);
}

/** Relocated CN directives for a story, or undefined when it has none. */
export function getCnControllerShakeStory(
  storyKey: string,
): CnControllerShakeStory | undefined {
  return cnShake.stories[normalizeCnStoryKey(storyKey)];
}

/** Encode one cue as a directive body `typeId,duration,delay,range`. */
export function encodeControllerShakeParams(params: ControllerShakeParams): string {
  return [
    params.typeId, params.duration, params.delay, params.range,
  ].join(',');
}

/** Full reader directive for one cue, e.g. `:ctrl_shake[2,4,0.1,5]`. */
export function formatControllerShakeDirective(params: ControllerShakeParams): string {
  return `:${CONTROLLER_SHAKE_DIRECTIVE}[${encodeControllerShakeParams(params)}]`;
}

/**
 * Decode the body of `:ctrl_shake[body]`. Entries are `;`-separated quadruples
 * `typeId,duration,delay,range`; malformed entries are ignored.
 */
export function parseControllerShakeDirective(
  raw: string | null | undefined,
): ControllerShakeParams[] {
  if (!raw) return [];
  const result: ControllerShakeParams[] = [];
  raw.split(';').forEach((entry) => {
    const parts = entry.split(',').map((value) => Number(value.trim()));
    if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value))) return;
    const [typeId, duration, delay, range] = parts;
    result.push({
      typeId: Number.isInteger(typeId) && typeId > 0 ? typeId : CONTROLLER_SHAKE_DEFAULT_TYPE_ID,
      duration,
      delay,
      range,
    });
  });
  return result;
}

/**
 * Prefix mapped EN physical lines with `:ctrl_shake[...]`. Source line
 * count/order is unchanged; repeated calls are idempotent.
 */
export function injectControllerShakeTags(markdown: string, storyKey: string): string {
  const cues = getControllerShakeCues(storyKey);
  if (cues.length === 0) return markdown;
  const lines = markdown.split('\n');
  const byLine = new Map<number, ControllerShakeParams[]>();
  cues.forEach((cue) => {
    const list = byLine.get(cue.firstCompiledLine) ?? [];
    list.push(cue);
    byLine.set(cue.firstCompiledLine, list);
  });
  byLine.forEach((lineCues, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length || lines[index].includes(`:${CONTROLLER_SHAKE_DIRECTIVE}[`)) {
      return;
    }
    const directives = lineCues.map(encodeControllerShakeParams).join(';');
    lines[index] = `:${CONTROLLER_SHAKE_DIRECTIVE}[${directives}] ${lines[index]}`;
  });
  return lines.join('\n');
}

/**
 * Prefix CN physical lines with relocated `:ctrl_shake[...]` directives.
 * Existing directive prefixes from other families are preserved; only our own
 * prefix is normalized so repeated calls are idempotent.
 */
export function injectControllerShakeTagsCn(markdown: string, storyKey: string): string {
  const story = getCnControllerShakeStory(storyKey);
  if (!story) return markdown;
  const entries = Object.entries(story.lines);
  if (entries.length === 0) return markdown;
  const lines = markdown.split('\n');
  entries.forEach(([lineNumber, body]) => {
    const index = Number(lineNumber) - 1;
    if (index < 0 || index >= lines.length) return;
    let rest = lines[index];
    const existing = new RegExp(`^:${CONTROLLER_SHAKE_DIRECTIVE}\\[[^\\]]*\\]\\s?`).exec(rest);
    if (existing) rest = rest.slice(existing[0].length);
    if (!body) return;
    lines[index] = `:${CONTROLLER_SHAKE_DIRECTIVE}[${body}] ${rest}`;
  });
  return lines.join('\n');
}

export type ControllerShakeRng = () => number;

function randomRange(rng: ControllerShakeRng, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** UnityEngine.Vector3.ClampMagnitude. */
function clampMagnitude(
  x: number,
  y: number,
  z: number,
  maxLength: number,
): readonly [number, number, number] {
  const sq = x * x + y * y + z * z;
  const maxSq = maxLength * maxLength;
  if (sq > maxSq) {
    if (sq === 0) return [0, 0, 0];
    const scale = maxLength / Math.sqrt(sq);
    return [x * scale, y * scale, z * scale];
  }
  return [x, y, z];
}

export interface ControllerShakeOffset {
  /** Logical 2048x1152 stage units, +x right. */
  readonly x: number;
  /** Logical 2048x1152 stage units, +y up (Unity world position). */
  readonly y: number;
}

/**
 * Lazy DOTween.Shake sampler matching the native `strength=(range,range,0)`,
 * vibrato=10, randomness=90, vectorBased=true, snapping=false configuration.
 * Keyframes are generated on demand so the huge authored durations
 * (50,000..500,000 s) cannot allocate millions of entries up front. Call
 * `sampleAt` with monotonically increasing native seconds; earlier indices
 * remain cached.
 */
export class ControllerShakeSampler {
  readonly nativeDurationSeconds: number;

  readonly range: number;

  readonly vibratoCount: number;

  private readonly rng: ControllerShakeRng;

  private offsets: ControllerShakeOffset[] = [{ x: 0, y: 0 }];

  private nextKeyframeIndex = 0;

  private angle = 0;

  constructor(params: Pick<ControllerShakeParams, 'duration' | 'range'>, rng: ControllerShakeRng = Math.random) {
    const duration = Number(params.duration);
    const range = Number(params.range);
    const active = Number.isFinite(duration) && duration > 0
      && Number.isFinite(range) && range > 0;
    this.rng = rng;
    this.nativeDurationSeconds = active ? duration : 0;
    this.range = active ? range : 0;
    this.vibratoCount = active
      ? Math.max(2, Math.trunc(CONTROLLER_SHAKE_VIBRATO * duration)) : 0;
  }

  get active(): boolean {
    return this.vibratoCount > 0;
  }

  private generateNextKeyframe() {
    const index = this.nextKeyframeIndex;
    const count = this.vibratoCount;
    if (index === count - 1) {
      // DOTween stores Vector3.zero for the final keyframe (fade-out to rest).
      this.offsets.push({ x: 0, y: 0 });
      this.nextKeyframeIndex += 1;
      return;
    }
    if (index === 0) {
      this.angle = randomRange(this.rng, 0, 360);
    } else {
      this.angle = this.angle - 180
        + randomRange(this.rng, -CONTROLLER_SHAKE_RANDOMNESS, CONTROLLER_SHAKE_RANDOMNESS);
    }
    const decay = 1 - index / count;
    const magnitude = this.range * Math.SQRT2 * decay;
    const radians = this.angle * (Math.PI / 180);
    // Utils.Vector3FromAngle: (sin(angle)*mag, cos(angle)*mag, 0).
    const baseX = Math.sin(radians) * magnitude;
    const baseY = Math.cos(radians) * magnitude;
    // Quaternion.AngleAxis(Random.Range(-randomness, randomness), Vector3.up)
    // rotated around the Y axis.
    const beta = randomRange(this.rng, -CONTROLLER_SHAKE_RANDOMNESS, CONTROLLER_SHAKE_RANDOMNESS)
      * (Math.PI / 180);
    let vx = Math.cos(beta) * baseX;
    let vy = baseY;
    const vz = -Math.sin(beta) * baseX;
    const axisLimit = this.range * decay;
    // Vector3.ClampMagnitude(vector, strength.x).x / .y / .z sequentially;
    // only the component being assigned changes, like DOTween's source.
    const [clampedX] = clampMagnitude(vx, vy, vz, axisLimit);
    vx = clampedX;
    const [, clampedY] = clampMagnitude(vx, vy, vz, axisLimit);
    vy = clampedY;
    // z strength is 0 for (range, range, 0), so the final z is always 0.
    clampMagnitude(vx, vy, vz, 0);
    this.offsets.push({ x: vx, y: vy });
    this.nextKeyframeIndex += 1;
  }

  private ensureKeyframe(index: number) {
    while (this.nextKeyframeIndex <= index) {
      this.generateNextKeyframe();
    }
  }

  /**
   * Offset in logical stage units at native `localSeconds` since motion start
   * (after the 2*delay start delay). Includes the final linear fade to rest.
   */
  sampleAt(localSeconds: number): ControllerShakeOffset & { readonly done: boolean } {
    if (!this.active) return { x: 0, y: 0, done: true };
    const duration = this.nativeDurationSeconds;
    if (!Number.isFinite(localSeconds) || localSeconds <= 0) {
      return { x: 0, y: 0, done: false };
    }
    if (localSeconds >= duration) {
      return { x: 0, y: 0, done: true };
    }
    const count = this.vibratoCount;
    const q = (localSeconds / duration) * count * (count + 1);
    let k = Math.floor((Math.sqrt(1 + 4 * q) - 1) / 2) + 1;
    if (k < 1) k = 1;
    if (k > count) k = count;
    const index = k - 1;
    this.ensureKeyframe(index);
    const previous = this.offsets[index];
    const current = this.offsets[index + 1];
    const segmentDuration = (2 * duration * (index + 1)) / (count * (count + 1));
    const segmentStart = (duration * index * (index + 1)) / (count * (count + 1));
    const fraction = Math.min(1, Math.max(0, (localSeconds - segmentStart) / segmentDuration));
    return {
      x: previous.x + (current.x - previous.x) * fraction,
      y: previous.y + (current.y - previous.y) * fraction,
      done: false,
    };
  }
}

export interface ControllerShakeMotionOptions {
  /** Reader preference: disable all presentation motion. */
  readonly reduceMotion?: boolean;
  /** Reader animation speed percentage; 100 = native timing. */
  readonly animationSpeed?: number;
  /** Optional explicit presentation enable (defaults true). */
  readonly enabled?: boolean;
}

/**
 * Wall-clock milliseconds per native second. `SetUpdate(true)` only bypasses
 * Unity timeScale; the reader's animationSpeed preference still scales
 * presentation. Returns 0 when motion must be skipped.
 */
export function controllerShakeMotionScale(options: ControllerShakeMotionOptions = {}): number {
  const speed = options.animationSpeed ?? 100;
  if (options.enabled === false || options.reduceMotion === true
    || !(speed > 0) || !Number.isFinite(speed)) {
    return 0;
  }
  return 100 / speed;
}

export interface ControllerShakeTiming {
  /** Wall-clock ms from line start to InvokeEffect (MyMonoBehaviour.Invoke delayTime). */
  readonly invocationDelayMs: number;
  /** Wall-clock ms from InvokeEffect to DOTween motion start (SetDelay(delay)). */
  readonly setDelayMs: number;
  /** Wall-clock ms from motion start until DOTween completes at rest. */
  readonly animationMs: number;
  /** Wall-clock ms from line start until the first motion sample. */
  readonly motionStartMs: number;
  /** Wall-clock ms from line start until the tween is back at rest. */
  readonly totalMs: number;
}

/** Native milliseconds (delay applied twice by Invoke + SetDelay) under settings. */
export function controllerShakeTiming(
  params: Pick<ControllerShakeParams, 'duration' | 'delay'>,
  options: ControllerShakeMotionOptions = {},
): ControllerShakeTiming | null {
  const scale = controllerShakeMotionScale(options);
  if (!(scale > 0)) return null;
  const duration = Number(params.duration);
  const delay = Number(params.delay);
  if (!(duration > 0) || !Number.isFinite(duration)) return null;
  const delaySeconds = Number.isFinite(delay) && delay > 0 ? delay : 0;
  const invocationDelayMs = delaySeconds * 1000 * scale;
  const setDelayMs = delaySeconds * 1000 * scale;
  const animationMs = duration * 1000 * scale;
  return {
    invocationDelayMs,
    setDelayMs,
    animationMs,
    motionStartMs: invocationDelayMs + setDelayMs,
    totalMs: invocationDelayMs + setDelayMs + animationMs,
  };
}

/** Convert native logical stage units to CSS pixels for the viewport stage. */
export function controllerShakeStageUnit(viewportWidth: number, viewportHeight: number): number {
  const width = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const height = Number.isFinite(viewportHeight) ? Math.max(0, viewportHeight) : 0;
  return Math.min(
    width / CONTROLLER_SHAKE_NATIVE_STAGE_WIDTH,
    height / CONTROLLER_SHAKE_NATIVE_STAGE_HEIGHT,
  );
}

/** CSS translate for a native offset (+y is up in Unity; CSS y is down). */
export function controllerShakeCssTransform(
  offset: ControllerShakeOffset,
  viewportWidth: number,
  viewportHeight: number,
): string {
  const unit = controllerShakeStageUnit(viewportWidth, viewportHeight);
  const px = offset.x * unit;
  const py = -offset.y * unit;
  if (!(Math.abs(px) > 1e-6) && !(Math.abs(py) > 1e-6)) return '';
  return `translate(${px.toFixed(4)}px, ${py.toFixed(4)}px)`;
}
