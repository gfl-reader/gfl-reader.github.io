import { type Edge } from '@vue-flow/core';

import generatedStorylineMaps from '../../data/storyline-maps.json';

interface GeneratedChapterMap {
  type: string;
  name: string;
  source: 'interpreter' | 'catalog';
  sourceGroup?: string;
  groups: string[][];
  edges: { source: string; target: string }[];
  nested?: boolean;
}

const generatedChapters = (
  generatedStorylineMaps as unknown as { chapters: Record<string, GeneratedChapterMap> }
).chapters;

export function chapterGraphId(type: string, chapterName: string): string {
  return `${type}::${chapterName}`;
}

function genId(e: { source: string; target: string }) {
  return { ...e, id: `${e.source}_${e.target}` };
}

const EP_10_5: Edge[] = [
  { source: '-16-2-1.txt', target: '-16-3-1.txt' },
  { source: '-16-3-1.txt', target: '-16-4-1.txt' },
  { source: '-16-3-1.txt', target: '-16-8-4-point5627.txt' },
  { source: '-16-4-1.txt', target: '-16-5-2first.txt' },
  { source: '-16-5-2first.txt', target: '-16-6-2first.txt' },
  { source: '-16-6-2first.txt', target: '-16-7-2first.txt' },
  // Exhaust IV is a side route that rejoins at Compression I.
  { source: '-16-7-2first.txt', target: '-16-8-4-point5627.txt' },
  { source: '-16-8-4-point5627.txt', target: '-16-9-2first.txt' },
  { source: '-16-9-2first.txt', target: '-16-10-1.txt' },
  { source: '-16-10-1.txt', target: '-16-11-2first.txt' },
  { source: '-16-10-1.txt', target: '-16-12-2first.txt' },
  // Compression IV wraps into the next numbered stage, Ignition I.
  { source: '-16-11-2first.txt', target: '-16-12-2first.txt' },
  { source: '-16-12-2first.txt', target: '-16-13-2first.txt' },
  { source: '-16-13-2first.txt', target: '-16-14-2first.txt' },
  { source: '-16-14-2first.txt', target: '-16-15-2first.txt' },
  { source: '-16-15-2first.txt', target: '-16-16-1.txt' },
  { source: '-16-16-1.txt', target: '-17-1-1.txt' },
  { source: '-17-1-1.txt', target: '-17-2-1.txt' },
  { source: '-17-2-1.txt', target: '-17-3-1.txt' },
  { source: '-17-3-1.txt', target: '-17-4-1.txt' },
  { source: '-17-4-1.txt', target: '-17-5-2first.txt' },
  { source: '-17-4-1.txt', target: '-17-6-2first.txt' },
  // Queen's Gambit IV is a side route that rejoins at Castling I.
  { source: '-17-5-2first.txt', target: '-17-6-2first.txt' },
  { source: '-17-6-2first.txt', target: '-17-7-2first.txt' },
  { source: '-17-7-2first.txt', target: '-17-8-2first.txt' },
  { source: '-17-8-2first.txt', target: '-17-9-2first.txt' },
  // Castling IV continues into Promotion I (also offered from Splinter Point).
  { source: '-17-9-2first.txt', target: '-17-10-1.txt' },
  { source: '-17-1-1.txt', target: '-17-10-1.txt' },
  { source: '-17-10-1.txt', target: '-17-11-1.txt' },
  { source: '-17-11-1.txt', target: '-17-12-2first.txt' },
  { source: '-17-12-2first.txt', target: '-17-13-1.txt' },
  { source: '-17-12-2first.txt', target: '-17-14-1.txt' },
  // Promotion IV is a side route that rejoins at Weakling's End I.
  { source: '-17-13-1.txt', target: '-17-14-1.txt' },
  { source: '-17-14-1.txt', target: '-17-15-1.txt' },
  { source: '-17-15-1.txt', target: '-17-16-1.txt' },
  { source: '-17-16-1.txt', target: '-17-17-1.txt' },
  { source: '-17-17-1.txt', target: '-17-18-1.txt' },
  { source: '-17-18-1.txt', target: '-18-1-1.txt' },
  { source: '-18-1-1.txt', target: '-18-2-1.txt' },
  { source: '-18-2-1.txt', target: '-18-3-1.txt' },
  { source: '-18-3-1.txt', target: '-18-4-1.txt' },
  { source: '-18-4-1.txt', target: '-18-5-1.txt' },
  { source: '-18-5-1.txt', target: '-18-6-1.txt' },
  // Endgame on the train is the continuation of -18-6 ("I can get on that train!").
  { source: '-18-6-1.txt', target: 'battleavg/-18-day3-6b.txt' },
  { source: 'battleavg/-18-day3-6b.txt', target: '-18-7-1.txt' },
  { source: '-18-7-1.txt', target: '-18-8-1.txt' },
].map(genId);

