/**
 * Builds the generated Storyline Connections data for chapters that do not
 * have a hand-authored map, and fills in readable titles for raw script names.
 *
 * Usage:
 *   pnpm build-storyline-maps
 *
 * The cutscene interpreter snapshot is only needed when regenerating. The
 * generated JSON is checked in, so normal installs/builds do not need it.
 * Override its location with GF_INTERPRETER_DIR if necessary.
 */
import fs from 'node:fs';
import path from 'node:path';

interface Story {
  name: string;
  description?: string;
  files: (string | string[])[];
}

interface Chapter {
  name: string;
  description?: string;
  stories: Story[];
}

type ChapterType = (
  'main' | 'event' | 'colab' | 'bonding' | 'upgrading'
  | 'anniversary' | 'anniversary5' | 'anniversary4' | 'anniversary3' | 'skin'
  | 'help'
);

type Chapters = Record<ChapterType, Chapter[]>;

interface InterpEpisode {
  name: string;
  parts: string[];
  part_names?: (string | null)[];
}

interface InterpGroup {
  name: string;
  episodes: InterpEpisode[];
}

interface InterpDb {
  story: Record<string, InterpGroup[]>;
}

interface Occurrence {
  groupKey: string;
  episodeIndex: number;
  partIndex: number;
}

interface GeneratedEdge {
  source: string;
  target: string;
}

interface GeneratedMap {
  type: ChapterType;
  name: string;
  source: 'interpreter' | 'catalog';
  sourceGroup?: string;
  groups: string[][];
  edges: GeneratedEdge[];
}

interface TypeStats {
  total: number;
  hand: number;
  generated: number;
  interpreter: number;
  catalog: number;
}

const root = process.cwd();
const interpreterDir = process.env.GF_INTERPRETER_DIR
  ?? path.join(root, '.scratch/gfl-interpreter/gfl-cutscene-interpreter-master');
const chapterPath = path.join(root, 'src/assets/chapters.json');
const publicChapterPath = path.join(root, 'public/stories/chapters.json');
const databasePath = path.join(interpreterDir, 'chapterDatabase.json');
const outputPath = path.join(root, 'src/data/storyline-maps.json');

const chapterTypes: ChapterType[] = [
  'main', 'event', 'colab', 'bonding', 'upgrading',
  'anniversary', 'anniversary5', 'anniversary4', 'anniversary3', 'help', 'skin',
];

// Keep the existing hand-authored maps in edges.ts. The generator only fills
// the gaps; these ids are checked against it at runtime by the unit tests.
const HAND_AUTHORED = new Set([
  'main::EP. 10.5 Singularity',
  'main::EP. 10.75 Continuum Turbulence',
  'main::EP. 11.5 Isomer',
  'main::EP. 11.75 Shattered Connexion',
  'main::EP. 12.5 Polarized Light',
]);

// Operation Cube was renumbered from -6-* to -1-* in the mirrored script
// bundle. Its interpreter group also contains the later -7-* Blindfold files.
const RENAMED_CHAPTERS: Record<string, {
  groupName: string;
  fromPrefix: string;
  toPrefix: string;
}> = {
  'main::EP. 5.5 Operation Cube': {
    groupName: 'CH. 5.5: Operation Cube+',
    fromPrefix: '-1-',
    toPrefix: '-6-',
  },
};

