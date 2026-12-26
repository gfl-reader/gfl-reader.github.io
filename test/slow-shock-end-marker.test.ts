import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { getCnEffectCuesAtLine } from '../src/story/cnEffectInjection';

describe('Slow Shock ending marker', () => {
  const cueLine = 322;

  it('keeps one [Slow Shock - END] line before the ED film in both scripts', () => {
    const cases = [
      { path: 'public/stories/-58-3-f20.txt', marker: '[Slow Shock - END]' },
      { path: 'public/stories-cn/-58-3-f20.txt', marker: '【慢休克 END】' },
    ];
    cases.forEach(({ path, marker }) => {
      const lines = fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').split('\n');
      expect(lines).toHaveLength(cueLine);
      expect(lines[319]).toContain(marker);
      expect(lines[321]).toContain('<p></p>');
      expect(lines.slice(cueLine - 1).join('\n')).not.toContain(marker);
      expect(lines.flatMap((line) => (line.includes(marker) ? [line] : [])))
        .toHaveLength(1);
    });
  });

  it('attaches the film cue to the final Sunset staging line in EN and CN', () => {
    const en = injectCgEffectTags(
      fs.readFileSync(new URL('../public/stories/-58-3-f20.txt', import.meta.url), 'utf8'),
      '-58-3-f20.txt',
    ).split('\n');
    expect(en).toHaveLength(cueLine);
    expect(en[cueLine - 1])
      .toContain(':cg_effect[video:2023SpringEd_2:cutscene:1]');
    expect(getCnEffectCuesAtLine('-58-3-f20.txt', cueLine)?.cg)
      .toEqual(['video:2023SpringEd_2:cutscene:1']);
  });
});