const EP_10_5_GROUPS: string[][] = [
  ['-16-2-1.txt'],
];

const EP_10_75: Edge[] = [
  { source: '-24-1-1.txt', target: '-24-2-1.txt' },
  { source: '-24-2-1.txt', target: '-24-3-2first.txt' },
  { source: '-24-2-1.txt', target: '-24-4-1.txt' },
  { source: '-24-4-1.txt', target: '-24-5-1.txt' },
  { source: '-24-5-1.txt', target: '-24-6-1.txt' },
  { source: '-24-6-1.txt', target: '-24-7-1.txt' },
  { source: '-24-7-1.txt', target: '-24-9-2first.txt' },
  { source: '-24-6-1.txt', target: '-24-8-1.txt' },
  { source: '-24-8-1.txt', target: '-24-10-1.txt' },
  { source: '-24-10-1.txt', target: '-24-11-1.txt' },
  { source: '-24-11-1.txt', target: '-24-12-1.txt' },
  { source: '-24-12-1.txt', target: '-24-13-1.txt' },
  { source: '-24-13-1.txt', target: '-24-14-1.txt' },
  { source: '-24-14-1.txt', target: '-24-15-1.txt' },
  { source: '-25-1-1.txt', target: '-25-2-1.txt' },
  { source: '-25-2-1.txt', target: '-25-12-2first.txt' },
  { source: '-25-2-1.txt', target: '-25-3-1.txt' },
  { source: '-25-3-1.txt', target: '-25-4-1.txt' },
  { source: '-25-4-1.txt', target: '-25-13-2first.txt' },
  { source: '-25-4-1.txt', target: '-25-5-1.txt' },
  { source: '-25-5-1.txt', target: '-25-7-1.txt' },
  { source: '-25-5-1.txt', target: '-25-6-1.txt' },
  { source: '-25-7-1.txt', target: '-25-6-1.txt' },
  { source: '-25-7-1.txt', target: '-25-8-1.txt' },
  { source: '-25-8-1.txt', target: '-25-10-1.txt' },
  { source: '-25-10-1.txt', target: '-25-11-1.txt' },
  { source: '-25-6-1.txt', target: '-25-9-1.txt' },
  { source: '-25-9-1.txt', target: '-25-11-1.txt' },
  { source: '-25-11-1.txt', target: '-25-14-2first.txt' },
  { source: '-25-11-1.txt', target: '-25-15-2first.txt' },
  { source: '-25-11-1.txt', target: '-25-16-2first.txt' },
  { source: '-26-1-1.txt', target: '-26-2-1.txt' },
  { source: '-26-2-1.txt', target: '-26-3-1.txt' },
  { source: '-26-3-1.txt', target: '-26-15-2first.txt' },
  { source: '-26-3-1.txt', target: '-26-4-1.txt' },
  { source: '-26-2-1.txt', target: '-26-4-1.txt' },
  { source: '-26-4-1.txt', target: '-26-5-1.txt' },
  { source: '-26-5-1.txt', target: '-26-15-2first.txt' },
  { source: '-26-5-1.txt', target: '-26-7-1.txt' },
  { source: '-26-4-1.txt', target: '-26-6-1.txt' },
  { source: '-26-6-1.txt', target: '-26-7-1.txt' },
  { source: '-26-7-1.txt', target: '-26-8-2first.txt' },
  { source: '-26-7-1.txt', target: '-26-9-1.txt' },
  { source: '-26-9-1.txt', target: '-26-10-2first.txt' },
  { source: '-26-9-1.txt', target: '-26-11-1.txt' },
  { source: '-26-11-1.txt', target: '-26-12-1.txt' },
  { source: '-26-12-1.txt', target: '-26-18-2first.txt' },
  { source: '-26-12-1.txt', target: '-26-13-1.txt' },
  { source: '-26-13-1.txt', target: '-26-14-1.txt' },
  { source: '-26-14-1.txt', target: '-27-1-1.txt' },
  { source: '-27-1-1.txt', target: '-28-1-1.txt' },
  // The three interrogation trees form one sequential chapter. Only the
  // canonical final node of each tree rolls into the next tree; every side
  // branch ending remains a real dead end.
  { source: '-24-15-1.txt', target: '-25-1-1.txt' },
  { source: '-25-16-2first.txt', target: '-26-1-1.txt' },
].map(genId);

