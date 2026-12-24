import aliasData from '../data/speaker-aliases.json';

type AliasEntry = [prefix: string, count: number];
const rawAliases = aliasData as unknown as Record<string, AliasEntry[]>;

/** Compare a speaker label and an asset prefix as written words, not styling. */
export function normalizeSpeakerName(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

const speakerAliases = new Map<string, AliasEntry[]>();
Object.entries(rawAliases).forEach(([label, entries]) => {
  const key = normalizeSpeakerName(label);
  if (key === '') {
    return;
  }
  const existing = speakerAliases.get(key) ?? [];
  const merged = new Map<string, number>(existing);
  entries.forEach(([prefix, count]) => {
    merged.set(prefix, (merged.get(prefix) ?? 0) + count);
  });
  speakerAliases.set(key, [...merged.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
});

export interface SpeakingCandidate {
  id?: string;
  effects?: string[];
}

/**
 * Native compiled sprite effects `<同时置暗>` and `<同时点亮>` (also the
 * `<同时置亮>` spelling) override per-speaker focus for every visible
 * portrait on the line. The transpiler places the marker on one sprite token,
 * so any occurrence applies to the whole cast simultaneously.
 */
export function focusOverrideForSprites(
  sprites: readonly SpeakingCandidate[],
): 'dim' | 'bright' | null {
  let dim = false;
  let bright = false;
  sprites.forEach((sprite) => {
    (sprite.effects ?? []).forEach((effect) => {
      if (effect === '同时置暗') dim = true;
      if (effect === '同时点亮' || effect === '同时置亮') bright = true;
    });
  });
  if (bright) return 'bright';
  return dim ? 'dim' : null;
}

/**
 * Stable portrait transition key: the character owner, independent of the
 * expression asset (`NPC/8` → `NPC/4`). Expression swaps must not trigger the
 * enter/leave slide/fade used when a character actually joins or leaves.
 */
export function portraitTransitionKey(sprite: { id?: string }, index: number): string {
  const character = sprite.id?.split('/')[0] ?? '';
  return character !== '' ? character : `anonymous-${index}`;
}

/**
 * Decide which displayed portrait owns the current line. Story speakers use
 * display labels ("416", "Taunt Fairy", "AK-74U") while image ids use asset
 * names ("HK416/3", "FairyTaunt/2", "AK74U/0"). The alias evidence comes from
 * all lines where exactly one portrait was visible; direct id matches win.
 */
export function findSpeakingSprite<T extends SpeakingCandidate>(
  sprites: readonly T[],
  narrator: string,
): T | undefined {
  const visible = sprites.filter((sprite) => sprite.id && !sprite.id.startsWith('/0/'));
  if (visible.length === 0) {
    return undefined;
  }
  const speaker = normalizeSpeakerName(narrator);
  if (speaker === '') {
    return undefined;
  }
  const direct = visible.filter((sprite) => (
    normalizeSpeakerName(sprite.id!.split('/')[0]) === speaker
  ));
  if (direct.length === 1) {
    return direct[0];
  }
  const aliases = speakerAliases.get(speaker) ?? [];
  for (let i = 0; i < aliases.length; i += 1) {
    const prefix = aliases[i][0];
    const match = visible.find((sprite) => sprite.id!.split('/')[0] === prefix);
    if (match) {
      return match;
    }
  }
  // Unknown labels still work when only one spelling is plausible.
  const fuzzy = visible.filter((sprite) => {
    const candidate = normalizeSpeakerName(sprite.id!.split('/')[0]);
    if (speaker.length < 3 || candidate.length < 3) {
      return false;
    }
    return candidate.endsWith(speaker) || speaker.endsWith(candidate)
      || candidate.includes(speaker) || speaker.includes(candidate);
  });
  return fuzzy.length === 1 ? fuzzy[0] : undefined;
}

/** Only dim when there is another visible portrait to contrast with. */
export function isDimmedPortrait<T extends SpeakingCandidate>(
  sprite: T,
  sprites: readonly T[],
  narrator: string,
  retainedSpeakerId?: string | null,
): boolean {
  if (sprites.filter((item) => item.id && !item.id.startsWith('/0/')).length < 2) {
    return false;
  }
  const active = findSpeakingSprite(sprites, narrator);
  const activeId = active?.id ?? (
    retainedSpeakerId && sprites.some((item) => item.id === retainedSpeakerId)
      ? retainedSpeakerId : undefined
  );
  return activeId !== undefined && activeId !== sprite.id;
}
