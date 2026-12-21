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

const norm = (file: string) => file.replace(/\\/g, '/').toLowerCase();
const chapterId = (type: ChapterType, name: string) => `${type}::${name}`;
const filesOf = (story: Story) => story.files.map((file) => (
  typeof file === 'string' ? file : file[0]
));

function main() {
  const chapters = JSON.parse(fs.readFileSync(chapterPath, 'utf8')) as Chapters;
  const db = JSON.parse(fs.readFileSync(databasePath, 'utf8')) as InterpDb;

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
        flows = [...flowByEpisode.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([, list]) => list
            .sort((a, b) => a.sort - b.sort || a.index - b.index)
            .map((entry) => entry.key))
          .filter((flow) => flow.length > 0);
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

    const edges: GeneratedEdge[] = [];
    flows.forEach((flow) => {
      for (let i = 0; i + 1 < flow.length; i += 1) {
        edges.push({ source: flow[i], target: flow[i + 1] });
      }
    });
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

  const generatedCount = Object.keys(generated).length;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    chapters: stats.chapters,
    handAuthored: stats.chapters - generatedCount,
    generated: generatedCount,
    byType: stats.byType,
    titleChanges: stats.titleChanges,
    rawRemainingBefore: stats.rawNames,
  }, null, 2));
}

main();