const EP_10_75_GROUPS: string[][] = [
  ['-24-1-1.txt', '-25-1-1.txt', '-26-1-1.txt'],
];

const EP_11_5: Edge[] = [
  { source: '-31-0-1.txt', target: '-31-1a1-1.txt' },
  { source: '-31-0-1.txt', target: '-31-1b1-1.txt' },
  { source: '-31-0-1.txt', target: '-31-1c1-1.txt' },
  { source: '-31-1a1-1.txt', target: '-31-1a11-1.txt' },
  { source: '-31-1a1-1.txt', target: '-31-1a2-1.txt' },
  { source: '-31-1a2-1.txt', target: '-31-1a21-1.txt' },
  { source: '-31-1a2-1.txt', target: '-31-1a3-1.txt' },
  { source: '-31-1b1-1.txt', target: '-31-1b2-1.txt' },
  { source: '-31-1a3-1.txt', target: '-31-1a4-1.txt' },
  { source: '-31-1a4-1.txt', target: '-31-1a5-1.txt' },
  { source: '-31-1b2-1.txt', target: '-31-1b3-1.txt' },
  { source: '-31-1b3-1.txt', target: '-31-1b31-1.txt' },
  { source: '-31-1b3-1.txt', target: '-31-1b4-1.txt' },
  { source: '-31-1b31-1.txt', target: '-31-1b4-1.txt' },
  { source: '-31-1c1-1.txt', target: '-31-1c2-1.txt' },
  { source: '-31-1c2-1.txt', target: '-31-1c3-1.txt' },
  { source: '-31-1c3-1.txt', target: '-31-1c4-1.txt' },
  { source: '-31-1a5-1.txt', target: '-31-2a1-1.txt' },
  { source: '-31-1b4-1.txt', target: '-31-2b1-1.txt' },
  { source: '-31-1c4-1.txt', target: '-31-2c1-1.txt' },
  // Illusory Peace side branches wrap into the next numbered part.
  { source: '-31-1a11-1.txt', target: '-31-1a2-1.txt' },
  { source: '-31-1a21-1.txt', target: '-31-1a3-1.txt' },
  { source: '-31-2a1-1.txt', target: '-31-2a11-1.txt' },
  { source: '-31-2a11-1.txt', target: '-31-2a12-1.txt' },
  { source: '-31-2a1-1.txt', target: '-31-2a2-1.txt' },
  { source: '-31-2a12-1.txt', target: '-31-2a2-1.txt' },
  { source: '-31-2a2-1.txt', target: '-31-2a21-1.txt' },
  { source: '-31-2a2-1.txt', target: '-31-2a3-1.txt' },
  { source: '-31-2a3-1.txt', target: '-31-3a1-1.txt' },
  { source: '-31-2a21-1.txt', target: '-31-2a3-1.txt' },
  { source: '-31-2b1-1.txt', target: '-31-2b11-1.txt' },
  { source: '-31-2b1-1.txt', target: '-31-2b2-1.txt' },
  { source: '-31-2b11-1.txt', target: '-31-2b2-1.txt' },
  { source: '-31-2b2-1.txt', target: '-31-2b3-1.txt' },
  { source: '-31-2b3-1.txt', target: '-31-2b4-1.txt' },
  { source: '-31-2b4-1.txt', target: '-31-3b1-1.txt' },
  { source: '-31-2c1-1.txt', target: '-31-2c2-1.txt' },
  { source: '-31-2c2-1.txt', target: '-31-3b1-1.txt' },
  { source: '-31-2c2-1.txt', target: '-31-3c1-1.txt' },
  { source: '-31-3a1-1.txt', target: '-31-3a2-1.txt' },
  { source: '-31-3a2-1.txt', target: '-31-3a3-1.txt' },
  // Lost Bargaining Chip III leads the Path I cast into the shared finale.
  { source: '-31-3a3-1.txt', target: '-31-3c1-1.txt' },
  { source: '-31-3b1-1.txt', target: '-31-3b2-1.txt' },
  { source: '-31-3b2-1.txt', target: '-31-3b3-1.txt' },
  { source: '-31-3b3-1.txt', target: '-31-3b4-1.txt' },
  { source: '-31-3b4-1.txt', target: '-31-3b5-1.txt' },
  { source: '-31-3b5-1.txt', target: '-31-3b6-1.txt' },
  { source: '-31-3b6-1.txt', target: '-31-3b7-1.txt' },
  { source: '-31-3b7-1.txt', target: '-31-3c1-1.txt' },
  { source: '-31-3c1-1.txt', target: '-31-3c2-1.txt' },
  { source: '-31-3c2-1.txt', target: '-31-3c21-1.txt' },
  { source: '-31-3c2-1.txt', target: '-31-3c3-1.txt' },
  { source: '-31-3c21-1.txt', target: '-31-3c3-1.txt' },
  { source: '-31-3c3-1.txt', target: '-31-3c4-1.txt' },
  { source: '-31-3c4-1.txt', target: '-31-3c5-1.txt' },
  { source: '-31-3c5-1.txt', target: '-31-3c6-1.txt' },
  { source: '-31-3c6-1.txt', target: '-31-3c61-1.txt' },
  { source: '-31-3c6-1.txt', target: '-31-3c62-1.txt' },
  // Both endings of Above the Hubbub VI lead into the Reign of Chaos epilogue.
  { source: '-31-3c61-1.txt', target: '-31-4-1.txt' },
  { source: '-31-3c62-1.txt', target: '-31-4-1.txt' },
].map(genId);

