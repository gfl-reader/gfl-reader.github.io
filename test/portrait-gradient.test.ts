import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'vitest';

import {
  finalPortraitGradientBrightness,
  parsePortraitGradient,
  portraitGradientBrightnessAt,
  portraitGradientDurationMarker,
  portraitGradientWallDurationMs,
  samplePortraitGradient,
} from '../src/story/portraitGradient';
import {
  applyPortraitGradientDurations, applyPortraitGradientDurationsCn,
  applySpriteScaleOverrides, applySpriteScaleOverridesCn, parseSpriteEffects,
} from '../src/story/spriteTransforms';
import { focusOverrideForSprites } from '../src/story/spritePresentation';

interface GradientCue {
  line: number;
  rawLine?: number;
  kind: 'show' | 'hide';
  value: number;
  source?: string;
  enLine?: number;
}

interface GradientData {
  schemaVersion: number;
  counts: Record<string, number>;
  stories: Record<string, GradientCue[]>;
}

const ROOT = process.cwd();
const STORIES = path.join(ROOT, 'public/stories');
const CN_STORIES = path.join(ROOT, 'public/stories-cn');
const gradientData = JSON.parse(
  readFileSync(path.join(ROOT, 'src/data/portrait-gradient-cues.json'), 'utf8'),
) as GradientData;
const cnGradientData = JSON.parse(
  readFileSync(path.join(ROOT, 'src/data/cn-portrait-gradient-cues.json'), 'utf8'),
) as GradientData;

function walkStories(dir: string, base = dir, out: string[] = []): string[] {
  readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkStories(full, base, out);
    } else if (entry.name.endsWith('.txt')) {
      out.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  });
  return out;
}

function readStory(story: string): string {
  return readFileSync(path.join(STORIES, story), 'utf8').replace(/\r\n/g, '\n');
}

function readCnStory(story: string): string {
  return readFileSync(path.join(CN_STORIES, story), 'utf8').replace(/\r\n/g, '\n');
}

interface GradientToken {
  name: 'gradientshow' | 'gradienthide';
  valueText: string | null;
}

function gradientTokensInLine(line: string): GradientToken[] {
  const match = /:sprites\[([^\]]*)\]/.exec(line);
  if (!match) return [];
  const tokens: GradientToken[] = [];
  match[1].split('|').forEach((token) => {
    const parts = token.split('/');
    if (parts.length < 3) return;
    parts[2].split(',').filter(Boolean).forEach((effect) => {
      const [name, ...rest] = effect.split('=');
      if (name === 'gradientshow' || name === 'gradienthide') {
        tokens.push({ name, valueText: rest.length > 0 ? rest.join('=') : null });
      }
    });
  });
  return tokens;
}

