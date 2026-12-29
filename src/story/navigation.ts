import type {
  Chapter, ChapterType, GfChaptersInfo, Story,
} from '../types/assets';

import { chapters as chapterPresets } from './chapterData';
import {
  CHAPTER_EDGES, CHAPTER_GROUPS, CHAPTER_VIRTUAL_NODES, chapterGraphId, hasStorylineBranches,
} from '../components/simulator/edges';
import {
  buildChapterBranchGraph,
  type BranchChoices, type ChapterBranchGraph, type RouteInfo,
} from './branches';
import {
  additionalChapters,
  readingEntryIsOptional,
  resolveReadingOrder,
  type ResolvedReadingEntry,
} from './readingOrder';
import { storyNodeTitle } from './display';
import {
  LONGITUDINAL_STRAIN_CHAPTER, longitudinalBranchLabel,
} from './longitudinalStrain';
import {
  DUAL_RANDOMNESS_PARTS,
  dualRandomnessLocation,
  dualRandomnessNextKey,
  dualRandomnessNextUnreadKey,
  DUAL_RANDOMNESS_POSTCREDITS_KEY,
  isDualRandomnessChapterName,
} from './dualRandomness';
import {
  ISOMER_PARTS,
  ISOMER_PROLOGUE_KEY,
  isIsomerChapterName,
  isomerLocation,
  isomerNextKey,
  isomerNextUnreadKey,
} from './isomer';
import {
  LOVE_BAKERY_PRIMARY_LANES,
  LOVE_BAKERY_WHITE_CELEBRATION_KEY,
  isLoveBakeryChapterName,
  loveBakeryLocation,
  loveBakeryNextKey,
  loveBakeryNextUnreadKey,
} from './loveBakery';

/** Longitudinal Strain's Hanging Screen POV hub and its post-credits epilogue. */
const LONGITUDINAL_POV_HUB_KEY = '-54-o-15.txt';
const LONGITUDINAL_POSTCREDITS_KEY = '-54-o-15-postcredits.txt';

export const CHAPTER_TYPE_ORDER: ChapterType[] = [
  'main', 'event', 'colab', 'upgrading', 'bonding',
  'anniversary', 'anniversary5', 'anniversary4', 'anniversary3', 'help', 'skin',
];

export interface StoryEntry {
  /** The file key used by the story selection (and by progress storage). */
  key: string;
  chapterType: ChapterType;
  chapter: Chapter;
  story: Story;
  storyIndex: number;
  fileIndex: number;
  /** "Part 2" when a story entry contains several files. */
  partLabel?: string;
  /** Human readable node label and optional part, without the chapter name. */
  title: string;
}

export interface ChapterGroup {
  type: ChapterType;
  chapters: Chapter[];
}

/** One visible stage-map node: a catalog story with all of its script parts. */
export interface ChapterNode {
  /** First script file, the node id used by stage maps and route graphs. */
  key: string;
  /** Every script file belonging to the node in reading order. */
  files: string[];
}

function filesOf(story: Story): string[] {
  return story.files.map((file) => (typeof file === 'string' ? file : file[0]));
}

/** Visible stage-map nodes for a chapter, one per catalog story. */
export function chapterNodes(chapter: Chapter): ChapterNode[] {
  return chapter.stories.map((story) => {
    const files = filesOf(story);
    return { key: files[0] ?? '', files };
  }).filter((node) => node.files.length > 0);
}

function graphNodeKey(entry: StoryEntry): string {
  return filesOf(entry.story)[0] ?? entry.key;
}

export class Navigation {
  readonly chapters: GfChaptersInfo;

  readonly readingOrder: ResolvedReadingEntry[];

  readonly additional: { type: ChapterType; chapters: Chapter[] }[];

  readonly entries: StoryEntry[] = [];

  readonly byKey = new Map<string, StoryEntry>();

  readonly entriesByChapter = new Map<Chapter, StoryEntry[]>();

  readonly chapterOrder: Chapter[] = [];

  private readingIndexByChapter = new Map<Chapter, number>();

