/* eslint-disable no-bitwise */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import type { GfChaptersInfo } from '../src/types/assets';

/**
 * For every neural-upgrade chapter, collects the sprites of the doll whose
 * MOD story it is. The cover audit lets you place one of these sprites on the
 * chapter cover.
 */

const STORIES_DIR = 'public/stories';
const OUTPUT = 'src/data/mod-dolls.json';
const FACE_ANCHORS = 'src/data/mod-face-anchors.json';

interface RawSprite { name: string; url: string }
interface RawCharacter { name: string; sprites: RawSprite[] }
interface FaceAnchor { x: number; y: number; source: string }
export interface ModDollSprite {
  id: string;
  url: string;
  /** Horizontal face anchor (midpoint between the eyes) as a fraction of sprite width. */
  faceX?: number;
  /** Vertical face anchor as a fraction of sprite height (stored for reference only). */
  faceY?: number;
  faceSource?: string;
}
export interface ModDollMetrics {
  width: number;
  height: number;
  bbox: number[];
  /** Alpha-density centroid (fraction of image width/height) of the upper body. */
  centroid?: [number, number] | undefined;
  /** Per-row-band [visible pixel count, sum of x] for visible-frame alignment. */
  rows?: number[][];
  /** Same as rows, limited to skin-tone pixels (used to locate the face). */
  skinRows?: number[][];
}
export interface ModDoll {
  character: string;
  sprites: ModDollSprite[];
  metrics?: ModDollMetrics;
}

/**
 * Reads dimensions and the opaque content bounding box of an indexed PNG
 * sprite (all MOD sprites are 8-bit palette PNGs), so the default cover crop
 * can be relative to how much of the image the actual character occupies.
 */
function pngMetrics(file: string): ModDollMetrics | undefined {
  try {
    const b = fs.readFileSync(file);
    let pos = 8;
    let w = 0;
    let h = 0;
    let color = 0;
    let bitDepth = 8;
    let interlace = 0;
    let trns: Buffer = Buffer.alloc(0);
    let palette: Buffer = Buffer.alloc(0);
    const idat: Buffer[] = [];
    while (pos < b.length) {
      const len = b.readUInt32BE(pos);
      const type = b.toString('ascii', pos + 4, pos + 8);
      const data = b.subarray(pos + 8, pos + 8 + len);
      if (type === 'IHDR') {
        w = data.readUInt32BE(0);
        h = data.readUInt32BE(4);
        bitDepth = data[8]; // eslint-disable-line prefer-destructuring
        color = data[9]; // eslint-disable-line prefer-destructuring
        interlace = data[12]; // eslint-disable-line prefer-destructuring
      } else if (type === 'tRNS') {
        trns = data;
      } else if (type === 'PLTE') {
        palette = data;
      } else if (type === 'IDAT') {
        idat.push(data);
      }
      pos += 12 + len;
    }
    if (color !== 3 || bitDepth !== 8 || interlace !== 0) {
      return { width: w, height: h, bbox: [0, 0, w, h] };
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = w + 1;
    let prev = Buffer.alloc(w);
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    let any = false;
    const visible = new Uint8Array(w * h);
    const skin = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      const filter = raw[y * stride];
      const row = Buffer.from(raw.subarray(y * stride + 1, (y + 1) * stride));
      for (let x = 0; x < w; x += 1) {
        const a = x > 0 ? row[x - 1] : 0;
        const up = prev[x];
        const c = x > 0 ? prev[x - 1] : 0;
        let v = row[x];
        if (filter === 1) {
          v = (v + a) & 255;
        } else if (filter === 2) {
          v = (v + up) & 255;
        } else if (filter === 3) {
          v = (v + Math.floor((a + up) / 2)) & 255;
        } else if (filter === 4) {
          const p = a + up - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - c);
          let pred = c;
          if (pa <= pb && pa <= pc) {
            pred = a;
          } else if (pb <= pc) {
            pred = up;
          }
          v = (v + pred) & 255;
        }
        row[x] = v;
        const alpha = v < trns.length ? trns[v] : 255;
        if (alpha > 16) {
          visible[y * w + x] = 1;
          if (palette.length >= (v + 1) * 3) {
            const red = palette[v * 3];
            const green = palette[v * 3 + 1];
            const blue = palette[v * 3 + 2];
            // Anime-style skin tones: warm, light, red > green > blue.
            if (red > 120 && green > 70 && blue > 50 && red > green + 10
              && green >= blue - 6 && red - blue > 24 && red < 253) {
              skin[y * w + x] = 1;
            }
          }
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          any = true;
        }
      }
      prev = row;
    }
    if (!any) {
      return { width: w, height: h, bbox: [0, 0, w, h] };
    }
    const bbox = [x0, y0, x1 + 1, y1 + 1];
    // Density centre of the upper body (head + shoulders) weighted by the
    // number of visible pixels in each column/row.
    const bandBottom = y0 + Math.max(1, Math.round((y1 + 1 - y0) * 0.42));
    let sumX = 0;
    let sumY = 0;
    let samples = 0;
    for (let y = y0; y < bandBottom; y += 1) {
      for (let x = x0; x < x1 + 1; x += 1) {
        if (visible[y * w + x] !== 0) {
          sumX += x + 0.5;
          sumY += y + 0.5;
          samples += 1;
        }
      }
    }
    const centroid: [number, number] | undefined = samples > 0
      ? [sumX / samples / w, sumY / samples / h]
      : undefined;
    const bandCount = 256;
    const rows: number[][] = Array.from({ length: bandCount }, () => [0, 0]);
    for (let y = y0; y < y1 + 1; y += 1) {
      const band = Math.min(bandCount - 1, Math.floor((y / h) * bandCount));
      for (let x = x0; x < x1 + 1; x += 1) {
        if (visible[y * w + x] !== 0) {
          rows[band][0] += 1;
          rows[band][1] += x + 0.5;
        }
      }
    }
    const roundedRows = rows.map((row) => [row[0], Math.round(row[1] * 10) / 10]);
    const skinRows: number[][] = Array.from({ length: bandCount }, () => [0, 0]);
    if (palette.length > 0) {
      for (let y = y0; y < y1 + 1; y += 1) {
        const band = Math.min(bandCount - 1, Math.floor((y / h) * bandCount));
        for (let x = x0; x < x1 + 1; x += 1) {
          if (skin[y * w + x] !== 0) {
            skinRows[band][0] += 1;
            skinRows[band][1] += x + 0.5;
          }
        }
      }
    }
    const roundedSkinRows = skinRows.map((row) => [
      row[0], Math.round(row[1] * 10) / 10,
    ]);
    return {
      width: w,
      height: h,
      bbox,
      centroid,
      rows: roundedRows,
      skinRows: roundedSkinRows,
    };
  } catch {
    return undefined;
  }
}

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