describe('native portrait gradient cue inventory', () => {
  test('every compiled EN gradient token has one raw-recovered duration', () => {
    const actual: Record<string, { line: number; name: string }[]> = {};
    const files = walkStories(STORIES).sort();
    let tokenCount = 0;
    files.forEach((story) => {
      readStory(story).split('\n').forEach((line, index) => {
        gradientTokensInLine(line).forEach((token) => {
          tokenCount += 1;
          (actual[story] ??= []).push({ line: index + 1, name: token.name });
        });
      });
    });
    assert.equal(tokenCount, 124);
    assert.equal(tokenCount, gradientData.counts.compiledTokens);
    assert.equal(gradientData.counts.compiledLines, 124);
    assert.equal(gradientData.counts.stories, 74);
    assert.equal(gradientData.counts.rawAttachedOccurrences, 99);
    assert.equal(gradientData.counts.mappedRawOccurrences, 98);
    assert.equal(gradientData.counts.mappedCompiledTokens, 124);
    assert.equal(gradientData.counts.rawEffectSegmentIgnored, 3);
    assert.equal(gradientData.schemaVersion, 1);

    const expected = Object.fromEntries(
      Object.entries(gradientData.stories).map(([story, cues]) => [
        story,
        cues.map((cue) => ({
          line: cue.line,
          name: cue.kind === 'show' ? 'gradientshow' : 'gradienthide',
        })),
      ]),
    );
    assert.deepEqual(actual, expected);
  });

  test('measured duration values are the native TweenColor seconds from raw N', () => {
    const distribution: Record<string, number> = {};
    Object.values(gradientData.stories).forEach((cues) => cues.forEach((cue) => {
      const key = `${cue.kind}:${cue.value}`;
      distribution[key] = (distribution[key] ?? 0) + 1;
    }));
    assert.deepEqual(distribution, {
      'show:1': 15,
      'show:1.5': 5,
      'show:2': 83,
      'show:2.5': 1,
      'show:3': 13,
      'hide:1': 1,
      'hide:2': 4,
      'hide:3': 1,
      'hide:4': 1,
    });
  });

  test('Romy gradient show and Angelia gradient hide recover the raw values', () => {
    assert.deepEqual(gradientData.stories['-48-4-9.txt'], [
      {
        line: 36, rawLine: 10, kind: 'show', value: 3,
      },
      {
        line: 38, rawLine: 10, kind: 'show', value: 3,
      },
    ]);
    assert.deepEqual(gradientData.stories['-48-5-5.txt'], [
      {
        line: 52, rawLine: 14, kind: 'hide', value: 4,
      },
    ]);
    // Three raw lines each introduce one character with a one-second reveal.
    assert.deepEqual(gradientData.stories['-51-2-7.txt'].map((cue) => [cue.line, cue.kind, cue.value]), [
      [28, 'show', 1], [30, 'show', 1], [32, 'show', 1],
    ]);
    // One raw line expands to two compiled lines; both inherit N.
    assert.deepEqual(gradientData.stories['-68-a-12.txt'].map((cue) => [cue.line, cue.kind, cue.value]), [
      [24, 'show', 2], [306, 'hide', 2], [308, 'hide', 2],
    ]);
    // A show immediately followed by a hide on the same expression.
    assert.deepEqual(gradientData.stories['-57-y3-2.txt'].map((cue) => [cue.line, cue.kind, cue.value]), [
      [30, 'show', 1], [32, 'hide', 1],
    ]);
    // Misaligned transpiler captures still recover their raw value.
    assert.deepEqual(gradientData.stories['-72-a-20.txt'], [
      {
        line: 674, rawLine: 205, kind: 'show', value: 2,
      },
    ]);
    assert.deepEqual(gradientData.stories['memoir/267_1.txt'], [
      {
        line: 632, rawLine: 189, kind: 'show', value: 2,
      },
    ]);
    assert.deepEqual(gradientData.stories['memoir/125_2.txt'], [
      {
        line: 168, rawLine: 49, kind: 'hide', value: 3,
      },
      {
        line: 176, rawLine: 51, kind: 'show', value: 3,
      },
      {
        line: 178, rawLine: 51, kind: 'show', value: 3,
      },
    ]);
  });

  test('source transform injects every mapped duration exactly once and idempotently', () => {
    Object.entries(gradientData.stories).forEach(([story, cues]) => {
      const source = readStory(story);
      const once = applySpriteScaleOverrides(source, story);
      const twice = applySpriteScaleOverrides(once, story);
      assert.equal(twice, once, `${story} transform must be idempotent`);
      // Gradient-only pass proves no unrelated line is touched; scale and
      // position overrides are covered by sprite-transforms/cn tests.
      const gradientOnly = applyPortraitGradientDurations(source, story);
      assert.equal(applyPortraitGradientDurations(gradientOnly, story), gradientOnly);
      const sourceLines = source.split('\n');
      const lines = gradientOnly.split('\n');
      assert.equal(lines.length, sourceLines.length, `${story} line count`);
      const byLine = new Map(cues.map((cue) => [cue.line, cue]));
      lines.forEach((line, index) => {
        const physical = index + 1;
        const original = sourceLines[index];
        if (!byLine.has(physical)) {
          assert.equal(line, original, `${story}:${physical} unrelated line changed`);
          return;
        }
        const cue = byLine.get(physical)!;
        const tokens = gradientTokensInLine(line);
        assert.equal(tokens.length, 1, `${story}:${physical} one gradient token`);
        const expectedName = cue.kind === 'show' ? 'gradientshow' : 'gradienthide';
        assert.equal(tokens[0].name, expectedName);
        assert.equal(Number(tokens[0].valueText), cue.value);
        // Only the gradient effect inside :sprites may differ from the mirror.
        assert.equal(
          line.replace(/gradientshow=\d+(?:\.\d+)?|gradienthide=\d+(?:\.\d+)?/g, (m) => m.split('=')[0]),
          original,
          `${story}:${physical} only the gradient duration may be attached`,
        );
      });
    });
  });

  test('every compiled gradient line parses to the native tween length', () => {
    Object.entries(gradientData.stories).forEach(([story, cues]) => {
      const lines = applySpriteScaleOverrides(readStory(story), story).split('\n');
      cues.forEach((cue) => {
        const line = lines[cue.line - 1];
        const token = /:sprites\[([^\]]*)\]/.exec(line)![1].split('|')
          .find((item) => gradientTokensInLine(`:sprites[${item}]`).length > 0)!;
        const parts = token.split('/');
        const parsed = parseSpriteEffects(parts[2]);
        assert.ok(parsed.names.includes(cue.kind === 'show' ? 'gradientshow' : 'gradienthide'));
        assert.ok(parsed.names.includes(portraitGradientDurationMarker(cue.value)));
        const effect = parsePortraitGradient(parsed.names);
        assert.deepEqual(effect, {
          kind: cue.kind,
          durationSeconds: cue.value,
          nativeDurationMs: cue.value * 1000,
        });
        assert.equal(focusOverrideForSprites([{ effects: parsed.names }]), null);
      });
    });
  });
});