  private flowOrderByChapter = new Map<Chapter, StoryEntry[]>();

  private branchGraphByChapter = new Map<Chapter, ChapterBranchGraph | undefined>();

  private graphIdByChapter = new WeakMap<Chapter, string>();

  constructor(chapters: GfChaptersInfo) {
    this.chapters = chapters;
    (Object.keys(chapters) as ChapterType[]).forEach((type) => {
      (chapters[type] ?? []).forEach((chapter) => {
        this.graphIdByChapter.set(chapter, chapterGraphId(type, chapter.name));
      });
    });
    this.readingOrder = resolveReadingOrder(chapters);
    this.additional = additionalChapters(chapters, this.readingOrder);
    this.readingOrder.forEach((entry, index) => {
      entry.chapters.forEach((chapter) => this.readingIndexByChapter.set(chapter, index));
    });

    CHAPTER_TYPE_ORDER.forEach((type) => {
      (chapters[type] ?? []).forEach((chapter) => {
        this.chapterOrder.push(chapter);
        const list: StoryEntry[] = [];
        chapter.stories.forEach((story, storyIndex) => {
          const files = filesOf(story);
          files.forEach((key, fileIndex) => {
            const partLabel = files.length > 1 ? `Part ${fileIndex + 1}` : undefined;
            const title = [storyNodeTitle(chapter.name, story), partLabel]
              .filter(Boolean).join(' - ');
            const entry: StoryEntry = {
              key,
              chapterType: type,
              chapter,
              story,
              storyIndex,
              fileIndex,
              partLabel,
              title,
            };
            this.entries.push(entry);
            this.byKey.set(key, entry);
            list.push(entry);
          });
        });
        this.entriesByChapter.set(chapter, list);
      });
    });
  }

  getEntry(key: string): StoryEntry | undefined {
    return this.byKey.get(key);
  }

  /** First file ("section 1") of the story that contains this key. */
  storyStartKey(key: string): string {
    const entry = this.getEntry(key);
    return entry ? graphNodeKey(entry) : key;
  }

  /** Every file/part of the story that contains this key, in reading order. */
  storyPartEntries(key: string): StoryEntry[] {
    const entry = this.getEntry(key);
    if (!entry) {
      return [];
    }
    return filesOf(entry.story)
      .map((fileKey) => this.byKey.get(fileKey))
      .filter((part): part is StoryEntry => part !== undefined);
  }

  /** First reading node of a chapter in canonical story-flow order. */
  chapterStartKey(chapter: Chapter): string | undefined {
    const first = this.flowOrderForChapter(chapter)[0];
    return first ? this.storyStartKey(first.key) : undefined;
  }

  /** A reading entry's file keys ordered by canonical chapter flow. */
  readingEntryFlowKeys(entry: ResolvedReadingEntry): string[] {
    if (entry.chapters.length === 0) {
      return entry.keys;
    }
    return entry.chapters.flatMap((chapter) => (
      this.flowOrderForChapter(chapter).map((part) => part.key)
    ));
  }

  getAllKeys(): string[] {
    return this.entries.map((entry) => entry.key);
  }

  entriesForChapter(chapter: Chapter): StoryEntry[] {
    return this.entriesByChapter.get(chapter) ?? [];
  }

  /**
   * Entries in actual story-flow order. For mapped episodes with branches this
   * follows the stage graph depth-first (siblings in file order), so the reader
   * timeline isn't just raw script-file order.
   */
  flowOrderForChapter(chapter: Chapter): StoryEntry[] {
    const cached = this.flowOrderByChapter.get(chapter);
    if (cached) {
      return cached;
    }
    const entries = this.entriesForChapter(chapter);
    const graph = this.branchGraphForChapter(chapter);
    if (!graph) {
      this.flowOrderByChapter.set(chapter, entries);
      return entries;
    }

    // Canonical storyline of each section first, then other graph nodes in
    // their original chapter order. Every part of a story follows its story.
    const ordered: StoryEntry[] = [];
    const visited = new Set<string>();
    const pushNode = (nodeKey: string) => {
      if (visited.has(nodeKey)) {
        return;
      }
      visited.add(nodeKey);
      (graph.parts.get(nodeKey) ?? []).forEach((part) => {
        if (part.storyIndex >= 0 && part.story.files.length > 0) ordered.push(part);
      });
    };
    graph.sections.forEach((section) => {
      section.canonicalRoute.forEach(pushNode);
    });
    graph.nodeKeys.forEach(pushNode);
    this.flowOrderByChapter.set(chapter, ordered);
    return ordered;
  }

