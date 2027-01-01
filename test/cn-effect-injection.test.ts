import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CN_EFFECT_COUNTS,
  CN_EFFECT_STORIES,
  getCnEffectCuesAtLine,
  getCnEffectStory,
  getCnLineMap,
} from '../src/story/cnEffectInjection';

function readCn(rel: string) {
  return fs.readFileSync(`public/stories-cn/${rel}`, 'utf8');
}
const MANAGED = ['cg_delay', 'avg_anim', 'cg_effect', 'bg_move'] as const;
function prefixOf(line: string): string {
  const match = /^(?::(?:speaker_sprite|cg_delay|avg_anim|cg_effect|bg_move)\[[^\]]*\]\s?)+/.exec(line);
  return match ? match[0].trim() : '';
}
function expectNoDuplicateManagedPrefixes(lines: string[], story: string) {
  lines.forEach((line, index) => {
    const rest = line.slice(prefixOf(line).length);
    expect(rest, `${story}:${index + 1}`).not.toMatch(/:(?:cg_delay|avg_anim|cg_effect|bg_move)\[/);
    MANAGED.forEach((family) => {
      const count = (line.match(new RegExp(`:${family}\\[`, 'g')) ?? []).length;
      expect(count, `${story}:${index + 1}:${family}`).toBeLessThanOrEqual(1);
    });
  });
}

describe('CN effect injection mapping', () => {
  it('relocates the prologue CG/scratch/pan/frame/spark/eye cues onto CN startavg/start0 lines', () => {
    const source = readCn('startavg/start0.txt');
    const lines = source.split('\n');
    expect(lines.length).toBe(source.split('\n').length);
    expect(getCnLineMap('startavg/start0.txt')['20']).toBe(20);
    expect(getCnEffectCuesAtLine('startavg/start0.txt', 20)?.cg)
      .toEqual(['spark-start,1.7', 'eye-open']);
    expect(lines[19].startsWith(':cg_effect[spark-start,1.7;eye-open] ')).toBe(true);
    expect(lines[41]).toContain(':cg_effect[scratch-start,0;frame-start,0;pan-start,0]');
    expect(lines[41]).toContain(':avg_anim[BlackMask2,1,0;BlackMask1,1,0]');
    expect(lines[39]).toContain('spark-stop,0');
    expect(lines[39]).toContain('se:m4a1_013b');
    expect(lines[53]).toContain('scratch-stop,0');
    expect(lines[53]).toContain('spark-start,0');
    expect(lines[53]).toContain('frame-stop,0');
    expect(lines[67]).toContain(':avg_anim[RunFast,1,0]');
    expect(lines[67]).toContain('spark-stop,0');
    expect(lines[69]).toContain('clip:RunFast:1');
    expect(lines[77]).toContain('clip:BlackMask2:4');
    expect(lines[77]).toContain('clip:Fire:1');
    expect(lines[83]).toContain('se:TiexueDie');
    expect(lines[85]).toContain(':avg_anim[BlackPoint2,1,0]');
    expect(lines[85]).toContain('clip:BlackPoint2:1');
    // Baked prefixes are leading and never duplicated on a line.
    expectNoDuplicateManagedPrefixes(lines, 'startavg/start0.txt');
    expect(lines[19].startsWith(':cg_effect[spark-start,1.7;eye-open] ')).toBe(true);
  });

  it('keeps the 0-4-1 prologue alias on its CN lines without duplicate prefixes', () => {
    const lines = readCn('0-4-1.txt').split('\n');
    expect(lines[19]).toContain('spark-start,1.7');
    expect(lines[41]).toContain('scratch-start,0');
    expect(lines[41]).toContain('pan-start,0');
    expect(lines[53]).toContain('scratch-stop,0');
    expectNoDuplicateManagedPrefixes(lines, '0-4-1.txt');
  });

  it('maps shifted CN chapters to semantically corresponding CN lines, not EN line numbers', () => {
    // -1-2-2end: CN inserts an extra dialogue paragraph at line 52.
    const endSource = readCn('-1-2-2end.txt');
    const endLines = endSource.split('\n');
    expect(getCnLineMap('-1-2-2end.txt')['52']).toBe(54);
    expect(getCnLineMap('-1-2-2end.txt')['76']).toBe(78);
    expect(endLines[53]).toContain(':avg_anim[BlackMask2,1,0]');
    expect(endLines[53]).toContain(':background[]');
    expect(endLines[51]).not.toContain(':avg_anim[');
    expect(endLines[77]).toContain(':avg_anim[BlackMask1,1,0]');

    // -10-1-1: CN is four lines shorter early on; M4A1 leaves at CN 26.
    const tenSource = readCn('-10-1-1.txt');
    const tenLines = tenSource.split('\n');
    expect(getCnLineMap('-10-1-1.txt')['28']).toBe(26);
    expect(tenLines[25]).toContain(':avg_anim[BlackMask1,1,0]');
    expect(tenLines[25]).toContain('M4A1');
    expect(tenLines[29]).not.toContain(':avg_anim[');
    expect(tenLines[27]).toContain(':avg_anim[BlackMask2,1,0]');
    expect(tenLines[27]).toContain('/images/background/工厂背景avg.png');

    // -14-1-1: CN inserts lines later; PP90 [Bang bang!] moves from EN 106 to CN 108.
    const fourteenSource = readCn('-14-1-1.txt');
    const fourteenLines = fourteenSource.split('\n');
    expect(getCnLineMap('-14-1-1.txt')['106']).toBe(108);
    expect(fourteenLines[107]).toContain(':avg_anim[Shake,1,0]');
    expect(fourteenLines[107]).toContain('PP90/0/|Vector/0/');
    expect(fourteenLines[105]).not.toContain(':avg_anim[');
    expect(getCnLineMap('-14-1-1.txt')['166']).toBe(172);
    expect(fourteenLines[171]).toContain(':avg_anim[BlackMask1,1,0]');
    expect(fourteenLines[173]).toContain(':avg_anim[BlackPoint2,1,0]');
  });

  it('covers every injected directive family including CGDelay and merged prefixes', () => {
    expect(CN_EFFECT_COUNTS.cueOccurrences).toBe(44575);
    expect(CN_EFFECT_COUNTS.mappedOccurrences).toBe(44520);
    expect(CN_EFFECT_COUNTS.unmappedOccurrences).toBe(55);
    expect(CN_EFFECT_COUNTS.byFamily.cg_delay).toEqual({ total: 2928, mapped: 2924, unmapped: 4 });
    expect(CN_EFFECT_COUNTS.byFamily['visual:white-in'].mapped).toBe(319);
    expect(CN_EFFECT_COUNTS.byFamily['visual:flicker'].mapped).toBe(143);
    expect(CN_EFFECT_COUNTS.byFamily['avg:BlackMask1'].mapped).toBe(10303);
    expect(CN_EFFECT_COUNTS.byFamily['avg:BlackMask2'].mapped).toBe(7624);
    expect(CN_EFFECT_COUNTS.byFamily.bg_move.mapped).toBe(116);
    expect(CN_EFFECT_COUNTS.byFamily.common_fx.mapped).toBe(309);
    expect(CN_EFFECT_COUNTS.byFamily.sfx_drop.mapped).toBe(576);
    expect(CN_EFFECT_COUNTS.byFamily['video:cutscene'].mapped).toBe(24);
    expect(CN_EFFECT_COUNTS.byFamily['video:transition'].mapped).toBe(7);
    expect(CN_EFFECT_COUNTS.byFamily['video:overlay'].mapped).toBe(16);
    expect(CN_EFFECT_COUNTS.byFamily['spark-start'].mapped).toBe(92);
    expect(CN_EFFECT_COUNTS.byFamily['spark-stop'].mapped).toBe(60);
    expect(CN_EFFECT_COUNTS.byFamily['eye-open'].mapped).toBe(216);
    expect(CN_EFFECT_COUNTS.byFamily['frame-start'].mapped).toBe(192);
    expect(CN_EFFECT_COUNTS.byFamily['frame-stop'].mapped).toBe(180);
    expect(CN_EFFECT_COUNTS.byFamily.tips).toEqual({ total: 8, mapped: 8, unmapped: 0 });
    expect(CN_EFFECT_COUNTS.byFamily['bin-slow-in']).toEqual({ total: 7, mapped: 7, unmapped: 0 });
    expect(CN_EFFECT_COUNTS.byFamily['box-gone-last']).toEqual({ total: 13609, mapped: 13594, unmapped: 15 });
    expect(CN_EFFECT_COUNTS.byFamily['narrator-mode']).toEqual({ total: 993, mapped: 992, unmapped: 1 });
    expect(CN_EFFECT_COUNTS.byFamily['hit-sea-cat']).toEqual({ total: 3, mapped: 3, unmapped: 0 });
    expect(CN_EFFECT_COUNTS.byFamily['npc-news-clear']).toEqual({ total: 35, mapped: 35, unmapped: 0 });
    // BIN_SlowIn relocates onto the corresponding CN background lines.
    const slowInCn = readCn('-20-3-2end.txt').split('\n');
    [414, 420, 424, 430, 434, 440, 466].forEach((line) => {
      expect(slowInCn[line - 1], `CN:${line}`).toContain('bin-slow-in');
      expect(slowInCn[line - 1]).toContain(':background[]');
    });
    expect(slowInCn[413]).toContain('frame-start');
    // CGDelay relocated onto CN lines of a shifted story.
    const delayLines = readCn('-24-1-2first.txt').split('\n');
    expect(getCnEffectCuesAtLine('-24-1-2first.txt', 62)?.delay).toEqual(['0.8']);
    expect(delayLines[61]).toContain(':cg_delay[0.8]');
    // A CN-only script with no raw US source has no cue source and no baked directives.
    expect(readCn('anniversary6/-1.txt')).not.toMatch(/:(?:cg_delay|avg_anim|cg_effect|bg_move)\[/);
    expect(getCnEffectStory('anniversary6/-1.txt')).toBeUndefined();
  });

  it('injects raw-US parsed cues into raw-backed CN-only stories', () => {
    const story = getCnEffectStory('-24-15-2.txt');
    expect(story?.source).toBe('raw-us');
    expect(story?.unmapped).toEqual([]);
    expect(story?.rawLineMap?.['1']).toBe(6);
    expect(story?.rawLineMap?.['14']).toBe(60);
    expect(getCnEffectCuesAtLine('-24-15-2.txt', 6)?.avg).toEqual(['BlackMask1,10,0']);
    expect(getCnEffectCuesAtLine('-24-15-2.txt', 60)?.delay).toEqual(['0.8']);
    expect(getCnEffectCuesAtLine('-24-15-2.txt', 60)?.avg)
      .toEqual(['BlackMask2,1,0', 'BlackMask1,1,0']);
    expect(getCnEffectCuesAtLine('-24-15-2.txt', 36)?.cg)
      .toEqual(['box-gone-last', 'visual:white-in:0:4:0.25']);
    const lines = readCn('-24-15-2.txt').split('\n');
    expect(lines[5]).toContain(':avg_anim[BlackMask1,10,0]');
    expect(lines[59]).toContain(':cg_delay[0.8]');
    expect(lines[59]).toContain(':avg_anim[BlackMask2,1,0;BlackMask1,1,0]');
    expect(lines[35]).toContain(':cg_effect[box-gone-last;visual:white-in:0:4:0.25]');

    // 13_3 raw 16 (<黑屏2><关闭蒙版>) maps to CN 62; 关闭蒙版 is already in
    // CN's compiled classes on the following dialogue line, so no extra cue.
    expect(getCnEffectStory('13_3.txt')?.rawLineMap?.['16']).toBe(62);
    expect(getCnEffectCuesAtLine('13_3.txt', 62)?.avg).toEqual(['BlackMask2,1,0']);
    expect(getCnEffectCuesAtLine('13_3.txt', 64)).toBeUndefined();
    const cn13 = readCn('13_3.txt').split('\n');
    expect(cn13[63]).toContain(':classes[fade-in !blank !night]');
    expect(cn13[63]).not.toContain(':avg_anim[');

    expect(getCnEffectStory('-19-1-2.txt')?.rawLineMap?.['33']).toBe(104);
    expect(getCnEffectCuesAtLine('-19-1-2.txt', 104)?.avg).toEqual(['BlackMask1,1,0']);
    expect(getCnEffectCuesAtLine('-19-1-2.txt', 108)?.cg).toEqual(['eye-open']);
    expect(getCnEffectCuesAtLine('-19-1-2.txt', 112)?.avg).toEqual(['Shake,1,0']);
    // Single-number <黑屏1>5</黑屏1> is delay (isDelayOrSpeed=true).
    expect(getCnEffectCuesAtLine('-19-1-2.txt', 208)?.avg).toEqual(['BlackMask1,1,5']);

    expect(getCnEffectCuesAtLine('-24-4-2first.txt', 74))
      .toEqual({ delay: ['0.5'], cg: ['frame-start', 'visual:white-out:0:1:1'] });
    expect(getCnEffectCuesAtLine('-24-4-2first.txt', 76)?.cg).toEqual(['box-gone-last']);
    expect(getCnEffectCuesAtLine('-24-4-2first.txt', 80))
      .toEqual({ avg: ['BlackMask2,1,0'], cg: ['frame-stop'] });
  });

  it('classifies raw-backed and no-source CN-only stories honestly', () => {
    expect(CN_EFFECT_COUNTS.cnOnlyStories).toBe(614);
    expect(CN_EFFECT_COUNTS.cnOnlyRawStories).toBe(227);
    expect(CN_EFFECT_COUNTS.cnOnlyNoRawStories).toBe(387);
    expect(CN_EFFECT_COUNTS.cnOnlyRawCueStories).toBe(30);
    expect(CN_EFFECT_COUNTS.cnOnlyRawNoCueStories).toBe(197);
    expect(CN_EFFECT_COUNTS.cnOnlyRawCueLines).toBe(327);
    expect(CN_EFFECT_COUNTS.cnOnlyRawOccurrences).toBe(407);
    expect(CN_EFFECT_COUNTS.cnOnlyRawMappedOccurrences).toBe(407);
    expect(CN_EFFECT_COUNTS.cnOnlyRawUnmappedOccurrences).toBe(0);
    expect(CN_EFFECT_COUNTS.cnCueStoriesWithLines).toBe(3033);
    expect(CN_EFFECT_COUNTS.mappedCueLines).toBe(35402);
    expect(CN_EFFECT_COUNTS.cnOnlyRawUnmappedReasons).toEqual({});
    expect(CN_EFFECT_COUNTS.cnOnlyRawByFamily).toMatchObject({
      'avg:BlackMask1': { total: 94, mapped: 94, unmapped: 0 },
      'avg:BlackMask2': { total: 68, mapped: 68, unmapped: 0 },
      'avg:BlackPoint1': { total: 30, mapped: 30, unmapped: 0 },
      'avg:BlackPoint2': { total: 22, mapped: 22, unmapped: 0 },
      'avg:Shake': { total: 13, mapped: 13, unmapped: 0 },
      'visual:flicker': { total: 14, mapped: 14, unmapped: 0 },
      'visual:white-in': { total: 2, mapped: 2, unmapped: 0 },
      'visual:white-out': { total: 2, mapped: 2, unmapped: 0 },
      cg_delay: { total: 11, mapped: 11, unmapped: 0 },
      'eye-open': { total: 8, mapped: 8, unmapped: 0 },
      'spark-start': { total: 3, mapped: 3, unmapped: 0 },
      'spark-stop': { total: 2, mapped: 2, unmapped: 0 },
      'frame-start': { total: 1, mapped: 1, unmapped: 0 },
      'frame-stop': { total: 1, mapped: 1, unmapped: 0 },
      'box-gone-last': { total: 136, mapped: 136, unmapped: 0 },
    });
    expect(CN_EFFECT_COUNTS.cnOnlyNote).toContain('387');
    expect(Object.keys(CN_EFFECT_STORIES).filter((key) => (
      CN_EFFECT_STORIES[key].source === 'raw-us'
    ))).toHaveLength(30);
  });

  it('reports unmapped reasons and never injects into the wrong extra CN line', () => {
    expect(CN_EFFECT_COUNTS.unmappedReasons['divergent-cn-counterpart']).toBe(29);
    expect(CN_EFFECT_COUNTS.unmappedReasons['directive-payload-mismatch']).toBeUndefined();
    expect(CN_EFFECT_COUNTS.unmappedReasons['no-corresponding-cn-line']).toBe(2);
    expect(CN_EFFECT_COUNTS.unmappedReasons['low-confidence-alignment']).toBeUndefined();
    expect(CN_EFFECT_COUNTS.unmappedReasons['no-cn-counterpart-story']).toBe(24);
    // -44-t2-2-ex CN keeps only the first battle hint; EN epilogue cues are not mapped.
    const story = CN_EFFECT_STORIES['-44-t2-2-ex.txt'];
    expect(story).toBeDefined();
    expect(story.lines['10']).toBeUndefined();
    expect(story.unmapped.length).toBeGreaterThan(0);
    expect(story.unmapped.every((cue) => cue.reason === 'divergent-cn-counterpart')).toBe(true);
    // Divergent stories bake only manually verified anchors and leave the
    // remaining unmapped lines untouched.
    const divergentLines = readCn('-38-5-1end.txt').split('\n');
    expect(CN_EFFECT_STORIES['-38-5-1end.txt'].lines).toEqual({
      6: { avg: ['BlackMask1,10,0'] },
      10: { cg: ['box-gone-last'] },
      12: { avg: ['BlackMask2,1,0'] },
      204: { avg: ['BlackMask1,1,0'], cg: ['box-gone-last'] },
      206: { avg: ['BlackMask2,1,0'] },
      214: { avg: ['BlackMask1,1,0'], cg: ['box-gone-last'] },
    });
    expect(divergentLines[5].startsWith(':avg_anim[BlackMask1,10,0] ')).toBe(true);
    expect(divergentLines[9].startsWith(':cg_effect[box-gone-last] ')).toBe(true);
    expect(divergentLines[11].startsWith(':avg_anim[BlackMask2,1,0] ')).toBe(true);
    expect(divergentLines[203].startsWith(':avg_anim[BlackMask1,1,0] :cg_effect[box-gone-last] '))
      .toBe(true);
    expect(divergentLines[205].startsWith(':avg_anim[BlackMask2,1,0] ')).toBe(true);
    expect(divergentLines[213].startsWith(':avg_anim[BlackMask1,1,0] :cg_effect[box-gone-last] '))
      .toBe(true);
    expect(readCn('-44-t2-2-ex.txt')).not.toMatch(/:(?:cg_delay|avg_anim|cg_effect|bg_move)\[/);
    expect(CN_EFFECT_STORIES['-38-5-1end.txt'].unmapped).toEqual([]);
  });
});