const EP_11_5_GROUPS: string[][] = [['-31-0-1.txt']];

const EP_11_75: Edge[] = [
  { source: '-33-1-1first.txt', target: '-33-3-1first.txt' },
  { source: '-33-3-1first.txt', target: '-33-4-1first.txt' },
  { source: '-33-4-1first.txt', target: '-33-5-1first.txt' },
  // Combat tutorial popups 51/52 were removed; bridge the story stages.
  { source: '-33-5-1first.txt', target: '-33-7-1first.txt' },
  { source: '-33-7-1first.txt', target: '-33-9-1first.txt' },
  { source: '-33-9-1first.txt', target: '-33-11-1first.txt' },
  { source: '-33-11-1first.txt', target: '-33-13-1first.txt' },
  { source: '-33-13-1first.txt', target: '-33-15-1first.txt' },
  { source: '-33-15-1first.txt', target: '-33-17-1first.txt' },
  { source: '-33-17-1first.txt', target: '-33-18-1first.txt' },
  { source: '-33-18-1first.txt', target: '-33-43-1first.txt' },
  { source: '-33-43-1first.txt', target: '-33-20-1first.txt' },
  { source: '-33-20-1first.txt', target: '-33-22-1first.txt' },
  { source: '-33-22-1first.txt', target: '-33-23-1first.txt' },
  { source: '-33-23-1first.txt', target: '-33-59-4-point13290.txt' },
  { source: '-33-59-4-point13290.txt', target: '-33-25-1first.txt' },
  { source: '-33-25-1first.txt', target: '-33-26-1first.txt' },
  { source: '-33-26-1first.txt', target: '-33-27-1first.txt' },
  { source: '-33-27-1first.txt', target: '-33-29-1first.txt' },
  { source: '-33-29-1first.txt', target: '-33-31-1first.txt' },
  { source: '-33-31-1first.txt', target: '-33-33-1first.txt' },
  { source: '-33-33-1first.txt', target: '-33-35-1first.txt' },
  // Pure fire-support warning stages x1/x2/x3 were removed.
  { source: '-33-35-1first.txt', target: '-33-37-1first.txt' },
  { source: '-33-37-1first.txt', target: '-33-40-1first.txt' },
  { source: '-33-40-1first.txt', target: '-33-42-1first.txt' },
  // The gameplay-only "All-Devouring Sea of Flowers - Battle" tutorial was removed.
  { source: '-33-42-1first.txt', target: '-33-45-1first.txt' },
  { source: '-33-45-1first.txt', target: '-33-46-1first.txt' },
  { source: '-33-46-1first.txt', target: '-33-48-1first.txt' },
  // Episode 5.5 and the fifteen Confidential Information extras follow in
  // interpreter reading order.
  { source: '-33-48-1first.txt', target: '-33-49-1first.txt' },
  { source: '-33-49-1first.txt', target: '-33-73-1first.txt' },
  { source: '-33-73-1first.txt', target: '-33-74-1first.txt' },
  { source: '-33-74-1first.txt', target: '-33-75-1first.txt' },
  { source: '-33-75-1first.txt', target: '-33-76-1first.txt' },
  { source: '-33-76-1first.txt', target: '-33-77-1first.txt' },
  { source: '-33-77-1first.txt', target: '-33-78-1first.txt' },
  { source: '-33-78-1first.txt', target: '-33-79-1first.txt' },
  { source: '-33-79-1first.txt', target: '-33-80-1first.txt' },
  { source: '-33-80-1first.txt', target: '-33-81-1first.txt' },
  { source: '-33-81-1first.txt', target: '-33-82-1first.txt' },
  { source: '-33-82-1first.txt', target: '-33-83-1first.txt' },
  { source: '-33-83-1first.txt', target: '-33-84-1first.txt' },
  { source: '-33-84-1first.txt', target: '-33-85-1first.txt' },
  { source: '-33-85-1first.txt', target: '-33-86-1first.txt' },
  { source: '-33-86-1first.txt', target: '-33-87-1first.txt' },
].map(genId);