  /** Raw compiled/catalog edges for the chapter; excerpts stay linear. */
  edgesForChapter(chapter: Chapter): { source: string; target: string }[] {
    const ep = this.epForChapter(chapter);
    if (!ep) {
      return [];
    }
    return CHAPTER_EDGES[ep] ?? [];
  }

  /** Pure branch graph for a mapped stage chapter, if it has any edges. */
  branchGraphForChapter(chapter: Chapter): ChapterBranchGraph | undefined {
    if (isDualRandomnessChapterName(chapter.name)
      || isIsomerChapterName(chapter.name)
      || isLoveBakeryChapterName(chapter.name)) {
      return undefined;
    }
    if (this.branchGraphByChapter.has(chapter)) {
      return this.branchGraphByChapter.get(chapter);
    }
    const ep = this.epForChapter(chapter);
    const entries = this.entriesForChapter(chapter);
    const edges = this.edgesForChapter(chapter);
    const graph = ep && edges.length > 0 && entries.length > 1
      ? buildChapterBranchGraph({
        ep,
        entries,
        edges,
        groups: CHAPTER_GROUPS[ep] ?? [],
        virtualNodes: CHAPTER_VIRTUAL_NODES[ep] ?? [],
        ...(chapter.name === LONGITUDINAL_STRAIN_CHAPTER
          ? {
            // The post-credits epilogue carries the POV fork edges; keep the
            // Hanging Screen character labels for those branch options.
            branchLabel: (parentKey: string, childKey: string) => longitudinalBranchLabel(
              parentKey === LONGITUDINAL_POSTCREDITS_KEY
                ? LONGITUDINAL_POV_HUB_KEY
                : parentKey,
              childKey,
            ),
          }
          : {}),
      })
      : undefined;
    this.branchGraphByChapter.set(chapter, graph);
    return graph;
  }

  /** Story-level route (canonical or the dead-end/alternate branch taken). */
  routeForEntry(key: string): RouteInfo | undefined {
    const entry = this.getEntry(key);
    if (!entry) {
      return undefined;
    }
    if (isDualRandomnessChapterName(entry.chapter.name)) {
      return this.dualRouteForEntry(entry);
    }
    if (isIsomerChapterName(entry.chapter.name)) {
      return this.isomerRouteForEntry(entry);
    }
    if (isLoveBakeryChapterName(entry.chapter.name)) {
      return this.loveBakeryRouteForEntry(entry);
    }
    const graph = this.branchGraphForChapter(entry.chapter);
    if (!graph) {
      return undefined;
    }
    return graph.routeForNode(graphNodeKey(entry));
  }