// Audited gameplay-only stages: rules, ranking/score explanations, combat
// tutorials without a story scene, resource notifications and stage-clear
// reward messages. Anything with character dialogue or narrative flavour is
// kept (see docs/storyline-map-audit.md for the full audit record).
const REMOVED_STORIES = new Set([
  // EP. 11.75 Shattered Connexion (combat warnings/tutorials without story)
  '-33-51-4-point13117.txt', '-33-52-4-point13142.txt', '-33-62-4-point13467.txt',
  '-33-x1-4-point.txt', '-33-x2-4-point.txt', '-33-x3-4-point.txt',
  'battleavg/-33-44-1first.txt',
  // EP. 12.5 Polarized Light (scoring/ranking tips and HOC warnings)
  '-36-3-12-point90429.txt', '-36-3-14-point90521.txt', '-36-3-16-point90564.txt',
  '-36-3-38-point90883.txt', '-36-3-30-point90663.txt', '-36-ext-point70301.txt',
  '-36-ext-point90935.txt',
  // EP. 13.25 Dual Randomness: ranking-map junk, Snake Eater EX puzzle rules
  // and the Ange/Morridow jumping tutorial are gameplay-only.
  '-41-3-4-ex99point92405.txt',
  '-41-4-4-ex99point92686.txt',
  'battleavg/-41-specoalbattletips.txt',
  // EP. 13.5 Mirror Stage
  '-44-ext-01.txt', '-44-ext-02.txt', // ranking-map scoring rules
  '-44-ext-03.txt', '-44-ext-04.txt', // Operation Mistbuster zone instructions
  '-44-l-c-1-3h.txt', '-44-l-c-4-4_w.txt', // map hint / failure message
  '-44-l-c-1-4.txt', // map marker secret popup, no story
  '-44-l-c-d24-3-1.txt', '-44-l-c-d24-3-2.txt', '-44-l-c-di4-3.txt', // decryption progress popups
  '-44-t1-2-ex.txt', '-44-t2-1-ex.txt', '-44-t4-1-ex.txt', '-44-t4-2-ex.txt',
  '-44-t4-3-ex.txt', '-44-t4-4-ex.txt', '-44-t4-5-ex.txt', '-44-t2-3-ex .txt',
  // EP. 13.75 Poincaré Recurrence
  '-48-ext-01.txt', '-48-ext-4-1.txt', '-48-ext-4-3.txt', '-48-ext-4-4.txt',
  '-48-ext-5-2-2.txt', '-48-ext-5-2-3.txt', '-48-ext-5-2-4.txt', '-48-ext-5-2.txt',
  '-48-ext-5-3-2.txt', '-48-ext-5-3.txt', '-48-ext-5-4.txt', '-48-ext-6-1-2.txt',
  '-48-ext-6-1.txt', '-48-ext-6-2.txt', '-48-ext-6-3-2.txt', '-48-ext-6-3.txt',
  '-48-ext-6-4-2.txt', '-48-ext-6-4.txt', '-48-fixguide.txt',
  // EP. 13.8 Fixed Point
  '-51-ext-1-2.txt', '-51-ext-2-1.txt', '-51-ext-2-2-2.txt', '-51-ext-2-2.txt',
  '-51-ext-2-3.txt', '-51-ext-3-1.txt', '-51-ext-3-2.txt', '-51-ext-3-3.txt',
  '-51-ext-3-3-2.txt', '-51-ext-3-4.txt', '-51-rabbit-tip1.txt',
  'battleavg/-51-4-1-spetip.txt',
  '-51-4-1-env.txt', '-51-4-1-success.txt', '-51-4-3-env.txt', '-51-4-3-epup.txt',
  '-51-4-5-env1.txt', '-51-4-5-env2.txt', '-51-4-5-env3.txt', '-51-4-5-env4.txt',
  '-51-4-5-env5.txt', '-51-4-5-env6.txt', '-51-4-5-env7.txt',
  '-51-4-5-2env1.txt', '-51-4-5-2env2.txt', '-51-4-5-2env3.txt', '-51-4-5-2env4.txt',
  '-51-4-5-2env5.txt', '-51-4-5-2env6.txt', '-51-4-5-2env7.txt', '-51-4-5-2env8.txt',
  '-51-4-5-2env9.txt', '-51-5-1.txt', '-51-5-2.txt',
  // EP. 13.9 Longitudinal Strain
  '-54-0-1.txt', '-54-0-2.txt', '-54-ext-a3-3.txt', '-54-ext-a4.txt',
  '-54-ext-b1.txt', '-54-ext-c5.txt', '-54-alltip_ar18_2.txt',
  '-54-ext-b3-1.txt', '-54-ext-b3-2.txt', '-54-ext-b3-3.txt', '-54-ext-b3-4.txt',
  // EP. 14 Slow Shock
  '-58-ex-final.txt', '-58-ux-final.txt', '-58-bmp-guide.txt',
  '-58-ext-09-1.txt', '-58-ext-09-2.txt', '-58-ext-09-3.txt', '-58-ext-11-1.txt',
  '-58-ext-34-1.txt', '-58-ext-38-1.txt', '-58-ext-38-2.txt', '-58-ext-40-1.txt',
  '-58-ext-42-1.txt', '-58-ext-47-1.txt', '-58-ext-48-1.txt', '-58-f7-ext1.txt',
  // EP. 13.95 Eclipses & Saros
  '-56-l3t-1.txt', '-56-l3t-2.txt', '-56-l4s-1.txt', '-56-l4s-2.txt',
  '-56-l4s-3.txt', '-56-l4t-1.txt',
  // EP. 15.1 / 15.3 / 15.4 / 15.5 / 15.6 / 15.7 / 15.8 / 15.9
  '-68-ext-1.txt', '-70-ext-2-1.txt', '-70-ext-4-1.txt', '-70-ext-5-1.txt',
  '-71-15-ext.txt', '-71-22-ext-1.txt', '-71-22-ext-2.txt', '-71-22-ext-3.txt',
  '-72-ext-1-1.txt', '-74-ext-01.txt', '-74-ext-2-1.txt', '-74-ext-2-2.txt',
  '-74-ext-2-3.txt', '-74-ext-2-4.txt', '-75-ext-01.txt', '-75-ext-03.txt',
  '-76-ext-01.txt', '-76-ext-03.txt', '-76-ext-05.txt', '-77-ext-01.txt',
  // Event: Uncategorized gameplay/tutorial/status files
  'battleavg/-scar-tips.txt', 'battleavg/-slg-specialbattletips.txt',
  'battleavg/-slg-specialbattletips1-2.txt', 'battleavg/-slg-specialbattletips1.txt',
  'battleavg/-slg-specialbattletips2.txt', 'battleavg/-slg-specialbattletips3.txt',
  'battleavg/-y-px4boss.txt', 'battleavg/-yurine-boss.txt',
  'battleavg/vehicle_tank_tip1.txt', 'battleavg/vehicle_tank_tip2.txt',
  'battleavg/vehicle_warjack_tip1.txt',
  'daily_bonus_tips1.txt', 'daily_bonus_tips2.txt', 'daily_bonus_tips3.txt',
  'dailybonusguide-01.txt', 'dailybonusguide-02.txt', 'depguide-01.txt',
  'zlsr_leveltip1.txt', 'zlsr_leveltip2.txt', 'zlsr_leveltip3.txt',
  // Event: Lost in Thoughts blending tutorial/messages
  '-61-ext-1.txt', '-61-ext-11444.txt', '-61-ext-2.txt', '-61-ext-a1.txt',
  '-61-ext-a2.txt', '-61-ext-a2h.txt', '-61-ext-a3.txt', '-61-ext-b1.txt',
  '-61-ext-b1h.txt', '-61-ext-b2.txt', '-61-ext-b3.txt', '-61-ext-c1.txt',
  '-61-ext-guide.txt',
  // Colab: minigame instructions without a story scene
  'battleavg/-43-specialbattletips.txt', '-43-t0-ex.txt', '-43-t2-ex.txt',
  '-46-mn-t1.txt', '-46-mn-t2.txt', '-46-mn-t3.txt',
  'battleavg/-46-mn-t1.txt', 'battleavg/-46-mn-t2.txt', 'battleavg/-46-mn-t3.txt',
  '-73-ext-1.txt', '-73-guide-special1.txt', '-73-guide-special2.txt',
  '-73-guide-special3.txt', '-73-guide-special4.txt',
]);
// Kept intentionally even though the filename looks like a tip/tutorial:
// -41-specoalbattletips has a J/Angelia/Morridow scene; -36-5-ex plus
// battleavg/-36-specialbattletips has M4A1's speech; -31/-32 specialbattletips
// have character dialogue; -51-4-2-tip/-51-4-5-tip1 are story scenes.

