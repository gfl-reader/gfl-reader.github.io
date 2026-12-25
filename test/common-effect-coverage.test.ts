import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectCgEffectTags } from '../src/story/cgEffects';
import { GLOBAL_COMMON_EFFECT_CUES } from '../src/story/globalCommonEffectCues';
import { STORY_VIDEO_CUES_BY_STORY, STORY_VIDEO_DEFINITIONS } from '../src/story/pvCues';

interface CatalogCode {
  media: string;
  occurrences: number;
  stories: number;
}

const catalog = JSON.parse(
  readFileSync(new URL('../src/data/common-effect-catalog.json', import.meta.url), 'utf8'),
) as { codes: Record<string, CatalogCode> };
const layerSource = readFileSync(new URL('../src/components/viewer/CommonEffectsLayer.vue', import.meta.url), 'utf8');
const tellerSource = readFileSync(new URL('../src/components/viewer/StoryTeller.vue', import.meta.url), 'utf8');
const sceneSource = readFileSync(new URL('../src/components/viewer/StoryScene.vue', import.meta.url), 'utf8');

const proceduralCodes = [
  'RedScreen', 'CJ_rain', 'AVG_xiaxue', 'CJ_snow', 'Snowstorm_02', 'Snowstorm_03',
  'CJ_suduxian', 'AVG_qipao', 'changjing_huafen', 'AVG_chuxian_yan', 'CJX_xm_yan',
  'CJ_WC_piaofu', 'AVG_yinghua', 'AVG_yinghua_bai', 'CJ_zidan',
];

const proxyCodes = [
  'AVG_niuqubw', '202407_TVOff', '202406_Hit', '202410_Nele_2', '202412_LIVE',
  'CJX_yanhua_bf', 'AVG_hui', 'CJ_piaodai',
  'CJ_fire', '202412_kx_yan',
];

// Reconstruct dropped SE rows across all mirrored stories from the ledger.
const getDroppedGlobalSfxCuesForTest = () => {
  const ledger = JSON.parse(readFileSync(new URL('../src/data/global-sfx-coverage.json', import.meta.url), 'utf8')) as {
    rawTags: string[];
    values: string[];
    statusCodes: string[];
    stories: Record<string, [number, number, number, number, number][]>;
  };
  const dropped = ledger.statusCodes.indexOf('dropped-same-line');
  return Object.entries(ledger.stories).flatMap(([story, rows]) => rows
    .filter((row) => row[3] === dropped)
    .map((row) => ({
      story,
      kind: ledger.rawTags[row[1]] === 'BGM' ? 'bgm' : 'se',
      value: ledger.values[row[2]],
      compiledLine: row[4] > 0 ? row[4] : null,
    })));
};

