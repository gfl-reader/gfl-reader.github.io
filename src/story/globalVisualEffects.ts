/**
 * Global missing raw-AVG visual families recovered from the installed build.
 *
 * 1. `<白屏1..4>` -> AVGEffectType WhiteMask1..4 (32,33,47,48).
 *    `DecodeLine` RVA 0x1A3E263 parses the tag into `WriteEffectToLineData`
 *    (RVA 0x1A4C2D0). `AVGEffectController` (resources.assets PID 3094) binds
 *    clips 2830..2833 to the full-screen Image at transform path 0x22734530
 *    (the BlackMask overlay). The clips write RGB constants (1,1,1) and an
 *    animated `m_Color.a`: WhiteMask1 fades alpha 0 -> 1 in 1 s (12 Hz keys,
 *    linear); WhiteMask2 fades 1 -> 0 in 1 s; WhiteMask3 holds 0.6 then
 *    Hermite-fades to 0 over 2 s; WhiteMask4 pulses to 1 in 1.0333 s.
 *    `PlayAVGEffect` dispatches each type to `Animator.Play("WhiteMaskN")`;
 *    the nonzero authored speed is Animator.speed (0 -> 1). A comma pair
 *    `delay,speed` sets both; a single number is delay for 白屏1 and speed
 *    for the others. After WhiteMask1 finishes the mask stays opaque white
 *    until WhiteMask2 (or a new background/effect) replaces it.
 *
 * 2. `<闪屏>` -> AVGEffectType WhiteFlash (29), typeId 2, appended to
 *    listEffect2. `DecodeLine` region 0x181A3EB83 parses inner integer tags
 *    <duration> -> AVGEffect.durationFrame, <rate> -> rate, <delay> ->
 *    delayFrame, optional <CG> integer list -> listEffectInfo and <Pic>
 *    bracket groups -> dicPicInfo. `AVGBackgroundController.Flash` starter
 *    RVA 0x1A338F0 / MoveNext 0x1A4EA10 sets imgMask.color to white
 *    (1,1,1,1) for `duration` frames, then transparent for `rate` frames,
 *    repeating max(CG count, Pic count, 1) cycles. During the transparent
 *    gap it may change the background to the next CG frame and swap portrait
 *    layouts. Defaults missing from the tag are zero.
 *
 * 3. `<白屏闪光>` is absent from the installed DecodeLine string table; it
 *    is kept as an explicitly marked heuristic one-shot white pulse.
 *
 * Pure data/math only: no DOM or timers.
 */
import data from '../data/global-visual-effect-cues.json';

export type WhiteMaskTag = '白屏1' | '白屏2' | '白屏3' | '白屏4';
export type VisualEffectTag = WhiteMaskTag | '闪屏' | '白屏闪光';
export type VisualCueKind = 'white-in' | 'white-out' | 'white-pulse-3' | 'white-pulse-4' | 'flicker' | 'white-pulse';

export interface VisualCurveKey {
  /** Absolute native clip time in seconds. */
  readonly t: number;
  /** Value at key time. */
  readonly v: number;
  /** Cubic coefficients [c0,c1,c2] in dt: v + dt*c2 + dt^2*c1 + dt^3*c0. */
  readonly c0: number;
  readonly c1: number;
  readonly c2: number;
}

interface WhiteTagMeta {
  readonly nativeTag: string;
  readonly effectType: string;
  readonly effectTypeId: number;
  readonly clip: string;
  readonly clipPid: number;
  readonly clipSeconds: number;
  readonly clipSampleRate: number;
  readonly isDelayOrSpeed: boolean;
  /** Native [time, value, c0, c1, c2] streamed alpha keys. */
  readonly alphaKeys: readonly (readonly number[])[];
  readonly description: string;
}

