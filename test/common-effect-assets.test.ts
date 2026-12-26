import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

interface AssetFile {
  width: number;
  height: number;
  bytes: number;
  sha256: string;
  sourceName: string;
  bundle: string;
}

interface AssetUse {
  kind: string;
  node?: string;
  sprite?: string;
  texture?: string;
  prefabAlias?: string;
  nativePrefabMissing?: boolean;
}

interface CodeAssets {
  file: string;
  width: number;
  height: number;
  uses: AssetUse[];
}

interface AssetManifest {
  schemaVersion: number;
  root: string;
  counts: { codes: number; files: number; bytes: number };
  nativeCodeMismatches?: Record<string, {
    prefabName: string; matches: boolean; note: string;
  }>;
  files: Record<string, AssetFile>;
  codes: Record<string, CodeAssets[]>;
}

interface CatalogCode {
  media: string;
  occurrences: number;
  runtimeImages: string[];
}

const publicDir = resolve(process.cwd(), 'public/common-fx');
const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/common-effect-assets.json'), 'utf8'),
) as AssetManifest;
const catalog = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/common-effect-catalog.json'), 'utf8'),
) as { codes: Record<string, CatalogCode> };

function pngDimensions(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buffer.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

describe('native common_effect asset extraction', () => {
  it('maps 63 codes to 89 runtime PNG files with consistent totals', () => {
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.root).toBe('/common-fx/');
    expect(manifest.counts).toEqual({ codes: 63, files: 89, bytes: 25487389 });
    expect(Object.keys(manifest.codes)).toHaveLength(manifest.counts.codes);
    expect(Object.keys(manifest.files)).toHaveLength(manifest.counts.files);
    const byteTotal = Object.values(manifest.files)
      .reduce((sum, file) => sum + file.bytes, 0);
    expect(byteTotal).toBe(manifest.counts.bytes);

    Object.entries(manifest.codes).forEach(([code, assets]) => {
      expect(assets.length, code).toBeGreaterThan(0);
      assets.forEach((asset) => {
        const file = manifest.files[asset.file];
        expect(file, `${code}:${asset.file}`).toBeDefined();
        expect(asset.width).toBe(file.width);
        expect(asset.height).toBe(file.height);
        expect(asset.uses.length, `${code}:${asset.file}`).toBeGreaterThan(0);
        expect(asset.file).toMatch(/^[a-z0-9._-]+\.png$/);
      });
    });
  });

  it('stores real RGBA PNGs whose IHDR dimensions and SHA-256 match the manifest', () => {
    const onDisk = readdirSync(publicDir).sort();
    expect(onDisk).toEqual(Object.keys(manifest.files).sort());
    let diskBytes = 0;
    onDisk.forEach((name) => {
      const path = resolve(publicDir, name);
      const expected = manifest.files[name];
      const bytes = readFileSync(path);
      expect(statSync(path).size, name).toBe(expected.bytes);
      expect(bytes.length, name).toBe(expected.bytes);
      const dimensions = pngDimensions(bytes);
      expect(dimensions.width, name).toBe(expected.width);
      expect(dimensions.height, name).toBe(expected.height);
      // PNG color type 6 = truecolour with alpha (our runtime-ready RGBA output).
      expect(bytes[25], name).toBe(6);
      const digest = createHash('sha256').update(bytes).digest('hex');
      expect(digest, name).toBe(expected.sha256);
      expect(expected.bundle).toMatch(/^assetparticlesother\.ab$|^resourceiconmission\.ab$|^resourceiconitems\.ab$|^resourceiconitema\.ab$|^assetmaterials\.ab$|^atlasclipscommon\.ab$|^assetanimation\.ab$|^resources\.assets$/);
      diskBytes += bytes.length;
    });
    expect(diskBytes).toBe(manifest.counts.bytes);
    expect(onDisk.filter((name) => name.startsWith('npc-news-'))).toHaveLength(20);
  });

  it('prioritizes all 20 NPC_TV news plates (41 raw occurrences)', () => {
    let occurrences = 0;
    for (let index = 0; index < 20; index += 1) {
      const code = `NPC_TV_${index}`;
      const assets = manifest.codes[code];
      expect(assets, code).toHaveLength(1);
      expect(assets[0]).toMatchObject({
        file: `npc-news-${index}.png`,
        width: 1024,
        height: 1024,
      });
      expect(assets[0].uses).toEqual([expect.objectContaining({
        kind: 'sprite',
        node: 'Image_BG',
        sprite: `NPC-news(${index})`,
        spriteRect: [0, 0, 1024, 1024],
      })]);
      occurrences += catalog.codes[code].occurrences;
    }
    expect(occurrences).toBe(41);
    expect(manifest.codes.NPC_TV_20).toBeUndefined();
    expect(manifest.files['npc-news-0.png'].sourceName).toBe('NPC-news(0)');
    expect(manifest.files['npc-news-19.png'].sourceName).toBe('NPC-news(19)');
  });

  it('covers every catalogued code that requires native images or shaders', () => {
    const noAssetExpected = ['RedScreen', 'CJ_rain', 'CJ_snow', 'CJ_suduxian'];
    Object.entries(catalog.codes).forEach(([code, entry]) => {
      if (entry.media === 'video' || entry.media === 'destroy-only') {
        expect(manifest.codes[code], code).toBeUndefined();
      } else if (noAssetExpected.includes(code)) {
        expect(manifest.codes[code], code).toBeUndefined();
      } else {
        expect(manifest.codes[code], code).toBeDefined();
      }
    });
    expect(Object.keys(manifest.codes)).toHaveLength(63);
    expect(Object.keys(manifest.codes).every((code) => catalog.codes[code])).toBe(true);
  });

  it('captures priority UI, fire, smoke, eye-sheet and item families', () => {
    const filesOf = (code: string) => manifest.codes[code].map((asset) => asset.file).sort();
    expect(filesOf('202406_Hit')).toEqual(['202406_hit.png', '202406_zhezhao.png']);
    expect(filesOf('202407_TVOff')).toEqual(['202407_tvoff.png', 'avg_black.png']);
    expect(filesOf('202412_LIVE')).toEqual(['202407_tv.png']);
    expect(filesOf('202410_Nele_2')).toEqual([
      '202410_nele_a.png', '202410_nele_b.png', '202410_nele_b2.png',
    ]);
    expect(filesOf('AVG_chuxian_yan')).toEqual(['penqi_yan.png']);
    expect(filesOf('CJ_WC_piaofu')).toEqual(['ddl_an_lz.png']);
    expect(filesOf('CJ_fire')).toEqual(['juyuan_huo01.png', 'juyuan_huo02.png']);
    expect(filesOf('202412_kx_yan')).toEqual(['juyuan_huo02.png', 'qms_lz.png', 'sbt_yan.png']);
    expect(filesOf('AVG_zhayan')).toEqual(['avg_zhayan.png']);
    expect(manifest.files['avg_zhayan.png']).toMatchObject({ width: 1024, height: 512 });
    expect(manifest.files['xuehua.png']).toMatchObject({ width: 64, height: 64 });
    expect(manifest.files['qms_lz.png']).toMatchObject({ width: 10, height: 9 });
    expect(filesOf('CJX_avg_hb')).toEqual(['cj_avg_hb.png']);
    expect(manifest.files['cj_avg_hb.png']).toMatchObject({ width: 246, height: 251 });
    expect(manifest.files['202406_zhezhao.png']).toMatchObject({ width: 1628, height: 1024 });
    expect(manifest.files['avg_spiral.png']).toMatchObject({ width: 2048, height: 2048 });
    expect(manifest.files['202406_rpkdeath.png']).toMatchObject({ width: 2048, height: 1153 });
  });

  it('documents the raw Saga_Yugiri_item spelling mismatch without hiding it', () => {
    expect(manifest.codes.Saga_Yugiri_item.map((asset) => asset.file).sort()).toEqual([
      'cj_avg_hb.png', 'saga_yuugiri_item.png',
    ]);
    const icon = manifest.codes.Saga_Yugiri_item.find((asset) => asset.file === 'saga_yuugiri_item.png');
    expect(icon?.uses[0]).toMatchObject({
      kind: 'sprite',
      sprite: 'Saga_Yuugiri_item',
      prefabAlias: 'Saga_Yuugiri_item',
      nativePrefabMissing: true,
    });
    expect(manifest.nativeCodeMismatches?.Saga_Yugiri_item).toMatchObject({
      prefabName: 'Saga_Yuugiri_item',
      matches: false,
    });
  });
});