const EP_11_75_GROUPS: string[][] = [
  ['-33-1-1first.txt'],
];

const EP_12_5: Edge[] = [
  { source: '-36-1-1.txt', target: '-36-1-2.txt' },
  { source: '-36-1-2.txt', target: '-36-1-3.txt' },
  { source: '-36-1-2.txt', target: '-36-1-4.txt' },
  { source: '-36-1-3.txt', target: '-36-1-5.txt' },
  { source: '-36-1-4.txt', target: '-36-1-6.txt' },
  // Critical Angle III rejoins the main route at Total Internal Reflection.
  { source: '-36-1-6.txt', target: '-36-1-7.txt' },
  { source: '-36-1-5.txt', target: '-36-1-7.txt' },
  { source: '-36-1-7.txt', target: '-36-1-8.txt' },
  { source: '-36-1-8.txt', target: '-36-1-9.txt' },
  { source: '-36-1-9.txt', target: '-36-1-10.txt' },
  { source: '-36-1-10.txt', target: '-36-2-1.txt' },
  { source: '-36-2-1.txt', target: '-36-2-2.txt' },
  { source: '-36-2-3.txt', target: '-36-2-4.txt' },
  { source: '-36-2-4.txt', target: '-36-2-5.txt' },
  { source: '-36-2-2.txt', target: '-36-2-7.txt' },
  { source: '-36-2-1.txt', target: '-36-2-3.txt' },
  { source: '-36-2-7.txt', target: '-36-2-8.txt' },
  // Accelerator rejoins the main route at Spectrometer.
  { source: '-36-2-8.txt', target: '-36-2-9.txt' },
  { source: '-36-2-5.txt', target: '-36-2-6.txt' },
  { source: '-36-2-6.txt', target: '-36-2-9.txt' },
  { source: '-36-2-9.txt', target: '-36-2-10.txt' },
  { source: '-36-2-10.txt', target: '-36-3-1.txt' },
  { source: '-36-3-1.txt', target: '-36-3-2.txt' },
  { source: '-36-3-2.txt', target: '-36-3-3.txt' },
  { source: '-36-3-3.txt', target: '-36-3-4.txt' },
  { source: '-36-3-4.txt', target: '-36-3-5.txt' },
  { source: '-36-3-5.txt', target: '-36-3-6.txt' },
  { source: '-36-3-6.txt', target: '-36-3-7.txt' },
  { source: '-36-3-7.txt', target: '-36-3-8.txt' },
  { source: '-36-3-8.txt', target: '-36-4-1.txt' },
  { source: '-36-4-1.txt', target: '-36-4-2.txt' },
  { source: '-36-4-2.txt', target: '-36-4-3.txt' },
  { source: '-36-4-3.txt', target: '-36-4-4.txt' },
  { source: '-36-4-4.txt', target: '-36-4-5.txt' },
  { source: '-36-4-5.txt', target: '-36-4-6.txt' },
  { source: '-36-4-6.txt', target: '-36-4-7.txt' },
  { source: '-36-4-7.txt', target: '-36-4-8.txt' },
  { source: '-36-4-8.txt', target: '-36-4-9.txt' },
  { source: '-36-4-9.txt', target: '-36-4-10.txt' },
  { source: '-36-4-10.txt', target: '-36-4-11.txt' },
  { source: '-36-4-11.txt', target: '-36-4-12.txt' },
  { source: '-36-4-6.txt', target: '-36-4-27-point91119.txt' },
  // The EX side stage rejoins the main route at Molding.
  { source: '-36-4-27-point91119.txt', target: '-36-4-7.txt' },
  { source: '-36-4-12.txt', target: '-36-4-13.txt' },
  { source: '-36-4-13.txt', target: '-36-5-1.txt' },
  { source: '-36-5-1.txt', target: '-36-5-2.txt' },
  { source: '-36-5-2.txt', target: '-36-5-3.txt' },
  { source: '-36-5-3.txt', target: '-36-5-4.txt' },
  { source: '-36-5-4.txt', target: '-36-5-5.txt' },
  { source: '-36-5-5.txt', target: '-36-5-6first.txt' },
  // Escape Acceleration EX-I gameplay tips were removed; EX-II is a story scene.
  { source: '-36-5-6first.txt', target: '-36-5-ex.txt' },
  { source: '-36-5-6first.txt', target: '-36-5-6end.txt' },
  // Escape Acceleration EX-II wraps into the event ending.
  { source: '-36-5-ex.txt', target: '-36-5-6end.txt' },
].map(genId);

