/**
 * Build src/data/cn-effect-cues.json: EN effect annotations relocated onto CN
 * compiled physical lines using structural EN -> CN alignment.
 *
 * Run: pnpm exec vite-node test/build-cn-effect-cues.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { injectBackgroundMoveTags } from '../src/story/backgroundMoves';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { injectGlobalVisualEffectTags } from '../src/story/globalVisualEffects';
import { injectGlobalAvgEffectTags } from '../src/story/globalAvgMotionCues';
import { injectCgDelayTags } from '../src/story/cgDelayCues';
import {
  alignCompiledStories,
  dialogueLengthCorrelation,
  parseCompiledStory,
} from '../src/story/cnLineAlignment';

interface CueEntry {
  delay?: string[];
  avg?: string[];
  cg?: string[];
  bg?: number[];
}

interface StoryCueEntry {
  lines: Record<string, CueEntry>;
  lineMap: Record<string, number>;
  unmapped: { enLine: number; tokens: string[]; reason: string }[];
}

function walkStories(root: string, base = root, out: string[] = []): string[] {
  fs.readdirSync(root, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      walkStories(full, base, out);
    } else if (entry.name.endsWith('.txt')) {
      out.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  });
  return out;
}

function extractAnnotations(source: string, rel: string): Record<number, CueEntry> {
  let annotated = injectBackgroundMoveTags(source, rel);
  annotated = injectCgEffectTags(annotated, rel);
  annotated = injectGlobalVisualEffectTags(annotated, rel);
  annotated = injectGlobalAvgEffectTags(annotated, rel);
  annotated = injectCgDelayTags(annotated, rel);
  const sourceLines = source.split('\n');
  const annotatedLines = annotated.split('\n');
  if (sourceLines.length !== annotatedLines.length) {
    throw new Error(`annotation changed line count: ${rel}`);
  }
  const result: Record<number, CueEntry> = {};
  sourceLines.forEach((sourceLine, index) => {
    let rest = annotatedLines[index];
    const entry: CueEntry = {};
    for (;;) {
      let match = /^:cg_delay\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.delay = [...(entry.delay ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:avg_anim\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.avg = [...(entry.avg ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:cg_effect\[([^\]]*)\] /.exec(rest);
      if (match) {
        entry.cg = [...(entry.cg ?? []), ...match[1].split(';').filter(Boolean)];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      match = /^:bg_move\[(\d+)\] /.exec(rest);
      if (match) {
        entry.bg = [...(entry.bg ?? []), Number(match[1])];
        rest = rest.slice(match[0].length);
        continue; // eslint-disable-line no-continue
      }
      break;
    }
    if (rest !== sourceLine) {
      throw new Error(`unexpected annotation content change: ${rel}:${index + 1}`);
    }
    if (entry.delay || entry.avg || entry.cg || entry.bg) {
      result[index + 1] = entry;
    }
  });
  return result;
}

function tokenList(entry: CueEntry): string[] {
  return [
    ...(entry.delay ?? []).map((value) => `delay:${value}`),
    ...(entry.avg ?? []).map((value) => `avg:${value}`),
    ...(entry.cg ?? []).map((value) => `cg:${value}`),
    ...(entry.bg ?? []).map((value) => `bg:${value}`),
  ];
}

function familyOfToken(token: string): string {
  if (token.startsWith('delay:')) return 'cg_delay';
  if (token.startsWith('bg:')) return 'bg_move';
  if (token.startsWith('avg:')) return `avg:${token.slice(4).split(',')[0]}`;
  const value = token.slice(3);
  if (value.startsWith('visual:')) return `visual:${value.split(':')[1]}`;
  if (value.startsWith('video:')) return `video:${value.split(':')[2]}`;
  if (value.startsWith('common_fx:')) return 'common_fx';
  if (value.startsWith('sfx_drop:')) return 'sfx_drop';
  if (value.startsWith('tips:')) return 'tips';
  if (value.startsWith('se:')) return 'se-secondary';
  if (value.startsWith('clip:')) return `clip:${value.split(':')[1]}`;
  if (value.startsWith('frame-start,') || value.startsWith('frame-stop,')) return value.split(',')[0];
  if (value.startsWith('spark-')) return value.split(',')[0];
  return value.split(',')[0];
}

function main() {
  const enFiles = walkStories('public/stories').sort();
  const cnFiles = new Set(walkStories('public/stories-cn'));
  const enSet = new Set(enFiles);
  const stories: Record<string, StoryCueEntry> = {};
  const divergentStories: {
    story: string;
    enDialogues: number;
    cnDialogues: number;
    correlation: number | null;
  }[] = [];
  const familyCounts: Record<string, { total: number; mapped: number; unmapped: number }> = {};
  const reasons: Record<string, number> = {};
  const counts = {
    enStories: enFiles.length,
    cnStories: cnFiles.size,
    commonStories: enFiles.filter((rel) => cnFiles.has(rel)).length,
    enOnlyStories: enFiles.filter((rel) => !cnFiles.has(rel)).length,
    cnOnlyStories: [...cnFiles].filter((rel) => !enSet.has(rel)).length,
    enCueStories: 0,
    cnCueStoriesWithLines: 0,
    enCueLines: 0,
    mappedCueLines: 0,
    unmappedCueLines: 0,
    cueOccurrences: 0,
    mappedOccurrences: 0,
    unmappedOccurrences: 0,
  };
  enFiles.forEach((rel) => {
    const source = fs.readFileSync(`public/stories/${rel}`, 'utf8');
    const annotations = extractAnnotations(source, rel);
    const enLines = Object.keys(annotations).map(Number).sort((a, b) => a - b);
    if (enLines.length === 0) {
      return;
    }
    counts.enCueStories += 1;
    const totalTokens = enLines.flatMap((line) => tokenList(annotations[line]));
    totalTokens.forEach((token) => {
      const family = familyOfToken(token);
      familyCounts[family] ??= { total: 0, mapped: 0, unmapped: 0 };
      familyCounts[family].total += 1;
      counts.cueOccurrences += 1;
    });
    counts.enCueLines += enLines.length;
    const cnPath = `public/stories-cn/${rel}`;
    if (!fs.existsSync(cnPath)) {
      counts.unmappedCueLines += enLines.length;
      counts.unmappedOccurrences += totalTokens.length;
      totalTokens.forEach((token) => {
        const family = familyOfToken(token);
        familyCounts[family].unmapped += 1;
        reasons['no-cn-counterpart-story'] = (reasons['no-cn-counterpart-story'] ?? 0) + 1;
      });
      stories[rel] = {
        lines: {},
        lineMap: {},
        unmapped: enLines.map((enLine) => ({
          enLine, tokens: tokenList(annotations[enLine]), reason: 'no-cn-counterpart-story',
        })),
      };
      return;
    }
    const cnSource = fs.readFileSync(cnPath, 'utf8');
    const enRecords = parseCompiledStory(source);
    const cnRecords = parseCompiledStory(cnSource);
    const pairs = alignCompiledStories(enRecords, cnRecords);
    const enDialogueCount = enRecords.filter((record) => record.kind === 'dialogue').length;
    const cnDialogueCount = cnRecords.filter((record) => record.kind === 'dialogue').length;
    const correlation = dialogueLengthCorrelation(pairs);
    const dialoguePairs = pairs.filter((pair) => pair.en.kind === 'dialogue' && pair.cn.kind === 'dialogue');
    const ratio = enDialogueCount > 0 ? cnDialogueCount / enDialogueCount : 1;
    const divergent = (enDialogueCount >= 5 && (
      ratio < 0.78 || ratio > 1.28
      || Math.abs(cnDialogueCount - enDialogueCount)
        > Math.max(10, 0.18 * Math.max(enDialogueCount, cnDialogueCount))
    )) || (dialoguePairs.length >= 20 && correlation !== null && correlation < 0.72);
    if (divergent) {
      divergentStories.push({
        story: rel, enDialogues: enDialogueCount, cnDialogues: cnDialogueCount, correlation,
      });
    }
    const pairByEn = new Map<number, typeof pairs[number]>();
    pairs.forEach((pair) => {
      if (!pairByEn.has(pair.en.physical)) {
        pairByEn.set(pair.en.physical, pair);
      }
    });
    const entry: StoryCueEntry = { lines: {}, lineMap: {}, unmapped: [] };
    enLines.forEach((enLine) => {
      const tokens = tokenList(annotations[enLine]);
      const pair = pairByEn.get(enLine);
      let reason: string | null = null;
      let cnLine: number | null = null;
      if (divergent) {
        reason = 'divergent-cn-counterpart';
      } else if (!pair) {
        reason = 'no-corresponding-cn-line';
      } else if (pair.en.kind === 'directive') {
        if (pair.cn.kind !== 'directive' || pair.cn.dirType !== pair.en.dirType) {
          reason = 'target-kind-mismatch';
        } else if (pair.cn.payload !== pair.en.payload && pair.en.physical !== pair.cn.physical) {
          reason = 'directive-payload-mismatch';
        } else {
          cnLine = pair.cn.physical;
        }
      } else if (pair.en.kind === 'dialogue') {
        if (pair.cn.kind !== 'dialogue') {
          reason = 'target-kind-mismatch';
        } else if (pair.score < 18) {
          reason = 'low-confidence-alignment';
        } else {
          cnLine = pair.cn.physical;
        }
      } else {
        reason = 'unsupported-line-kind';
      }
      if (cnLine === null) {
        const finalReason = reason ?? 'unmapped';
        counts.unmappedCueLines += 1;
        counts.unmappedOccurrences += tokens.length;
        tokens.forEach((token) => {
          const family = familyOfToken(token);
          familyCounts[family].unmapped += 1;
          reasons[finalReason] = (reasons[finalReason] ?? 0) + 1;
        });
        entry.unmapped.push({ enLine, tokens, reason: finalReason });
        return;
      }
      counts.mappedCueLines += 1;
      counts.mappedOccurrences += tokens.length;
      tokens.forEach((token) => {
        const family = familyOfToken(token);
        familyCounts[family].mapped += 1;
      });
      entry.lineMap[String(enLine)] = cnLine;
      const target = entry.lines[String(cnLine)] ?? {};
      const annotation = annotations[enLine];
      if (annotation.delay) target.delay = [...(target.delay ?? []), ...annotation.delay];
      if (annotation.avg) target.avg = [...(target.avg ?? []), ...annotation.avg];
      if (annotation.cg) target.cg = [...(target.cg ?? []), ...annotation.cg];
      if (annotation.bg) target.bg = [...(target.bg ?? []), ...annotation.bg];
      entry.lines[String(cnLine)] = target;
    });
    if (Object.keys(entry.lines).length > 0) {
      counts.cnCueStoriesWithLines += 1;
    }
    stories[rel] = entry;
  });
  const data = {
    schemaVersion: 1,
    source: 'Generated by test/build-cn-effect-cues.ts from EN injector output + structural EN->CN line alignment.',
    counts: {
      ...counts,
      byFamily: familyCounts,
      unmappedReasons: reasons,
      divergentStories,
      cnOnlyNote: `${counts.cnOnlyStories} CN-only scripts have no EN source cue dataset; no cue occurrences are defined for them.`,
    },
    stories,
  };
  fs.writeFileSync('src/data/cn-effect-cues.json', JSON.stringify(data));
  console.log(JSON.stringify({
    ...counts,
    divergent: divergentStories.length,
    reasons,
    familyCounts,
  }, null, 1));
}

main();
