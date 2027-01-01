import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

function storyLines(root: 'stories' | 'stories-cn', key: string) {
  return fs.readFileSync(`public/${root}/${key}`, 'utf8').split(/\r?\n/);
}

function speakerSpriteOn(line: string): string | null {
  return /^:speaker_sprite\[([^\]]*)\]/.exec(line)?.[1] ?? null;
}

function findDialogueLine(
  root: 'stories' | 'stories-cn',
  key: string,
  spritePattern: RegExp,
  narratorPattern: RegExp,
): string {
  const line = storyLines(root, key).find((candidate) => (
    candidate.includes('<p>')
    && spritePattern.test(candidate)
    && narratorPattern.test(candidate)
  ));
  expect(line, `${root}/${key}`).toBeTruthy();
  return line!;
}

describe('raw-bound speaker portrait cues', () => {
  it('bakes exact variants for RO635 and its Dinergate Upgrade Assistant', () => {
    const assistant = findDialogueLine(
      'stories',
      'memoir/143_1.txt',
      /:sprites\[RO635\/5\/\|RO635\/6\/\]/,
      /:narrator\[Upgrade Assistant\]/,
    );
    expect(speakerSpriteOn(assistant)).toBe('RO635/6');

    const ro = findDialogueLine(
      'stories',
      'memoir/143_1.txt',
      /:sprites\[RO635\/4\/\|RO635\/6\/\]/,
      /:narrator\[RO635\]/,
    );
    expect(speakerSpriteOn(ro)).toBe('RO635/4');

    const cnAssistant = findDialogueLine(
      'stories-cn',
      'memoir/143_1.txt',
      /:sprites\[RO635\/5\/\|RO635\/6\/\]/,
      /:narrator\[升级助手\]/,
    );
    expect(speakerSpriteOn(cnAssistant)).toBe('RO635/6');
  });

  it('binds MG4, Beepo, MG4Mod and Haunted House Owner without name guessing', () => {
    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/125_1.txt',
      /:sprites\[MG4\/0\/\|NPC_Cheeringteam\/0\/position=0:150\]/,
      /:narrator\[Gr MG4's Personal Beepo\]/,
    ))).toBe('NPC_Cheeringteam/0');

    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/125_4.txt',
      /:sprites\[MG4Mod\/0\/\|NPC_Cheeringteam\/0\/position=0:150\]/,
      /:narrator\[Gr MG4\]/,
    ))).toBe('MG4Mod/0');

    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/125_4.txt',
      /:sprites\[MG4Mod\/0\/\|NPC_Cheeringteam\/0\/position=0:150\]/,
      /:narrator\[Gr MG4's Personal Beepo\]/,
    ))).toBe('NPC_Cheeringteam/0');

    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/125_2.txt',
      /:sprites\[MG4\/0\/\|NPC-Arla\/0\/\]/,
      /:narrator\[Haunted House Owner\]/,
    ))).toBe('NPC-Arla/0');
  });

  it('binds the HK416 MOD Maid Doll comm scene in EN and CN', () => {
    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/65_4.txt',
      /:sprites\[G11\/0\/通讯框\|G11story\/1\/通讯框\]/,
      /:narrator\[Maid Doll\]/,
    ))).toBe('G11story/1');
    expect(speakerSpriteOn(findDialogueLine(
      'stories-cn',
      'memoir/65_4.txt',
      /:sprites\[G11\/0\/通讯框\|G11story\/1\/通讯框\]/,
      /:narrator\[女仆人形\]/,
    ))).toBe('G11story/1');
    expect(speakerSpriteOn(findDialogueLine(
      'stories',
      'memoir/65_4.txt',
      /:sprites\[G11\/0\/通讯框\|G11story\/1\/通讯框\]/,
      /:narrator\[Gr G11\]/,
    ))).toBe('G11/0');
  });

  it('bakes continuation and per-script local-evidence cases', () => {
    const summary = storyLines('stories', 'memoir/196_1.txt').find((line) => (
      line.includes('This is a summary of my previous dorm experiences')
    ));
    expect(speakerSpriteOn(summary!)).toBe('ZastavaM21/0');

    const type95 = storyLines('stories-cn', 'skin/3005.txt').find((line) => (
      line.includes('（叹气）闹了这么久')
    ));
    expect(speakerSpriteOn(type95!)).toBe('95type/4');

    const rmb93 = storyLines('stories-cn', 'memoir/159_3.txt').find((line) => (
      line.includes(':narrator[]') && line.includes('<p> 你好。</p>')
    ));
    expect(speakerSpriteOn(rmb93!)).toBe('RMB93/7');
  });

  it('wires the directive through StoryTeller, snapshots and StoryScene', () => {
    const teller = fs.readFileSync('src/components/viewer/StoryTeller.vue', 'utf8');
    const scene = fs.readFileSync('src/components/viewer/StoryScene.vue', 'utf8');
    expect(teller).toContain("speakerSprite.value = toText(tags.speaker_sprite ?? '');");
    expect(teller).toContain(':speaker-sprite="speakerSprite"');
    expect(teller).toContain("...(speakerSprite.value !== '' ? { speakerSprite: speakerSprite.value } : {}),");
    expect(teller).toContain("speakerSprite.value = snapshot.speakerSprite ?? '';");
    expect(scene).toContain('speakerSprite?: string,');
    expect(scene).toContain('props.speakerSprite,');
  });
});