// Pure gameplay hint/status files bundled inside otherwise narrative stories.
// They are pruned from the story's files array, leaving the story intact.
const REMOVED_FILES = new Set([
  '9-2-4n-point12571.txt',
  '12-1-4-point90005.txt', '12-1-4-point90009.txt', '12-2-4-point90087.txt',
  '12-1-1e-point90271.txt', '12-1-1e-point90278.txt',
  '13-ext13-1-point91126.txt', '13-ext13-3e-point91432.txt',
  '13-ext13-3-point91264.txt', '13-ext13-5-point91320.txt',
  '13-ext13-6-point91347.txt', '13-ext13-1e-point91358.txt',
  '-41-3-4-ex99point92495.txt',
  '-44-l-c-1-1.txt',
  '-32-ext-2-1-point94524.txt', '-32-ext-4-1.txt', '-32-ext-6-1.txt',
  'battleavg/-52-dxg.txt',
]);

// Chinese-only later chapters translated from the Chinese mirror catalog.
// Files absent from the mirror (15.9 extras) keep their cleaned fallback.
const MIRROR_TITLES: Record<string, string> = {
  '-77-1-1.txt': 'Countless Paths',
  '-76-a-2.txt': 'Ashen Paradise',
  '-76-a-4.txt': "The Devil's First Birth",
  '-76-a-6.txt': 'Truth',
  '-76-a-8.txt': 'Echo of the Goddess',
  '-76-a-10.txt': 'Honors',
  '-76-a-12.txt': 'Blood-Stained Venus',
  '-76-a-14.txt': 'King vs. King',
  '-76-a-16.txt': 'Reichenbach Symphony I',
  '-76-a-18.txt': 'Reichenbach Symphony II',
  '-76-a-20.txt': 'The Chess Player',
  '-77-a-2.txt': 'The Lights in the Sky Are All Stars',
  '-77-a-4.txt': 'New World',
  '-77-a-6.txt': 'Beyond the Endless Dark',
  '-77-a-8.txt': 'Prologue to the Beginning and the End',
  '-77-a-10.txt': 'THE REAL FOLKBLUES (Part 1)',
  '-77-a-12.txt': 'THE REAL FOLKBLUES (Part 2)',
  '-77-a-14.txt': 'Phantoms of Youth',
  '-77-a-16.txt': 'The Arrival of the Promised Day',
  '-77-a-18.txt': 'My Best Friend',
  '-77-a-20.txt': 'The Challengers',
  '-77-a-22.txt': 'Eclipse',
  '-77-a-24.txt': 'Hellfire',
  '-77-a-26.txt': 'Awakening',
  '-77-a-28.txt': 'Initialization',
  '-77-a-30.txt': 'A Gentle Goodbye',
  '-77-a-32.txt': 'From the New World',
  '-77-a-34.txt': 'The End of the Dream',
  '-77-a-44.txt': "Journey's End",
  '-77-a-46.txt': 'A Perfect World',
  '-77-a-48.txt': 'Re;',
};

