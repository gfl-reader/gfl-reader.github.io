import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import {
  CG_DELAY_COUNTS,
  CG_DELAY_CUES,
  CG_DELAY_CUES_BY_STORY,
  CG_DELAY_EFFECT_TYPE,
  CG_DELAY_GATE_MULTIPLIER,
  CG_DELAY_IGNORED,
  CG_DELAY_PHASE,
  CG_DELAY_TAG,
  CG_DELAY_TAG_META,
  CgDelayGate,
  cgDelayGateMsForDelays,
  cgDelayGateMsFromDirective,
  cgDelayGateSecondsForDelay,
  cgDelayGateSecondsForDelays,
  getCgDelayCues,
  getCgDelayCuesAtLine,
  parseCgDelayDirective,
  parseCgDelayEffect,
} from '../src/story/cgDelayCues';

const tellerSource = readFileSync(
  new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
  'utf8',
);
const simulatorSource = readFileSync(
  new URL('../src/components/simulator/StorySimulator.vue', import.meta.url),
  'utf8',
);
const nextLineSource = tellerSource.slice(
  tellerSource.indexOf('async function nextLine'),
  tellerSource.indexOf('function peekNextNarrator'),
);
const advanceAfterHideSource = tellerSource.slice(
  tellerSource.indexOf('function advanceAfterDialogHide'),
  tellerSource.indexOf('function requestNextLine'),
);
const requestNextLineSource = tellerSource.slice(
  tellerSource.indexOf('function requestNextLine'),
  tellerSource.indexOf('async function getGlobalStory'),
);

function withoutSpeakerSpritePrefix(line: string): string {
  return line.replace(/^:speaker_sprite\[[^\]]*\]\s?/, '');
}
const storyLines = new Map<string, string[]>();
const linesOf = (story: string) => {
  let lines = storyLines.get(story);
  if (!lines) {
    lines = readFileSync(resolve(process.cwd(), 'public/stories', story), 'utf8').split('\n');
    storyLines.set(story, lines);
  }
  return lines;
};

const storyCue = (story: string, rawLine: number) => getCgDelayCues(story)
  .filter((cue) => cue.rawLine === rawLine);