export interface VisualCue {
  readonly story: string;
  readonly rawLine: number;
  readonly compiledLine: number | null;
  readonly kind: VisualCueKind;
  readonly tag: VisualEffectTag;
  readonly rawForm: string;
  readonly form?: string;
  readonly delaySeconds?: number;
  readonly speed?: number;
  readonly durationSeconds?: number;
  readonly clip?: string;
  readonly delayFrames?: number;
  readonly durationFrames?: number;
  readonly rateFrames?: number;
  readonly cycles?: number;
  readonly totalFrames?: number;
  readonly cgFrames?: readonly number[];
  readonly picGroups?: readonly (readonly string[])[];
  readonly hasAlternateVisuals?: boolean;
  readonly nativeSupported?: boolean;
  readonly heuristic?: boolean;
}

interface VisualData {
  readonly schemaVersion: number;
  readonly source: string;
  readonly tags: Readonly<Record<string, unknown>>;
  readonly counts: {
    readonly rawOccurrences: Readonly<Record<string, number>>;
    readonly rawTextualOccurrences: Readonly<Record<string, number>>;
    readonly deduplicatedSameLineOccurrences: number;
    readonly mappedCuesByTag: Readonly<Record<string, number>>;
    readonly mappedCuesByKind: Readonly<Record<string, number>>;
    readonly mappedStories: number;
    readonly totalMappedCues: number;
    readonly ignoredUnmapped: number;
    readonly tagsWithNoRawOccurrence: readonly string[];
    readonly mappingMethods: Readonly<Record<string, number>>;
  };
  readonly cues: readonly VisualCue[];
  readonly ignored: readonly (VisualCue & { readonly reason: string })[];
}

const VISUAL_DATA = data as unknown as VisualData;

export const GLOBAL_VISUAL_EFFECT_DATA = VISUAL_DATA;
export const GLOBAL_VISUAL_EFFECT_COUNTS = VISUAL_DATA.counts;
export const GLOBAL_VISUAL_EFFECT_TAGS = VISUAL_DATA.tags as unknown as Readonly<
Record<VisualEffectTag, WhiteTagMeta | Record<string, unknown>>
>;
export const GLOBAL_VISUAL_EFFECT_CUES: readonly VisualCue[] = VISUAL_DATA.cues;

export const WHITE_MASK_CLIPS: Readonly<Record<WhiteMaskTag, WhiteTagMeta>> = Object.freeze({
  白屏1: VISUAL_DATA.tags['白屏1'] as unknown as WhiteTagMeta,
  白屏2: VISUAL_DATA.tags['白屏2'] as unknown as WhiteTagMeta,
  白屏3: VISUAL_DATA.tags['白屏3'] as unknown as WhiteTagMeta,
  白屏4: VISUAL_DATA.tags['白屏4'] as unknown as WhiteTagMeta,
});

export const FLASH_BACKGROUND_PATHS: Readonly<Record<number, string>> = Object.freeze({
  9: '/images/background/black.png',
  36: '/images/background/6cg-m4.png',
  37: '/images/background/6cg-ar15a.png',
  41: '/images/background/cg4n.png',
  44: '/images/background/cg7-3.png',
  52: '/images/background/cg8-1.png',
  55: '/images/background/metro.png',
  77: '/images/background/cg9-2.1.png',
  82: '/images/background/bg-dorm.png',
  96: '/images/background/bg-theatre.png',
  98: '/images/background/bg-burncity.png',
  99: '/images/background/bg-wildbattle.png',
  105: '/images/background/cg10-2-3.png',
  113: '/images/background/cg10-5-2.png',
  116: '/images/background/cg10-6-2.png',
  149: '/images/background/2018summercg2-2.png',
  157: '/images/background/bg-contaminatedzone.png',
  169: '/images/background/bg-wall.png',
  173: '/images/background/19wintercg4.png',
  174: '/images/background/19wintercg5.png',
  175: '/images/background/19wintercg5-1.png',
  195: '/images/background/2019summer_1.png',
  201: '/images/background/2019summer_6.png',
  206: '/images/background/2019summer_11.png',
  226: '/images/background/19winter_doorexplode.png',
  235: '/images/background/abyss_~1.png',
  316: '/images/background/2021white_berlin_dream.png',
  317: '/images/background/2021white_berlinstreet_dream.png',
  318: '/images/background/2021white_bernvillage.png',
  327: '/images/background/2021white_jail.png',
  328: '/images/background/2021white_jail_people.png',
  393: '/images/background/2021summer_corridor_broken.png',
  394: '/images/background/2021summer_dorm_broken.png',
  398: '/images/background/2021summer_hq_broken.png',
  419: '/images/background/2021summer_targetrange_broken.png',
  446: '/images/background/2022winter_tower_inside_e.png',
  569: '/images/background/2022saros_seasurface_b.png',
  574: '/images/background/2023saga_aisle_a.png',
  588: '/images/background/2023saga_livingroom_b.png',
  604: '/images/background/2023saga_villa_d.png',
  670: '/images/background/2023sac_jailphoto.png',
});

