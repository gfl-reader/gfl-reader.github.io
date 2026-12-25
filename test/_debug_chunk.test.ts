import { readFileSync } from 'fs';

import {
  injectGlobalVisualEffectTags,
} from '../src/story/globalVisualEffects';
import { compileMarkdown } from '../src/story/compiler';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { injectBackgroundMoveTags } from '../src/story/backgroundMoves';
import { injectGlobalAvgEffectTags } from '../src/story/globalAvgMotionCues';
import { injectCgDelayTags } from '../src/story/cgDelayCues';
import { injectControllerShakeTags } from '../src/story/controllerShake';
import { injectNewShakeTags } from '../src/story/newShake';
import stripCrossBaseSpoilerText from '../src/story/contentFilters';
import { stripExcerptAdvisoryText } from '../src/story/excerpts';

describe('debug chunk', () => {
  it('prints annotated markdown for -33-1-1first', () => {
    const key = '-33-1-1first.txt';
    const markdown = readFileSync(`public/stories/${key}`, 'utf-8');
    const readableMarkdown = stripExcerptAdvisoryText(
      stripCrossBaseSpoilerText(markdown, key),
    );
    const source = readableMarkdown;
    const baseAnnotated = injectCgEffectTags(injectBackgroundMoveTags(source, key), key);
    const cgAnnotated = injectGlobalVisualEffectTags(baseAnnotated, key);
    const annotated = injectNewShakeTags(injectGlobalAvgEffectTags(cgAnnotated, key), key);
    const cgDelayAnnotated = injectControllerShakeTags(injectCgDelayTags(annotated, key), key);
    const chunk = compileMarkdown(cgDelayAnnotated);
    const lines = chunk.split('\n');
    for (let i = 25; i < 45; i += 1) {
      console.log(`${i + 1}: ${lines[i]}`);
    }
  });
});
