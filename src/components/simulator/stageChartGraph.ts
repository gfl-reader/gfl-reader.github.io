import type { Chapter, Story } from '../../types/assets';
import type { ChapterBranchGraph } from '../../story/branches';
import { eventMediaForChapter, type EventMediaLink } from '../../story/eventMedia';
import { storyNodeTitle } from '../../story/display';
import { storyFileKeys } from '../../story/chapterData';
import { creditsTimelineKey, getStoryCreditsCues } from '../../story/storyCredits';
import { relocatedEventEdForChapter } from '../../story/relocatedEventEd';
import { storyNodeWidth } from './chartLayout';

export type StageMediaKind = 'pv' | 'song' | 'credits';
/** Event media plus native gameplay-map stages that open a map on click. */
export type StageGraphMediaKind = StageMediaKind | 'gameplay';

export interface StageChartNodeInput {
  id: string;
  label: string;
  width: number;
  media?: StageGraphMediaKind;
}

export interface StageChartEdgeInput {
  source: string;
  target: string;
}

export interface StageMediaNodeInfo {
  kind: StageGraphMediaKind;
  label: string;
  /** Event-media route key for PV/ED nodes. */
  mediaKey?: string;
  /** In-chapter credits mission id. */
  missionId?: string;
  /** Story file whose credits cue this node represents. */
  cueStoryKey?: string;
  /** Next story node after the credits roll, when there is one. */
  nextKey?: string;
}

export interface StageChartGraph {
  nodes: StageChartNodeInput[];
  edges: StageChartEdgeInput[];
  media: Record<string, StageMediaNodeInfo>;
}

export function firstStoryFileKey(story: Story): string {
  const first = story.files[0];
  return typeof first === 'string' ? first : first[0];
}

/** Whether any branch choice in the chapter is a dead end. */
export function chapterHasDeadEnds(graph: ChapterBranchGraph | undefined): boolean {
  // Only Continuum Turbulence uses the bright canonical spine and stacked
  // split-off layout. Other chapters with terminal side content (Lorenz
  // Butterfly, Bloom affinity lanes, Love Bakery recipient POVs) are ordinary
  // branching graphs, not a canon route plus dead ends.
  if (!graph || graph.ep !== 'main::EP. 10.75 Continuum Turbulence') return false;
  return graph.nodeKeys.some((key) => {
    const choices = graph.branchChoices(key);
    return choices?.options.some((option) => option.deadEnd) ?? false;
  });
}

/** Canonical reading lane for a dead-end chapter's straight-line layout. */
export function canonicalRouteForDeadEnds(
  graph: ChapterBranchGraph | undefined,
): string[] | undefined {
  if (!graph || !chapterHasDeadEnds(graph) || graph.sections.length !== 1) {
    return undefined;
  }
  return graph.sections[0].canonicalRoute;
}

/**
 * Stage selector graph: the chapter's story nodes and story edges plus the
 * chapter's media nodes in reading order.
 *
 * - PVs precede the chapter's roots (multiple PVs play in order).
 * - An in-chapter credits roll follows the story node containing its cue.
 * - Event EDs follow every terminal node.
 *
 * Media ids are the existing reader route/timeline keys, so the stage selector
 * can hand a click straight to the same PV/ED/credits playback path.
 */