const EP_12_5_GROUPS: string[][] = [
  ['-36-1-1.txt'],
];

const generatedEdges: Record<string, Edge[]> = {};
const generatedGroups: Record<string, string[][]> = {};
Object.entries(generatedChapters).forEach(([id, map]) => {
  generatedEdges[id] = map.edges.map(genId);
  generatedGroups[id] = map.groups;
});

/** Falls back to checking the per-map adjacency table directly. */
export function storylineEdgesBranch(edges: Edge[]): boolean {
  const targets = new Map<string, Set<string>>();
  edges.forEach(({ source, target }) => {
    if (!targets.has(source)) targets.set(source, new Set());
    targets.get(source)!.add(target);
  });
  return [...targets.values()].some((exits) => exits.size > 1);
}

// Opening tutorial chapters are linear sequences verified against Elmo
// Library and the cutscene interpreter. Prologue's twelve parts were grouped
// into only three catalog stories and EP 0's nine stages into two, which left
// the generated map missing most nodes and edges.
const PROLOGUE_EDGES: Edge[] = Array.from({ length: 11 }, (_, index) => ({
  source: `startavg/start${index}.txt`,
  target: `startavg/start${index + 1}.txt`,
})).map(genId);

const CHAPTER_ZERO_FILES = [
  '0-1-1.txt',
  '0-1-2.txt',
  '0-2-1.txt',
  '0-2-3round2.txt',
  '0-2-2.txt',
  '0-3-1.txt',
  '0-3-2.txt',
  '0-4-1.txt',
  '0-4-2.txt',
];
const CHAPTER_ZERO_EDGES: Edge[] = CHAPTER_ZERO_FILES.slice(0, -1).map((source, index) => ({
  source,
  target: CHAPTER_ZERO_FILES[index + 1],
})).map(genId);