  /** Route within one Dual Randomness POV lane; the hub chooses between lanes. */
  private dualRouteForEntry(entry: StoryEntry): RouteInfo | undefined {
    if (entry.key === DUAL_RANDOMNESS_POSTCREDITS_KEY) {
      const ending = DUAL_RANDOMNESS_PARTS[DUAL_RANDOMNESS_PARTS.length - 1];
      return {
        nodeKey: entry.key,
        sectionIndex: ending?.index ?? 0,
        sectionCount: DUAL_RANDOMNESS_PARTS.length,
        steps: [{
          nodeKey: entry.key,
          title: storyNodeTitle(entry.chapter.name, entry.story),
          partKeys: filesOf(entry.story),
          canonical: true,
        }],
        currentStepIndex: 0,
        canonicalNodeKeys: [entry.key],
        deadEnd: false,
        sectionEnd: false,
        terminal: true,
      };
    }
    const location = dualRandomnessLocation(entry.key);
    if (!location) return undefined;
    const steps = location.lane.nodes.map((nodeKey) => {
      const part = this.getEntry(nodeKey);
      return {
        nodeKey,
        // Timeline labels match the short story names on the stage selector,
        // not the long "Chapter 13.25 - Dual Randomness - ..." menu titles.
        title: part ? storyNodeTitle(part.chapter.name, part.story) : nodeKey,
        partKeys: part ? filesOf(part.story) : [nodeKey],
        canonical: true,
      };
    });
    return {
      nodeKey: entry.key,
      sectionIndex: location.part.index,
      sectionCount: DUAL_RANDOMNESS_PARTS.length,
      steps,
      currentStepIndex: location.index,
      canonicalNodeKeys: [...location.lane.nodes],
      deadEnd: false,
      sectionEnd: false,
      terminal: location.index === location.lane.nodes.length - 1,
    };
  }

  /** Route within one Isomer POV lane; Part selectors choose between lanes. */
  private isomerRouteForEntry(entry: StoryEntry): RouteInfo | undefined {
    if (entry.key === ISOMER_PROLOGUE_KEY) {
      return {
        nodeKey: entry.key,
        sectionIndex: 0,
        sectionCount: ISOMER_PARTS.length,
        steps: [{
          nodeKey: entry.key,
          title: storyNodeTitle(entry.chapter.name, entry.story),
          partKeys: filesOf(entry.story),
          canonical: true,
        }],
        currentStepIndex: 0,
        canonicalNodeKeys: [entry.key],
        deadEnd: false,
        sectionEnd: false,
        terminal: true,
      };
    }
    const location = isomerLocation(entry.key);
    if (!location) return undefined;
    const steps = location.lane.nodes.map((nodeKey) => {
      const part = this.getEntry(nodeKey);
      return {
        nodeKey,
        title: part ? storyNodeTitle(part.chapter.name, part.story) : nodeKey,
        partKeys: part ? filesOf(part.story) : [nodeKey],
        canonical: true,
      };
    });
    return {
      nodeKey: entry.key,
      sectionIndex: location.part.index,
      sectionCount: ISOMER_PARTS.length,
      steps,
      currentStepIndex: location.index,
      canonicalNodeKeys: [...location.lane.nodes],
      deadEnd: false,
      sectionEnd: false,
      terminal: location.index === location.lane.nodes.length - 1,
    };
  }

  /** Route inside one Love Bakery doll POV; White Celebration is the hub. */
  private loveBakeryRouteForEntry(entry: StoryEntry): RouteInfo | undefined {
    const location = loveBakeryLocation(entry.key);
    if (!location) {
      const leadKeys = [
        '-50-1-1.txt', '-50-1-2.txt', '-50-1-3.txt', LOVE_BAKERY_WHITE_CELEBRATION_KEY,
      ];
      const index = leadKeys.indexOf(entry.key);
      if (index < 0) return undefined;
      const steps = leadKeys.map((nodeKey) => {
        const lead = this.getEntry(nodeKey);
        return {
          nodeKey,
          title: lead ? storyNodeTitle(lead.chapter.name, lead.story) : nodeKey,
          partKeys: lead ? filesOf(lead.story) : [nodeKey],
          canonical: true,
        };
      });
      return {
        nodeKey: entry.key,
        sectionIndex: 0,
        sectionCount: 1,
        steps,
        currentStepIndex: index,
        canonicalNodeKeys: leadKeys,
        deadEnd: false,
        sectionEnd: false,
        terminal: false,
      };
    }
    const steps = location.lane.nodes.map((nodeKey) => {
      const part = this.getEntry(nodeKey);
      return {
        nodeKey,
        title: part ? storyNodeTitle(part.chapter.name, part.story) : nodeKey,
        partKeys: part ? filesOf(part.story) : [nodeKey],
        canonical: true,
      };
    });
    return {
      nodeKey: entry.key,
      sectionIndex: 0,
      sectionCount: 1,
      steps,
      currentStepIndex: location.index,
      canonicalNodeKeys: [...location.lane.nodes],
      deadEnd: false,
      sectionEnd: false,
      terminal: location.index === location.lane.nodes.length - 1,
    };
  }

