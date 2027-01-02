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

/** Strip the comm-box marker and duplicate-occurrence suffix from a key. */
export function portraitTransitionOwner(key: string): string {
  const base = key.endsWith(':comm') ? key.slice(0, -':comm'.length) : key;
  return base.replace(/#\d+$/, '');
}

/**
 * Portrait owners whose ordinary on-stage portrait was removed in this commit
 * and replaced by their comm box. Native CommunicationBoxEffect opens the
 * remote card in place of the stage portrait, so the old ordinary node must be
 * dropped at commit rather than run the normal leave fade. Vue waits two frames
 * before starting leave/enter tweens; during that hold the old portrait would
 * stay fully opaque over the incoming comm scene.
 */
export function commReplacedPortraitOwners(
  previousKeys: readonly string[],
  nextKeys: readonly string[],
): string[] {
  const nextSet = new Set(nextKeys);
  const remoteOwners = new Set(
    nextKeys
      .filter((key) => key.endsWith(':comm'))
      .map(portraitTransitionOwner),
  );
  const owners = new Set<string>();
  previousKeys.forEach((key) => {
    if (key.endsWith(':comm') || nextSet.has(key)) return;
    const owner = portraitTransitionOwner(key);
    if (remoteOwners.has(owner)) {
      owners.add(owner);
    }
  });
  return [...owners];
}

/**
 * Symmetric comm exit/frame handoff: owners whose comm box is leaving while a
 * new ordinary portrait of the same character replaces it on stage. The new
 * stage portrait is the same native controller continuing, so it must appear
 * at rest instead of replaying the portrait enter fade/slide under the comm
 * hide animation.
 */
export function portraitReplacedCommOwners(
  previousKeys: readonly string[],
  nextKeys: readonly string[],
): string[] {
  const previousSet = new Set(previousKeys);
  const nextSet = new Set(nextKeys);
  const nextOrdinary = nextKeys
    .filter((key) => !key.endsWith(':comm'))
    .map((key) => ({ key, owner: portraitTransitionOwner(key) }));
  const owners = new Set<string>();
  previousKeys.forEach((key) => {
    if (!key.endsWith(':comm') || nextSet.has(key)) return;
    const owner = portraitTransitionOwner(key);
    if (!nextOrdinary.some((entry) => entry.owner === owner && !previousSet.has(entry.key))) {
      return;
    }
    owners.add(owner);
  });
  return [...owners];
}

export interface CommFramedSprite {
  id?: string;
  effects?: readonly string[];
}

/** Explicit per-sprite comm tokens in the compiled script. */
const EXPLICIT_COMM_EFFECTS: ReadonlySet<string> = new Set(['通讯框', '新通讯框']);

/**
 * Resolve the per-slot comm framing state for one line.
 *
 * The transpiler records `:remote[...]` per character and keeps it sticky for
 * the controller's lifetime, so a raw sticky continuation can omit the
 * `通讯框` token. That must survive when the same slot continues (including an
 * expression swap), but must not leak to a different simultaneous variant of
 * the same character or to a re-entered controller. Keys keep slot identity
 * for duplicate owners and stay owner-stable for ordinary expression swaps.
 */
export function resolveFramedPortraitKeys(
  previousSprites: readonly CommFramedSprite[],
  previousFramedKeys: ReadonlySet<string>,
  nextSprites: readonly CommFramedSprite[],
  remote: ReadonlySet<string>,
): Set<string> {
  const previousKeys = portraitTransitionKeys(previousSprites);
  const nextKeys = portraitTransitionKeys(nextSprites);
  const previousByKey = new Map<string, number>();
  previousKeys.forEach((key, index) => previousByKey.set(key, index));
  const previousById = new Map<string, number>();
  previousSprites.forEach((sprite, index) => {
    if (sprite.id) previousById.set(sprite.id, index);
  });
  const framed = new Set<string>();
  nextSprites.forEach((sprite, index) => {
    const key = nextKeys[index];
    const { id } = sprite;
    if (!id) return;
    const explicit = (sprite.effects ?? [])
      .some((effect) => EXPLICIT_COMM_EFFECTS.has(effect));
    if (explicit) {
      framed.add(key);
      return;
    }
    if (!remote.has(id)) return;
    const previousKeyIndex = previousByKey.get(key);
    if (previousKeyIndex !== undefined) {
      if (previousFramedKeys.has(key)) framed.add(key);
      return;
    }
    // Duplicate-owner cast count changed (e.g. A#0/A#1 -> A): preserve a
    // continuing framed sprite by exact id only, never by character alone.
    const previousIdIndex = previousById.get(id);
    if (previousIdIndex !== undefined
      && previousFramedKeys.has(previousKeys[previousIdIndex])) {
      framed.add(key);
    }
  });
  return framed;
}

/** Map a per-slot framed key set back to the effective framed sprite ids. */
export function framedSpriteIds(
  sprites: readonly CommFramedSprite[],
  framedKeys: ReadonlySet<string>,
): Set<string> {
  const keys = portraitTransitionKeys(sprites);
  const ids = new Set<string>();
  sprites.forEach((sprite, index) => {
    if (sprite.id && framedKeys.has(keys[index])) ids.add(sprite.id);
  });
  return ids;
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