/** Resolve a native background id used by an AVG `Flash` CG list. */
export function flashBackgroundPath(id: number): string | null {
  return FLASH_BACKGROUND_PATHS[id] ?? null;
}

export interface FlashBackgroundSwap {
  /** Native 30 fps frame boundary after the transparent gap. */
  readonly frame: number;
  readonly path: string;
}

/**
 * Stage 3 `<闪屏>` coroutine schedule: after each cycle's `duration` white
 * frames and `rate` gap frames, ChangeBackgroundImage is called with
 * `cgFrames[cycle]` (when that index exists). Frames are native 30 Hz.
 */
export interface FlashPortraitSwap {
  /** Native 30 fps frame boundary after the cycle's white flash. */
  readonly frame: number;
  readonly tokens: readonly string[];
}

/**
 * Native Flash portrait schedule: after each cycle's `duration` white frames
 * (before the transparent gap), JudgePicPos replaces the stage cast with
 * `picGroups[cycle]` when that cycle has a group.
 */
export function flashPortraitSwapSchedule(
  command: VisualEffectCommand,
): readonly FlashPortraitSwap[] {
  if (command.kind !== 'flicker' || !command.picGroups?.length) return [];
  const cycleFrames = command.durationFrames + command.rateFrames;
  if (!(cycleFrames > 0)) return [];
  const count = Math.min(command.picGroups.length, command.cycles);
  return command.picGroups.slice(0, count).map((tokens, index) => ({
    frame: command.delayFrames + index * cycleFrames + command.durationFrames,
    tokens,
  }));
}

export function flashBackgroundSwapSchedule(
  command: VisualEffectCommand,
): readonly FlashBackgroundSwap[] {
  if (command.kind !== 'flicker' || !command.cgFrames?.length) return [];
  const cycleFrames = command.durationFrames + command.rateFrames;
  if (!(cycleFrames > 0)) return [];
  const count = Math.min(command.cgFrames.length, command.cycles);
  const swaps: FlashBackgroundSwap[] = [];
  for (let index = 0; index < count; index += 1) {
    const path = flashBackgroundPath(command.cgFrames[index]);
    if (path) {
      swaps.push({
        frame: command.delayFrames + (index + 1) * cycleFrames,
        path,
      });
    }
  }
  return swaps;
}

/** Native coroutine yields one frame per count at the 30 fps AVG frame rate. */
export const AVG_FLASH_FRAME_RATE = 30;

export function normalizeVisualStoryKey(storyKey: string): string {
  let key = storyKey.replace(/\\/g, '/').replace(/^\/+/, '');
  if (key.startsWith('public/stories/')) {
    key = key.slice('public/stories/'.length);
  }
  return key.endsWith('.txt') ? key : `${key}.txt`;
}