  /** Route after picking targetKey at the story containing fromKey. */
  routeForTransition(fromKey: string, targetKey: string): RouteInfo | undefined {
    const from = this.getEntry(fromKey);
    const target = this.getEntry(targetKey);
    if (!from || !target || from.chapter !== target.chapter) {
      return this.routeForEntry(targetKey);
    }
    const graph = this.branchGraphForChapter(from.chapter);
    return graph?.routeForNode(graphNodeKey(target), graphNodeKey(from))
      ?? this.routeForEntry(targetKey);
  }

  /** Graph branch options at the current story, if it is a real split. */
  branchChoicesFor(key: string): BranchChoices | undefined {
    const entry = this.getEntry(key);
    if (!entry) {
      return undefined;
    }
    if (isIsomerChapterName(entry.chapter.name) && entry.key === ISOMER_PROLOGUE_KEY) {
      const part = ISOMER_PARTS[0];
      return {
        nodeKey: entry.key,
        options: part.lanes.map((lane, index) => {
          const targetKey = lane.nodes[0];
          return {
            key: targetKey,
            label: lane.label,
            length: lane.nodes.length,
            title: (() => {
              const target = this.getEntry(targetKey);
              return target ? storyNodeTitle(target.chapter.name, target.story) : lane.label;
            })(),
            deadEnd: false,
            reconverges: false,
            canonical: index === 0,
          };
        }),
      };
    }
    if (isLoveBakeryChapterName(entry.chapter.name)
      && entry.key === LOVE_BAKERY_WHITE_CELEBRATION_KEY) {
      return {
        nodeKey: entry.key,
        options: LOVE_BAKERY_PRIMARY_LANES.map((lane, index) => ({
          key: lane.nodes[0],
          label: lane.label,
          length: lane.nodes.length,
          title: (() => {
            const target = this.getEntry(lane.nodes[0]);
            return target ? storyNodeTitle(target.chapter.name, target.story) : lane.label;
          })(),
          deadEnd: false,
          reconverges: false,
          canonical: index === 0,
        })),
      };
    }
    const graph = this.branchGraphForChapter(entry.chapter);
    // Hanging Screen's native script continues through the credits roll to
    // its Post-credits epilogue before offering the six character POVs. The
    // epilogue carries the fork edges, but the POV selector still belongs to
    // the Hanging Screen bookend so selecting from either node works.
    if (entry.chapter.name === LONGITUDINAL_STRAIN_CHAPTER
      && entry.key === LONGITUDINAL_POV_HUB_KEY) {
      const choices = graph?.branchChoices(LONGITUDINAL_POSTCREDITS_KEY);
      if (choices) {
        return { ...choices, nodeKey: entry.key };
      }
    }
    return graph?.branchChoices(graphNodeKey(entry));
  }

  chapterKeys(chapter: Chapter): string[] {
    return this.entriesForChapter(chapter).map((entry) => entry.key);
  }

  /** The storyline map id ("main::EP. 10.5 Singularity") for this chapter. */
  epForChapter(chapter: Chapter): string | undefined {
    const id = this.graphIdByChapter.get(chapter);
    return id && Object.prototype.hasOwnProperty.call(CHAPTER_EDGES, id) ? id : undefined;
  }

  /** Chapters with a genuine graph split can open Storyline Connections;
   *  linear chains (including nested sequential trees) rely on the timeline. */
  canOpenStorylineConnections(chapter: Chapter): boolean {
    if (isDualRandomnessChapterName(chapter.name)
      || isIsomerChapterName(chapter.name)
      || isLoveBakeryChapterName(chapter.name)) {
      return true;
    }
    if (hasStorylineBranches(this.epForChapter(chapter))) {
      return true;
    }
    const sources = new Set<string>();
    return this.edgesForChapter(chapter).some((edge) => {
      if (sources.has(edge.source)) return true;
      sources.add(edge.source);
      return false;
    });
  }