describe('native <CGDelay> inventory and mapping', () => {
  it('pins raw corpus coverage and leaves unmapped only where no EN mirror exists', () => {
    expect(CG_DELAY_COUNTS).toEqual({
      rawStories: 308,
      rawOpenings: 2938,
      nativeAppliedOccurrences: 2935,
      mappedOccurrences: 2917,
      unmappedOccurrences: 18,
      ignoredMalformed: 2,
      ignoredOutsideEffect: 1,
      ignoredInvalid: 0,
      mappedStories: 293,
      unmappedStories: 16,
      multiOccurrenceRawLines: 4,
      directiveTargets: 2913,
    });
    expect(CG_DELAY_CUES).toHaveLength(2917);
    expect(Object.keys(CG_DELAY_CUES_BY_STORY)).toHaveLength(293);
    expect(CG_DELAY_IGNORED.map((item) => [item.story, item.rawLine, item.count])).toEqual([
      ['-70-a-2.txt', 100, 1],
      ['-74-a-24.txt', 14, 1],
      ['-77-a-14.txt', 100, 1],
    ]);
    expect(CG_DELAY_IGNORED.map((item) => item.reason)).toEqual([
      expect.stringContaining('without a complete closing'),
      expect.stringContaining('not in native effect segment'),
      expect.stringContaining('without a complete closing'),
    ]);
    [
      '-24-12-2.txt', '-24-15-2.txt', '-24-4-2first.txt', '-57-ext-7-81.txt',
      '-58-bmp-guide.txt', '-75-ext-01.txt', '-76-ext-01.txt',
    ].forEach((story) => {
      expect(getCgDelayCues(`public/stories/${story}`), story).toEqual([]);
    });
    expect(storyCue('-79-1-0.txt', 1)).toEqual([
      expect.objectContaining({
        firstCompiledLine: 6, line: 8, delaySeconds: 15, occurrence: 1, gateSeconds: 30,
      }),
    ]);
    // -78-1-0 was missing from the older mapping artifacts but is mirrored and mapped here.
    expect(storyCue('-78-1-0.txt', 1)).toEqual([
      expect.objectContaining({
        firstCompiledLine: 6, line: 8, delaySeconds: 15, occurrence: 1, gateSeconds: 30,
      }),
    ]);
  });

  it('records native type/list/phase metadata and raw value distribution', () => {
    expect(CG_DELAY_EFFECT_TYPE).toBe(31);
    expect(CG_DELAY_TAG).toBe('<CGDelay>');
    expect(CG_DELAY_PHASE).toBe('dialogueBoxDisappear');
    expect(CG_DELAY_GATE_MULTIPLIER).toBe(2);
    expect(CG_DELAY_TAG_META).toEqual({
      nativeType: 31,
      typeId: 1,
      list: 1,
      phase: 'dialogueBoxDisappear',
      isDelayOrSpeed: true,
      gateMultiplier: 2,
      stackable: true,
    });
    const file = JSON.parse(readFileSync(resolve(process.cwd(), 'src/data/global-avg-cgdelay-cues.json'), 'utf8')) as {
      schemaVersion: number;
      paramForms: Record<string, number>;
      valueDistribution: Record<string, number>;
      mappingMethods: Record<string, number>;
    };
    expect(file.schemaVersion).toBe(1);
    expect(file.paramForms).toEqual({ 'numeric->delay': 2937 });
    expect(file.valueDistribution).toMatchObject({
      0.05: 2,
      0.1: 63,
      0.2: 252,
      0.3: 149,
      0.4: 81,
      0.5: 1707,
      0.7: 335,
      1: 145,
      1.5: 18,
      15: 16,
    });
    const distributionTotal = Object.values(file.valueDistribution).reduce((a, b) => a + b, 0);
    expect(distributionTotal).toBe(2937);
    expect(file.mappingMethods).toEqual({
      'transpiler-exact': 1081,
      'transpiler-block-structure': 1743,
      'repaired-en-raw-exact': 30,
      'semantic-line-alignment': 63,
    });
  });

  it('expands one immutable runtime cue per native effect with gateSeconds=2*d', () => {
    const keys = new Set<string>();
    CG_DELAY_CUES.forEach((cue) => {
      const key = `${cue.story}:${cue.rawLine}:${cue.occurrence}`;
      expect(keys.has(key), key).toBe(false);
      keys.add(key);
      expect(Object.isFrozen(cue)).toBe(true);
      expect(cue.tag).toBe('<CGDelay>');
      expect(cue.phase).toBe('dialogueBoxDisappear');
      expect(cue.gateSeconds).toBeCloseTo(cue.delaySeconds * 2, 12);
      expect(cue.speed).toBe(1);
      expect(cue.line).toBeGreaterThanOrEqual(cue.firstCompiledLine);
      expect(Number.isInteger(cue.line)).toBe(true);
      expect(Number.isInteger(cue.firstCompiledLine)).toBe(true);
    });
  });

  it('places representative cues on real compiled lines without changing line numbers', () => {
    expect(storyCue('public/stories/-76-a-4.txt', 159)).toEqual([
      expect.objectContaining({
        story: '-76-a-4.txt',
        firstCompiledLine: 544,
        line: 546,
        delaySeconds: 0.5,
        speed: 1,
        occurrence: 1,
        gateSeconds: 1,
      }),
    ]);
    // Top-level newer-script form: raw line 2 carries <CGDelay> before its text.
    expect(storyCue('-74-a-0.txt', 2)).toEqual([
      expect.objectContaining({ firstCompiledLine: 12, line: 16, delaySeconds: 0.5 }),
    ]);
    expect(linesOf('-74-a-0.txt')[15]).toContain('20.30 Frankfurt time');
    // A raw line whose transpiled output is the final split dialogue chunk.
    expect(storyCue('-76-a-2.txt', 3)).toEqual([
      expect.objectContaining({
        firstCompiledLine: 16, line: 16, delaySeconds: 0.3, gateSeconds: 0.6,
      }),
    ]);
    expect(linesOf('-76-a-2.txt')[15]).toContain('Thucydides');
    // Semantic-line-alignment fallback for a story the plain transpiler cannot align.
    expect(storyCue('memoir/267_3.txt', 92)).toEqual([
      expect.objectContaining({
        firstCompiledLine: 254, line: 256, delaySeconds: 0.5, gateSeconds: 1,
      }),
    ]);
    expect(linesOf('memoir/267_3.txt')[255]).toContain('A fierce storm was coming.');
    expect(getCgDelayCuesAtLine('-76-a-4.txt', 546)).toHaveLength(1);
    expect(getCgDelayCuesAtLine('-76-a-4.txt', 544)).toEqual([]);
  });

  it('keeps every native CGDelay entry on lines that repeat the tag', () => {
    expect(storyCue('-77-a-20.txt', 72).map((cue) => [
      cue.firstCompiledLine, cue.line, cue.delaySeconds, cue.occurrence,
    ])).toEqual([[246, 248, 0.3, 1], [246, 248, 0.5, 2]]);
    expect(storyCue('-69-a-12.txt', 68).map((cue) => [cue.delaySeconds, cue.occurrence]))
      .toEqual([[0.5, 1], [1, 2]]);
    expect(storyCue('-75-a-24.txt', 53).map((cue) => [cue.delaySeconds, cue.occurrence]))
      .toEqual([[0.4, 1], [0.7, 2]]);
    expect(storyCue('-75-a-24.txt', 79).map((cue) => [cue.delaySeconds, cue.occurrence]))
      .toEqual([[0.7, 1], [0.5, 2]]);
  });

  it('prefixes every mapped cue on an existing compiled line of its mirrored story', () => {
    Object.entries(CG_DELAY_CUES_BY_STORY).forEach(([story, cues]) => {
      const lines = linesOf(`${story}.txt`);
      const byLine = new Map<number, number[]>();
      cues.forEach((cue) => {
        expect(cue.line, `${story}:${cue.rawLine}`).toBeGreaterThanOrEqual(1);
        expect(cue.line, `${story}:${cue.rawLine}`).toBeLessThanOrEqual(lines.length);
        const list = byLine.get(cue.line) ?? [];
        list.push(cue.delaySeconds);
        byLine.set(cue.line, list);
      });
      const targetLines = new Set(byLine.keys());
      lines.forEach((line, index) => {
        const count = (line.match(/:cg_delay\[/g) ?? []).length;
        expect(count, `${story}:${index + 1}`).toBeLessThanOrEqual(1);
        if (!targetLines.has(index + 1)) expect(count, `${story}:${index + 1}`).toBe(0);
      });
      byLine.forEach((delays, line) => {
        const prefix = `:cg_delay[${delays.join(';')}] `;
        const cueLine = withoutSpeakerSpritePrefix(lines[line - 1]);
        expect(cueLine.startsWith(prefix), `${story}:${line}`).toBe(true);
        expect(cueLine.slice(prefix.length), `${story}:${line}`).not.toContain(':cg_delay[');
      });
    });
  });

  it('normalizes story path keys for lookup', () => {
    const expected = getCgDelayCues('-76-a-4.txt').length;
    expect(expected).toBeGreaterThan(0);
    [
      '-76-a-4', '-76-a-4.txt', './-76-a-4.txt', 'public/stories/-76-a-4.txt',
      'stories/-76-a-4.txt', 'public\\stories\\-76-a-4.txt',
    ].forEach((key) => {
      expect(getCgDelayCues(key), key).toHaveLength(expected);
    });
    expect(getCgDelayCues('no-such-story')).toEqual([]);
  });
});

describe('native WriteEffectToLineData CGDelay body parser', () => {
  it('reads a plain number as delayTime with default speed 1', () => {
    ([
      ['0.5', 0.5], ['0.2', 0.2], ['0.3', 0.3], ['0.05', 0.05],
      ['1', 1], ['15', 15], [' 0.7 ', 0.7], ['.25', 0.25],
    ] as const).forEach(([text, delay]) => {
      expect(parseCgDelayEffect(text), text).toEqual({
        delaySeconds: delay, rawSpeed: 0, speed: 1, typeId: 1, form: 'numeric->delay',
      });
    });
  });

  it('reads comma form as delay,speed (speed never changes the gate)', () => {
    expect(parseCgDelayEffect('0.5,2')).toEqual({
      delaySeconds: 0.5, rawSpeed: 2, speed: 2, typeId: 1, form: 'delay,speed',
    });
    expect(parseCgDelayEffect('0.3, 0')).toEqual({
      delaySeconds: 0.3, rawSpeed: 0, speed: 1, typeId: 1, form: 'delay,speed',
    });
    expect(parseCgDelayEffect('0.5,2,3')).toBeNull();
    expect(parseCgDelayEffect('0.5,')).toBeNull();
    expect(parseCgDelayEffect('delay,2')).toBeNull();
  });

  it('reads %%param%% delay and optional non-zero type_id override', () => {
    expect(parseCgDelayEffect('%%delay=0.75%%')).toEqual({
      delaySeconds: 0.75, rawSpeed: 0, speed: 1, typeId: 1, form: 'params',
    });
    expect(parseCgDelayEffect('%%type_id=2%%duration=5%%delay=0.4%%range=3')).toEqual({
      delaySeconds: 0.4, rawSpeed: 0, speed: 1, typeId: 2, form: 'params',
    });
    expect(parseCgDelayEffect('%%type_id=0%%delay=0.4%%')).toEqual({
      delaySeconds: 0.4, rawSpeed: 0, speed: 1, typeId: 1, form: 'params',
    });
    expect(parseCgDelayEffect('%%duration=5%%')).toBeNull();
    expect(parseCgDelayEffect('%%delay=fast%%')).toBeNull();
    expect(parseCgDelayEffect('%%type_id=x%%delay=0.5%%')).toBeNull();
  });

  it('adds no effect for empty, malformed, slash or non-decimal bodies', () => {
    [
      '', '   ', 'abc', '/1/2', '1/2', 'NaN', 'Infinity', '0x10', '0.5s', '1,2,3', '/',
    ].forEach((text) => {
      expect(parseCgDelayEffect(text), text).toBeNull();
    });
  });
});

describe('<CGDelay> gate arithmetic', () => {
  it('uses unscaled 2*d seconds per entry and max across entries, never sum', () => {
    expect(cgDelayGateSecondsForDelay(0.5)).toBe(1);
    expect(cgDelayGateSecondsForDelay(0.2)).toBeCloseTo(0.4, 12);
    expect(cgDelayGateSecondsForDelay(0.7)).toBeCloseTo(1.4, 12);
    expect(cgDelayGateSecondsForDelay(1.5)).toBe(3);
    expect(cgDelayGateSecondsForDelay(15)).toBe(30);
    expect(cgDelayGateSecondsForDelay(0.25)).toBe(0.5);
    expect(cgDelayGateMsForDelays([0.5])).toBe(1000);
    expect(cgDelayGateMsForDelays([0.2])).toBeCloseTo(400, 9);
    expect(cgDelayGateMsForDelays([0.5, 0.5])).toBe(1000);
    expect(cgDelayGateMsForDelays([0.5, 0.2])).toBe(1000);
    expect(cgDelayGateMsForDelays([0.2, 0.5])).toBe(1000);
    expect(cgDelayGateMsForDelays([0.3, 0.5])).toBeCloseTo(1000, 9);
    expect(cgDelayGateSecondsForDelays([0.5, 0.2, 0.5])).toBe(1);
    expect(cgDelayGateSecondsForDelays([1.5, 0.5])).toBe(3);
  });

  it('treats absent, zero, negative and non-finite delays as no gate', () => {
    expect(cgDelayGateSecondsForDelay(0)).toBe(0);
    expect(cgDelayGateSecondsForDelay(-1)).toBe(0);
    expect(cgDelayGateSecondsForDelay(Number.NaN)).toBe(0);
    expect(cgDelayGateSecondsForDelay(Number.POSITIVE_INFINITY)).toBe(0);
    expect(cgDelayGateMsForDelays([])).toBe(0);
    expect(cgDelayGateMsForDelays([0, -2])).toBe(0);
  });

  it('decodes the reader token delays and ignores invalid entries', () => {
    expect(parseCgDelayDirective('0.5')).toEqual([0.5]);
    expect(parseCgDelayDirective('0.5;0.5;0.2')).toEqual([0.5, 0.5, 0.2]);
    expect(parseCgDelayDirective('0.3;0.5')).toEqual([0.3, 0.5]);
    expect(parseCgDelayDirective('')).toEqual([]);
    expect(parseCgDelayDirective(undefined)).toEqual([]);
    expect(parseCgDelayDirective(null)).toEqual([]);
    expect(parseCgDelayDirective('bad;0.5;0;negative;-1;NaN')).toEqual([0.5]);
    expect(cgDelayGateMsFromDirective('0.5')).toBe(1000);
    expect(cgDelayGateMsFromDirective('0.25')).toBe(500);
    expect(cgDelayGateMsFromDirective('0.5;0.5')).toBe(1000);
    expect(cgDelayGateMsFromDirective('0.5;0.2')).toBe(1000);
    expect(cgDelayGateMsFromDirective('0.3;0.5')).toBeCloseTo(1000, 9);
    expect(cgDelayGateMsFromDirective(undefined)).toBe(0);
    expect(cgDelayGateMsFromDirective('')).toBe(0);
    expect(cgDelayGateMsFromDirective('0;bad')).toBe(0);
  });
});

describe('baked :cg_delay directives', () => {
  it('prefixes :cg_delay on mapped compiled lines without changing line count', () => {
    const story = '-76-a-4.txt';
    const lines = linesOf(story);
    expect(withoutSpeakerSpritePrefix(lines[545]).startsWith(':cg_delay[0.5] ')).toBe(true);
    expect(lines[543]).not.toContain(':cg_delay[');
    const targets = new Set(getCgDelayCues(story).map((cue) => cue.line));
    const annotated = lines.flatMap((line, index) => (line.includes(':cg_delay[') ? [index + 1] : []));
    expect(annotated).toEqual([...targets].sort((a, b) => a - b));
    annotated.forEach((line) => {
      expect(lines[line - 1]).toMatch(/^(?::speaker_sprite\[[^\]]*\]\s?)?:cg_delay\[[0-9.;]+\] :/);
      expect(lines[line - 1].match(/:cg_delay\[/g)).toHaveLength(1);
    });
  });

  it('keeps every same-line CGDelay entry in native append order', () => {
    const story = '-77-a-20.txt';
    const lines = linesOf(story);
    expect(withoutSpeakerSpritePrefix(lines[247]).startsWith(':cg_delay[0.3;0.5] ')).toBe(true);
    expect(lines[247].match(/:cg_delay\[/g)).toHaveLength(1);
    expect(getCgDelayCuesAtLine(story, 248).map((cue) => cue.delaySeconds)).toEqual([0.3, 0.5]);
    const gateMs = cgDelayGateMsFromDirective('0.3;0.5');
    expect(gateMs).toBeCloseTo(1000, 9);
    expect(gateMs).toBeLessThan(1400);
  });

  it('has no duplicate prefixes and leaves stories without mapped cues untouched', () => {
    const story = '-75-a-24.txt';
    const lines = linesOf(story);
    const targets = new Set(getCgDelayCues(story).map((cue) => cue.line));
    expect(targets.size).toBeGreaterThan(0);
    lines.forEach((line, index) => {
      const count = (line.match(/:cg_delay\[/g) ?? []).length;
      expect(count, `${story}:${index + 1}`).toBe(targets.has(index + 1) ? 1 : 0);
    });
    expect(linesOf('-1-1-1.txt').some((line) => line.includes(':cg_delay['))).toBe(false);
    expect(getCgDelayCues('-1-1-1.txt')).toEqual([]);
  });
});

describe('StoryTeller native CGDelay runtime wiring', () => {
  it('uses an independent gate and cancels it on reset/load/unmount', () => {
    expect(tellerSource).toContain(
      "import { CgDelayGate, cgDelayGateMsFromDirective } from '../../story/cgDelayCues';",
    );
    expect(tellerSource).toContain('const cgDelayGate = new CgDelayGate();');
    expect(tellerSource).toContain('let currentCgDelayGateMs = 0;');
    const resetSource = tellerSource.slice(
      tellerSource.indexOf('function resetCgEffects'),
      tellerSource.indexOf('/** Apply cue directives'),
    );
    expect(resetSource).toMatch(
      /function resetCgEffects\(\) \{\s*cgDelayGate\.cancel\(\);\s*currentCgDelayGateMs = 0;\s*clearFxGate\(\);/,
    );
    expect(tellerSource).toMatch(
      /onUnmounted\(\(\) => \{[\s\S]*?resetCgEffects\(\);/,
    );
  });

  it('parses :cg_delay in nextLine and holds the outgoing displayed turn', () => {
    expect(nextLineSource).toContain(
      'const cgDelayTag = (tags as Tags & { cg_delay?: string }).cg_delay;',
    );
    expect(nextLineSource).toMatch(
      /lineCgDelayGateMs = Math\.max\(\s*lineCgDelayGateMs,\s*cgDelayGateMsFromDirective\(cgDelayTag\),\s*\);/,
    );
    // Native fade suppression must be applied before the line-start reveal
    // gate so transition-content-pending/native-mask-transition cover the wait.
    expect(nextLineSource).toMatch(
      /suppressCompiledClassFade\.value = nextCompiledFadeSuppression\([\s\S]*?\);\s*if \(pendingFxDisplayGateMs > 0\) \{/,
    );
    expect(nextLineSource).toMatch(
      /currentCgDelayGateMs = lineCgDelayGateMs;\s*shootPanelExiting\.value = false;\s*navigationPending\.value = false;[\s\S]*?updateLine\(line\.text, tags, sourceLine\);/,
    );
    // A raw node's last compiled chunk can be staging-only; await it in-loop.
    expect(nextLineSource).toMatch(
      /if \(lineCgDelayGateMs > 0\) \{[\s\S]*?const outcome = await cgDelayGate\.wait\(gateMs\);\s*if \(outcome === 'cancelled' \|\| disposed \|\| gateGeneration !== loadGeneration\) \{\s*return;\s*\}\s*\}\s*l = readNext\(\);/,
    );
    expect(nextLineSource).not.toContain('cgDelayGate.wait(gateMs).then');
  });

  it('waits only after box-disappear completion and leaves the no-gate path immediate', () => {
    expect(tellerSource).toMatch(
      /function advanceAfterDialogHide\(option\?: number\) \{\s*const gateMs = currentCgDelayGateMs;\s*currentCgDelayGateMs = 0;\s*if \(!\(gateMs > 0\)\) \{\s*nextLine\(option\);\s*return;\s*\}\s*const gateGeneration = loadGeneration;\s*cgDelayGate\.wait\(gateMs\)\.then\(\(outcome\) => \{\s*if \(outcome === 'cancelled' \|\| disposed \|\| gateGeneration !== loadGeneration\) \{\s*return;\s*\}\s*nextLine\(option\);\s*\}\);\s*\}/,
    );
    expect(advanceAfterHideSource).not.toContain('animationSpeed');
    expect(advanceAfterHideSource).not.toContain('settings.');
    expect(advanceAfterHideSource).not.toContain('reduceMotion');
    expect(tellerSource).toMatch(
      /sceneRef\.playDialogHide\(\(\) => \{\s*flushBoxGoneClipsAtAdvance\(\);\s*advanceAfterDialogHide\(option\);\s*\}\);/,
    );
    // Motion-disabled, no-scene and same-speaker paths still honour CGDelay.
    expect(tellerSource).toMatch(
      /sceneRef\.keepDialogOpenForNextLine\?\.\(\);\s*flushBoxGoneClipsAtAdvance\(\);\s*advanceAfterDialogHide\(option\);\s*return;/,
    );
    expect(requestNextLineSource.match(/advanceAfterDialogHide\(option\);/g)).toHaveLength(5);
    expect(requestNextLineSource).not.toMatch(
      /sceneRef\.playDialogHide\(\(\) => \{[^}]*nextLine\(option\);/,
    );
  });

  it('skips a pending CGDelay on advance after the separate fx presentation gate', () => {
    expect(requestNextLineSource).toMatch(
      /if \(fxGateResolve\) \{\s*clearFxGate\(\);\s*return;\s*\}\s*if \(cgDelayGate\.pending\) \{\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*cgDelayGate\.skip\(\);\s*return;\s*\}\s*if \(ended\.value \|\| !dialogMotionEnabled\(\)(?: \|\| option !== undefined)?\)/,
    );
    // The separate CGDelay timer is not cleared by the fxGate skip path.
    expect(advanceAfterHideSource).not.toContain('clearFxGate');
    expect(advanceAfterHideSource).not.toContain('waitFxGate');
  });
});

describe('StorySimulator baked CGDelay directive wiring', () => {
  it('compiles baked EN/CN markdown directly without runtime injection', () => {
    const offlineSource = readFileSync(new URL('../src/story/offline.ts', import.meta.url), 'utf8');
    expect(simulatorSource).not.toContain('annotateStory');
    expect(simulatorSource).not.toContain('injectCgDelayTags');
    expect(simulatorSource).not.toContain('injectCnEffectTags');
    expect(simulatorSource).toContain('chunk.value = await compileMarkdown(readableMarkdown);');
    expect(offlineSource).not.toContain('annotateStory');
    expect(offlineSource).not.toContain('injectCgDelayTags');
    expect(offlineSource).toContain('const manifest = collectNodeAssetManifest(text);');
    expect(withoutSpeakerSpritePrefix(linesOf('-76-a-4.txt')[545]).startsWith(':cg_delay[0.5] ')).toBe(true);
    const cnPath = resolve(process.cwd(), 'public/stories-cn/-24-1-2first.txt');
    const cnLine = readFileSync(cnPath, 'utf8').split('\n')[61];
    expect(withoutSpeakerSpritePrefix(cnLine).startsWith(':cg_delay[0.8] ')).toBe(true);
  });
});

describe('CgDelayGate unscaled real-time hold', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('releases the pending next line only after 2*d ms from box-disappear end', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const gate = new CgDelayGate();
    const events: string[] = [];
    const gateMs = cgDelayGateMsFromDirective('0.5');
    expect(gateMs).toBe(1000);
    // Equivalent of the playDialogHide callback firing at box-disappear end.
    events.push('box-gone');
    const pending = gate.wait(gateMs).then((outcome) => {
      if (outcome !== 'cancelled') {
        events.push('next-line');
      }
      return outcome;
    });
    expect(gate.pending).toBe(true);
    await vi.advanceTimersByTimeAsync(999);
    expect(events).toEqual(['box-gone']);
    expect(gate.pending).toBe(true);
    // Wall-clock time advances; animationSpeed/reduceMotion are not consulted.
    vi.setSystemTime(10_999 + 100);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual(['box-gone', 'next-line']);
    expect(gate.pending).toBe(false);
    await expect(pending).resolves.toBe('elapsed');
  });

  it('holds for max(2*d_i) not the sum when a line repeats CGDelay', async () => {
    vi.useFakeTimers();
    const gate = new CgDelayGate();
    const released: string[] = [];
    const firstMs = cgDelayGateMsFromDirective('0.5;0.5');
    expect(firstMs).toBe(1000);
    const first = gate.wait(firstMs).then((outcome) => {
      released.push(`double:${outcome}`);
      return outcome;
    });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(first).resolves.toBe('elapsed');
    expect(released).toEqual(['double:elapsed']);
    const secondMs = cgDelayGateMsFromDirective('0.5;0.2');
    expect(secondMs).toBe(1000);
    const second = gate.wait(secondMs).then((outcome) => {
      released.push(`mixed:${outcome}`);
      return outcome;
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(released).toEqual(['double:elapsed']);
    await vi.advanceTimersByTimeAsync(1);
    await expect(second).resolves.toBe('elapsed');
    expect(released).toEqual(['double:elapsed', 'mixed:elapsed']);
  });

  it('player advance skips the remaining slow gate and lets the pending line continue', async () => {
    vi.useFakeTimers();
    const gate = new CgDelayGate();
    const events: string[] = [];
    const pending = gate.wait(1000).then((outcome) => {
      if (outcome !== 'cancelled') {
        events.push(`continue:${outcome}`);
      }
      return outcome;
    });
    await vi.advanceTimersByTimeAsync(250);
    expect(events).toEqual([]);
    expect(gate.skip()).toBe(true);
    expect(gate.pending).toBe(false);
    await expect(pending).resolves.toBe('skipped');
    expect(events).toEqual(['continue:skipped']);
    expect(gate.skip()).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(events).toEqual(['continue:skipped']);
  });

  it('reset/unmount cancellation aborts the continuation without releasing a line', async () => {
    vi.useFakeTimers();
    const gate = new CgDelayGate();
    const events: string[] = [];
    const pending = gate.wait(1000).then((outcome) => {
      if (outcome !== 'cancelled') {
        events.push('next-line');
      }
      return outcome;
    });
    await vi.advanceTimersByTimeAsync(400);
    gate.cancel();
    expect(gate.pending).toBe(false);
    await expect(pending).resolves.toBe('cancelled');
    await vi.advanceTimersByTimeAsync(5000);
    expect(events).toEqual([]);
    gate.cancel();
  });

  it('a superseding wait cancels the previous continuation; zero duration is immediate', async () => {
    vi.useFakeTimers();
    const gate = new CgDelayGate();
    const events: string[] = [];
    const first = gate.wait(1000).then((outcome) => {
      events.push(`first:${outcome}`);
      return outcome;
    });
    const second = gate.wait(500).then((outcome) => {
      events.push(`second:${outcome}`);
      return outcome;
    });
    await expect(first).resolves.toBe('cancelled');
    await vi.advanceTimersByTimeAsync(499);
    expect(events).toEqual(['first:cancelled']);
    await vi.advanceTimersByTimeAsync(1);
    await expect(second).resolves.toBe('elapsed');
    expect(events).toEqual(['first:cancelled', 'second:elapsed']);
    await expect(gate.wait(0)).resolves.toBe('elapsed');
    await expect(gate.wait(-5)).resolves.toBe('elapsed');
    await expect(gate.wait(Number.NaN)).resolves.toBe('elapsed');
    expect(gate.pending).toBe(false);
  });
});