const CUES_BY_STORY: Readonly<Record<string, readonly VisualCue[]>> = (() => {
  const result: Record<string, VisualCue[]> = {};
  VISUAL_DATA.cues.forEach((cue) => {
    (result[cue.story] ??= []).push(cue);
  });
  return result;
})();

export function getGlobalVisualEffectCues(storyKey: string): readonly VisualCue[] {
  return CUES_BY_STORY[normalizeVisualStoryKey(storyKey)] ?? [];
}

export function getGlobalVisualEffectCuesAtLine(
  storyKey: string,
  compiledLine: number,
): readonly VisualCue[] {
  return getGlobalVisualEffectCues(storyKey).filter((cue) => cue.compiledLine === compiledLine);
}

/** Actual emitted counts per raw story, for coverage tests. */
export function countGlobalVisualEffectCues(): Readonly<Record<string, number>> {
  const counts: Record<string, number> = {};
  VISUAL_DATA.cues.forEach((cue) => {
    counts[cue.kind] = (counts[cue.kind] ?? 0) + 1;
  });
  return counts;
}

/** Convert raw alpha key tuples from the dataset into evaluator keys. */
export function whiteMaskKeys(tag: WhiteMaskTag): readonly VisualCurveKey[] {
  return WHITE_MASK_CLIPS[tag].alphaKeys.map(([t, v, c0, c1, c2]) => ({
    t, v, c0, c1, c2,
  }));
}

/**
 * Evaluate Unity's streamed cubic keys: value = v + c2*dt + c1*dt^2 + c0*dt^3
 * within the active key's interval; values outside the clip hold endpoints.
 */
export function evaluateWhiteMaskAlpha(tag: WhiteMaskTag, clipTimeSeconds: number): number {
  const keys = whiteMaskKeys(tag);
  if (clipTimeSeconds <= keys[0].t) {
    return Math.min(1, Math.max(0, keys[0].v));
  }
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const next = keys[i + 1];
    if (!next || clipTimeSeconds <= next.t) {
      const dt = Math.max(0, clipTimeSeconds - key.t);
      const value = key.v + key.c2 * dt + key.c1 * dt * dt + key.c0 * dt * dt * dt;
      return Math.min(1, Math.max(0, value));
    }
  }
  return Math.min(1, Math.max(0, keys[keys.length - 1].v));
}

export type VisualCommandKind = VisualCueKind;

export type VisualEffectPhase = 'lineStart' | 'dialogueBoxDisappear';

/**
 * Native AVGController.DecodeLine files effect tags by typeId: typeId=1 goes
 * to BackgroundInfo.listEffect1 (dispatched by AnimatorEventDialogueBoxDisappear
 * once the outgoing dialogue box has finished collapsing) and typeId=2 goes
 * to listEffect2 (invoked from PlayOneLine when the tagged line starts).
 * `白屏1` (WhiteMask1, effect type 32) is written with typeId 1 (DecodeLine
 * block 0x181A3E60E..: ebx=1 is reused for 黑屏1/白屏1/黑点1/CGDelay/快跑).
 * `白屏2/3/4`, `闪屏` and the `白屏闪光` heuristic are typeId=2 line-start cues.
 */
export function visualEffectPhase(kind: VisualCommandKind): VisualEffectPhase {
  return kind === 'white-in' ? 'dialogueBoxDisappear' : 'lineStart';
}

/**
 * Which per-effect animation control owns a visual command:
 * white-mask fades/wipes belong to `masks`; screen flicker/pulse flashes are
 * ambient presentation effects. Kept pure so every overlay/fixture agrees.
 */
export type VisualEffectControlId = 'masks' | 'ambient-particles';

export function visualCommandEffectId(kind: VisualCommandKind): VisualEffectControlId {
  return kind === 'flicker' || kind === 'white-pulse' ? 'ambient-particles' : 'masks';
}

