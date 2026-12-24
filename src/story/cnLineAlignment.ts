/**
 * Structural EN -> CN compiled-script line alignment.
 *
 * CN compiled scripts are translations of the same AVG scripts as the EN
 * mirror, but physical line numbers drift when the translation splits or
 * merges dialogue chunks or inserts/removes staging lines. Cue datasets are
 * keyed by EN physical lines, so CN effect injection needs an explicit
 * EN-line -> CN-line map.
 *
 * Alignment uses only structural/semantic signals (directive kinds and
 * payloads, sprite tokens, speaker/classes, ASCII names/numbers and relative
 * dialogue length). Translated dialogue words are never compared. A
 * group-aware global alignment handles one EN dialogue expanding to several
 * CN lines and several EN lines collapsing into one CN line.
 *
 * Pure data/math only: no DOM, timers, or asset I/O.
 */

export type StoryRecordKind = 'dialogue' | 'directive' | 'lua';

export interface StoryRecord {
  /** 1-based physical line in the compiled markdown file. */
  physical: number;
  kind: StoryRecordKind;
  /** Dialogue text or lua source line. */
  text: string;
  raw: string;
  dirType: string;
  payload: string;
  sprites: string;
  narrator: string;
  classes: string;
  remote: string;
  spriteTokens: string;
  spriteChars: ReadonlySet<string>;
  classSet: ReadonlySet<string>;
  ascii: ReadonlySet<string>;
  len: number;
  narratorTrim: string;
}

export interface AlignedPair {
  en: StoryRecord;
  cn: StoryRecord;
  score: number;
  op: 'match' | 'split' | 'merge';
  groupSize: number;
}

function splitSet(value: string): Set<string> {
  return new Set(String(value ?? '').split(/\s+/).filter(Boolean));
}

function spriteChars(value: string): Set<string> {
  return new Set(
    String(value ?? '').split('|').filter(Boolean).map((token) => token.split('/')[0]),
  );
}

function spriteTokens(value: string): string {
  return String(value ?? '').split('|').filter(Boolean).map((token) => {
    const parts = token.split('/');
    return `${parts[0]}/${parts[1] ?? ''}`;
  })
    .sort()
    .join('|');
}

function asciiTokens(value: string): Set<string> {
  const result = new Set<string>();
  const pattern = /[A-Za-z0-9][A-Za-z0-9_-]{1,}/g;
  let match = pattern.exec(String(value ?? ''));
  while (match !== null) {
    const token = match[0].toLowerCase();
    if (token.length >= 2) {
      result.add(token);
    }
    match = pattern.exec(String(value ?? ''));
  }
  return result;
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 1;
  }
  let intersection = 0;
  a.forEach((item) => {
    if (b.has(item)) {
      intersection += 1;
    }
  });
  const union = a.size + b.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

const LENGTH_RATIO = 0.39;

function makeRecord(
  physical: number,
  kind: StoryRecordKind,
  fields: Partial<StoryRecord>,
): StoryRecord {
  const text = fields.text ?? '';
  const compact = text.replace(/\s/g, '');
  const sprites = fields.sprites ?? '';
  const classes = fields.classes ?? '';
  const dirType = fields.dirType ?? '';
  let spriteCharSet: ReadonlySet<string> = new Set<string>();
  let classSet: ReadonlySet<string> = new Set<string>();
  if (kind === 'dialogue') {
    spriteCharSet = spriteChars(sprites);
    classSet = splitSet(classes);
  } else if (kind === 'directive' && dirType === 'classes') {
    classSet = splitSet(fields.payload ?? '');
  } else if (kind === 'directive' && dirType === 'sprites') {
    spriteCharSet = spriteChars(fields.payload ?? '');
  }
  return {
    physical,
    kind,
    text,
    raw: fields.raw ?? '',
    dirType,
    payload: fields.payload ?? '',
    sprites,
    narrator: fields.narrator ?? '',
    classes,
    remote: fields.remote ?? '',
    spriteTokens: kind === 'dialogue' ? spriteTokens(sprites) : '',
    spriteChars: spriteCharSet,
    classSet,
    ascii: asciiTokens(text),
    len: compact.length,
    narratorTrim: (fields.narrator ?? '').trim(),
  };
}