  graphSuccessors(key: string): StoryEntry[] {
    const entry = this.getEntry(key);
    if (!entry) {
      return [];
    }
    const node = graphNodeKey(entry);
    const targets = this.edgesForChapter(entry.chapter)
      .filter((edge) => edge.source === node)
      .map((edge) => edge.target);
    const seen = new Set<string>();
    return targets.flatMap((target) => {
      if (seen.has(target)) {
        return [];
      }
      seen.add(target);
      const targetEntry = this.byKey.get(target);
      return targetEntry ? [targetEntry] : [];
    });
  }

  graphPredecessors(key: string): StoryEntry[] {
    const entry = this.getEntry(key);
    if (!entry) {
      return [];
    }
    const node = graphNodeKey(entry);
    const sources = this.edgesForChapter(entry.chapter)
      .filter((edge) => edge.target === node)
      .map((edge) => edge.source);
    const seen = new Set<string>();
    return sources.flatMap((source) => {
      if (seen.has(source)) {
        return [];
      }
      seen.add(source);
      const sourceEntry = this.byKey.get(source);
      return sourceEntry ? [sourceEntry] : [];
    });
  }

  readingIndexForChapter(chapter: Chapter): number | undefined {
    return this.readingIndexByChapter.get(chapter);
  }

  readingEntryForChapter(chapter: Chapter): ResolvedReadingEntry | undefined {
    const index = this.readingIndexForChapter(chapter);
    return index === undefined ? undefined : this.readingOrder[index];
  }

  readingEntryForKey(key: string): ResolvedReadingEntry | undefined {
    const entry = this.getEntry(key);
    return entry ? this.readingEntryForChapter(entry.chapter) : undefined;
  }

  /** Optional side reading entries (night stages, Audio Files) are skipped by navigation. */
  private isOptionalChapter(chapter: Chapter): boolean {
    const reading = this.readingEntryForChapter(chapter);
    if (reading) {
      return readingEntryIsOptional(reading);
    }
    return /night stage$/i.test(chapter.name);
  }

  /** First unread key of a reading order entry, falling back to its first key. */
  firstKeyOfReadingEntry(
    entry: ResolvedReadingEntry,
    isRead: (key: string) => boolean,
  ): string | undefined {
    const ordered = this.readingEntryFlowKeys(entry);
    return ordered.find((key) => !isRead(key)) ?? ordered[0];
  }

