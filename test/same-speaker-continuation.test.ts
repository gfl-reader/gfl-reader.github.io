import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const teller = readFileSync(
  new URL('../src/components/viewer/StoryTeller.vue', import.meta.url),
  'utf8',
);
const story = (path: string) => readFileSync(
  new URL(`../public/stories/${path}`, import.meta.url),
  'utf8',
);

const narratorPeek = teller.slice(
  teller.indexOf('function peekNextNarrator'),
  teller.indexOf('function peekNextLineHasSceneChange'),
);
const scenePeek = teller.slice(
  teller.indexOf('function peekNextLineHasSceneChange'),
  teller.indexOf('function dialogMotionEnabled'),
);

describe('same-speaker textbox continuation peeks', () => {
  it('reads only rendered prose turns and compares the sanitized display name', () => {
    // Scene directive lines carry asset paths in line.text; they are not prose.
    expect(teller).toContain("return tags.background === undefined && tags.se === undefined\n    && tags.audio === undefined && visibleStoryText(line.text ?? '') !== '';");
    expect(narratorPeek).toContain('if (isProseTurn(line)) {');
    expect(narratorPeek).toContain(
      "return sanitizeNarratorName(toText((line.tags as Tags).narrator ?? '')).trim();",
    );
    expect(narratorPeek).not.toContain("return toText((line.tags as Tags).narrator ?? '').trim();");
  });

  it('keeps real background transitions while ignoring plain identical re-sets', () => {
    expect(teller).toContain('const newClasses = applyClassUpdates(classes.value, classString);');
    expect(scenePeek).toContain('let peekBackground = background.value;');
    expect(scenePeek).toContain('let peekStyle = style.value;');
    expect(scenePeek).toContain('let peekClasses = classes.value.slice();');
    expect(scenePeek).toContain('nextBackground !== peekBackground');
    expect(scenePeek).toContain('|| nextStyle !== peekStyle');
    expect(scenePeek).toContain("|| nextClasses.join(' ') !== peekClasses.join(' ')");
    expect(scenePeek).toContain("some((key) => key !== 'background' && key !== 'classes');");
    expect(scenePeek).toContain('|| hitSeaCat.value');
    expect(scenePeek).toContain('|| activeBackgroundSlowIn !== null;');
    expect(scenePeek).toContain('/(visual:|clip:BlackMask|clip:BlackPoint|eye-open|narrator-mode)/.test(cgEffect)');
    expect(scenePeek).toContain(
      '/(?:^|;)\\s*(?:BlackMask[12]|BlackPoint[12]|RunFast)(?:,|;|$)/.test(avgAnim)',
    );
    // The cleaned scripts no longer repeat the identical plain background or
    // carry the malformed duplicate Speaker tag; real transition cues remain.
    expect(story('memoir/44_3.txt').match(
      /^:background\[\] :classes\[!night\] \/images\/background\/17xh-shootingrange\.png$/gm,
    )).toHaveLength(1);
    expect(story('memoir/44_3.txt')).toContain(':avg_anim[BlackMask1,1,0]');
    expect(story('memoir/2_1.txt')).toContain(':avg_anim[Shake,1,0] :background[]');
    expect(story('memoir/32_1.txt')).not.toContain('</Speaker>');
    expect(story('memoir/32_1.txt')).toContain(':narrator[T-Doll]');
  });
});
