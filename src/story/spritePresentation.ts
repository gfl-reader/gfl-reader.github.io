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
export function portraitTransitionKey(
  sprite: { id?: string },
  index: number,
  duplicateIndex?: number,
): string {
  const character = sprite.id?.split('/')[0] ?? '';
  if (character === '') return `anonymous-${index}`;
  return duplicateIndex === undefined ? character : `${character}#${duplicateIndex}`;
}

/**
 * Transition keys for a complete stage cast. Two sprites can share one asset
 * prefix (RO635 and the RO635/6 Dinergate); giving those occurrences distinct
 * keys prevents duplicate Vue v-for keys and per-portrait focus-cache
 * collisions while keeping ordinary expression swaps on the same key.
 */
export function portraitTransitionKeys(
  sprites: readonly { id?: string }[],
): string[] {
  const totals = new Map<string, number>();
  sprites.forEach((sprite) => {
    const character = sprite.id?.split('/')[0] ?? '';
    if (character !== '') {
      totals.set(character, (totals.get(character) ?? 0) + 1);
    }
  });
  const seen = new Map<string, number>();
  return sprites.map((sprite, index) => {
    const character = sprite.id?.split('/')[0] ?? '';
    if (character === '') return `anonymous-${index}`;
    if ((totals.get(character) ?? 0) <= 1) return character;
    const occurrence = seen.get(character) ?? 0;
    seen.set(character, occurrence + 1);
    return portraitTransitionKey(sprite, index, occurrence);
  });
}

/**
 * Decide which displayed portrait owns the current line. Story speakers use
 * display labels ("416", "Taunt Fairy", "AK-74U") while image ids use asset
 * names ("HK416/3", "FairyTaunt/2", "AK74U/0"). The alias evidence comes from
 * all lines where exactly one portrait was visible; direct id matches win.
 *
 * Ambiguous matches return undefined rather than guessing: a same-prefix
 * second sprite (for example RO635 and its Dinergate) or two visible forms
 * (base and MOD) must be disambiguated by the raw-bound
 * `:speaker_sprite[...]` cue, not by alias frequency.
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
  if (direct.length > 1) {
    return undefined;
  }
  const aliases = speakerAliases.get(speaker) ?? [];
  const aliasPrefixes = new Set(aliases.map(([prefix]) => prefix));
  const aliasMatches = visible.filter((sprite) => (
    aliasPrefixes.has(sprite.id!.split('/')[0])
  ));
  if (aliasMatches.length === 1) {
    return aliasMatches[0];
  }
  if (aliasMatches.length > 1) {
    return undefined;
  }
  // No raw-bound cue exists for scripts outside the US game-data mirror; keep
  // only one-directional suffix/containment checks. The old reverse
  // `speaker.includes(candidate)` matched MG4 inside "Gr MG4's Personal Beepo".
  const fuzzy = visible.filter((sprite) => {
    const candidate = normalizeSpeakerName(sprite.id!.split('/')[0]);
    if (speaker.length < 3 || candidate.length < 3) {
      return false;
    }
    return candidate.endsWith(speaker) || speaker.endsWith(candidate)
      || candidate.includes(speaker);
  });
  return fuzzy.length === 1 ? fuzzy[0] : undefined;
}

/**
 * Resolve the active portrait id for one line. An explicit `:speaker_sprite`
 * cue from the raw game script wins outright and matches the full
 * `prefix/variant` id. Without one, fall back to the label heuristic; narration
 * (blank narrator) may keep the previously focused portrait, but an unresolved
 * non-blank speaker must never reuse it.
 */
export function resolveSpeakerSpriteId<T extends SpeakingCandidate>(
  sprites: readonly T[],
  narrator: string,
  explicitSpeakerSprite?: string | null,
  retainedSpeakerId?: string | null,
): string | undefined {
  const visible = sprites.filter((sprite) => sprite.id && !sprite.id.startsWith('/0/'));
  const explicit = (explicitSpeakerSprite ?? '').trim();
  if (explicit !== '') {
    return visible.some((sprite) => sprite.id === explicit) ? explicit : undefined;
  }
  const active = findSpeakingSprite(visible, narrator);
  if (active?.id) {
    return active.id;
  }
  if (normalizeSpeakerName(narrator) !== '') {
    return undefined;
  }
  if (retainedSpeakerId && visible.some((sprite) => sprite.id === retainedSpeakerId)) {
    return retainedSpeakerId;
  }
  return undefined;
}

/** Only dim when there is another visible portrait to contrast with. */
export function isDimmedPortrait<T extends SpeakingCandidate>(
  sprite: T,
  sprites: readonly T[],
  narrator: string,
  retainedSpeakerId?: string | null,
  explicitSpeakerSprite?: string | null,
): boolean {
  const visible = sprites.filter((item) => item.id && !item.id.startsWith('/0/'));
  if (visible.length < 2) {
    return false;
  }
  const activeId = resolveSpeakerSpriteId(
    visible,
    narrator,
    explicitSpeakerSprite,
    retainedSpeakerId,
  );
  return activeId !== undefined && activeId !== sprite.id;
}
