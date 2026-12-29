import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { injectCgEffectTags } from '../src/story/cgEffects';
import {
  NPC_NEWS_CLEAR_DATA,
  getNpcNewsClearLines,
} from '../src/story/globalCommonEffectCues';

const injectedLines = (story: string) => injectCgEffectTags(
  readFileSync(`public/stories/${story}`, 'utf8'),
  story,
).split('\n');

describe('NPC TV news overlay lifecycle', () => {
  it('pins the raw <关闭蒙版> RevertMask cue mapping', () => {
    expect(NPC_NEWS_CLEAR_DATA.counts).toEqual({ stories: 19, occurrences: 35 });
    expect(getNpcNewsClearLines('-44-n-0.txt')).toEqual([26, 32, 40, 48]);
    expect(getNpcNewsClearLines('-44-a2-3a.txt')).toEqual([20, 108]);
    expect(getNpcNewsClearLines('-48-1-0.txt')).toEqual([248]);
    expect(getNpcNewsClearLines('-44-n-2-a.txt')).toEqual([]);
  });

  it('clears the previous news plate before the next same-line NPC_TV cue', () => {
    const lines = injectedLines('-44-n-0-a.txt');
    expect(lines[23]).toContain('npc-news-clear;common_fx:NPC_TV_4:2');
    // First plate starts without a preceding close.
    expect(lines[17]).toContain('common_fx:NPC_TV_14:1');
    expect(lines[17]).not.toContain('npc-news-clear');
  });

  it('removes the news plate when the TV scene ends without another plate', () => {
    const tvOff = injectedLines('-44-a2-3a.txt')[19];
    expect(tvOff).toContain('npc-news-clear');
    expect(tvOff).not.toContain('common_fx:NPC_TV_');
    const studioOff = injectedLines('-48-6-7.txt')[81];
    expect(studioOff).toContain('npc-news-clear');
  });

  it('keeps the directive clear scoped to NPC TV codes in the runtime handler', () => {
    const source = readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    expect(source).toContain("kind === 'npc-news-clear'");
    expect(source).toContain('!/^NPC_TV_\\d+$/.test(codeName)');
  });
});
