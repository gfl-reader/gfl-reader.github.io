import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';

const cues = JSON.parse(fs.readFileSync(new URL('../src/data/native-ui-cues.json', import.meta.url), 'utf8')) as {
  cues: { story: string; rawLine: number; line: number; hideDialogue?: boolean; tips?: string }[];
};

describe('native hide_dialogue and tips cues', () => {
  it('maps all 13 hide_dialogue and 8 tips occurrences', () => {
    expect(cues.cues).toHaveLength(13);
    expect(cues.cues.filter((cue) => cue.hideDialogue)).toHaveLength(13);
    const tips = cues.cues.filter((cue) => cue.tips);
    expect(tips).toHaveLength(8);
    tips.forEach((cue) => {
      expect(cue.tips).toBe('Click the magnifying glass to perform Sensitive Intel Extraction');
    });
    expect(cues.cues.filter((cue) => cue.story === '-77-a-44.txt').map((cue) => cue.line))
      .toEqual([152, 184, 230]);
  });

  it('injects hide-dialogue and encoded tips directives onto the mirrored line', () => {
    cues.cues.forEach((cue) => {
      const source = fs.readFileSync(`public/stories/${cue.story}`, 'utf8');
      const lines = injectCgEffectTags(source, cue.story).split('\n');
      expect(lines[cue.line - 1], `${cue.story}:${cue.line}`).toContain('hide-dialogue');
      if (cue.tips) {
        expect(lines[cue.line - 1]).toContain(`tips:${encodeURIComponent(cue.tips)}`);
      }
    });
    // Existing cues on the same physical line merge without losing tokens.
    const src = fs.readFileSync('public/stories/-58-2-r4.txt', 'utf8');
    const line = injectCgEffectTags(src, '-58-2-r4.txt').split('\n')[123];
    expect(line).toContain('hide-dialogue');
    expect(line.startsWith(':cg_effect[')).toBe(true);
  });

  it('wires the line-only dialogue suppression and static tips overlay', () => {
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    expect(scene).toContain('hideDialogue?: boolean');
    expect(scene).toContain('v-show="(!hideText && !hideDialogue) || history"');
    expect(teller).toContain("} else if (kind === 'hide-dialogue') {");
    expect(teller).toContain("} else if (kind.startsWith('tips:')) {");
    expect(teller).toContain('hideDialogueBox.value = false;');
    expect(teller).toContain(':hide-dialogue="hideDialogueBox"');
    expect(teller).toContain('<div v-if="nativeDialogueTip" class="native-tips" aria-live="polite">');
  });
});