/**
 * Canonical neural-upgrade artwork for chapters where the script cannot name
 * it unambiguously. Upgrading memoirs sometimes keep using the base sprite
 * (Kar98k, Lee Enfield, GSh-18, XM3), put the upgraded sprite under an NPC_ /
 * NPC- character (Tokarev, SPAS-12, Falcon, EM-2, Rex Zero 1), or mention
 * several other MOD dolls (Suomi, Super SASS) so the generic heuristic picks
 * the wrong girl. These are the reviewed MOD artworks for those chapters.
 */
interface CanonicalModArt {
  character: string;
  sprites: { id: string; url: string }[];
}
const CANONICAL_MOD_ART: Record<string, CanonicalModArt> = {
  Tokarev: {
    character: 'NPC_TT33Mod',
    sprites: [{ id: '0', url: '/images/npc_tt33mod/NPC_TT33Mod_0.png' }],
  },
  Kar98k: {
    character: '98k',
    sprites: [{ id: 'MOD', url: '/images/98kmod/pic_98KMod.png' }],
  },
  'Lee Enfield': {
    character: 'MLEMK1',
    sprites: [{ id: 'MOD', url: '/images/mlemk1mod/pic_MLEMK1Mod.png' }],
  },
  Suomi: {
    character: 'KP31Mod',
    sprites: [{ id: '0', url: '/images/kp31mod/pic_KP31Mod.png' }],
  },
  'Super SASS': {
    character: 'SuperSASSMod',
    sprites: [{ id: '0', url: '/images/supersassmod/pic_SuperSASSMod.png' }],
  },
  'SPAS-12': {
    character: 'NPC-SPAS12Mod',
    sprites: [{ id: '0', url: '/images/npc-spas12mod/NPC-SPAS12_0.png' }],
  },
  XM3: {
    character: 'xm3',
    sprites: [{ id: 'MOD', url: '/images/xm3mod/pic_XM3Mod.png' }],
  },
  'GSh-18': {
    character: 'gsh18',
    sprites: [{ id: 'MOD', url: '/images/gsh18/pic_GSH18_1.png' }],
  },
  Falcon: {
    character: 'NPC-Falcon',
    sprites: [{ id: '0', url: '/images/npc-falcon/NPC-FalconMOD_0.png' }],
  },
  'EM-2': {
    character: 'NPC-EM2',
    sprites: [{ id: '0', url: '/images/npc-em2/NPC_EM2MOD_0.png' }],
  },
  'Rex Zero 1': {
    character: 'NPC_RexZero1',
    sprites: [{ id: '0', url: '/images/npc_rexzero1/NPC_RexZero1_0.png' }],
  },
};

