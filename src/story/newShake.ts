/**
 * Native `<震屏3>` (AVGEffectType.NewShake = 36, typeId 3, listEffect3).
 *
 * Native evidence (installed Steam EN build GameAssembly.dll, IL2CPP v24;
 * `.scratch/newshake-research`, `.scratch/ctrlshake-research` and
 * `.scratch/avg-reverse/work/ann_DecodeLine_full.txt`):
 * - AVGController.DecodeLine RVA 0x1A3D3C0 tests the effect segment after
 *   `||` and before the dialogue colon for the exact literals `<震屏3>` /
 *   `</震屏3>` (0x181A3E55A / 0x181A3E570). It writes one AVGEffect with
 *   type NewShake 36, typeId 3, isDelayOrSpeed=false-or-true per tag table
 *   (true for 震屏3) into BackgroundInfo.listEffect3 (offset 0x38).
 * - Raw corpus: 1421 openings in 441 stories, of which 1420 are in the effect
 *   segment (one outside is inert in the speaker prefix `skin/4303.txt:114`).
 *   No `</震屏3>` closing tag exists anywhere. WriteEffectToLineData therefore
 *   emits a bare effect: delayTime 0, speed 0 (runtime uses 1). A duplicate
 *   `<震屏3><震屏3>` on one raw line (`-69-a-20.txt:13`) is one native effect
 *   because DecodeLine uses `Contains`.
 * - AVGController.InvokeEffect3 RVA 0x1A47290 reads current
 *   LineData.backgroundInfo (LineData +0x60) listEffect3, assigns
 *   effect3Count (BackgroundInfo +0x40), enqueues every listEffect3 effect in
 *   AVGBackgroundController.queueAVGEffect and calls
 *   DequeueAVGBackgroundEffect. AVGBackgroundController.InvokeEffect RVA
 *   0x1A33F40 dispatches type 36 (jump table case at 0x181A3452C) by calling
 *   `animatorAVGEffect.Play("Shake", 0)` with no delay/speed handling. This is
 *   the exact same call the type 15 (ordinary 震屏) case makes at 0x181A340FE
 *   and the same AnimatorController 3094 Shake clip (PID 2829, 0.300 s;
 *   target `backGroundController` RectTransform only). AVGController.PlayEffect3
 *   RVA 0x1A4A960 has the same type-36 branch.
 * - The listEffect3 path is timed differently: AVGController.CanEffectType2Continue
 *   RVA 0x1A3ABE0 only reaches PicInfoDistribution when the outgoing line's
 *   effect2Count is zero; PicInfoDistribution RVA 0x1A49D60 only calls
 *   InvokeEffect3 when IsAllPicEffectFinish is true. Thus type 36 fires after
 *   listEffect2 clips and all portrait effects on the line have finished, not
 *   simultaneously with the line's first frame. The bare effect itself starts
 *   immediately once released. AVGController.PlayEffect3 does not gate script
 *   progression. The 6 raw lines carrying both `<controll_shake>` and
 *   `<震屏3>` combine the Animator Shake clip with DOTween's separate
 *   DOShakePosition on the same background layer.
 *
 * Reader-only directive format: `:new_shake[Shake;Shake]`. The runtime reuses
 * the existing native `Shake` fx clip path (`fxClips`) so it shares the exact
 * recovered Animator curves, honours settings.reduceMotion/animationSpeed and
 * clean skip/reset. Ordinary `<震屏>` remains owned by
 * globalAvgMotionCues.ts; this module only adds raw 震屏3 effects and never
 * re-emits an existing 震屏 cue.
 */
import cnData from '../data/cn-new-shake-cues.json';
import newShakeData from '../data/global-avg-new-shake-cues.json';

export const NEW_SHAKE_EFFECT_TYPE = 36;
export const NEW_SHAKE_TYPE_ID = 3;
export const NEW_SHAKE_DIRECTIVE = 'new_shake';
export const NEW_SHAKE_CLIP = 'Shake';
export const NEW_SHAKE_CLIP_PID = 2829;
export const NEW_SHAKE_DURATION_SECONDS = 0.3;

export interface NewShakeCue {
  readonly story: string;
  readonly rawLine: number;
  /** 1-based physical line in public/stories/<story>.txt. */
  readonly firstCompiledLine: number;
  /** Alias of firstCompiledLine for line-oriented injection helpers. */
  readonly line: number;
  readonly occurrence: number;
  readonly clip: 'Shake';
  readonly speed: number;
  readonly delay: number;
  readonly rawOpenings: number;
  readonly rawTag: string;
  readonly mappingMethod: string;
}

export interface NewShakeCounts {
  readonly rawOpeningOccurrences: number;
  readonly effectSegmentOccurrences: number;
  readonly inertOutsideEffectSegmentOccurrences: number;
  readonly nativeAppliedEffects: number;
  readonly bareWithoutCloseOccurrences: number;
  readonly mappedEffects: number;
  readonly mappedStories: number;
  readonly unmappedEffects: number;
  readonly rawStories: number;
  readonly effectStories: number;
  readonly mappingMethods: Readonly<Record<string, number>>;
  readonly duplicateSameTagOpeningsOnOneRawLine: readonly {
    readonly story: string;
    readonly rawLine: number;
    readonly openings: number;
    readonly nativeEffects: number;
  }[];
  readonly sameCompiledLineCollisions: readonly unknown[];
}

export interface NewShakeTagMeta {
  readonly name: string;
  readonly avgEffectType: number;
  readonly avgEffectTypeName: string;
  readonly typeId: number;
  readonly list: string;
  readonly clip: string;
  readonly clipPid: number;
  readonly durationSeconds: number;
  readonly isDelayOrSpeed: boolean;
  readonly phase: string;
  readonly target: string;
}