export interface VisualEffectCommand {
  /** Monotonic token so repeated identical commands still replay. */
  readonly seq: number;
  readonly kind: VisualCommandKind;
  readonly delaySeconds: number;
  readonly speed: number;
  readonly durationSeconds: number;
  readonly delayFrames: number;
  readonly durationFrames: number;
  readonly rateFrames: number;
  readonly cycles: number;
  /** Native Flash <CG> background ids, swapped after each cycle gap. */
  readonly cgFrames?: readonly number[];
  /** Native Flash <Pic> portrait groups; each group is one cycle's cast. */
  readonly picGroups?: readonly (readonly string[])[];
}

function commandValue(entry: string, index: number): number {
  const value = Number(entry.split(':')[index]);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Parse the compact reader directive emitted by injectCgEffectTags.
 * `visual:<kind>:...` fields are all native values (seconds or frames).
 */
export function parseVisualDirective(entry: string, seq = 1): VisualEffectCommand | null {
  if (!entry.startsWith('visual:')) {
    return null;
  }
  const parts = entry.split(':');
  const kind = parts[1] as VisualCommandKind;
  if (kind === 'white-in' || kind === 'white-out' || kind === 'white-pulse-3' || kind === 'white-pulse-4') {
    return {
      seq,
      kind,
      delaySeconds: commandValue(entry, 2),
      speed: Math.max(0.001, commandValue(entry, 3) || 1),
      durationSeconds: Math.max(0.001, commandValue(entry, 4) || 1),
      delayFrames: 0,
      durationFrames: 0,
      rateFrames: 0,
      cycles: 1,
    };
  }
  if (kind === 'flicker') {
    const extras = parts.slice(6);
    const cgField = extras.find((field) => field.startsWith('cg='));
    const picField = extras.find((field) => field.startsWith('pic='));
    const cgFrames = cgField === undefined || cgField === 'cg=' ? []
      : cgField.slice(3).split(',')
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value >= 0);
    const picGroups = picField === undefined ? []
      : picField.slice(4).split('|').map((group) => (
        group === '' ? [] : group.split('&').map((token) => decodeURIComponent(token)).filter(Boolean)
      ));
    return {
      seq,
      kind,
      delaySeconds: 0,
      speed: 1,
      durationSeconds: 0,
      delayFrames: Math.max(0, commandValue(entry, 2)),
      durationFrames: Math.max(0, commandValue(entry, 3)),
      rateFrames: Math.max(0, commandValue(entry, 4)),
      cycles: Math.max(1, commandValue(entry, 5) || 1),
      ...(cgFrames.length > 0 ? { cgFrames } : {}),
      ...(picGroups.length > 0 ? { picGroups } : {}),
    };
  }
  if (kind === 'white-pulse') {
    return {
      seq,
      kind,
      delaySeconds: 0,
      speed: 1,
      durationSeconds: 0,
      delayFrames: Math.max(0, commandValue(entry, 2)),
      durationFrames: Math.max(1, commandValue(entry, 3) || 1),
      rateFrames: 0,
      cycles: Math.max(1, commandValue(entry, 4) || 1),
    };
  }
  return null;
}

/** Encode a tracked cue as the compact reader directive. */
export function visualDirectiveForCue(cue: VisualCue): string {
  switch (cue.kind) {
    case 'white-in':
    case 'white-out':
    case 'white-pulse-3':
    case 'white-pulse-4':
      return `visual:${cue.kind}:${cue.delaySeconds ?? 0}:${cue.speed ?? 1}:${cue.durationSeconds ?? 1}`;
    case 'flicker': {
      const cg = cue.cgFrames?.length ? `:cg=${cue.cgFrames.join(',')}` : '';
      const pic = cue.picGroups?.length
        ? `:pic=${cue.picGroups.map((group) => group.map(encodeURIComponent).join('&')).join('|')}`
        : '';
      return `visual:flicker:${cue.delayFrames ?? 0}:${cue.durationFrames ?? 0}:${cue.rateFrames ?? 0}:${cue.cycles ?? 1}${cg}${pic}`;
    }
    case 'white-pulse':
      return `visual:white-pulse:${cue.delayFrames ?? 0}:${cue.durationFrames ?? 5}:${cue.cycles ?? 1}`;
    default:
      return '';
  }
}