describe('CN portrait gradient relocation', () => {
  test('every compiled CN gradient token is covered by relocated or raw durations', () => {
    const actual: Record<string, { line: number; name: string }[]> = {};
    let tokenCount = 0;
    walkStories(CN_STORIES).sort().forEach((story) => {
      readCnStory(story).split('\n').forEach((line, index) => {
        gradientTokensInLine(line).forEach((token) => {
          tokenCount += 1;
          (actual[story] ??= []).push({ line: index + 1, name: token.name });
        });
      });
    });
    assert.equal(tokenCount, 125);
    assert.deepEqual(cnGradientData.counts, {
      enCueOccurrences: 124,
      mappedAligned: 123,
      divergentSameLineFallback: 1,
      rawOrphanCounterpart: 1,
      compiledTokens: 125,
      compiledStories: 75,
      mappedStories: 75,
      mappedTokens: 125,
      unmappedCues: 0,
    });
    const expected = Object.fromEntries(
      Object.entries(cnGradientData.stories).map(([story, cues]) => [
        story,
        cues.map((cue) => ({
          line: cue.line,
          name: cue.kind === 'show' ? 'gradientshow' : 'gradienthide',
        })),
      ]),
    );
    assert.deepEqual(actual, expected);
  });

  test('CN transform injects every relocated duration, preserves other lines, and is idempotent', () => {
    Object.entries(cnGradientData.stories).forEach(([story, cues]) => {
      const source = readCnStory(story);
      const gradientOnly = applyPortraitGradientDurationsCn(source, story);
      assert.equal(applyPortraitGradientDurationsCn(gradientOnly, story), gradientOnly);
      const full = applySpriteScaleOverridesCn(source, story);
      assert.equal(applySpriteScaleOverridesCn(full, story), full);
      const sourceLines = source.split('\n');
      const lines = gradientOnly.split('\n');
      assert.equal(lines.length, sourceLines.length, `${story} line count`);
      const byLine = new Map(cues.map((cue) => [cue.line, cue]));
      lines.forEach((line, index) => {
        const physical = index + 1;
        const original = sourceLines[index];
        if (!byLine.has(physical)) {
          assert.equal(line, original, `${story}:${physical} unrelated line changed`);
          return;
        }
        const cue = byLine.get(physical)!;
        const tokens = gradientTokensInLine(line);
        assert.equal(tokens.length, 1, `${story}:${physical} one gradient token`);
        const expectedName = cue.kind === 'show' ? 'gradientshow' : 'gradienthide';
        assert.equal(tokens[0].name, expectedName);
        assert.equal(Number(tokens[0].valueText), cue.value);
        const parts = /:sprites\[([^\]]*)\]/.exec(line)![1]
          .split('|').find((token) => gradientTokensInLine(`:sprites[${token}]`).length > 0)!
          .split('/');
        const parsed = parseSpriteEffects(parts[2]);
        const effect = parsePortraitGradient(parsed.names);
        assert.deepEqual(effect, {
          kind: cue.kind,
          durationSeconds: cue.value,
          nativeDurationMs: cue.value * 1000,
        });
      });
      // The full transform may also apply CN scale/position overrides; every
      // gradient line must still carry the same numeric tween duration.
      cues.forEach((cue) => {
        assert.ok(full.split('\n')[cue.line - 1].includes(`${cue.kind === 'show' ? 'gradientshow' : 'gradienthide'}=${cue.value}`));
      });
    });
  });

  test('CN examples cover aligned, divergent-line, and raw-orphan paths', () => {
    assert.deepEqual(
      cnGradientData.stories['-48-4-9.txt'].map((cue) => [cue.line, cue.kind, cue.value]),
      [[36, 'show', 3], [38, 'show', 3]],
    );
    assert.deepEqual(
      cnGradientData.stories['-48-5-5.txt'].map((cue) => [cue.line, cue.kind, cue.value]),
      [[52, 'hide', 4]],
    );
    assert.deepEqual(cnGradientData.stories['-69-a-4.txt'], [{
      line: 242, kind: 'show', value: 2, source: 'divergent-same-line-exact-portrait', enLine: 242,
    }]);
    assert.deepEqual(cnGradientData.stories['66_3.txt'], [{
      line: 56, kind: 'show', value: 2, source: 'raw-orphan-cn-counterpart', enLine: 14,
    }]);
    // The CN-only orphan path is also still the raw duration for the memoir copy.
    assert.deepEqual(
      cnGradientData.stories['memoir/66_3.txt'].map((cue) => [cue.line, cue.kind, cue.value]),
      [[56, 'show', 2]],
    );
  });
});