interface EnFile {
  readonly schemaVersion: number;
  readonly source: string;
  readonly tag: NewShakeTagMeta;
  readonly counts: NewShakeCounts;
  readonly ignored: readonly {
    readonly story: string;
    readonly rawLine: number;
    readonly count: number;
    readonly reason: string;
  }[];
  readonly anomalies: readonly unknown[];
  readonly cues: readonly Omit<NewShakeCue, 'line'>[];
}

export interface CnNewShakeStory {
  readonly lines: Readonly<Record<string, string>>;
  readonly lineMap: Readonly<Record<string, number>>;
  readonly unmapped: readonly {
    readonly enLine: number;
    readonly tokens: readonly string[];
    readonly reason: string;
  }[];
}

export interface CnNewShakeFile {
  readonly schemaVersion: number;
  readonly source: string;
  readonly counts: Readonly<Record<string, unknown>>;
  readonly stories: Readonly<Record<string, CnNewShakeStory>>;
}

const enFile = newShakeData as unknown as EnFile;
const cnFile = cnData as unknown as CnNewShakeFile;

export const NEW_SHAKE_TAG_META: NewShakeTagMeta = enFile.tag;
export const NEW_SHAKE_COUNTS: NewShakeCounts = enFile.counts;
export const NEW_SHAKE_IGNORED = enFile.ignored;
export const NEW_SHAKE_ANOMALIES = enFile.anomalies;
export const NEW_SHAKE_CUES: readonly NewShakeCue[] = Object.freeze(
  enFile.cues.map((cue) => Object.freeze({ ...cue, line: cue.firstCompiledLine })),
);
export const CN_NEW_SHAKE_DATA: CnNewShakeFile = cnFile;
export const CN_NEW_SHAKE_STORIES = cnFile.stories;
export const CN_NEW_SHAKE_COUNTS = cnFile.counts;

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

const byStory = new Map<string, NewShakeCue[]>();
NEW_SHAKE_CUES.forEach((cue) => {
  const key = normalizeStoryKey(cue.story);
  const list = byStory.get(key) ?? [];
  list.push(cue);
  byStory.set(key, list);
});
byStory.forEach((list) => {
  list.sort((a, b) => a.firstCompiledLine - b.firstCompiledLine || a.rawLine - b.rawLine);
});

/** All mapped cues for a story in compiled-line order; [] when none. */
export function getNewShakeCues(storyKey: string): readonly NewShakeCue[] {
  return byStory.get(normalizeStoryKey(storyKey)) ?? [];
}

/** Mapped cues whose first compiled line is exactly `line` (1-based). */
export function getNewShakeCuesAtLine(storyKey: string, line: number): readonly NewShakeCue[] {
  return getNewShakeCues(storyKey).filter((cue) => cue.firstCompiledLine === line);
}

/** Relocated CN directives for a story, or undefined when it has none. */
export function getCnNewShakeStory(storyKey: string): CnNewShakeStory | undefined {
  return cnFile.stories[normalizeCnStoryKey(storyKey)];
}

/** Full reader directive for one cue, e.g. `:new_shake[Shake]`. */
export function formatNewShakeDirective(): string {
  return `:${NEW_SHAKE_DIRECTIVE}[${NEW_SHAKE_CLIP}]`;
}

/**
 * Decode the body of `:new_shake[...]`. Entries are `;`-separated clip names;
 * only the native Shake clip is accepted, anything else is ignored.
 */
export function parseNewShakeDirective(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw.split(';')
    .map((entry) => entry.trim())
    .filter((entry) => entry === NEW_SHAKE_CLIP);
}

/**
 * Prefix mapped EN physical lines with `:new_shake[Shake]`. Source line
 * count/order is unchanged; repeated calls are idempotent.
 */
export function injectNewShakeTags(markdown: string, storyKey: string): string {
  const cues = getNewShakeCues(storyKey);
  if (cues.length === 0) return markdown;
  const lines = markdown.split('\n');
  const byLine = new Map<number, number>();
  cues.forEach((cue) => {
    byLine.set(cue.firstCompiledLine, (byLine.get(cue.firstCompiledLine) ?? 0) + 1);
  });
  byLine.forEach((count, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length || lines[index].includes(`:${NEW_SHAKE_DIRECTIVE}[`)) {
      return;
    }
    const clips = Array.from({ length: count }, () => NEW_SHAKE_CLIP).join(';');
    lines[index] = `:${NEW_SHAKE_DIRECTIVE}[${clips}] ${lines[index]}`;
  });
  return lines.join('\n');
}

/**
 * Prefix CN physical lines with relocated `:new_shake[...]` directives.
 * Existing directive prefixes from other families are preserved; only our own
 * prefix is normalized so repeated calls are idempotent.
 */
export function injectNewShakeTagsCn(markdown: string, storyKey: string): string {
  const story = getCnNewShakeStory(storyKey);
  if (!story) return markdown;
  const entries = Object.entries(story.lines);
  if (entries.length === 0) return markdown;
  const lines = markdown.split('\n');
  entries.forEach(([lineNumber, body]) => {
    const index = Number(lineNumber) - 1;
    if (index < 0 || index >= lines.length) return;
    let rest = lines[index];
    const existing = new RegExp(`^:${NEW_SHAKE_DIRECTIVE}\\[[^\\]]*\\]\\s?`).exec(rest);
    if (existing) rest = rest.slice(existing[0].length);
    if (!body) return;
    lines[index] = `:${NEW_SHAKE_DIRECTIVE}[${body}] ${rest}`;
  });
  return lines.join('\n');
}