/** Parse compiled story markdown into non-empty content records. */
export function parseCompiledStory(text: string): StoryRecord[] {
  const records: StoryRecord[] = [];
  text.split('\n').forEach((line, index) => {
    const physical = index + 1;
    if (line === '' || line.startsWith('```') || line.startsWith('extern.')) {
      return;
    }
    if (!line.startsWith(':') && !line.includes('<p>')) {
      records.push(makeRecord(physical, 'lua', { raw: line.trim(), text: line.trim() }));
      return;
    }
    const dirs: Record<string, string> = {};
    const directivePattern = /:([a-zA-Z_]+)\[([^\]]*)\]/g;
    let directiveMatch = directivePattern.exec(line);
    while (directiveMatch !== null) {
      const [, name, content] = directiveMatch;
      dirs[name] = content;
      directiveMatch = directivePattern.exec(line);
    }
    const rest = line.replace(/:([a-zA-Z_]+)\[([^\]]*)\]/g, '').trim();
    if (line.includes('<p>')) {
      const paragraph = /<p>([\s\S]*)<\/p>/.exec(line);
      records.push(makeRecord(physical, 'dialogue', {
        text: paragraph ? paragraph[1] : '',
        sprites: dirs.sprites ?? '',
        narrator: dirs.narrator ?? '',
        classes: dirs.classes ?? '',
        remote: dirs.remote ?? '',
      }));
      return;
    }
    let dirType = 'other';
    let payload = rest;
    if (dirs.background !== undefined) {
      dirType = 'background';
      payload = rest || dirs.background;
    } else if (dirs.audio !== undefined) {
      dirType = 'audio';
      payload = rest || dirs.audio;
    } else if (dirs.se !== undefined) {
      dirType = 'se';
      payload = rest || dirs.se;
    } else if (dirs.classes !== undefined) {
      dirType = 'classes';
      payload = dirs.classes;
    } else if (dirs.sprites !== undefined) {
      dirType = 'sprites';
      payload = dirs.sprites;
    }
    records.push(makeRecord(physical, 'directive', {
      dirType, payload, raw: rest,
    }));
  });
  return records;
}

function structuralScore(a: StoryRecord, b: StoryRecord): number {
  let score = 5;
  if (a.spriteTokens === '' && b.spriteTokens === '') {
    score += 7;
  } else if (a.spriteTokens === b.spriteTokens) {
    score += 24;
  } else {
    score += 22 * jaccard(a.spriteChars, b.spriteChars) - 5;
    const ea = new Set(a.spriteTokens ? a.spriteTokens.split('|') : []);
    const eb = new Set(b.spriteTokens ? b.spriteTokens.split('|') : []);
    score += 8 * jaccard(ea, eb);
  }
  if (a.narratorTrim === '' && b.narratorTrim === '') {
    score += 4;
  } else if (a.narratorTrim === b.narratorTrim) {
    score += 10;
  } else if (a.narratorTrim === '' || b.narratorTrim === '') {
    score -= 8;
  } else {
    score -= 1;
  }
  score += 12 * jaccard(a.classSet, b.classSet) - 2;
  score += a.remote === b.remote ? 4 : -4;
  if (a.ascii.size > 0 && b.ascii.size > 0) {
    score += 4 * jaccard(a.ascii, b.ascii);
  }
  return score;
}

function lengthScore(enLen: number, cnLen: number): number {
  if (enLen > 0 && cnLen > 0) {
    const ratio = cnLen / (enLen * LENGTH_RATIO);
    return clamp(5 - 7 * Math.abs(Math.log(ratio)), -18, 5);
  }
  if (enLen === 0 && cnLen === 0) {
    return 2;
  }
  return -3;
}

