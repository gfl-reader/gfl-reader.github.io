import fs from 'node:fs';
import path from 'node:path';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * For every neural-upgrade chapter, collects the sprites of the doll whose
 * MOD story it is. The cover audit lets you place one of these sprites on the
 * chapter cover.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/data/mod-dolls.json';

interface RawSprite { name: string; url: string }
interface RawCharacter { name: string; sprites: RawSprite[] }
export interface ModDollSprite { id: string; url: string }
export interface ModDoll { character: string; sprites: ModDollSprite[] }

const chapters = JSON.parse(
  fs.readFileSync(path.join(STORIES_DIR, 'chapters.json'), 'utf-8'),
) as GfChaptersInfo;

function charactersOf(file: string): RawCharacter[] {
  const full = path.join(STORIES_DIR, file);
  if (!fs.existsSync(full)) {
    return [];
  }
  const lines = fs.readFileSync(full, 'utf-8').split('\n');
  const line = lines.find((l) => l.startsWith('extern.defineCharacters('));
  if (!line) {
    return [];
  }
  try {
    const raw = line.slice('extern.defineCharacters('.length, -1);
    const inner = JSON.parse(raw) as string;
    const parsed = JSON.parse(inner) as RawCharacter[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isModName(name: string): boolean {
  return /mod$/i.test(name.replace(/[\s_-]+/g, ''));
}

function tokenKey(value: string) {
  const clean = value.toLowerCase().replace(/^gr\s+/, '').replace(/mod$/, '');
  const tokens = clean.match(/[a-z]+|\d+/g);
  return (tokens ?? [clean]).sort().join('');
}

// Chapters whose English title differs from the in-game doll / sprite name.
const ALIASES: Record<string, string[]> = {
  Makarov: ['PMMod'],
  Stechkin: ['APSMod'],
  Type92: ['92typeMod'],
  M38: ['MAB38Mod'],
  'Mosin-Nagant': ['M1891Mod'],
  Type56R: ['56typeRMod'],
  'Type56-1': ['56-1typeMod'],
  Type97S: ['97typeSMod'],
  Type80: ['80typeMod'],
  'Lee Enfield': ['MLEMK1'],
  Kar98k: ['98k'],
  Galil: ['ARMod'],
  XM3: ['xm3'],
  'GSh-18': ['gsh18'],
  'Gepard M1': ['GepardM1'],
  KSVK: ['KSVK'],
  'EM-2': ['em2'],
  M950A: ['M950A'],
  'Rex Zero 1': ['RexZero1', 'NPC_RexZero1'],
  'AK-12': ['NPC-AK12Mod'],
  MP41: ['NPC-MP41Mod'],
  'Zas M21': ['NPC-ZastavaM21Mod'],
  'CR-21': ['NPC-CR21Mod'],
};

const result: Record<string, ModDoll> = {};

chapters.upgrading.forEach((chapter) => {
  const files = chapter.stories.flatMap(
    (story) => story.files.map((file) => (typeof file === 'string' ? file : file[0])),
  );
  const characters = new Map<string, RawCharacter>();
  // Last sprite shown per character across the chapter, so the MOD sprite
  // that appears at the end of the MOD story is the default.
  const lastSprite = new Map<string, string>();
  files.forEach((file) => {
    const full = path.join(STORIES_DIR, file);
    if (fs.existsSync(full)) {
      fs.readFileSync(full, 'utf-8').split('\n').forEach((raw) => {
        const line = raw.trim();
        if (!line.startsWith(':sprites[')) {
          return;
        }
        const value = line.slice(':sprites['.length, line.indexOf(']', ':sprites['.length));
        value.split('|').forEach((token) => {
          const match = /^([^/]+)\/([^/]+)\//.exec(token.trim());
          if (match) {
            lastSprite.set(match[1], match[2]);
          }
        });
      });
    }
    charactersOf(file).forEach((character) => {
      if (!character.name || !Array.isArray(character.sprites)) {
        return;
      }
      const existing = characters.get(character.name);
      if (!existing) {
        characters.set(character.name, { ...character, sprites: [...character.sprites] });
      } else {
        character.sprites.forEach((sprite) => {
          if (sprite.url && !existing.sprites.some((s) => s.url === sprite.url)) {
            existing.sprites.push(sprite);
          }
        });
      }
    });
  });

  const candidates = [...characters.values()].map((character) => ({
    character,
    sprites: character.sprites
      .filter((sprite) => sprite.url && sprite.url.startsWith('/images/'))
      .map((sprite) => ({ id: String(sprite.name), url: sprite.url })),
  })).filter((entry) => entry.sprites.length > 0);

  if (candidates.length === 0) {
    return;
  }

  const chapterToken = tokenKey(chapter.name);
  const aliases = (ALIASES[chapter.name] ?? []).map((alias) => alias.toLowerCase());
  const positive = candidates.filter((c) => !/^(npc|boss)/i.test(c.character.name));
  const pool = positive.length > 0 ? positive : candidates;
  const chosen = candidates.find((c) => aliases.includes(c.character.name.toLowerCase()))
    ?? pool.find((c) => isModName(c.character.name) && tokenKey(c.character.name) === chapterToken)
    ?? pool.find((c) => tokenKey(c.character.name) === chapterToken)
    ?? pool.find((c) => {
      const key = tokenKey(c.character.name);
      return isModName(c.character.name) && key.length >= 4
        && (key.includes(chapterToken) || chapterToken.includes(key));
    })
    ?? pool.find((c) => isModName(c.character.name))
    ?? pool[0]
    ?? candidates[0];

  const sprites = [...new Map(chosen.sprites.map((s) => [s.url, s])).values()];
  // Put the sprite shown last in the MOD story first, then the base one.
  const endingId = lastSprite.get(chosen.character.name);
  sprites.sort((a, b) => {
    const aEnd = a.id === endingId ? 0 : 1;
    const bEnd = b.id === endingId ? 0 : 1;
    if (aEnd !== bEnd) {
      return aEnd - bEnd;
    }
    const aBase = /pic_/i.test(a.url) ? 0 : 1;
    const bBase = /pic_/i.test(b.url) ? 0 : 1;
    return aBase - bBase;
  });
  result[chapter.name] = { character: chosen.character.name, sprites };
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`wrote MOD dolls for ${Object.keys(result).length} chapters to ${OUTPUT}\n`);
Object.entries(result).forEach(([name, doll]) => {
  process.stdout.write(`  ${name} -> ${doll.character} (${doll.sprites.length} sprites)\n`);
});
