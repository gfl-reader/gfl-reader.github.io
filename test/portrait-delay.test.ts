import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import cnDelayData from '../src/data/cn-portrait-delay-cues.json';
import delayData from '../src/data/portrait-delay-cues.json';
import {
  planPortraitDelayUpdate, parsePortraitDelay, portraitDelayMarker,
  portraitDelayWallDurationMs, reconcilePresentedFramedKeys,
} from '../src/story/portraitDelay';
import {
  applyPortraitDelayCues, applyPortraitDelayCuesCn, applySpriteScaleOverrides,
  applySpriteScaleOverridesCn, parseCompiledSpriteToken, parseSpriteEffects,
} from '../src/story/spriteTransforms';

interface DelayCue { line: number; rawLine?: number; delays: number[] }
interface DelayFile {
  counts: Record<string, number>;
  issues: string[];
  stories: Record<string, DelayCue[]>;
}
interface CnDelayFile {
  counts: Record<string, number | Record<string, number>>;
  unmapped: unknown[];
  stories: Record<string, (DelayCue & { source: string; enLine: number })[]>;
}

const en = delayData as unknown as DelayFile;
const cn = cnDelayData as unknown as CnDelayFile;

describe('native PicDelay cue data', () => {
  it('maps all five raw <Delay> portrait tags onto mirrored EN compiled lines', () => {
    expect(en.counts).toMatchObject({
      rawPrefixDelayTags: 5,
      rawBareOpeningTags: 2,
      rawEmptyOrInvalidClosedTags: 0,
      rawPositiveTags: 3,
      rawZeroOrNegativeTags: 0,
      rawValueHistogram: { 1: 2, 0.5: 1 },
      rawDelayLines: 5,
      rawDelayStories: 5,
      compiledDelayTokens: 5,
      compiledDelayLines: 5,
      compiledStories: 5,
      mappedLines: 5,
      mappedTokens: 5,
      mappedPositiveTokens: 3,
      mappedZeroTokens: 2,
    });
    expect(en.issues).toEqual([]);
    expect(en.stories).toEqual({
      '-43-2-4.txt': [{ line: 82, rawLine: 25, delays: [0.5] }],
      '-44-a2-5-1.txt': [{ line: 320, rawLine: 83, delays: [1] }],
      '-69-a-2.txt': [{ line: 46, rawLine: 11, delays: [0] }],
      'memoir/256_3.txt': [{ line: 152, rawLine: 48, delays: [0] }],
      'memoir/89_4.txt': [{ line: 12, rawLine: 2, delays: [1] }],
    });
  });

  it('relocates all five cues onto CN lines through structural alignment', () => {
    expect(cn.counts).toMatchObject({
      enCueOccurrences: 5,
      enCueTokens: 5,
      enCuePositiveTokens: 3,
      compiledTokens: 5,
      compiledLines: 5,
      compiledStories: 5,
      mappedStories: 5,
      mappedLines: 5,
      mappedTokens: 5,
      mappedPositiveTokens: 3,
      immediateCueTokens: 2,
      unmappedOccurrences: 0,
    });
    expect(cn.unmapped).toEqual([]);
    Object.entries(en.stories).forEach(([story, cues]) => {
      const mapped = cn.stories[story];
      expect(mapped, story).toHaveLength(cues.length);
      mapped.forEach((cue, index) => {
        expect(cue.line).toBe(cues[index].line);
        expect(cue.delays).toEqual(cues[index].delays);
        expect(cue.source).toBe('en-aligned');
      });
    });
  });
});