/**
 * Optional standalone injector. Lead can either fold `visualFx` into
 * `injectCgEffectTags` (cgEffects.ts) or call this after it:
 *   `injectGlobalVisualEffectTags(injectCgEffectTags(source, key), key)`.
 * Directives merge into an existing `:cg_effect[...]` line prefix, so order
 * with other annotations is preserved and repeated calls are idempotent.
 */
export function injectGlobalVisualEffectTags(markdown: string, storyKey: string): string {
  const cues = getGlobalVisualEffectCues(storyKey).filter((cue) => cue.compiledLine !== null);
  if (cues.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  const byLine = new Map<number, string[]>();
  cues.forEach((cue) => {
    const line = cue.compiledLine as number;
    const directives = byLine.get(line) ?? [];
    const directive = visualDirectiveForCue(cue);
    if (directive && !directives.includes(directive)) {
      directives.push(directive);
    }
    byLine.set(line, directives);
  });
  byLine.forEach((directives, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length) {
      return;
    }
    const existing = /^:cg_effect\[([^\]]*)\]\s?/.exec(lines[index]);
    const mergedTokens = existing ? existing[1].split(';').filter(Boolean) : [];
    directives.forEach((directive) => {
      if (!mergedTokens.includes(directive)) {
        mergedTokens.push(directive);
      }
    });
    const merged = mergedTokens.join(';');
    lines[index] = `:cg_effect[${merged}] ${lines[index].replace(/^:cg_effect\[[^\]]*\]\s?/, '')}`;
  });
  return lines.join('\n');
}

/**
 * Sample the native white opacity at `elapsedSeconds` of presentation time
 * (already scaled by the reader's animation speed, not the authored tag speed).
 * Returns [0,1]. For flicker, pulses are full opaque white during duration
 * frames and fully transparent during the rate gap.
 */
export function sampleVisualOpacity(command: VisualEffectCommand, elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    return 0;
  }
  if (command.kind === 'flicker') {
    const frame = elapsedSeconds * AVG_FLASH_FRAME_RATE;
    if (frame < command.delayFrames) {
      return 0;
    }
    const cycleFrames = command.durationFrames + command.rateFrames;
    if (cycleFrames <= 0) {
      return 0;
    }
    const local = frame - command.delayFrames;
    if (local >= cycleFrames * command.cycles) {
      return 0;
    }
    return (local % cycleFrames) < command.durationFrames ? 1 : 0;
  }
  if (command.kind === 'white-pulse') {
    const frame = elapsedSeconds * AVG_FLASH_FRAME_RATE;
    const start = command.delayFrames;
    const end = start + command.durationFrames * command.cycles;
    return frame >= start && frame < end ? 1 : 0;
  }
  let tag: WhiteMaskTag = '白屏4';
  if (command.kind === 'white-in') {
    tag = '白屏1';
  } else if (command.kind === 'white-out') {
    tag = '白屏2';
  } else if (command.kind === 'white-pulse-3') {
    tag = '白屏3';
  }
  const speed = command.speed > 0 ? command.speed : 1;
  const delay = Math.max(0, command.delaySeconds);
  if (elapsedSeconds < delay) {
    // Before a delayed clip starts, the previously driven Image color remains.
    // WhiteMask1 is entered after black/transparent state; WhiteMask2 holds
    // whatever white opacity the previous white-in left (normally 1).
    return command.kind === 'white-out' || command.kind === 'white-pulse-3' || command.kind === 'white-pulse-4'
      ? evaluateWhiteMaskAlpha(tag, 0) : evaluateWhiteMaskAlpha(tag, 0);
  }
  const clipTime = (elapsedSeconds - delay) * speed;
  const duration = WHITE_MASK_CLIPS[tag].clipSeconds;
  const clamped = Math.min(duration, clipTime);
  const alpha = evaluateWhiteMaskAlpha(tag, clamped);
  if (tag === '白屏1') {
    // WhiteMask1 ends fully opaque and stays on the shared mask Image.
    return Math.max(alpha, clipTime >= duration ? 1 : 0);
  }
  if (tag === '白屏2') {
    // WhiteMask2 ends transparent.
    return clipTime >= duration ? 0 : alpha;
  }
  if (tag === '白屏3') {
    return alpha;
  }
  return alpha;
}

