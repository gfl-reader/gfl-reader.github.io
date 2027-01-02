import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commFocusSpeakerId, isCommDimmedPortrait } from '../src/story/communicationBox';
import { isDimmedPortrait } from '../src/story/spritePresentation';

describe('portrait focus on speaker-less lines', () => {
  it('ignores the empty remote id produced historically by :remote[]', () => {
    expect(commFocusSpeakerId(undefined, new Set(['']))).toBeUndefined();
    expect(isCommDimmedPortrait('AN94/5', undefined, new Set(['']))).toBe(false);
    expect(isCommDimmedPortrait('RPK16/5', undefined, new Set(['']))).toBe(false);
    expect(isCommDimmedPortrait('AN94/5', undefined, new Set(['', 'RPK16/5']))).toBe(true);
    expect(isCommDimmedPortrait('RPK16/5', undefined, new Set(['RPK16/5']))).toBe(false);
  });

  it('retains the last lit sprite across a blank narrator between lines', () => {
    const sprites = [{ id: 'AN94/5' }, { id: 'RPK16/5' }];
    expect([isDimmedPortrait(sprites[0], sprites, 'AN-94'), isDimmedPortrait(sprites[1], sprites, 'AN-94')])
      .toEqual([false, true]);
    expect([isDimmedPortrait(sprites[0], sprites, '', 'AN94/5'), isDimmedPortrait(sprites[1], sprites, '', 'AN94/5')])
      .toEqual([false, true]);
  });

  it('filters empty remote ids and passes the retained speaker in the comm branch', () => {
    const teller = fs.readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
    const scene = fs.readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');
    expect(teller).toContain('function remoteFromTag(remoteTag: string): Set<string> {\n  return new Set(remoteTag.split(\'|\').map(toText).filter((id) => id !== \'\'));\n}');
    expect(teller).toContain('tags.remote !== undefined ? remoteFromTag(tags.remote) : undefined,');
    expect(scene).toContain('resolveSpeakerSpriteId(');
    expect(scene).toContain('props.speakerSprite,');
    const sprite = fs.readFileSync(new URL('../src/components/media/SpriteImage.vue', import.meta.url), 'utf8');
    expect(sprite).not.toContain('.sprite.sprite-leave-active:not(.comm-box) {');
    expect(sprite).toContain('.sprite.sprite-leave-to {');
    expect(sprite).toContain('opacity: 0;');
    expect(sprite).toContain('--sprite-leave-x');
    const commBox = fs.readFileSync(new URL('../src/components/media/CommBoxArt.vue', import.meta.url), 'utf8');
    expect(commBox).toContain('.sprite.comm-box.sprite-leave-active .comm-card {');
    expect(commBox).toContain('animation: comm-hide var(--comm-move-duration, 233.333ms) linear both;');
  });
});
