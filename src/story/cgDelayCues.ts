/**
 * Native `<CGDelay>` timing gate data and pure runtime helpers.
 *
 * Native evidence (GameAssembly.dll, installed Steam build; see
 * .scratch/cgdelay-research/report.md):
 * - `AVGController.DecodeLine` recognizes `<CGDelay>...</CGDelay>` as
 *   AVGEffectType.CGDelay (31), typeId 1, appended to
 *   `LineData.backgroundInfo.listEffect1`.
 * - `AVGController.WriteEffectToLineData` parses the body: a plain number is
 *   `delayTime` (`isDelayOrSpeed` is true; speed stays 0 -> runtime default 1);
 *   `a,b` is delayTime=a, speed=b; `%%param%%` form reads `delay` (and an
 *   optional non-zero `type_id`). Empty or non-numeric bodies add no effect.
 * - After the current line's dialogue box disappears (clip 2821 event),
 *   `AnimatorEventDialogueBoxDisappear` schedules every Effect1 entry through
 *   `MyMonoBehaviour.Invoke(..., ignoreTimeScale: true)`. Type 31 then runs
 *   `DelayCG`, which waits `WaitForSecondsRealtime(delayTime)` again and calls
 *   `Effect1FinishHandle(CGDelay)`. The counter reaches zero only after the
 *   slowest entry finishes, so one line's gate is max(2 * d_i) seconds of
 *   unscaled wall-clock time measured from the end of the box-disappear
 *   animation - never the sum, and never scaled by animation/text speed.
 *
 * Pure data + parsing + timer helpers only; no DOM or asset I/O.
 */
import cueData from '../data/global-avg-cgdelay-cues.json';

export const CG_DELAY_TAG = '<CGDelay>' as const;
export const CG_DELAY_EFFECT_TYPE = 31;
export const CG_DELAY_GATE_MULTIPLIER = 2;
export const CG_DELAY_PHASE = 'dialogueBoxDisappear' as const;

export type CgDelayForm = 'numeric->delay' | 'delay,speed' | 'params';

export interface ParsedCgDelay {
  readonly delaySeconds: number;
  /** Authored second value; 0 means the runtime animator default (1). */
  readonly rawSpeed: number;
  readonly speed: number;
  readonly typeId: number;
  readonly form: CgDelayForm;
}

export interface CgDelayTagMeta {
  readonly nativeType: number;
  readonly typeId: number;
  readonly list: 1;
  readonly phase: typeof CG_DELAY_PHASE;
  readonly isDelayOrSpeed: boolean;
  readonly gateMultiplier: number;
  readonly stackable: boolean;
}

export interface CgDelayCounts {
  readonly rawStories: number;
  readonly rawOpenings: number;
  readonly nativeAppliedOccurrences: number;
  readonly mappedOccurrences: number;
  readonly unmappedOccurrences: number;
  readonly ignoredMalformed: number;
  readonly ignoredOutsideEffect: number;
  readonly ignoredInvalid: number;
  readonly mappedStories: number;
  readonly unmappedStories: number;
  readonly multiOccurrenceRawLines: number;
  readonly directiveTargets: number;
}

export interface CgDelayCue {
  readonly story: string;
  /** 1-based physical line in the raw US script. */
  readonly rawLine: number;
  /** First compiled physical line emitted for this raw node. */
  readonly firstCompiledLine: number;
  /** Compiled physical line carrying the reader `:cg_delay[...]` directive. */
  readonly line: number;
  /** Authored delayTime in native seconds. */
  readonly delaySeconds: number;
  /** Effective animator speed (raw 0 -> 1); unrelated to the gate duration. */
  readonly speed: number;
  /** 1-based native append order among CGDelay entries on the same raw line. */
  readonly occurrence: number;
  /** Unscaled gate contribution of this entry: 2 * delaySeconds seconds. */
  readonly gateSeconds: number;
  readonly phase: typeof CG_DELAY_PHASE;
  readonly tag: typeof CG_DELAY_TAG;
}

export interface CgDelayIgnoredOccurrence {
  readonly story: string;
  readonly rawLine: number;
  readonly count?: number;
  readonly reason: string;
}

export type CgDelayTuple = readonly [
  rawLine: number,
  firstCompiledLine: number,
  directiveLine: number,
  delaySeconds: number,
  speed: number,
  occurrence: number,
];

interface CgDelayFile {
  readonly schemaVersion: number;
  readonly tags: Readonly<Record<string, CgDelayTagMeta>>;
  readonly counts: CgDelayCounts;
  readonly ignored: readonly CgDelayIgnoredOccurrence[];
  readonly stories: Readonly<Record<string, readonly CgDelayTuple[]>>;
}

