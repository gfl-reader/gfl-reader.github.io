import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';

const data = JSON.parse(fs.readFileSync(new URL('../src/data/native-cg-cues.json', import.meta.url), 'utf8')) as {
  scratch: { story: string; rawLine: number; startLine: number; stopLine: number | null }[];
  pan: { story: string; rawLine: number; line: number }[];
};

function injectedLine(story: string, line: number): string {
  const source = fs.readFileSync(`public/stories/${story}`, 'utf8');
  return injectCgEffectTags(source, story).split('\n')[line - 1];
}

describe('non-prologue native scratch and pan cues', () => {
  it('covers all 7 non-prologue scratch occurrences and the 7-4-2 pan', () => {
    expect(data.scratch).toHaveLength(7);
    expect(data.pan).toEqual([{ story: '7-4-2.txt', rawLine: 35, line: 130 }]);
    expect(data.scratch.some((cue) => ['startavg/start0.txt', '0-4-1.txt'].includes(cue.story))).toBe(false);
    expect(data.scratch.filter((cue) => cue.stopLine === null).map((cue) => cue.story))
      .toEqual(['-71-a-22.txt']);
  });

  it('injects scratch start/stop and pan directives on structure-verified lines', () => {
    data.scratch.forEach((cue) => {
      expect(injectedLine(cue.story, cue.startLine), `${cue.story}:${cue.startLine}`)
        .toContain('scratch-start');
      if (cue.stopLine !== null) {
        expect(injectedLine(cue.story, cue.stopLine), `${cue.story}:${cue.stopLine}`)
          .toContain('scratch-stop');
      }
    });
    // -71-a-22 raw150 persists to EOF/reset: no invented stop.
    const persisted = fs.readFileSync('public/stories/-71-a-22.txt', 'utf8');
    expect(injectCgEffectTags(persisted, '-71-a-22.txt')).not.toContain('scratch-stop');
    expect(injectedLine('7-4-2.txt', 130)).toContain('pan-start');
    // Prologue aliases keep their existing explicit sequence unchanged.
    expect(injectedLine('startavg/start0.txt', 42))
      .toContain('scratch-start,0;frame-start,0;pan-start,0');
  });

  it('routes directives through the existing native renderer handlers', () => {
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(teller).toContain("} else if (kind === 'scratch-start') {");
    expect(teller).toContain("} else if (kind === 'scratch-stop') {");
    expect(teller).toContain("} else if (kind === 'pan-start') {");
    expect(teller).toContain('cgPan.value = true;');
  });
});