export function buildStageChartGraph(
  chapter: Chapter,
  storyEdges: readonly StageChartEdgeInput[],
  virtualNodes: readonly { key: string; label: string }[] = [],
): StageChartGraph {
  const nodes: StageChartNodeInput[] = [];
  const edges: StageChartEdgeInput[] = [];
  const media: Record<string, StageMediaNodeInfo> = {};
  const stories = chapter.stories.map((story) => ({
    story,
    id: firstStoryFileKey(story),
    files: storyFileKeys(story),
  }));
  stories.forEach(({ story, id }) => {
    const label = storyNodeTitle(chapter.name, story);
    nodes.push({ id, label, width: storyNodeWidth(label) });
  });
  virtualNodes.forEach(({ key, label }) => {
    if (!nodes.some((node) => node.id === key)) {
      nodes.push({ id: key, label, width: storyNodeWidth(label) });
    }
  });

  const outgoing = new Map<string, string[]>();
  const storyIds = new Set(stories.map(({ id }) => id));
  virtualNodes.forEach(({ key }) => storyIds.add(key));
  stories.forEach(({ id }) => outgoing.set(id, []));
  virtualNodes.forEach(({ key }) => {
    if (!outgoing.has(key)) outgoing.set(key, []);
  });
  const validStoryEdges = storyEdges.filter(({ source, target }) => (
    storyIds.has(source) && storyIds.has(target) && source !== target
  ));
  validStoryEdges.forEach(({ source, target }) => {
    const targets = outgoing.get(source)!;
    if (!targets.includes(target)) {
      targets.push(target);
    }
  });

  const credited = new Set<string>();
  stories.forEach(({ id, files }) => {
    const cues = files.flatMap((file) => getStoryCreditsCues(file).map((cue, index) => ({
      id: creditsTimelineKey(file, index),
      file,
      missionId: cue.missionId,
    })));
    if (cues.length === 0) return;
    credited.add(id);
    cues.forEach((cue) => {
      nodes.push({
        id: cue.id,
        label: 'Credits',
        width: storyNodeWidth('Credits'),
        media: 'credits',
      });
      media[cue.id] = {
        kind: 'credits',
        label: 'Credits',
        missionId: cue.missionId,
        cueStoryKey: cue.file,
        nextKey: outgoing.get(id)![0],
      };
    });
    edges.push({ source: id, target: cues[0].id });
    for (let index = 0; index + 1 < cues.length; index += 1) {
      edges.push({ source: cues[index].id, target: cues[index + 1].id });
    }
    const lastCue = cues[cues.length - 1].id;
    outgoing.get(id)!.forEach((target) => {
      edges.push({ source: lastCue, target });
    });
  });
  validStoryEdges.forEach(({ source, target }) => {
    if (!credited.has(source)) {
      edges.push({ source, target });
    }
  });

  const addMediaLinks = (links: readonly EventMediaLink[], kind: 'pv' | 'song') => {
    links.forEach((link) => {
      nodes.push({
        id: link.key,
        label: link.label,
        width: storyNodeWidth(link.label),
        media: kind,
      });
      media[link.key] = { kind, label: link.label, mediaKey: link.key };
    });
  };
  const eventMedia = eventMediaForChapter(chapter.name);
  addMediaLinks(eventMedia.start, 'pv');
  addMediaLinks(eventMedia.end, 'song');

  // Hosted Event EDs placed inside a chapter sit between two real story nodes:
  // Quantum Fluctuation Perfect World -> ED -> Post-credits, and Zero Charge
  // Eye of the Times -> ED -> Steppenwolf.
  const relocatedEd = relocatedEventEdForChapter(chapter.name);
  const midChapterEd = !!relocatedEd && eventMedia.end.length > 0;
  if (relocatedEd && eventMedia.end.length > 0) {
    const { beforeKey: before, afterKey: after } = relocatedEd;
    const direct = edges.findIndex((edge) => (
      edge.source === before && edge.target === after
    ));
    if (direct >= 0) edges.splice(direct, 1);
    const eds = eventMedia.end;
    edges.push({ source: before, target: eds[0].key });
    for (let index = 0; index + 1 < eds.length; index += 1) {
      edges.push({ source: eds[index].key, target: eds[index + 1].key });
    }
    edges.push({ source: eds[eds.length - 1].key, target: after });
  }

  if (eventMedia.start.length > 0) {
    const incoming = new Set(edges.map(({ target }) => target));
    const roots = stories.map(({ id }) => id).filter((id) => !incoming.has(id));
    const pvs = eventMedia.start;
    for (let index = 0; index + 1 < pvs.length; index += 1) {
      edges.push({ source: pvs[index].key, target: pvs[index + 1].key });
    }
    const lastPv = pvs[pvs.length - 1].key;
    roots.forEach((root) => {
      edges.push({ source: lastPv, target: root });
    });
  }
  if (eventMedia.end.length > 0 && !midChapterEd) {
    const outgoingNow = new Set(edges.map(({ source }) => source));
    const terminals = nodes.filter((node) => !outgoingNow.has(node.id)).map((node) => node.id);
    const eds = eventMedia.end;
    terminals.forEach((terminal) => {
      edges.push({ source: terminal, target: eds[0].key });
    });
    for (let index = 0; index + 1 < eds.length; index += 1) {
      edges.push({ source: eds[index].key, target: eds[index + 1].key });
    }
  }

  const seen = new Set<string>();
  const uniqueEdges = edges.filter(({ source, target }) => {
    const key = `${source}\u0000${target}`;
    if (source === target || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { nodes, edges: uniqueEdges, media };
}

/**
 * Edge ids on the active reading route. Story-to-story edges are matched
 * directly; when an in-chapter credits roll sits between two route steps the
 * media node(s) on that short path are included too.
 */
function outgoingEdges(
  edges: readonly StageChartEdgeInput[],
  nodeId: string,
): StageChartEdgeInput[] {
  const result: StageChartEdgeInput[] = [];
  edges.forEach((edge) => {
    if (edge.source === nodeId) result.push(edge);
  });
  return result;
}

function hasDirectEdge(
  edges: readonly StageChartEdgeInput[],
  source: string,
  target: string,
): boolean {
  return edges.some((edge) => edge.source === source && edge.target === target);
}

export interface ProgressedStageEdgeOptions {
  /** Story/hub nodes already read or currently reading. */
  progressed: ReadonlySet<string>;
  /** Media/gameplay pass-through nodes (no own read status). */
  connectors?: ReadonlySet<string>;
  /** POV selector nodes: light when they lead into progressed lane nodes. */
  hubs?: ReadonlySet<string>;
  /** Optional remembered path restriction (Continuum Turbulence). */
  allowed?: ReadonlySet<string>;
}

/**
 * Highlight the read path through the stage map: edges between nodes that are
 * read or currently reading, plus media/selector connectors lying between two
 * progressed nodes. Edges leading into unread nodes stay muted.
 */
function reachableThrough(
  edges: readonly StageChartEdgeInput[],
  via: ReadonlySet<string>,
  seeds: ReadonlySet<string>,
  reverse: boolean,
): Set<string> {
  const reachable = new Set<string>();
  let previousSize = -1;
  while (previousSize !== reachable.size) {
    previousSize = reachable.size;
    edges.forEach(({ source, target }) => {
      const from = reverse ? target : source;
      const to = reverse ? source : target;
      if (via.has(to) && !reachable.has(to)
        && (seeds.has(from) || reachable.has(from))) {
        reachable.add(to);
      }
    });
  }
  return reachable;
}

export function progressedStageEdgeIds(
  edges: readonly StageChartEdgeInput[],
  options: ProgressedStageEdgeOptions,
): Set<string> {
  const connectors = options.connectors ?? new Set<string>();
  const hubs = options.hubs ?? new Set<string>();
  const via = new Set<string>([...connectors, ...hubs]);
  const fromLit = reachableThrough(edges, via, options.progressed, false);
  const toLit = reachableThrough(edges, via, options.progressed, true);
  const lit = new Set<string>(options.progressed);
  connectors.forEach((id) => {
    if (fromLit.has(id) && toLit.has(id)) lit.add(id);
  });
  hubs.forEach((id) => {
    if (toLit.has(id)) lit.add(id);
  });
  const active = new Set<string>();
  edges.forEach(({ source, target }) => {
    if (!lit.has(source) || !lit.has(target)) return;
    const id = `${source}_${target}`;
    if (options.allowed && !options.allowed.has(id)) return;
    active.add(id);
  });
  return active;
}

export function activeStageEdgeIds(
  edges: readonly StageChartEdgeInput[],
  media: Record<string, StageMediaNodeInfo>,
  steps: readonly { nodeKey: string }[],
): Set<string> {
  const active = new Set<string>();
  for (let index = 0; index + 1 < steps.length; index += 1) {
    const source = steps[index].nodeKey;
    const target = steps[index + 1].nodeKey;
    if (hasDirectEdge(edges, source, target)) {
      active.add(`${source}_${target}`);
    } else {
      let current = source;
      const path: string[] = [];
      const visited = new Set<string>();
      while (!visited.has(current)) {
        visited.add(current);
        const next = outgoingEdges(edges, current);
        if (next.length !== 1) break;
        const edge = next[0];
        path.push(`${edge.source}_${edge.target}`);
        current = edge.target;
        if (current === target) {
          for (let step = 0; step < path.length; step += 1) active.add(path[step]);
          break;
        }
        if (!media[current]) break;
      }
    }
  }
  return active;
}