const data = cueData as unknown as CgDelayFile;

export const CG_DELAY_TAG_META: CgDelayTagMeta = data.tags[CG_DELAY_TAG];
export const CG_DELAY_COUNTS: CgDelayCounts = data.counts;
export const CG_DELAY_IGNORED: readonly CgDelayIgnoredOccurrence[] = data.ignored;

const DECIMAL_RE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function decimalValue(text: string): number | null {
  if (!DECIMAL_RE.test(text)) {
    return null;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * Parse one native `<CGDelay>body</CGDelay>` effect body.
 * Mirrors `WriteEffectToLineData`: plain number -> delayTime, `a,b` ->
 * delayTime/speed, `%%...%%` -> `delay` param plus optional `type_id`.
 * Empty, unclosed/garbled, slash-list and non-numeric forms add no effect.
 */
export function parseCgDelayEffect(content: string): ParsedCgDelay | null {
  const body = content.trim();
  if (body === '') {
    return null;
  }
  if (body.includes('%%')) {
    const params: Record<string, string> = {};
    // Native parameter text uses `%%` as a shared delimiter:
    // `%%type_id=2%%duration=5%%delay=0.4%%range=3` (no separate closing pair).
    body.split('%%').forEach((segment) => {
      const separator = segment.indexOf('=');
      if (separator > 0) {
        params[segment.slice(0, separator).trim()] = segment.slice(separator + 1).trim();
      }
    });
    if (params.delay === undefined) {
      return null;
    }
    const delaySeconds = decimalValue(params.delay);
    if (delaySeconds === null) {
      return null;
    }
    let typeId = 1;
    if (params.type_id !== undefined) {
      if (!/^[+-]?\d+$/.test(params.type_id)) {
        return null;
      }
      const override = Number(params.type_id);
      if (override !== 0) {
        typeId = override;
      }
    }
    return Object.freeze({
      delaySeconds, rawSpeed: 0, speed: 1, typeId, form: 'params' as const,
    });
  }
  if (body.includes(',')) {
    const parts = body.split(',');
    if (parts.length !== 2) {
      return null;
    }
    const delaySeconds = decimalValue(parts[0].trim());
    const rawSpeed = decimalValue(parts[1].trim());
    if (delaySeconds === null || rawSpeed === null) {
      return null;
    }
    return Object.freeze({
      delaySeconds,
      rawSpeed,
      speed: rawSpeed !== 0 ? rawSpeed : 1,
      typeId: 1,
      form: 'delay,speed' as const,
    });
  }
  if (body.includes('/')) {
    return null;
  }
  const textValue = decimalValue(body);
  if (textValue === null) {
    return null;
  }
  // CGDelay is decoded with isDelayOrSpeed=true, so a single number is delay.
  return Object.freeze({
    delaySeconds: textValue, rawSpeed: 0, speed: 1, typeId: 1, form: 'numeric->delay' as const,
  });
}

/** One entry's unscaled contribution: 2*d seconds (non-positive -> 0). */
export function cgDelayGateSecondsForDelay(delaySeconds: number): number {
  return Number.isFinite(delaySeconds) && delaySeconds > 0
    ? delaySeconds * CG_DELAY_GATE_MULTIPLIER
    : 0;
}

/**
 * One line's gate: entries are scheduled in parallel from the same box-gone
 * instant and complete when the slowest finishes, so max(2*d_i), not sum.
 */
export function cgDelayGateSecondsForDelays(delays: readonly number[]): number {
  return delays.reduce(
    (slowest, delay) => Math.max(slowest, cgDelayGateSecondsForDelay(delay)),
    0,
  );
}

/** Same as `cgDelayGateSecondsForDelays` in milliseconds for setTimeout. */
export function cgDelayGateMsForDelays(delays: readonly number[]): number {
  return cgDelayGateSecondsForDelays(delays) * 1000;
}

/** Decode the reader token body `:cg_delay[d1;d2;...]` into positive delays. */
export function parseCgDelayDirective(raw: string | null | undefined): readonly number[] {
  if (!raw) {
    return [];
  }
  const delays: number[] = [];
  raw.replace(/\\(.)/g, '$1').split(';').forEach((entry) => {
    const value = decimalValue(entry.trim());
    if (value !== null && value > 0) {
      delays.push(value);
    }
  });
  return delays;
}

/** Gate in milliseconds for the reader token `:cg_delay[d1;d2;...]`. */
export function cgDelayGateMsFromDirective(raw: string | null | undefined): number {
  return cgDelayGateMsForDelays(parseCgDelayDirective(raw));
}

const expanded: CgDelayCue[] = [];
Object.entries(data.stories).forEach(([story, rows]) => {
  rows.forEach(([
    rawLine, firstCompiledLine, directiveLine, delaySeconds, speed, occurrence,
  ]) => {
    expanded.push(Object.freeze({
      story,
      rawLine,
      firstCompiledLine,
      line: directiveLine,
      delaySeconds,
      speed,
      occurrence,
      gateSeconds: cgDelayGateSecondsForDelay(delaySeconds),
      phase: CG_DELAY_PHASE,
      tag: CG_DELAY_TAG,
    }));
  });
});

/** Expanded mapped cues, one per native AVGEffect occurrence. */
export const CG_DELAY_CUES: readonly CgDelayCue[] = Object.freeze(expanded);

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

const byStory = new Map<string, CgDelayCue[]>();
CG_DELAY_CUES.forEach((cue) => {
  const key = normalizeStoryKey(cue.story);
  const list = byStory.get(key) ?? [];
  list.push(cue);
  byStory.set(key, list);
});
byStory.forEach((list) => {
  list.sort((a, b) => (
    a.line - b.line || a.rawLine - b.rawLine || a.occurrence - b.occurrence
  ));
});

/** All mapped cues keyed by story path without `.txt` (e.g. `startavg/start0`). */
export const CG_DELAY_CUES_BY_STORY: Readonly<Record<string, readonly CgDelayCue[]>> = (
  Object.freeze(Object.fromEntries(byStory))
);

/** All mapped CGDelay entries for a story; [] when none. */
export function getCgDelayCues(storyKey: string): readonly CgDelayCue[] {
  return byStory.get(normalizeStoryKey(storyKey)) ?? [];
}

/** Cues whose injected directive line is `line` (1-based physical line). */
export function getCgDelayCuesAtLine(storyKey: string, line: number): readonly CgDelayCue[] {
  return getCgDelayCues(storyKey).filter((cue) => cue.line === line);
}

/**
 * Reader-only annotation: prefix each compiled line that completes a mapped
 * raw node with `:cg_delay[d1;d2;...]` in native append order. The consumer
 * applies the unscaled max(2*d_i) gate after the DialogueBoxDisappear end.
 * Source line count/order is unchanged; repeated calls are idempotent and
 * stories without mapped cues are returned untouched.
 */
export function injectCgDelayTags(markdown: string, storyKey: string): string {
  const cues = getCgDelayCues(storyKey);
  if (cues.length === 0) {
    return markdown;
  }
  const lines = markdown.split('\n');
  const byLine = new Map<number, CgDelayCue[]>();
  cues.forEach((cue) => {
    const list = byLine.get(cue.line) ?? [];
    list.push(cue);
    byLine.set(cue.line, list);
  });
  byLine.forEach((lineCues, line) => {
    const index = line - 1;
    if (index < 0 || index >= lines.length || lines[index].includes(':cg_delay[')) {
      return;
    }
    const directives = lineCues.map((cue) => `${cue.delaySeconds}`).join(';');
    lines[index] = `:cg_delay[${directives}] ${lines[index]}`;
  });
  return lines.join('\n');
}

export type CgDelayGateOutcome = 'elapsed' | 'skipped' | 'cancelled';

/**
 * Cancellable unscaled wall-clock gate (setTimeout; independent of CSS
 * animation/text settings). `skip()` fast-forwards for player advance;
 * `cancel()` aborts without continuing (reset/unmount/load). Starting a new
 * wait cancels any previous one. Zero/invalid durations resolve immediately.
 */
export class CgDelayGate {
  private timer: ReturnType<typeof setTimeout> | undefined;

  private resolve: ((outcome: CgDelayGateOutcome) => void) | undefined;

  get pending(): boolean {
    return this.resolve !== undefined;
  }

  wait(durationMs: number): Promise<CgDelayGateOutcome> {
    this.cancel();
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      return Promise.resolve('elapsed');
    }
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.timer = setTimeout(() => {
        this.timer = undefined;
        const done = this.resolve;
        this.resolve = undefined;
        done?.('elapsed');
      }, durationMs);
    });
  }

  /** Player advance during the hold: finish it now and continue. */
  skip(): boolean {
    return this.settle('skipped');
  }

  /** Reset/unmount/load: resolve as cancelled so the caller does not continue. */
  cancel(): void {
    this.settle('cancelled');
  }

  private settle(outcome: CgDelayGateOutcome): boolean {
    const done = this.resolve;
    if (!done) {
      return false;
    }
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    this.resolve = undefined;
    done(outcome);
    return true;
  }
}
