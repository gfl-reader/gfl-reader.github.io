import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CN_EFFECT_COUNTS,
  CN_EFFECT_STORIES,
  getCnEffectCuesAtLine,
  getCnEffectStory,
  getCnLineMap,
  injectCnEffectTags,
} from '../src/story/cnEffectInjection';

function readCn(rel: string) {
  return fs.readFileSync(`public/stories-cn/${rel}`, 'utf8');
}
function prefixOf(line: string): string {
  const match = /^(?::[a-z_]+\[[^\]]*\]\s?)+/.exec(line);
  return match ? match[0].trim() : '';
}

describe('CN effect injection mapping', () => {
  it('relocates the prologue CG/scratch/pan/frame/spark/eye cues onto CN startavg/start0 lines', () => {
    const source = readCn('startavg/start0.txt');
    const injected = injectCnEffectTags(source, 'startavg/start0.txt');
    const lines = injected.split('\n');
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
    // Every annotated line must be an original CN line with only prefixes added.
    lines.forEach((line, index) => {
      const original = source.split('\n')[index];
      if (line !== original) {
        expect(line.endsWith(original)).toBe(true);
        expect(prefixOf(line).length).toBeGreaterThan(0);
      }
    });
  });

  it('keeps the 0-4-1 prologue alias on its CN lines and is idempotent', () => {
    const source = readCn('0-4-1.txt');
    const once = injectCnEffectTags(source, '0-4-1.txt');
    const twice = injectCnEffectTags(once, '0-4-1.txt');
    expect(twice).toBe(once);
    const lines = once.split('\n');
    expect(lines[19]).toContain('spark-start,1.7');
    expect(lines[41]).toContain('scratch-start,0');
    expect(lines[41]).toContain('pan-start,0');
    expect(lines[53]).toContain('scratch-stop,0');
  });

  it('maps shifted CN chapters to semantically corresponding CN lines, not EN line numbers', () => {
    // -1-2-2end: CN inserts an extra dialogue paragraph at line 52.
    const endSource = readCn('-1-2-2end.txt');
    const endLines = injectCnEffectTags(endSource, '-1-2-2end.txt').split('\n');
    expect(getCnLineMap('-1-2-2end.txt')['52']).toBe(54);
    expect(getCnLineMap('-1-2-2end.txt')['76']).toBe(78);
    expect(endLines[53]).toContain(':avg_anim[BlackMask2,1,0]');
    expect(endLines[53]).toContain(':background[]');
    expect(endLines[51]).not.toContain(':avg_anim[');
    expect(endLines[77]).toContain(':avg_anim[BlackMask1,1,0]');

    // -10-1-1: CN is four lines shorter early on; M4A1 leaves at CN 26.
    const tenSource = readCn('-10-1-1.txt');
    const tenLines = injectCnEffectTags(tenSource, '-10-1-1.txt').split('\n');
    expect(getCnLineMap('-10-1-1.txt')['30']).toBe(26);
    expect(tenLines[25]).toContain(':avg_anim[BlackMask1,1,0]');
    expect(tenLines[25]).toContain('M4A1');
    expect(tenLines[29]).not.toContain(':avg_anim[');
    expect(tenLines[27]).toContain(':avg_anim[BlackMask2,1,0]');
    expect(tenLines[27]).toContain('/images/background/工厂背景avg.png');

    // -14-1-1: CN inserts lines later; PP90 [Bang bang!] moves from EN 106 to CN 108.
    const fourteenSource = readCn('-14-1-1.txt');
    const fourteenLines = injectCnEffectTags(fourteenSource, '-14-1-1.txt').split('\n');
    expect(getCnLineMap('-14-1-1.txt')['106']).toBe(108);
    expect(fourteenLines[107]).toContain(':avg_anim[Shake,1,0]');
    expect(fourteenLines[107]).toContain('PP90/0/|Vector/0/');
    expect(fourteenLines[105]).not.toContain(':avg_anim[');
    expect(getCnLineMap('-14-1-1.txt')['166']).toBe(172);
    expect(fourteenLines[171]).toContain(':avg_anim[BlackMask1,1,0]');
    expect(fourteenLines[175]).toContain(':avg_anim[BlackPoint2,1,0]');
  });

  it('covers every injected directive family including CGDelay and merged prefixes', () => {
    expect(CN_EFFECT_COUNTS.cueOccurrences).toBe(44031);
    expect(CN_EFFECT_COUNTS.mappedOccurrences).toBe(43779);
    expect(CN_EFFECT_COUNTS.unmappedOccurrences).toBe(252);
    expect(CN_EFFECT_COUNTS.byFamily.cg_delay).toEqual({ total: 2906, mapped: 2897, unmapped: 9 });
    expect(CN_EFFECT_COUNTS.byFamily['visual:white-in'].mapped).toBe(307);
    expect(CN_EFFECT_COUNTS.byFamily['visual:flicker'].mapped).toBe(126);
    expect(CN_EFFECT_COUNTS.byFamily['avg:BlackMask1'].mapped).toBe(10151);
    expect(CN_EFFECT_COUNTS.byFamily['avg:BlackMask2'].mapped).toBe(7506);
    expect(CN_EFFECT_COUNTS.byFamily.bg_move.mapped).toBe(116);
    expect(CN_EFFECT_COUNTS.byFamily.common_fx.mapped).toBe(307);
    expect(CN_EFFECT_COUNTS.byFamily.sfx_drop.mapped).toBe(572);
    expect(CN_EFFECT_COUNTS.byFamily['video:cutscene'].mapped).toBe(21);
    expect(CN_EFFECT_COUNTS.byFamily['video:transition'].mapped).toBe(7);
    expect(CN_EFFECT_COUNTS.byFamily['video:overlay'].mapped).toBe(16);
    expect(CN_EFFECT_COUNTS.byFamily['spark-start'].mapped).toBe(88);
    expect(CN_EFFECT_COUNTS.byFamily['spark-stop'].mapped).toBe(58);
    expect(CN_EFFECT_COUNTS.byFamily['eye-open'].mapped).toBe(207);
    expect(CN_EFFECT_COUNTS.byFamily['frame-start'].mapped).toBe(190);
    expect(CN_EFFECT_COUNTS.byFamily['frame-stop'].mapped).toBe(178);
    expect(CN_EFFECT_COUNTS.byFamily.tips).toEqual({ total: 8, mapped: 8, unmapped: 0 });
    expect(CN_EFFECT_COUNTS.byFamily['bin-slow-in']).toEqual({ total: 7, mapped: 7, unmapped: 0 });
    expect(CN_EFFECT_COUNTS.byFamily['box-gone-last']).toEqual({ total: 13455, mapped: 13377, unmapped: 78 });
    expect(CN_EFFECT_COUNTS.byFamily['narrator-mode']).toEqual({ total: 987, mapped: 979, unmapped: 8 });
    expect(CN_EFFECT_COUNTS.byFamily['hit-sea-cat']).toEqual({ total: 3, mapped: 3, unmapped: 0 });
    // BIN_SlowIn relocates onto the corresponding CN background lines.
    const slowInCn = injectCnEffectTags(readCn('-20-3-2end.txt'), '-20-3-2end.txt').split('\n');
    [414, 420, 424, 430, 434, 440, 466].forEach((line) => {
      expect(slowInCn[line - 1], `CN:${line}`).toContain('bin-slow-in');
      expect(slowInCn[line - 1]).toContain(':background[]');
    });
    expect(slowInCn[413]).toContain('frame-start');
    // CGDelay relocated onto CN lines of a shifted story.
    const delayLines = injectCnEffectTags(readCn('-24-1-2first.txt'), '-24-1-2first.txt').split('\n');
    expect(getCnEffectCuesAtLine('-24-1-2first.txt', 62)?.delay).toEqual(['0.8']);
    expect(delayLines[61]).toContain(':cg_delay[0.8]');
    // A CN-only script has no EN cue source and is returned untouched.
    const cnOnly = readCn('-19-1-2.txt');
    expect(injectCnEffectTags(cnOnly, '-19-1-2.txt')).toBe(cnOnly);
    expect(getCnEffectStory('-19-1-2.txt')).toBeUndefined();
  });

  it('reports unmapped reasons and never injects into the wrong extra CN line', () => {
    expect(CN_EFFECT_COUNTS.unmappedReasons['divergent-cn-counterpart']).toBe(242);
    expect(CN_EFFECT_COUNTS.unmappedReasons['no-corresponding-cn-line']).toBe(6);
    expect(CN_EFFECT_COUNTS.unmappedReasons['low-confidence-alignment']).toBe(3);
    expect(CN_EFFECT_COUNTS.unmappedReasons['no-cn-counterpart-story']).toBe(1);
    // -44-t2-2-ex CN keeps only the first battle hint; EN epilogue cues are not mapped.
    const story = CN_EFFECT_STORIES['-44-t2-2-ex.txt'];
    expect(story).toBeDefined();
    expect(story.lines['10']).toBeUndefined();
    expect(story.unmapped.length).toBeGreaterThan(0);
    expect(story.unmapped.every((cue) => cue.reason === 'divergent-cn-counterpart')).toBe(true);
    // A divergent counterpart is left untouched rather than misplacing cues.
    const divergent = readCn('-38-5-1end.txt');
    expect(injectCnEffectTags(divergent, '-38-5-1end.txt')).toBe(divergent);
  });
});