const result: Record<string, ModDoll> = {};
// Detected face anchors are produced by test/detect-mod-faces.py and merged
// into the generated sprites here so rebuilding the doll list keeps them.
const faceAnchors: Record<string, FaceAnchor> = fs.existsSync(FACE_ANCHORS)
  ? JSON.parse(fs.readFileSync(FACE_ANCHORS, 'utf-8')) as Record<string, FaceAnchor>
  : {};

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

  const override = CANONICAL_MOD_ART[chapter.name];
  let chosenName: string;
  let chosenSprites: { id: string; url: string }[];
  if (override) {
    chosenName = override.character;
    chosenSprites = override.sprites;
  } else {
    const chapterToken = tokenKey(chapter.name);
    const aliases = (ALIASES[chapter.name] ?? []).map((alias) => alias.toLowerCase());
    const positive = candidates.filter((c) => !/^(npc|boss)/i.test(c.character.name));
    const pool = positive.length > 0 ? positive : candidates;
    const chosen = candidates.find((c) => aliases.includes(c.character.name.toLowerCase()))
      ?? pool.find((c) => isModName(c.character.name)
        && tokenKey(c.character.name) === chapterToken)
      ?? pool.find((c) => tokenKey(c.character.name) === chapterToken)
      ?? pool.find((c) => {
        const key = tokenKey(c.character.name);
        return isModName(c.character.name) && key.length >= 4
          && (key.includes(chapterToken) || chapterToken.includes(key));
      })
      ?? pool.find((c) => isModName(c.character.name))
      ?? pool[0]
      ?? candidates[0];
    chosenName = chosen.character.name;
    chosenSprites = chosen.sprites;
  }

  const sprites: ModDollSprite[] = [...new Map(chosenSprites.map((s) => [s.url, s])).values()]
    .map((sprite) => {
      const anchor = faceAnchors[sprite.url];
      return anchor
        ? {
          ...sprite,
          faceX: anchor.x,
          faceY: anchor.y,
          faceSource: anchor.source,
        }
        : sprite;
    });
  // Put the sprite shown last in the MOD story first, then the base one.
  const endingId = override ? undefined : lastSprite.get(chosenName);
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
  const metrics = sprites[0] ? pngMetrics(path.join('public', sprites[0].url)) : undefined;
  result[chapter.name] = { character: chosenName, sprites, metrics };
});

const upgradingNames = new Set(chapters.upgrading.map((chapter) => chapter.name));
Object.entries(CANONICAL_MOD_ART).forEach(([name, override]) => {
  if (!upgradingNames.has(name)) {
    throw new Error(`CANONICAL_MOD_ART.${name} is not an upgrading chapter`);
  }
  override.sprites.forEach((sprite) => {
    if (!fs.existsSync(path.join('public', sprite.url))) {
      throw new Error(`CANONICAL_MOD_ART.${name}: missing ${sprite.url}`);
    }
  });
});
const unmapped = chapters.upgrading
  .filter((chapter) => !result[chapter.name])
  .map((chapter) => chapter.name);
if (unmapped.length > 0) {
  throw new Error(`Upgrading chapters without a MOD doll: ${unmapped.join(', ')}`);
}

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`wrote MOD dolls for ${Object.keys(result).length} chapters to ${OUTPUT}\n`);
Object.entries(result).forEach(([name, doll]) => {
  process.stdout.write(`  ${name} -> ${doll.character} (${doll.sprites.length} sprites)\n`);
});