function visualCommandNativeFrames(command: VisualEffectCommand): number {
  if (command.kind === 'flicker') {
    return command.delayFrames
      + command.cycles * (command.durationFrames + command.rateFrames);
  }
  if (command.kind === 'white-pulse') {
    return command.delayFrames + command.durationFrames * command.cycles;
  }
  return 0;
}

/** True once the command can no longer change opacity (opaque hold counts). */
export function visualCommandFinished(
  command: VisualEffectCommand,
  elapsedSeconds: number,
): boolean {
  if (command.kind === 'white-in') {
    return elapsedSeconds >= command.delaySeconds + 1 / command.speed;
  }
  if (command.kind === 'white-out') {
    return elapsedSeconds >= command.delaySeconds + 1 / command.speed;
  }
  if (command.kind === 'white-pulse-3') {
    return elapsedSeconds >= command.delaySeconds + 2 / command.speed;
  }
  if (command.kind === 'white-pulse-4') {
    return elapsedSeconds >= command.delaySeconds + 1.0333333015441895 / command.speed;
  }
  if (command.kind === 'flicker') {
    const totalFrames = visualCommandNativeFrames(command);
    return elapsedSeconds >= totalFrames / AVG_FLASH_FRAME_RATE;
  }
  if (command.kind === 'white-pulse') {
    const totalFrames = visualCommandNativeFrames(command);
    return elapsedSeconds >= totalFrames / AVG_FLASH_FRAME_RATE;
  }
  return true;
}

/** Wall duration in ms under reader animationSpeed (100 = native), 0 when reduced. */
export function visualCommandWallMs(command: VisualEffectCommand, options: {
  reduceMotion?: boolean;
  animationSpeed?: number;
  ambientEffects?: boolean;
  /** Explicit per-effect enable; false skips the command entirely. */
  enabled?: boolean;
} = {}): number {
  if (options.reduceMotion || options.enabled === false) {
    return 0;
  }
  if (!(options.ambientEffects ?? true)
    && (command.kind === 'flicker' || command.kind === 'white-pulse')) {
    return 0;
  }
  const speed = options.animationSpeed ?? 100;
  // Non-positive/non-finite speed is a real off switch, never a 1% crawl.
  if (!(speed > 0) || !Number.isFinite(speed)) {
    return 0;
  }
  let nativeSeconds = 0;
  if (command.kind === 'flicker') {
    const totalFrames = visualCommandNativeFrames(command);
    nativeSeconds = totalFrames / AVG_FLASH_FRAME_RATE;
  } else if (command.kind === 'white-pulse') {
    nativeSeconds = visualCommandNativeFrames(command) / AVG_FLASH_FRAME_RATE;
  } else {
    let clipSeconds = 1.0333333015441895;
    if (command.kind === 'white-in' || command.kind === 'white-out') {
      clipSeconds = 1;
    } else if (command.kind === 'white-pulse-3') {
      clipSeconds = 2;
    }
    nativeSeconds = command.delaySeconds + clipSeconds / command.speed;
  }
  return (nativeSeconds * 1000) / (speed / 100);
}