  /**
   * Finds where to go after a story ends:
   * 1. an unread branch of the current stage graph node,
   * 2. the next unread item in the same chapter,
   * 3. an unread branch of the nearest ancestors (walking back up the tree),
   * 4. anything left unread in the chapter,
   * 5. the next chapter of the reading order,
   * 6. the next chapter in the selection order.
   */
  findNextUnread(key: string, isRead: (key: string) => boolean): StoryEntry | undefined {
    const entry = this.getEntry(key);
    if (!entry) {
      return undefined;
    }
    if (isDualRandomnessChapterName(entry.chapter.name)) {
      const nextKey = dualRandomnessNextUnreadKey(key, isRead);
      if (nextKey) {
        const next = this.getEntry(nextKey);
        if (next) return next;
      }
      return undefined;
    }
    if (isIsomerChapterName(entry.chapter.name)) {
      const nextKey = isomerNextUnreadKey(key, isRead);
      if (nextKey) {
        const next = this.getEntry(nextKey);
        if (next) return next;
      }
      return undefined;
    }
    if (isLoveBakeryChapterName(entry.chapter.name)) {
      const nextKey = loveBakeryNextUnreadKey(key, isRead);
      if (nextKey) {
        const next = this.getEntry(nextKey);
        if (next) return next;
      }
      return undefined;
    }
    const chapterEntries = this.flowOrderForChapter(entry.chapter);
    const unreadIn = (list: StoryEntry[]) => list.find((e) => !isRead(e.key));

    const branch = unreadIn(this.graphSuccessors(key));
    if (branch) {
      return branch;
    }

    const index = chapterEntries.findIndex((e) => e.key === key);
    const after = unreadIn(chapterEntries.slice(index + 1));
    if (after) {
      return after;
    }

    // Walk back up the stage tree: from each ancestor, look for a branch that
    // was not read yet.
    const visited = new Set<string>([key]);
    let frontier = [key];
    while (frontier.length > 0) {
      const nextFrontier: string[] = [];
      for (let i = 0; i < frontier.length; i += 1) {
        const parents = this.graphPredecessors(frontier[i]);
        for (let j = 0; j < parents.length; j += 1) {
          const parent = parents[j];
          if (!visited.has(parent.key)) {
            visited.add(parent.key);
            nextFrontier.push(parent.key);
            const sibling = unreadIn(this.graphSuccessors(parent.key));
            if (sibling) {
              return sibling;
            }
          }
        }
      }
      frontier = nextFrontier;
    }

    const readingIndex = this.readingIndexForChapter(entry.chapter);
    if (readingIndex !== undefined) {
      for (let i = readingIndex + 1; i < this.readingOrder.length; i += 1) {
        // Night stages and other optional side entries are never "next unread".
        if (!readingEntryIsOptional(this.readingOrder[i])) {
          const candidate = this.firstKeyOfReadingEntry(this.readingOrder[i], isRead);
          const candidateEntry = candidate ? this.getEntry(candidate) : undefined;
          if (candidateEntry && !isRead(candidateEntry.key)) {
            return candidateEntry;
          }
        }
      }
    }

    const chapterIndex = this.chapterOrder.indexOf(entry.chapter);
    for (let i = chapterIndex + 1; i < this.chapterOrder.length; i += 1) {
      const nextChapter = this.chapterOrder[i];
      if (!this.isOptionalChapter(nextChapter)) {
        const candidate = unreadIn(this.entriesForChapter(nextChapter));
        if (candidate) {
          return candidate;
        }
      }
    }
    return undefined;
  }

  /** Next item in reading order (or selection order), ignoring read status. */
  nextInOrder(key: string): StoryEntry | undefined {
    const entry = this.getEntry(key);
    if (!entry) {
      return undefined;
    }
    if (isDualRandomnessChapterName(entry.chapter.name)) {
      const nextKey = dualRandomnessNextKey(entry.key);
      if (nextKey) return this.getEntry(nextKey);
    }
    if (isIsomerChapterName(entry.chapter.name)) {
      const nextKey = isomerNextKey(entry.key);
      if (nextKey) return this.getEntry(nextKey);
    }
    if (isLoveBakeryChapterName(entry.chapter.name)) {
      const nextKey = loveBakeryNextKey(entry.key);
      if (nextKey) return this.getEntry(nextKey);
    }
    const readingIndex = this.readingIndexForChapter(entry.chapter);
    if (readingIndex !== undefined) {
      for (let i = readingIndex + 1; i < this.readingOrder.length; i += 1) {
        if (!readingEntryIsOptional(this.readingOrder[i])) {
          const candidate = this.firstKeyOfReadingEntry(this.readingOrder[i], () => false);
          const candidateEntry = candidate ? this.getEntry(candidate) : undefined;
          if (candidateEntry) {
            return candidateEntry;
          }
        }
      }
    }
    const chapterIndex = this.chapterOrder.indexOf(entry.chapter);
    for (let i = chapterIndex + 1; i < this.chapterOrder.length; i += 1) {
      const nextChapter = this.chapterOrder[i];
      if (!this.isOptionalChapter(nextChapter)) {
        const candidate = this.entriesForChapter(nextChapter)[0];
        if (candidate) {
          return candidate;
        }
      }
    }
    return undefined;
  }

  /** Number of unread keys in the chapter, used for the "chapter complete" check. */
  unreadInChapter(chapter: Chapter, isRead: (key: string) => boolean): StoryEntry[] {
    return this.entriesForChapter(chapter).filter((entry) => !isRead(entry.key));
  }
}

export const navigation = new Navigation(chapterPresets);