describe('PicDelay token parsing and timing', () => {
  it('keeps bare delay as a zero-delay effect and pairs positive seconds markers', () => {
    const bare = parseSpriteEffects('position,delay');
    expect(bare.names).toEqual(['position', 'delay']);
    expect(parsePortraitDelay(bare.names)).toEqual({ delaySeconds: 0, nativeDelayMs: 0 });

    const positive = parseSpriteEffects('position,delay=0.5');
    expect(positive.names).toEqual(['position', 'delay', portraitDelayMarker(0.5)]);
    expect(parsePortraitDelay(positive.names)).toEqual({ delaySeconds: 0.5, nativeDelayMs: 500 });

    expect(parseSpriteEffects('delay=1')).toEqual({
      names: ['delay', 'delay-seconds-1'],
    });
    expect(parsePortraitDelay(parseSpriteEffects('delay=1').names)).toEqual({
      delaySeconds: 1, nativeDelayMs: 1000,
    });
  });

  it('rejects zero, negative and non-numeric values and unscoped markers', () => {
    expect(parseSpriteEffects('delay=0').names).toEqual(['delay']);
    expect(parseSpriteEffects('delay=-1').names).toEqual(['delay']);
    expect(parseSpriteEffects('delay=nope').names).toEqual(['delay']);
    expect(parseSpriteEffects('delay=Infinity').names).toEqual(['delay']);
    expect(parseSpriteEffects('delay-seconds-2').names).toEqual(['delay-seconds-2']);
    expect(parsePortraitDelay(['delay-seconds-2', 'delay'])).toEqual({
      delaySeconds: 0, nativeDelayMs: 0,
    });
    expect(parsePortraitDelay(['delay', 'delay-seconds-2'])).toEqual({
      delaySeconds: 2, nativeDelayMs: 2000,
    });
    expect(parsePortraitDelay(['position', 'shake'])).toBeNull();
    expect(parsePortraitDelay(undefined)).toBeNull();
  });

  it('scales the wall-clock hold by animationSpeed and skips it when motion is disabled', () => {
    expect(portraitDelayWallDurationMs(500)).toBe(500);
    expect(portraitDelayWallDurationMs(500, { animationSpeed: 200 })).toBe(250);
    expect(portraitDelayWallDurationMs(500, { animationSpeed: 50 })).toBe(1000);
    expect(portraitDelayWallDurationMs(500, { reduceMotion: true })).toBe(0);
    expect(portraitDelayWallDurationMs(500, { animatePortraits: false })).toBe(0);
    expect(portraitDelayWallDurationMs(500, { animationSpeed: 0 })).toBe(0);
    expect(portraitDelayWallDurationMs(500, { animationSpeed: Number.NaN })).toBe(0);
    expect(portraitDelayWallDurationMs(0)).toBe(0);
    expect(portraitDelayWallDurationMs(-100)).toBe(0);
    expect(portraitDelayWallDurationMs(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

interface FakeSprite { id?: string; effects?: string[]; variant?: string }
const sprite = (id: string, effects?: string[], variant = id): FakeSprite => ({
  id, variant, ...(effects ? { effects } : {}),
});

describe('PicDelay staging plan', () => {
  it('holds an existing portrait on its old sprite and applies the update atomically', () => {
    const old = sprite('ART556/0', ['position']);
    const incoming = sprite('ART556/0', ['position', 'delay', 'delay-seconds-0.5']);
    const plan = planPortraitDelayUpdate([old], [incoming]);
    expect(plan.shown).toEqual([old]);
    expect(plan.shown[0]).toBe(old);
    expect(plan.pending).toEqual([{
      key: 'ART556', index: 0, from: old, to: incoming, delayMs: 500,
    }]);
  });

  it('ignores Delay for a newly entering portrait (native Instantiate path)', () => {
    const incoming = sprite('IDW/0', ['delay', 'delay-seconds-1']);
    const plan = planPortraitDelayUpdate([], [incoming]);
    expect(plan.shown).toEqual([incoming]);
    expect(plan.shown[0]).toBe(incoming);
    expect(plan.pending).toEqual([]);
  });

  it('treats bare zero delay, disabled motion and reduced speed as immediate', () => {
    const old = sprite('NPC-DemonLaplace/0', ['position']);
    const bare = sprite('NPC-DemonLaplace/0', ['position', 'delay']);
    expect(planPortraitDelayUpdate([old], [bare]).shown).toEqual([bare]);
    expect(planPortraitDelayUpdate([old], [bare]).pending).toEqual([]);

    const artOld = sprite('ART556/0', ['position']);
    const delayed = sprite('ART556/0', ['position', 'delay', 'delay-seconds-0.5']);
    expect(planPortraitDelayUpdate([artOld], [delayed]).pending).toHaveLength(1);
    [
      { reduceMotion: true }, { animatePortraits: false }, { animationSpeed: 0 },
    ].forEach((options) => {
      const plan = planPortraitDelayUpdate([artOld], [delayed], options);
      expect(plan.shown).toEqual([delayed]);
      expect(plan.pending).toEqual([]);
    });
    const slow = planPortraitDelayUpdate([artOld], [delayed], { animationSpeed: 200 });
    expect(slow.pending[0]?.delayMs).toBe(250);
  });

  it('stages a multi-portrait line: removes leavers, updates new/plain immediately, holds only delayed existing', () => {
    const artOld = sprite('ART556/0', ['position']);
    const p7 = sprite('P7/0');
    const incoming = [
      sprite('ART556/0', ['position', 'delay', 'delay-seconds-0.5']),
      sprite('AK12/18', ['position', 'delay', 'delay-seconds-1']),
      sprite('Falcon/0', ['delay', 'delay-seconds-0.25']),
      sprite('UMP45/0', ['position']),
    ];
    const plan = planPortraitDelayUpdate([p7, artOld], incoming);
    expect(plan.shown.map((s) => s.id)).toEqual(['ART556/0', 'AK12/18', 'Falcon/0', 'UMP45/0']);
    expect(plan.shown[0]).toBe(artOld);
    expect(plan.shown[1]).toBe(incoming[1]);
    expect(plan.shown[2]).toBe(incoming[2]);
    expect(plan.shown[3]).toBe(incoming[3]);
    expect(plan.pending.map((entry) => [entry.key, entry.index, entry.from.id, entry.to])).toEqual([
      ['ART556', 0, 'ART556/0', incoming[0]],
    ]);
  });
});

describe('spriteTransforms PicDelay integration', () => {
  const expected = [
    ['-43-2-4.txt', 82, 'ART556/0/position=0:40,delay=0.5'],
    ['-44-a2-5-1.txt', 320, 'AK12/18/position=0:60,delay=1'],
    ['-69-a-2.txt', 46, 'NPC-DemonLaplace/0/position=0:250,delay'],
    ['memoir/256_3.txt', 152, 'Falcon/0/delay'],
    ['memoir/89_4.txt', 12, 'IDW/0/delay=1'],
  ] as const;

  it('reattaches raw seconds to EN compiled delay tokens without touching bare tags', () => {
    expected.forEach(([story, line, token]) => {
      const source = fs.readFileSync(`public/stories/${story}`, 'utf8');
      const result = applySpriteScaleOverrides(source, story);
      const resultLines = result.split('\n');
      const sourceLines = source.split('\n');
      expect(resultLines).toHaveLength(sourceLines.length);
      expect(resultLines[line - 1]).toContain(`:sprites[${token}]`);
      const raw = /:sprites\[([^\]]*)\]/.exec(resultLines[line - 1])![1];
      const parsedToken = parseCompiledSpriteToken(raw);
      const effects = parseSpriteEffects(parsedToken.effectsRaw);
      expect(effects.names).toContain('delay');
      const effect = parsePortraitDelay(effects.names);
      expect(effect).not.toBeNull();
      const positive = token.includes('delay=');
      expect(effect!.delaySeconds).toBe(positive ? Number(token.split('delay=')[1]) : 0);
    });
  });

  it('reattaches the aligned seconds to CN compiled delay tokens', () => {
    expected.forEach(([story, line, token]) => {
      const source = fs.readFileSync(`public/stories-cn/${story}`, 'utf8');
      const result = applySpriteScaleOverridesCn(source, story);
      const resultLines = result.split('\n');
      expect(resultLines).toHaveLength(source.split('\n').length);
      expect(resultLines[line - 1]).toContain(`:sprites[${token}]`);
      const raw = /:sprites\[([^\]]*)\]/.exec(resultLines[line - 1])![1];
      const parsedToken = parseCompiledSpriteToken(raw);
      const effects = parseSpriteEffects(parsedToken.effectsRaw);
      const effect = parsePortraitDelay(effects.names);
      const positive = token.includes('delay=');
      expect(effect, story).not.toBeNull();
      expect(effect!.delaySeconds, story).toBe(positive ? Number(token.split('delay=')[1]) : 0);
    });
  });

  it('keeps unmapped stories and lines untouched and is idempotent on re-application', () => {
    const unknown = ':sprites[X/0/delay] <p>X.</p>';
    expect(applyPortraitDelayCues(unknown, 'not-a-story.txt')).toBe(unknown);
    expect(applyPortraitDelayCuesCn(unknown, 'not-a-story.txt')).toBe(unknown);
    const filler = '\n'.repeat(81);
    const source = `${filler}:sprites[X/0/delay|Y/0/position,delay] <p>X.</p>`;
    expect(applyPortraitDelayCues(source, '-43-2-4.txt').split('\n')[81]).toBe(
      ':sprites[X/0/delay=0.5|Y/0/position,delay] <p>X.</p>',
    );
    // Re-running the whole transform on an already-enriched line must not
    // duplicate or drop numeric values (the EN pipeline runs once per load).
    const once = applySpriteScaleOverrides(fs.readFileSync('public/stories/-43-2-4.txt', 'utf8'), '-43-2-4.txt');
    expect(once).toContain(':sprites[ART556/0/position=0:40,delay=0.5]');
    expect(applyPortraitDelayCues(once, '-43-2-4.txt')).toBe(once);
  });

  it('keeps duplicate character prefixes distinct while planning PicDelay holds', () => {
    const before = [{ id: 'RO635/5' }, { id: 'RO635/6' }];
    const incoming = [
      { id: 'RO635/4', effects: ['delay', portraitDelayMarker(0.5)] },
      { id: 'RO635/6' },
    ];
    const plan = planPortraitDelayUpdate(before, incoming, {
      animatePortraits: true, animationSpeed: 100,
    });
    expect(plan.pending).toHaveLength(1);
    expect(plan.pending[0].key).toBe('RO635#0');
    expect(plan.shown.map((item) => item.id)).toEqual(['RO635/5', 'RO635/6']);
  });

  it('holds framing state on PicDelay-pending slots only', () => {
    const reconciled = reconcilePresentedFramedKeys(
      new Set(['A', 'B']),
      new Set(['A']),
      ['A'],
    );
    expect([...reconciled].sort()).toEqual(['A', 'B']);
    const heldOff = reconcilePresentedFramedKeys(
      new Set(['B']),
      new Set(['A']),
      ['A'],
    );
    // The held slot keeps its old framing until PicDelay commits.
    expect([...heldOff].sort()).toEqual(['A', 'B']);
  });
});
