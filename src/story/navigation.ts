import type {
  Chapter, ChapterType, GfChaptersInfo, Story,
} from '../types/assets';

import { chapters as chapterPresets } from './chapterData';
import {
  CHAPTER_EDGES, CHAPTER_GROUPS, chapterGraphId, hasStorylineBranches,
} from '../components/simulator/edges';
import {
  buildChapterBranchGraph,
  type BranchChoices, type ChapterBranchGraph, type RouteInfo,
} from './branches';
import {
  additionalChapters,
  resolveReadingOrder,
  type ResolvedReadingEntry,
} from './readingOrder';
import { chapterDisplayName } from './display';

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
  /** Human readable "Chapter - Story - Part". */
  title: string;
}

export interface ChapterGroup {
  type: ChapterType;
  chapters: Chapter[];
}

function filesOf(story: Story): string[] {
  return story.files.map((file) => (typeof file === 'string' ? file : file[0]));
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
            const title = [chapterDisplayName(chapter.name), story.name, partLabel]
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
      (graph.parts.get(nodeKey) ?? []).forEach((part) => ordered.push(part));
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
    const graph = this.branchGraphForChapter(entry.chapter);
    if (!graph) {
      return undefined;
    }
    return graph.routeForNode(graphNodeKey(entry));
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
    const graph = this.branchGraphForChapter(entry.chapter);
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

  /** First unread key of a reading order entry, falling back to its first key. */
  // eslint-disable-next-line class-methods-use-this
  firstKeyOfReadingEntry(
    entry: ResolvedReadingEntry,
    isRead: (key: string) => boolean,
  ): string | undefined {
    const unread = entry.keys.find((key) => !isRead(key));
    return unread ?? entry.keys[0];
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
        const candidate = this.firstKeyOfReadingEntry(this.readingOrder[i], isRead);
        const candidateEntry = candidate ? this.getEntry(candidate) : undefined;
        if (candidateEntry && !isRead(candidateEntry.key)) {
          return candidateEntry;
        }
      }
    }

    const chapterIndex = this.chapterOrder.indexOf(entry.chapter);
    for (let i = chapterIndex + 1; i < this.chapterOrder.length; i += 1) {
      const candidate = unreadIn(this.entriesForChapter(this.chapterOrder[i]));
      if (candidate) {
        return candidate;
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
    const readingIndex = this.readingIndexForChapter(entry.chapter);
    if (readingIndex !== undefined) {
      for (let i = readingIndex + 1; i < this.readingOrder.length; i += 1) {
        const candidate = this.firstKeyOfReadingEntry(this.readingOrder[i], () => false);
        const candidateEntry = candidate ? this.getEntry(candidate) : undefined;
        if (candidateEntry) {
          return candidateEntry;
        }
      }
    }
    const chapterIndex = this.chapterOrder.indexOf(entry.chapter);
    for (let i = chapterIndex + 1; i < this.chapterOrder.length; i += 1) {
      const candidate = this.entriesForChapter(this.chapterOrder[i])[0];
      if (candidate) {
        return candidate;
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