/** Pair score for one EN record and one CN record. */
export function pairScore(a: StoryRecord, b: StoryRecord): number {
  if (a.kind !== b.kind) {
    return -1000;
  }
  if (a.kind === 'lua') {
    return a.raw === b.raw ? 80 : -40;
  }
  if (a.kind === 'directive') {
    if (a.dirType !== b.dirType) {
      return -120;
    }
    if (a.dirType === 'background' || a.dirType === 'audio' || a.dirType === 'se') {
      return a.payload === b.payload ? 80 : 2;
    }
    if (a.dirType === 'classes') {
      return 8 + 22 * jaccard(a.classSet, b.classSet);
    }
    if (a.dirType === 'sprites') {
      return 4 + 20 * jaccard(a.spriteChars, b.spriteChars);
    }
    return a.payload === b.payload ? 30 : -10;
  }
  return structuralScore(a, b) + lengthScore(a.len, b.len);
}

const MAX_GROUP = 5;

/**
 * Group-aware global alignment. Returns one pair per mapped EN record; a
 * merged EN group shares one CN target, while a split EN line maps to the
 * first CN line of its translated group.
 */
export function alignCompiledStories(
  enRecords: readonly StoryRecord[],
  cnRecords: readonly StoryRecord[],
  gap = 6,
): AlignedPair[] {
  const n = enRecords.length;
  const m = cnRecords.length;
  if (n === 0 || m === 0) {
    return [];
  }
  const W = m + 1;
  // Precompute structural/length scores for dialogue-dialogue pairs.
  const struct = new Float64Array(n * m);
  const pair = new Float64Array(n * m);
  for (let i = 0; i < n; i += 1) {
    const a = enRecords[i];
    for (let j = 0; j < m; j += 1) {
      const b = cnRecords[j];
      let value = -1000;
      if (a.kind === b.kind) {
        if (a.kind === 'lua') {
          value = a.raw === b.raw ? 80 : -40;
        } else if (a.kind === 'directive') {
          if (a.dirType === b.dirType) {
            if (a.dirType === 'background' || a.dirType === 'audio' || a.dirType === 'se') {
              value = a.payload === b.payload ? 80 : 2;
            } else if (a.dirType === 'classes') {
              value = 8 + 22 * jaccard(a.classSet, b.classSet);
            } else if (a.dirType === 'sprites') {
              value = 4 + 20 * jaccard(a.spriteChars, b.spriteChars);
            } else {
              value = a.payload === b.payload ? 30 : -10;
            }
          } else {
            value = -120;
          }
        } else {
          const base = structuralScore(a, b);
          struct[i * m + j] = base;
          value = base + lengthScore(a.len, b.len);
        }
      }
      pair[i * m + j] = value;
    }
  }
  const dp = new Float64Array((n + 1) * W);
  const trace = new Uint8Array((n + 1) * W);
  const traceK = new Uint8Array((n + 1) * W);
  for (let i = 0; i <= n; i += 1) {
    dp[i * W] = -i * gap;
    trace[i * W] = 1;
  }
  for (let j = 0; j <= m; j += 1) {
    dp[j] = -j * gap;
    trace[j] = 2;
  }
  for (let i = 1; i <= n; i += 1) {
    const a = enRecords[i - 1];
    const aIsDialogue = a.kind === 'dialogue';
    for (let j = 1; j <= m; j += 1) {
      const b = cnRecords[j - 1];
      let best = dp[(i - 1) * W + (j - 1)] + pair[(i - 1) * m + (j - 1)];
      let dir = 0;
      let k = 1;
      const up = dp[(i - 1) * W + j] - gap;
      if (up > best + 1e-9) {
        best = up;
        dir = 1;
        k = 1;
      }
      const left = dp[i * W + (j - 1)] - gap;
      if (left > best + 1e-9) {
        best = left;
        dir = 2;
        k = 1;
      }
      if (aIsDialogue && b.kind === 'dialogue') {
        const maxSplit = Math.min(MAX_GROUP, j);
        let sumLen = b.len;
        let bestStruct = struct[(i - 1) * m + (j - 1)];
        for (let kk = 2; kk <= maxSplit; kk += 1) {
          const c = cnRecords[j - kk];
          if (c.kind !== 'dialogue') {
            break;
          }
          sumLen += c.len;
          bestStruct = Math.max(bestStruct, struct[(i - 1) * m + (j - kk)]);
          const candidate = dp[(i - 1) * W + (j - kk)]
            + bestStruct + lengthScore(a.len, sumLen) - 2 * (kk - 1);
          if (candidate > best + 1e-9) {
            best = candidate;
            dir = 3;
            k = kk;
          }
        }
        const maxMerge = Math.min(MAX_GROUP, i);
        let enLen = a.len;
        let mergeStruct = struct[(i - 1) * m + (j - 1)];
        for (let kk = 2; kk <= maxMerge; kk += 1) {
          const e = enRecords[i - kk];
          if (e.kind !== 'dialogue') {
            break;
          }
          enLen += e.len;
          mergeStruct = Math.max(mergeStruct, struct[(i - kk) * m + (j - 1)]);
          const candidate = dp[(i - kk) * W + (j - 1)]
            + mergeStruct + lengthScore(enLen, b.len) - 2 * (kk - 1);
          if (candidate > best + 1e-9) {
            best = candidate;
            dir = 4;
            k = kk;
          }
        }
      }
      dp[i * W + j] = best;
      trace[i * W + j] = dir;
      traceK[i * W + j] = k;
    }
  }
  const pairs: AlignedPair[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i === 0) {
      j -= 1;
    } else if (j === 0) {
      i -= 1;
    } else {
      const dir = trace[i * W + j];
      const k = traceK[i * W + j];
      if (dir === 0) {
        pairs.push({
          en: enRecords[i - 1],
          cn: cnRecords[j - 1],
          score: pair[(i - 1) * m + (j - 1)],
          op: 'match',
          groupSize: 1,
        });
        i -= 1;
        j -= 1;
      } else if (dir === 1) {
        i -= 1;
      } else if (dir === 2) {
        j -= 1;
      } else if (dir === 3) {
        const en = enRecords[i - 1];
        const group = cnRecords.slice(j - k, j);
        let sumLen = 0;
        let bestStruct = -Infinity;
        group.forEach((c) => {
          sumLen += c.len;
          bestStruct = Math.max(bestStruct, structuralScore(en, c));
        });
        pairs.push({
          en,
          cn: group[0],
          score: bestStruct + lengthScore(en.len, sumLen) - 2 * (k - 1),
          op: 'split',
          groupSize: k,
        });
        i -= 1;
        j -= k;
      } else {
        const group = enRecords.slice(i - k, i);
        const cn = cnRecords[j - 1];
        let sumLen = 0;
        let bestStruct = -Infinity;
        group.forEach((e) => {
          sumLen += e.len;
          bestStruct = Math.max(bestStruct, structuralScore(e, cn));
        });
        const score = bestStruct + lengthScore(sumLen, cn.len) - 2 * (k - 1);
        group.forEach((e) => {
          pairs.push({
            en: e, cn, score, op: 'merge', groupSize: k,
          });
        });
        i -= k;
        j -= 1;
      }
    }
  }
  pairs.reverse();
  return pairs;
}

export interface AlignmentSummary {
  pairs: AlignedPair[];
  enDialogueCount: number;
  cnDialogueCount: number;
  lengthCorrelation: number | null;
}

/** Pearson correlation of aligned EN/CN dialogue lengths (semantic sanity check). */
export function dialogueLengthCorrelation(pairs: readonly AlignedPair[]): number | null {
  const dialogues = pairs.filter((p) => p.en.kind === 'dialogue' && p.cn.kind === 'dialogue');
  if (dialogues.length < 3) {
    return null;
  }
  const xs = dialogues.map((p) => p.en.len);
  const ys = dialogues.map((p) => p.cn.len);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let index = 0; index < xs.length; index += 1) {
    const dx = xs[index] - mx;
    const dy = ys[index] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) {
    return null;
  }
  return sxy / Math.sqrt(sxx * syy);
}