describe('portrait gradient decoding and timing', () => {
  test('numeric gradient values survive parseSpriteEffects as duration markers', () => {
    assert.deepEqual(parseSpriteEffects('gradientshow=3'), {
      names: ['gradientshow', 'gradient-duration-3'],
    });
    assert.deepEqual(parseSpriteEffects('position,gradientshow=1.5'), {
      names: ['position', 'gradientshow', 'gradient-duration-1.5'],
    });
    assert.deepEqual(parseSpriteEffects('gradienthide=4'), {
      names: ['gradienthide', 'gradient-duration-4'],
    });
    assert.deepEqual(parseSpriteEffects('position=0:250,scale=0.9,gradientshow=2.5'), {
      names: ['position', 'scale', 'gradientshow', 'gradient-duration-2.5'],
      scale: 0.9,
      position: [0, 250],
    });
    // Missing/invalid values leave the plain class but no tween.
    assert.deepEqual(parseSpriteEffects('gradientshow=0'), { names: ['gradientshow'] });
    assert.deepEqual(parseSpriteEffects('gradientshow=abc'), { names: ['gradientshow'] });
    assert.deepEqual(parseSpriteEffects('gradientshow'), { names: ['gradientshow'] });
  });

  test('parses show/hide duration and follows native show precedence', () => {
    assert.deepEqual(parsePortraitGradient(['gradientshow', 'gradient-duration-2.5']), {
      kind: 'show', durationSeconds: 2.5, nativeDurationMs: 2500,
    });
    assert.deepEqual(parsePortraitGradient(['gradienthide', 'gradient-duration-4']), {
      kind: 'hide', durationSeconds: 4, nativeDurationMs: 4000,
    });
    // Native UpdatePic tests type 38 (show) before type 39 (hide).
    assert.equal(parsePortraitGradient(['gradienthide', 'gradient-duration-4', 'gradientshow', 'gradient-duration-1'])?.kind, 'show');
    assert.deepEqual(
      parsePortraitGradient(['gradientshow', 'gradient-duration-1', 'gradienthide', 'gradient-duration-4']),
      { kind: 'show', durationSeconds: 1, nativeDurationMs: 1000 },
    );
    assert.deepEqual(
      parsePortraitGradient(['gradienthide', 'gradient-duration-4', 'gradientshow', 'gradient-duration-1']),
      { kind: 'show', durationSeconds: 1, nativeDurationMs: 1000 },
    );
    assert.equal(parsePortraitGradient(['gradientshow']), null);
    assert.equal(parsePortraitGradient(['gradient-duration-3']), null);
    assert.equal(parsePortraitGradient(['眨眼', 'gradient-duration-0']), null);
    assert.equal(parsePortraitGradient(undefined), null);
  });

  test('show is black->white Ease.InCubic; hide is white->black Ease.InQuint', () => {
    assert.equal(portraitGradientBrightnessAt('show', 0), 0);
    assert.equal(portraitGradientBrightnessAt('show', 0.5), 0.125);
    assert.ok(Math.abs(portraitGradientBrightnessAt('show', 0.8) - 0.512) < 1e-12);
    assert.equal(portraitGradientBrightnessAt('show', 1), 1);
    // Hide starts at white and stays near it until late in the tween.
    assert.equal(portraitGradientBrightnessAt('hide', 0), 1);
    assert.ok(Math.abs(portraitGradientBrightnessAt('hide', 0.5) - (1 - 0.5 ** 5)) < 1e-12);
    assert.ok(Math.abs(portraitGradientBrightnessAt('hide', 0.8) - (1 - 0.8 ** 5)) < 1e-12);
    assert.equal(portraitGradientBrightnessAt('hide', 1), 0);
    assert.equal(finalPortraitGradientBrightness('show'), 1);
    assert.equal(finalPortraitGradientBrightness('hide'), 0);
    // Out-of-range progress clamps to the endpoints.
    assert.equal(portraitGradientBrightnessAt('show', -1), 0);
    assert.equal(portraitGradientBrightnessAt('show', 2), 1);
    assert.equal(portraitGradientBrightnessAt('hide', -1), 1);
    assert.equal(portraitGradientBrightnessAt('hide', 2), 0);
  });

  test('sampling uses the raw N seconds and holds the final colour', () => {
    const show = { kind: 'show' as const };
    assert.equal(samplePortraitGradient(show, -50, 3000), 0);
    assert.equal(samplePortraitGradient(show, 0, 3000), 0);
    assert.equal(samplePortraitGradient(show, 1500, 3000), 0.125);
    assert.equal(samplePortraitGradient(show, 3000, 3000), 1);
    assert.equal(samplePortraitGradient(show, 9999, 3000), 1);
    // A 1.5 s reveal is 12.5% bright after 0.75 s, not after 1 s.
    assert.equal(samplePortraitGradient(show, 750, 1500), 0.125);
    const hide = { kind: 'hide' as const };
    assert.equal(samplePortraitGradient(hide, 0, 4000), 1);
    assert.ok(Math.abs(samplePortraitGradient(hide, 2000, 4000) - (1 - 0.5 ** 5)) < 1e-12);
    assert.equal(samplePortraitGradient(hide, 4000, 4000), 0);
    assert.equal(samplePortraitGradient(hide, 9999, 4000), 0);
  });

  test('reader preferences scale time or snap to the final colour', () => {
    assert.equal(portraitGradientWallDurationMs(3000), 3000);
    assert.equal(portraitGradientWallDurationMs(3000, { animationSpeed: 200 }), 1500);
    assert.equal(portraitGradientWallDurationMs(3000, { animationSpeed: 50 }), 6000);
    assert.equal(portraitGradientWallDurationMs(4000, { animationSpeed: 100 }), 4000);
    assert.equal(portraitGradientWallDurationMs(3000, { animatePortraits: false }), 0);
    assert.equal(portraitGradientWallDurationMs(3000, { reduceMotion: true }), 0);
    assert.equal(portraitGradientWallDurationMs(3000, { animationSpeed: 0 }), 0);
    // Zero wall duration samples as the completed tween.
    assert.equal(samplePortraitGradient({ kind: 'show' }, 0, 0), 1);
    assert.equal(samplePortraitGradient({ kind: 'hide' }, 0, 0), 0);
  });

  test('unrelated sprite effects and stories are untouched by the injector', () => {
    assert.equal(
      applySpriteScaleOverrides(':sprites[CBJMS/4/眨眼] <p>...</p>', 'skin/3503.txt'),
      ':sprites[CBJMS/4/眨眼] <p>...</p>',
    );
    assert.equal(
      applySpriteScaleOverrides(':sprites[MP40/1/gradientshow] <p>x</p>', 'not-a-story.txt'),
      ':sprites[MP40/1/gradientshow] <p>x</p>',
    );
  });
});