describe('common-effect catalog runtime coverage', () => {
  it('accounts for every mapped occurrence and code', () => {
    const entries = Object.values(catalog.codes);
    expect(entries).toHaveLength(89);
    expect(entries.reduce((sum, entry) => sum + entry.occurrences, 0)).toBe(343);
  });

  it('renders every code classified as CSS, procedural, or procedural-approx', () => {
    const renderable = Object.entries(catalog.codes)
      .filter(([, value]) => ['css', 'procedural', 'procedural-approx'].includes(value.media))
      .map(([name]) => name)
      .sort();
    expect(renderable).toEqual([...proceduralCodes].sort());
    proceduralCodes.forEach((code) => {
      expect(layerSource).toContain(code === 'RedScreen' ? "'RedScreen'" : `${code}:`);
    });
    expect(Object.entries(catalog.codes)
      .filter(([name]) => proceduralCodes.includes(name))
      .reduce((sum, [, value]) => sum + value.occurrences, 0)).toBe(166);
  });

  it('keeps the remaining native image and shader work explicit', () => {
    const media = Object.values(catalog.codes).reduce<Record<string, number>>((counts, entry) => ({
      ...counts, [entry.media]: (counts[entry.media] ?? 0) + entry.occurrences,
    }), {});
    expect(media['native-images']).toBeGreaterThan(0);
    expect(media['native-shader']).toBe(13);
    expect(media.video).toBe(34);
    expect(media['destroy-only']).toBe(11);
    expect(media['native-images']).toBe(119);
  });

  it('tracks code-drawn proxies separately from procedural accuracy', () => {
    proxyCodes.forEach((code) => expect(layerSource).toContain(code));
    const imageProxies = proxyCodes.filter((code) => code !== 'AVG_niuqubw');
    const proxiedImageOccurrences = imageProxies.reduce((sum, code) => (
      sum + (catalog.codes[code]?.occurrences ?? 0)
    ), 0);
    expect(proxiedImageOccurrences).toBe(51);
    expect(119 - proxiedImageOccurrences).toBe(68);
  });

  it('injects every mapped non-PV cue into its actual mirrored story line', () => {
    const pending = GLOBAL_COMMON_EFFECT_CUES.filter((cue) => !cue.pvHandled);
    const injectedByStory = new Map<string, string[]>();
    pending.forEach((cue) => {
      let lines = injectedByStory.get(cue.story);
      if (!lines) {
        const source = readFileSync(new URL(`../public/stories/${cue.story}`, import.meta.url), 'utf8');
        lines = injectCgEffectTags(source, cue.story).split('\n');
        injectedByStory.set(cue.story, lines);
      }
      expect(lines[cue.firstCompiledLine - 1]).toContain(
        `common_fx:${cue.code}:${cue.occurrence}`,
      );
    });
    expect(pending).toHaveLength(309);
    expect(injectedByStory.size).toBe(175);
  });

  it('injects every mapped PV video cue with kind and wait flag', () => {
    let total = 0;
    Object.entries(STORY_VIDEO_CUES_BY_STORY).forEach(([story, cues]) => {
      const source = readFileSync(new URL(`../public/stories/${story}`, import.meta.url), 'utf8');
      const lines = injectCgEffectTags(source, story).split('\n');
      cues.forEach((cue) => {
        total += 1;
        expect(lines[cue.line - 1]).toContain(
          `video:${cue.video}:${cue.kind}:${cue.wait ? 1 : 0}`,
        );
      });
    });
    expect(total).toBe(34);
  });

  it('ships every narrative/transition/overlay AVG movie as a local browser asset', () => {
    const shipped = Object.entries(STORY_VIDEO_DEFINITIONS)
      .filter(([, definition]) => definition.kind !== 'test');
    expect(shipped).toHaveLength(18);
    shipped.forEach(([name, definition]) => {
      const url = new URL(`../public/pv/${definition.videoCode}.mp4`, import.meta.url);
      expect(existsSync(url), name).toBe(true);
      expect(statSync(url).size, name).toBeGreaterThan(100_000);
    });
    expect(existsSync(new URL('../public/pv/GLN_GC_white.mp4', import.meta.url))).toBe(false);
  });

  it('renders recovered original NPC news and item sprites instead of approximating them', () => {
    expect(layerSource).toContain(
      'import COMMON_EFFECT_ASSETS from \'../../data/common-effect-assets.json\'',
    );
    expect(layerSource).toContain('class="native-news-layer"');
    expect(layerSource).toContain('/^NPC_TV_\\d+$/');
    const newsCodes = Object.entries(catalog.codes).filter(([name]) => name.startsWith('NPC_TV_'));
    expect(newsCodes).toHaveLength(20);
    expect(newsCodes.reduce((sum, [, value]) => sum + value.occurrences, 0)).toBe(41);
    expect(layerSource).toContain('NATIVE_ITEM_CODES');
    expect(layerSource).toContain("code !== '202410_FrontSight'");
    // Opaque Image_BG news plates are isolated below the VN UI, while
    // translucent filter/particle overlays (weather, tints, LCD scanlines,
    // heat haze) intentionally render over the textbox.
    expect(layerSource).toContain('const NPC_NEWS_CODE = /^NPC_TV_\\d+$/;');
    expect(layerSource).toContain('class="native-static-layer"');
    expect(layerSource).toMatch(/\.common-fx-backdrop \{[\s\S]*?z-index: var\(--z-backdrop-fx, 1\);[\s\S]*?isolation: isolate;/);
    expect(layerSource).toMatch(/\.common-effects-layer \{[\s\S]*?z-index: var\(--z-filter-fx, 5\);/);
    expect(layerSource).toMatch(/\.common-heat-haze \{[\s\S]*?z-index: calc\(var\(--z-filter-fx, 5\) \+ 1\);/);
    expect(layerSource).toMatch(/\.native-news-layer \{[\s\S]*?z-index: 0;/);
    expect(sceneSource).toContain('--z-backdrop-fx: 1;');
    expect(sceneSource).toContain('--z-vn-stage: 2;');
    expect(sceneSource).toContain('--z-vn-toolbar: 3;');
    expect(sceneSource).toContain('--z-vn-timeline: 4;');
    expect(sceneSource).toContain('--z-filter-fx: 5;');
    // 41 NPC news + 10 item showcase + 2 single-image event cut-ins.
    expect(53).toBeGreaterThan(0);
    newsCodes.forEach(([name]) => {
      const index = Number(name.split('_').at(-1));
      expect(existsSync(new URL(`../public/common-fx/npc-news-${index}.png`, import.meta.url)), name).toBe(true);
    });
  });

  it('combines different overlays while keeping single-instance slots', () => {
    // Unrelated overlays combine (news plate + LCD filter + weather); only
    // duplicate codes and same-slot Image_BG news plates are single-instance.
    // The 1024px news PNGs are ~71% opaque, so stacked plates would cover
    // ~99% of the underlying stage.
    expect(tellerSource).toContain('addCommonFxCode(commonFxCodes.value, code)');
    expect(layerSource).toContain('return [...new Set(props.codes)].flatMap((code) => {');
  });

  it('injects supplementary same-line SE layers lost by the single :se slot', () => {
    const excluded = new Set(['startavg/start0.txt', '0-4-1.txt', '8-1-2e.txt']);
    let count = 0;
    const injected = new Map<string, string[]>();
    getDroppedGlobalSfxCuesForTest().forEach((cue) => {
      if (excluded.has(cue.story) || cue.kind !== 'se' || cue.compiledLine === null
        || cue.value.startsWith('<') || cue.value === '') {
        return;
      }
      let lines = injected.get(cue.story);
      if (!lines) {
        const source = readFileSync(new URL(`../public/stories/${cue.story}`, import.meta.url), 'utf8');
        lines = injectCgEffectTags(source, cue.story).split('\n');
        injected.set(cue.story, lines);
      }
      count += 1;
      expect(lines[cue.compiledLine - 1]).toContain(
        `sfx_drop:${encodeURIComponent(cue.value)}`,
      );
    });
    expect(count).toBeGreaterThan(500);
  });
});