const norm = (file: string) => file.replace(/\\/g, '/').toLowerCase();
const chapterId = (type: ChapterType, name: string) => `${type}::${name}`;
const filesOf = (story: Story) => story.files.map((file) => (
  typeof file === 'string' ? file : file[0]
));

function main() {
  const chapters = JSON.parse(fs.readFileSync(chapterPath, 'utf8')) as Chapters;
  const db = JSON.parse(fs.readFileSync(databasePath, 'utf8')) as InterpDb;
  const originalFiles = new Set<string>();
  chapterTypes.forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      chapter.stories.forEach((story) => filesOf(story).forEach((file) => originalFiles.add(file)));
    });
  });

  function stripOrdinalPrefix(title: string, type: ChapterType, chapterName: string): string {
    let result = title
      .replace(/^\s*\d+\s*[-–—]\s+/, '')
      .replace(/^\s*\d+-(?:α|β|γ)\d+\s+/u, '')
      .replace(/^\s*\d+-[A-Za-z]\d+\s+/, '');
    if (type === 'main' && chapterName.includes('13.9')) {
      const rest = result.replace(/^\s*\d+\s+/, '');
      if (rest !== result && /^[A-Za-z0-9]/.test(rest) && !/^[A-Z]\s/.test(rest)) {
        result = rest;
      }
    }
    return result.trim() || title;
  }

  let mirrorTitlesApplied = 0;
  let ordinalTitlesChanged = 0;
  let storiesRemoved = 0;
  let secondaryFilesRemoved = 0;
  chapterTypes.forEach((type) => {
    const list = chapters[type] ?? [];
    list.forEach((chapter) => {
      const targetChapter = chapter;
      targetChapter.stories = targetChapter.stories.filter((story) => {
        const files = filesOf(story);
        if (files.length === 0 || REMOVED_STORIES.has(files[0])) {
          storiesRemoved += 1;
          return false;
        }
        return true;
      });
      targetChapter.stories.forEach((story) => {
        const targetStory = story;
        const before = targetStory.files.length;
        targetStory.files = targetStory.files.filter((file) => {
          const key = typeof file === 'string' ? file : file[0];
          return !REMOVED_FILES.has(key);
        });
        secondaryFilesRemoved += before - targetStory.files.length;
        const primary = filesOf(targetStory)[0];
        if (MIRROR_TITLES[primary] && targetStory.name !== MIRROR_TITLES[primary]) {
          targetStory.name = MIRROR_TITLES[primary];
          mirrorTitlesApplied += 1;
        }
        const cleaned = stripOrdinalPrefix(targetStory.name, type, targetChapter.name);
        if (cleaned !== targetStory.name) {
          targetStory.name = cleaned;
          ordinalTitlesChanged += 1;
        }
      });
    });
  });

  const occurrences = new Map<string, Occurrence[]>();
  Object.entries(db.story).forEach(([grp, groups]) => {
    groups.forEach((group, gi) => {
      group.episodes.forEach((episode, episodeIndex) => {
        episode.parts.forEach((part, partIndex) => {
          const key = norm(part);
          const list = occurrences.get(key) ?? [];
          list.push({ groupKey: `${grp}|${gi}`, episodeIndex, partIndex });
          occurrences.set(key, list);
        });
      });
    });
  });

  function findGroup(groupName: string): { key: string; group: InterpGroup } | undefined {
    const entries = Object.entries(db.story);
    for (let gi = 0; gi < entries.length; gi += 1) {
      const [grp, groups] = entries[gi];
      const index = groups.findIndex((group) => group.name === groupName);
      if (index >= 0) {
        return { key: `${grp}|${index}`, group: groups[index] };
      }
    }
    return undefined;
  }

  function meaningfulTitle(value: string | null | undefined): value is string {
    if (typeof value !== 'string') {
      return false;
    }
    const title = value.trim();
    if (title === '') {
      return false;
    }
    if (/\.txt$/i.test(title) || /^-\d/.test(title) || /^\d+$/.test(title)) {
      return false;
    }
    if (/^\?+(\s|$)/.test(title)) {
      return false;
    }
    if (/^Unused part\?/i.test(title)) {
      return false;
    }
    return true;
  }

  function cleanedFileTitle(file: string): string {
    const segments = file.split('/');
    const base = segments.pop() ?? file;
    const stem = base.replace(/\.txt$/i, '');
    const folder = segments.length > 0 ? segments[segments.length - 1] : '';
    const decorate = (value: string) => value
      .replace(/^[\s\-_]+/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter((token) => token !== '')
      .map((token) => token[0].toUpperCase() + token.slice(1))
      .join(' ');
    // A bare "1" or "6 1" is not a useful title; keep its folder for context.
    const needsFolder = folder !== '' && folder.toLowerCase() !== 'battleavg'
      && /^[\d\s]+$/.test(stem.replace(/[-_]+/g, ' '));
    const title = decorate(stem);
    if (needsFolder) {
      return `${decorate(folder)} ${title}`.trim();
    }
    return title;
  }

  // Mirrors the raw-name detection in chapterData.ts, but distinguishes
  // genuinely numeric display names (e.g. anniversary "416") from numeric
  // artifacts that have an interpreter title to replace them.
  function rawNameKind(name: string, story: Story): 'strong' | 'numeric' | null {
    const clean = name.trim();
    if (clean === '') {
      return 'strong';
    }
    if (/\.txt$/i.test(clean) || /^-\d/.test(clean)) {
      return 'strong';
    }
    if (/^\d+$/.test(clean)) {
      return 'numeric';
    }
    const first = filesOf(story)[0] ?? '';
    const base = first.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
    if (base !== '' && clean.toLowerCase() === base.toLowerCase()) {
      return 'strong';
    }
    if (clean === first || /^(battleavg|letters|memoir|fetter|skin)[/\\]/i.test(clean)) {
      return 'strong';
    }
    return null;
  }

  interface FilePosition {
    episodeIndex: number;
    partIndex: number;
  }

  function buildChapter(type: ChapterType, chapter: Chapter): {
    map?: GeneratedMap;
    titleChanges: { from: string; to: string }[];
    rawRemaining: string[];
  } {
    const id = chapterId(type, chapter.name);
    const nodes = chapter.stories.map((story, index) => {
      const files = filesOf(story);
      return {
        index, story, files, key: files[0],
      };
    });
    const nodeKeys = nodes.map((node) => node.key);
    const nodeIndex = new Map(nodeKeys.map((key, index) => [key, index]));

    // Pick the interpreter group this chapter came from by exact (normalized)
    // file overlap. Skin anthologies are deliberately catalog-ordered: each
    // character chapter is a small independent sequence, not one episode per
    // skin.
    let primaryKey: string | undefined;
    let primaryGroup: InterpGroup | undefined;
    let primaryLabel: string | undefined;
    const renamed = RENAMED_CHAPTERS[id];
    if (renamed) {
      const found = findGroup(renamed.groupName);
      if (found) {
        primaryKey = found.key;
        primaryGroup = found.group;
        primaryLabel = found.group.name;
      }
    } else if (type !== 'skin') {
      const counts = new Map<string, number>();
      chapter.stories.forEach((story) => {
        filesOf(story).forEach((file) => {
          const matches = occurrences.get(norm(file)) ?? [];
          const seen = new Set<string>();
          matches.forEach((match) => {
            if (!seen.has(match.groupKey)) {
              seen.add(match.groupKey);
              counts.set(match.groupKey, (counts.get(match.groupKey) ?? 0) + 1);
            }
          });
        });
      });
      const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      const totalFiles = chapter.stories.reduce((sum, story) => sum + story.files.length, 0);
      const threshold = Math.max(2, Math.floor(totalFiles * 0.25));
      if (ranked.length > 0 && ranked[0][1] >= threshold) {
        const [top] = ranked[0];
        primaryKey = top;
        const [grp, gi] = primaryKey.split('|');
        primaryGroup = db.story[grp][Number(gi)];
        primaryLabel = primaryGroup.name;
      }
    }

    function occurrencesForFile(file: string): Occurrence[] {
      let key = norm(file);
      if (renamed && key.startsWith(renamed.fromPrefix)) {
        key = `${renamed.toPrefix}${key.slice(renamed.fromPrefix.length)}`;
      }
      const all = occurrences.get(key) ?? [];
      if (primaryKey) {
        return all.filter((entry) => entry.groupKey === primaryKey);
      }
      return [];
    }

    const nodePosition = new Map<string, FilePosition>();
    nodes.forEach((node) => {
      let best: FilePosition | undefined;
      node.files.forEach((file) => {
        occurrencesForFile(file).forEach((entry) => {
          if (!best
            || entry.episodeIndex < best.episodeIndex
            || (entry.episodeIndex === best.episodeIndex && entry.partIndex < best.partIndex)) {
            best = { episodeIndex: entry.episodeIndex, partIndex: entry.partIndex };
          }
        });
      });
      if (best) {
        nodePosition.set(node.key, best);
      }
    });

    // Titles: only replace raw script names. Good existing titles are kept.
    const titleChanges: { from: string; to: string }[] = [];
    const rawRemaining: string[] = [];
    if (primaryGroup) {
      nodes.forEach((node) => {
        const kind = rawNameKind(node.story.name, node.story);
        if (!kind || (kind === 'numeric' && !['main', 'event', 'colab'].includes(type))) {
          return;
        }
        const { story } = node;
        let partTitle: string | undefined;
        let episodeTitle: string | undefined;
        node.files.forEach((file) => {
          occurrencesForFile(file).forEach((entry) => {
            const episode = primaryGroup!.episodes[entry.episodeIndex];
            const rawPartTitle = (episode.part_names ?? [])[entry.partIndex];
            if (!partTitle && meaningfulTitle(rawPartTitle)) {
              partTitle = rawPartTitle.trim();
            }
            if (!episodeTitle && meaningfulTitle(episode.name)) {
              episodeTitle = episode.name.trim();
            }
          });
        });
        const candidate = partTitle ?? episodeTitle;
        if (candidate) {
          if (candidate !== story.name) {
            titleChanges.push({ from: story.name, to: candidate });
            story.name = candidate;
          }
        } else if (kind === 'strong') {
          const fallback = cleanedFileTitle(node.key);
          if (fallback && fallback !== story.name) {
            titleChanges.push({ from: story.name, to: fallback });
            story.name = fallback;
          }
        }
        if (kind) {
          rawRemaining.push(node.key);
        }
      });
    } else {
      nodes.forEach((node) => {
        const kind = rawNameKind(node.story.name, node.story);
        if (kind === 'strong'
          || (kind === 'numeric' && ['main', 'event', 'colab'].includes(type))) {
          const { story } = node;
          const fallback = cleanedFileTitle(node.key);
          if (fallback && fallback !== story.name) {
            titleChanges.push({ from: story.name, to: fallback });
            story.name = fallback;
          }
        }
        if (kind && (kind === 'strong' || ['main', 'event', 'colab'].includes(type))) {
          rawRemaining.push(node.key);
        }
      });
    }

    if (HAND_AUTHORED.has(id)) {
      return { map: undefined, titleChanges, rawRemaining };
    }

    let flows: string[][] = [];
    let source: GeneratedMap['source'] = 'catalog';

    if (primaryGroup && nodePosition.size > 0) {
      source = 'interpreter';
      const flowByEpisode = new Map<number, { key: string; sort: number; index: number }[]>();
      primaryGroup.episodes.forEach((_, episodeIndex) => flowByEpisode.set(episodeIndex, []));
      nodes.forEach((node) => {
        const position = nodePosition.get(node.key);
        if (position) {
          flowByEpisode.get(position.episodeIndex)!.push({
            key: node.key,
            sort: position.partIndex,
            index: node.index,
          });
        }
      });

      // Unmatched local extras attach to the flow of the nearest mapped
      // neighbour in catalog order, preserving their relative placement.
      const unmatched = nodes.filter((node) => !nodePosition.has(node.key));
      unmatched.forEach((node) => {
        let previous: { index: number; position: FilePosition } | undefined;
        let next: { index: number; position: FilePosition } | undefined;
        nodes.forEach((other) => {
          const position = nodePosition.get(other.key);
          if (!position) {
            return;
          }
          if (other.index < node.index
            && (!previous || other.index > previous.index)) {
            previous = { index: other.index, position };
          }
          if (other.index > node.index && (!next || other.index < next.index)) {
            next = { index: other.index, position };
          }
        });
        const targetEpisode = previous?.position.episodeIndex
          ?? next?.position.episodeIndex
          ?? 0;
        let sort: number;
        if (previous && next && next.position.episodeIndex === previous.position.episodeIndex
          && next.position.partIndex > previous.position.partIndex) {
          const span = next.position.partIndex - previous.position.partIndex;
          const offset = (node.index - previous.index) / (next.index - previous.index);
          sort = previous.position.partIndex + span * offset;
        } else if (previous) {
          sort = previous.position.partIndex + (node.index - previous.index) * 0.001;
        } else if (next) {
          sort = next.position.partIndex - (next.index - node.index) * 0.001;
        } else {
          sort = node.index;
        }
        flowByEpisode.get(targetEpisode)!.push({
          key: node.key,
          sort,
          index: node.index,
        });
      });

      // Main story chapters list Normal/Emergency/Midnight as separate game
      // modes. Each mode is its own linear flow instead of one giant chain.
      const modeOf = (name: string) => {
        const match = /^(Normal|Emergency|Midnight)\b/.exec(name);
        return match ? match[1] : undefined;
      };
      const episodeModes = primaryGroup.episodes.map((episode) => modeOf(episode.name));
      const allModes = episodeModes.every((mode) => mode !== undefined);
      const uniqueModes = new Set(episodeModes);
      if (type === 'main' && allModes && uniqueModes.size > 1) {
        flows = [...uniqueModes].map((mode) => {
          const entries = [...flowByEpisode.entries()]
            .filter(([episodeIndex]) => episodeModes[episodeIndex] === mode)
            .flatMap(([episodeIndex, list]) => list.map((entry) => ({
              ...entry,
              sort: episodeIndex * 10000 + entry.sort,
            })))
            .sort((a, b) => a.sort - b.sort || a.index - b.index);
          return entries.map((entry) => entry.key);
        });
      } else {
        const orderedFlows = [...flowByEpisode.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([episodeIndex, list]) => ({
            episodeIndex,
            keys: list
              .sort((a, b) => a.sort - b.sort || a.index - b.index)
              .map((entry) => entry.key),
          }))
          .filter((flow) => flow.keys.length > 0);
        // Persistent perspective markers in the interpreter's episode names:
        // "C. Side I" / "A. Side I" (Dual Randomness) and "Episode 1A" /
        // "Episode 1B" (Mirror Stage). Interpreter notes say these are
        // concurrent perspectives, so keep each perspective as one lane
        // instead of leaving every episode as its own isolated lane.
        const sideKey = (name: string) => {
          const side = /^([A-Z])\. Side\b/.exec(name);
          if (side) return side[1];
          const episode = /^Episode \d+([A-Z])\b/.exec(name);
          return episode ? episode[1] : undefined;
        };
        const withSides = orderedFlows.map((flow) => ({
          ...flow,
          side: sideKey(primaryGroup!.episodes[flow.episodeIndex].name),
        }));
        const sideCount = new Set(withSides.map((flow) => flow.side).filter(Boolean)).size;
        if (sideCount >= 2) {
          const laneBySide = new Map<string, string[]>();
          withSides.forEach((flow) => {
            if (!flow.side) return;
            const lane = laneBySide.get(flow.side) ?? [];
            lane.push(...flow.keys);
            laneBySide.set(flow.side, lane);
          });
          flows = [
            ...laneBySide.values(),
            ...withSides.filter((flow) => !flow.side).map((flow) => flow.keys),
          ];
        } else {
          flows = orderedFlows.map((flow) => flow.keys);
        }
      }

      // Merge singleton episode flows into a neighbouring flow so no chapter
      // is rendered as a grid of edgeless orphan nodes.
      if (flows.length > 1) {
        const merged: string[][] = [];
        let pending: string[] = [];
        flows.forEach((flow) => {
          if (flow.length >= 2) {
            merged.push([...pending, ...flow]);
            pending = [];
          } else {
            pending = [...pending, ...flow];
          }
        });
        if (pending.length > 0) {
          if (merged.length > 0) {
            merged[merged.length - 1].push(...pending);
          } else {
            merged.push(pending);
          }
        }
        flows = merged;
      }
    }

    if (flows.length === 0) {
      flows = [nodeKeys];
      source = 'catalog';
    }

    // Defensive: make sure every node is represented exactly once, even if
    // interpreter data contained unexpected duplicates or omissions.
    const seen = new Set<string>();
    flows = flows.map((flow) => flow.filter((key) => {
      if (!nodeIndex.has(key) || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })).filter((flow) => flow.length > 0);
    nodes.forEach((node) => {
      if (!seen.has(node.key)) {
        if (flows.length === 0) {
          flows.push([node.key]);
        } else {
          flows[flows.length - 1].push(node.key);
        }
        seen.add(node.key);
      }
    });

    // Tiny branchless interludes (fewer than 10 spoken/narrated paragraphs)
    // are part of the previous scene, not a separate map node. Merge their
    // files into the preceding story node so they still read in sequence.
    const paragraphs = (file: string) => {
      try {
        const text = fs.readFileSync(path.join(root, 'public/stories', file), 'utf8');
        return (text.match(/<p>(?!<\/p>).*?<\/p>/g) ?? []).length;
      } catch {
        return 99;
      }
    };
    const storiesByKey = new Map(
      chapter.stories.map((story) => [filesOf(story)[0], story]),
    );
    const shortKeys = new Set(
      [...storiesByKey].filter(([key]) => paragraphs(key) < 10).map(([key]) => key),
    );
    if (['main', 'event', 'colab'].includes(type)) {
      const sourceChapter = chapter;
      flows = flows.map((flow) => {
        const kept: string[] = [];
        flow.forEach((key) => {
          const previous = kept.length > 0 ? kept[kept.length - 1] : undefined;
          if (previous && shortKeys.has(key)) {
            const host = storiesByKey.get(previous);
            const extra = storiesByKey.get(key);
            if (host && extra) {
              host.files.push(...extra.files);
              storiesByKey.delete(key);
              sourceChapter.stories = sourceChapter.stories.filter((story) => story !== extra);
              return;
            }
          }
          kept.push(key);
        });
        return kept;
      }).filter((flow) => flow.length > 0);
    }

    const edges: GeneratedEdge[] = [];
    flows.forEach((flow) => {
      for (let i = 0; i + 1 < flow.length; i += 1) {
        edges.push({ source: flow[i], target: flow[i + 1] });
      }
    });
    // Interpreter episodes are listed in curated reading order. Connect each
    // generated lane to the next lane in that order so the map is a connected
    // reading path rather than a stack of unrelated components. Hand-authored
    // Do not invent reading-order bridges between unrelated flows. If there is
    // no evidence connecting two flows, they stay visibly separate lanes.
    const groups = flows.map((flow) => [flow[0]]);
    return {
      map: {
        type,
        name: chapter.name,
        source,
        ...(source === 'interpreter' && primaryLabel ? { sourceGroup: primaryLabel } : {}),
        groups,
        edges,
      },
      titleChanges,
      rawRemaining,
    };
  }

  const generated: Record<string, GeneratedMap> = {};
  const stats = {
    chapters: 0,
    byType: {} as Record<string, TypeStats>,
    titleChanges: 0,
    rawNames: 0,
    rawRemaining: [] as string[],
  };
  chapterTypes.forEach((type) => {
    const list = chapters[type] ?? [];
    stats.byType[type] = {
      total: list.length, hand: 0, generated: 0, interpreter: 0, catalog: 0,
    };
    list.forEach((chapter) => {
      const id = chapterId(type, chapter.name);
      stats.chapters += 1;
      const result = buildChapter(type, chapter);
      stats.titleChanges += result.titleChanges.length;
      if (result.rawRemaining.length > 0) {
        stats.rawNames += result.rawRemaining.length;
      }
      if (HAND_AUTHORED.has(id)) {
        stats.byType[type].hand += 1;
      } else if (result.map) {
        generated[id] = result.map;
        stats.byType[type].generated += 1;
        stats.byType[type][result.map.source] += 1;
      }
    });
  });

  chapters.main.forEach((chapter) => {
    if (chapter.name === 'EP. 10.5 Singularity') {
      const keys = chapter.stories.map((story) => filesOf(story)[0]);
      if (keys.includes('undefined')) {
        throw new Error('missing node key');
      }
    }
  });

  const output = {
    version: 1,
    description: 'Generated Storyline Connections maps for chapters without hand-authored edges. See test/build-storyline-maps.ts.',
    chapters: generated,
  };
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

  const serialized = JSON.stringify(chapters);
  fs.writeFileSync(chapterPath, serialized);
  fs.writeFileSync(publicChapterPath, serialized);

  const referenced = new Set<string>();
  chapterTypes.forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      chapter.stories.forEach((story) => filesOf(story).forEach((file) => referenced.add(file)));
    });
  });
  const storiesDir = path.join(root, 'public/stories');
  let filesDeleted = 0;
  originalFiles.forEach((file) => {
    if (referenced.has(file)) return;
    const target = path.resolve(storiesDir, file);
    if (!target.startsWith(path.resolve(storiesDir) + path.sep)) {
      throw new Error(`refusing to delete outside stories directory: ${file}`);
    }
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
      filesDeleted += 1;
    }
  });

  const generatedCount = Object.keys(generated).length;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    chapters: stats.chapters,
    handAuthored: stats.chapters - generatedCount,
    generated: generatedCount,
    byType: stats.byType,
    titleChanges: stats.titleChanges,
    rawRemainingBefore: stats.rawNames,
    mirrorTitlesApplied,
    ordinalTitlesChanged,
    storiesRemoved,
    secondaryFilesRemoved,
    filesDeleted,
  }, null, 2));
}

main();