const HAND_EDGES: Record<string, Edge[]> = {
  [chapterGraphId('main', 'Prologue')]: PROLOGUE_EDGES,
  [chapterGraphId('main', 'EP. 0 Chapter 0')]: CHAPTER_ZERO_EDGES,
  [chapterGraphId('main', 'EP. 10.5 Singularity')]: EP_10_5,
  [chapterGraphId('main', 'EP. 10.75 Continuum Turbulence')]: EP_10_75,
  [chapterGraphId('main', 'EP. 11.5 Isomer')]: EP_11_5,
  [chapterGraphId('main', 'EP. 11.75 Shattered Connexion')]: EP_11_75,
  [chapterGraphId('main', 'EP. 12.5 Polarized Light')]: EP_12_5,
};

const HAND_GROUPS: Record<string, string[][]> = {
  [chapterGraphId('main', 'Prologue')]: [['startavg/start0.txt']],
  [chapterGraphId('main', 'EP. 0 Chapter 0')]: [['0-1-1.txt']],
  [chapterGraphId('main', 'EP. 10.5 Singularity')]: EP_10_5_GROUPS,
  [chapterGraphId('main', 'EP. 10.75 Continuum Turbulence')]: EP_10_75_GROUPS,
  [chapterGraphId('main', 'EP. 11.5 Isomer')]: EP_11_5_GROUPS,
  [chapterGraphId('main', 'EP. 11.75 Shattered Connexion')]: EP_11_75_GROUPS,
  [chapterGraphId('main', 'EP. 12.5 Polarized Light')]: EP_12_5_GROUPS,
};

/** Hand-authored maps take precedence over generated data for the same id. */
export const CHAPTER_EDGES: Record<string, Edge[]> = {
  ...generatedEdges,
  ...HAND_EDGES,
};

export const CHAPTER_GROUPS: Record<string, string[][]> = {
  ...generatedGroups,
  ...HAND_GROUPS,
};

export const MAPPED_CHAPTERS = Object.keys(CHAPTER_EDGES);
export function hasStorylineBranches(id?: string): boolean {
  return !!id && storylineEdgesBranch(CHAPTER_EDGES[id] ?? []);
}
