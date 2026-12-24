import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import {
  COLUMN_GAP, NODE_HEIGHT, ROW_PITCH,
  centeredOffset, gridEdgePath, layoutStoryChart, storyNodeWidth,
} from '../src/components/simulator/chartLayout';
import { CHAPTER_GROUPS } from '../src/components/simulator/edges';
import { navigation } from '../src/story/navigation';
import type { Chapter } from '../src/types/assets';

interface ChartInput {
  id: string;
  label: string;
  width: number;
}

function firstKey(story: { files: (string | string[])[] }): string {
  return typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
}

function chapterGraph(chapter: Chapter) {
  const inputs: ChartInput[] = chapter.stories.map((story) => {
    const label = story.name;
    return {
      id: firstKey(story), label, width: storyNodeWidth(label),
    };
  });
  const edges = navigation.edgesForChapter(chapter);
  return { inputs, edges, layout: layoutStoryChart(inputs, edges) };
}

const mappedChapters = (
  Object.entries(navigation.chapters) as [string, Chapter[]][]
)
  .flatMap(([type, chapters]) => chapters.map((chapter) => ({
    id: `${type}::${chapter.name}`,
    chapter,
  })))
  .filter(({ id }) => Object.prototype.hasOwnProperty.call(CHAPTER_GROUPS, id));

function chapterById(id: string) {
  const found = mappedChapters.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing chapter ${id}`);
  return found.chapter;
}

describe('deterministic fixed-grid Storyline Connections layout', () => {
  test('centred sibling offsets keep parents on a fixed lane', () => {
    assert.deepEqual([0, 1].map((index) => centeredOffset(2, index)), [-1, 1]);
    assert.deepEqual([0, 1, 2].map((index) => centeredOffset(3, index)), [-1, 0, 1]);
    assert.deepEqual([0, 1, 2, 3].map((index) => centeredOffset(4, index)), [-2, -1, 1, 2]);
    assert.equal(centeredOffset(1, 0), 0);
  });

  test('parallel fan-out/fan-in and multiple roots stay on distinct fixed lanes', () => {
    const parallelNodes = [
      { id: 'root', label: 'Root' },
      ...[1, 2, 3, 4, 5].map((index) => ({ id: `branch-${index}`, label: `Branch ${index}` })),
      { id: 'join', label: 'Join' },
      { id: 'tail', label: 'Tail' },
    ];
    const parallelEdges = [
      ...[1, 2, 3, 4, 5].flatMap((index) => [
        { source: 'root', target: `branch-${index}` },
        { source: `branch-${index}`, target: 'join' },
      ]),
      { source: 'join', target: 'tail' },
    ];
    const parallel = layoutStoryChart(parallelNodes, parallelEdges);
    const rows = new Map(parallel.nodes.map((node) => [node.id, node]));
    assert.equal(rows.get('root')!.row, 0);
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((index) => rows.get(`branch-${index}`)!.row),
      [-2, -1, 0, 1, 2],
      'five parallel branches fan symmetrically around the parent lane',
    );
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((index) => rows.get(`branch-${index}`)!.column),
      [1, 1, 1, 1, 1],
    );
    assert.equal(rows.get('join')!.column, 2);
    assert.equal(rows.get('join')!.row, 0, 'fan-in merge returns to the parent lane');
    assert.equal(rows.get('tail')!.row, 0, 'tail stays collinear with the merge');
    assert.ok(rows.get('tail')!.column > rows.get('join')!.column);

    const multiRoot = layoutStoryChart(
      [
        { id: 'one', label: 'One' },
        { id: 'one-next', label: 'One next' },
        { id: 'two', label: 'Two' },
        { id: 'two-next', label: 'Two next' },
      ],
      [
        { source: 'one', target: 'one-next' },
        { source: 'two', target: 'two-next' },
      ],
    );
    const lanes = new Map(multiRoot.nodes.map((node) => [node.id, node]));
    assert.notEqual(lanes.get('one')!.row, lanes.get('two')!.row, 'independent roots get separate lanes');
    assert.ok(lanes.get('one')!.column === 0 && lanes.get('two')!.column === 0);
    assert.equal(lanes.get('one-next')!.row, lanes.get('one')!.row, 'first root chain is collinear');
    assert.equal(lanes.get('two-next')!.row, lanes.get('two')!.row, 'second root chain is collinear');
    assert.equal(lanes.get('one-next')!.column, 1);
    assert.equal(lanes.get('two-next')!.column, 1);

    // Independent fan-in roots park beside the convergence's main predecessor
    // instead of stretching edges from column 0 across the whole chapter.
    const converge = layoutStoryChart(
      [
        { id: 'main-a', label: 'Main A' },
        { id: 'main-b', label: 'Main B' },
        { id: 'excerpt-one', label: 'Excerpt one' },
        { id: 'excerpt-two', label: 'Excerpt two' },
        { id: 'end', label: 'End' },
      ],
      [
        { source: 'main-a', target: 'main-b' },
        { source: 'main-b', target: 'end' },
        { source: 'excerpt-one', target: 'end' },
        { source: 'excerpt-two', target: 'end' },
      ],
    );
    const convergeById = new Map(converge.nodes.map((node) => [node.id, node]));
    assert.equal(convergeById.get('main-a')!.row, 0);
    assert.equal(convergeById.get('main-b')!.row, 0);
    assert.equal(convergeById.get('end')!.row, 0, 'anchored main lane survives the fan-in');
    assert.equal(convergeById.get('excerpt-one')!.column, convergeById.get('main-b')!.column);
    assert.equal(convergeById.get('excerpt-two')!.column, convergeById.get('main-b')!.column);
    assert.deepEqual(
      [convergeById.get('excerpt-one')!.row, convergeById.get('excerpt-two')!.row],
      [-1, 1],
      'parallel roots take the free lanes around the main predecessor',
    );
    assert.equal(convergeById.get('end')!.column, convergeById.get('main-b')!.column + 1);
  });

  test('routed and active edges enter/exit the true rendered vertical centre', () => {
    // Live .story-node is content-box: 20px content + 4px top/bottom padding
    // + 1px top/bottom border = 30px, not the zoomed screen rectangle.
    assert.equal(NODE_HEIGHT, 30);
    const chapter = chapterById('main::EP. 10.75 Continuum Turbulence');
    const { edges, layout } = chapterGraph(chapter);
    const unknownEnemy = layout.nodes.find((node) => node.id === '-25-1-1.txt')!;
    const centreY = unknownEnemy.y + NODE_HEIGHT / 2;
    const previous = layout.nodes.find((node) => node.id === '-24-15-1.txt')!;
    const next = layout.nodes.find((node) => node.id === '-25-2-1.txt')!;
    const incoming = gridEdgePath(previous, unknownEnemy, layout.nodes);
    const outgoing = gridEdgePath(unknownEnemy, next, layout.nodes);
    assert.equal(
      incoming,
      `M ${previous.x + previous.width / 2} ${centreY} L ${unknownEnemy.x + unknownEnemy.width / 2} ${centreY}`,
      'active incoming rail sits at the box vertical centre',
    );
    assert.equal(
      outgoing,
      `M ${unknownEnemy.x + unknownEnemy.width / 2} ${centreY} L ${next.x + next.width / 2} ${centreY}`,
      'active outgoing rail leaves at the same centre',
    );
    assert.equal(unknownEnemy.height, NODE_HEIGHT);
    // Muted and active edges share the same geometry; only styling differs.
    const byId = new Map(layout.nodes.map((node) => [node.id, node]));
    edges.forEach((edge: { source: string; target: string }) => {
      const source = byId.get(edge.source);
      const target = byId.get(edge.target);
      if (!source || !target
        || source.id === unknownEnemy.id || target.id === unknownEnemy.id) return;
      if (source.row !== target.row) return;
      const path = gridEdgePath(source, target, layout.nodes);
      if (path.includes(' C ')) return;
      assert.ok(path.includes(` ${source.y + NODE_HEIGHT / 2} `), `${edge.source}->${edge.target}: source centre`);
      assert.ok(path.includes(` ${target.y + NODE_HEIGHT / 2}`), `${edge.source}->${edge.target}: target centre`);
    });
  });

  test('all mapped chapters use discrete grid cells with no overlapping boxes', () => {
    assert.equal(mappedChapters.length, 285);
    const seenChapters = new Set<string>();
    let totalNodes = 0;
    mappedChapters.forEach(({ id, chapter }) => {
      const { inputs, edges, layout } = chapterGraph(chapter);
      const again = layoutStoryChart(inputs, edges);
      assert.deepEqual(again, layout, `${id}: layout must be deterministic`);
      assert.equal(layout.nodes.length, inputs.length, `${id}: every story is placed`);
      assert.equal(
        layout.columnPitch,
        Math.max(...layout.nodes.map((node) => node.width)) + COLUMN_GAP,
        `${id}: one tight uniform column pitch sized to the widest box`,
      );
      assert.equal(layout.rowPitch, ROW_PITCH);
      totalNodes += layout.nodes.length;
      const cells = new Map<string, string>();
      layout.nodes.forEach((node) => {
        assert.ok(Number.isInteger(node.column), `${id}/${node.id}: integer column`);
        assert.ok(Number.isInteger(node.row), `${id}/${node.id}: integer row`);
        assert.equal(node.columnPitch, layout.columnPitch);
        assert.equal(node.x, node.column * layout.columnPitch, `${id}/${node.id}: aligned column`);
        assert.equal(node.y, node.row * ROW_PITCH, `${id}/${node.id}: aligned row`);
        assert.equal(node.height, NODE_HEIGHT, `${id}/${node.id}: fixed box height`);
        assert.ok(node.width <= layout.columnPitch - COLUMN_GAP, `${id}/${node.id}: column fits box`);
        const cell = `${node.column},${node.row}`;
        assert.equal(cells.has(cell), false, `${id}: duplicate grid cell ${cell}`);
        cells.set(cell, node.id);
      });
      for (let left = 0; left < layout.nodes.length; left += 1) {
        for (let right = left + 1; right < layout.nodes.length; right += 1) {
          const a = layout.nodes[left];
          const b = layout.nodes[right];
          const overlapX = a.x < b.x + b.width && b.x < a.x + a.width;
          const overlapY = a.y < b.y + b.height && b.y < a.y + a.height;
          assert.equal(overlapX && overlapY, false, `${id}: ${a.id} overlaps ${b.id}`);
        }
      }
      const heights: number[] = layout.nodes.map((node) => node.row);
      const widths: number[] = layout.nodes.map((node) => node.column);
      assert.deepEqual(layout.bounds, {
        minX: Math.min(...layout.nodes.map((node) => node.x)),
        minY: Math.min(...layout.nodes.map((node) => node.y)),
        maxX: Math.max(...layout.nodes.map((node) => node.x + node.width)),
        maxY: Math.max(...layout.nodes.map((node) => node.y + node.height)),
      }, `${id}: bounds cover every box`);
      assert.equal(layout.columnCount, Math.max(...widths) + 1);
      assert.equal(layout.rowCount, Math.max(...heights) - Math.min(...heights) + 1);
      // Every story edge advances strictly to the next depth column or beyond.
      const byId = new Map(layout.nodes.map((node) => [node.id, node]));
      edges.forEach((edge: { source: string; target: string }) => {
        const source = byId.get(edge.source);
        const target = byId.get(edge.target);
        assert.ok(source && target, `${id}: edge ${edge.source}->${edge.target} has both boxes`);
        assert.ok(target!.column > source!.column, `${id}: edge ${edge.source}->${edge.target} advances columns`);
      });
      seenChapters.add(id);
    });
    assert.equal(seenChapters.size, 285);
    assert.ok(totalNodes > 3700, 'layout covers the full mapped catalog');
  });

  test('every linear chapter is one collinear chain, one node per column', () => {
    let linearChapters = 0;
    mappedChapters.forEach(({ id, chapter }) => {
      const { inputs, edges, layout } = chapterGraph(chapter);
      const outgoing = new Map(inputs.map((node) => [node.id, 0]));
      const incoming = new Map(inputs.map((node) => [node.id, 0]));
      const validEdges = new Set<string>();
      edges.forEach((edge: { source: string; target: string }) => {
        if (!outgoing.has(edge.source) || !outgoing.has(edge.target)) return;
        validEdges.add(`${edge.source}->${edge.target}`);
        outgoing.set(edge.source, outgoing.get(edge.source)! + 1);
        incoming.set(edge.target, incoming.get(edge.target)! + 1);
      });
      const linear = [...outgoing.values()].every((count) => count <= 1)
        && [...incoming.values()].every((count) => count <= 1)
        && validEdges.size === inputs.length - 1;
      if (!linear) return;
      linearChapters += 1;
      const ordered = [...layout.nodes].sort((a, b) => a.column - b.column);
      assert.deepEqual(ordered.map((node) => node.row), ordered.map(() => 0), `${id}: single lane`);
      assert.deepEqual(ordered.map((node) => node.column), ordered.map((_, index) => index), `${id}: contiguous columns`);
      ordered.forEach((node) => {
        assert.equal(node.x, node.column * node.columnPitch, `${id}: monotonic column x`);
        assert.equal(node.y, 0, `${id}: collinear row`);
      });
      for (let index = 0; index + 1 < ordered.length; index += 1) {
        assert.ok(
          validEdges.has(`${ordered[index].id}->${ordered[index + 1].id}`),
          `${id}: chain order follows native edges`,
        );
      }
    });
    assert.ok(linearChapters >= 280, `expected linear chapters, got ${linearChapters}`);
  });

  test('Continuum Turbulence tail is linear and Black Doll fan is centred on lanes', () => {
    const chapter = chapterById('main::EP. 10.75 Continuum Turbulence');
    const { layout } = chapterGraph(chapter);
    const byId = new Map(layout.nodes.map((node) => [node.id, node]));
    const tail = [
      '-26-13-1.txt', '-26-14-1.txt', '-27-1-1.txt', '-28-1-1.txt',
    ].map((id) => byId.get(id)!);
    assert.equal(tail.every(Boolean), true, 'tail nodes exist');
    assert.equal(new Set(tail.map((node) => node.row)).size, 1, 'Stumbling Block..Exile share one row');
    tail.forEach((node, index) => {
      if (index === 0) return;
      assert.equal(node.column, tail[index - 1].column + 1, 'tail advances one column per step');
      assert.equal(node.x - tail[index - 1].x, node.columnPitch, 'tail x is monotonic');
      assert.equal(node.y, tail[index - 1].y, 'tail stays collinear');
    });
    const blackDoll = byId.get('-25-11-1.txt')!;
    const endings = [
      '-25-14-2first.txt', '-25-15-2first.txt', '-25-16-2first.txt',
    ].map((id) => byId.get(id)!);
    assert.deepEqual(
      endings.map((node) => node.column),
      [blackDoll.column + 1, blackDoll.column + 1, blackDoll.column + 1],
    );
    assert.deepEqual(
      endings.map((node) => node.row),
      [blackDoll.row - 1, blackDoll.row, blackDoll.row + 1],
    );
    // Two-child fans around a branch keep the parent between its children.
    [
      ['-24-2-1.txt', ['-24-3-2first.txt', '-24-4-1.txt']],
      ['-24-6-1.txt', ['-24-7-1.txt', '-24-8-1.txt']],
      ['-25-2-1.txt', ['-25-3-1.txt', '-25-12-2first.txt']],
    ].forEach(([parentId, childIds]) => {
      const parent = byId.get(parentId as string)!;
      const rows = (childIds as string[]).map((id) => byId.get(id)!.row).sort((a, b) => a - b);
      assert.equal(parent.row, (rows[0] + rows[rows.length - 1]) / 2, `${parent.label} centred between fan lanes`);
    });
  });

  test('Dual Randomness chart follows the native generated linear chain', () => {
    const chapter = chapterById('main::EP. 13.25 Dual Randomness');
    const { inputs, edges, layout } = chapterGraph(chapter);
    const edgeSet = new Set(edges.map((edge: { source: string; target: string }) => `${edge.source}->${edge.target}`));
    // excerptmeta reverted to raw generated CHAPTER_EDGES: native linear flow.
    assert.equal(edges.length, 47);
    assert.equal(inputs.length, 48);
    const chain = [
      '-41-3-7.txt', '-41-3-8.txt', '-41-3-9.txt', '-41-3-10.txt',
      '-41-3-11.txt', '-41-3-12.txt',
    ];
    for (let index = 0; index + 1 < chain.length; index += 1) {
      assert.ok(
        edgeSet.has(`${chain[index]}->${chain[index + 1]}`),
        `Sweet Dreams raw chain edge ${chain[index]} -> ${chain[index + 1]}`,
      );
    }
    const deltaChain = [
      '-41-4-6.txt', '-41-4-7.txt', '-41-4-8.txt', '-41-4-9.txt',
      '-41-4-10.txt', '-41-4-11.txt',
    ];
    for (let index = 0; index + 1 < deltaChain.length; index += 1) {
      assert.ok(
        edgeSet.has(`${deltaChain[index]}->${deltaChain[index + 1]}`),
        `Delta Attack raw chain edge ${deltaChain[index]} -> ${deltaChain[index + 1]}`,
      );
    }
    assert.equal(edgeSet.has('-41-3-7.txt->-41-3-12.txt'), false, 'no fabricated excerpt fan-in');
    assert.equal(edgeSet.has('-41-4-6.txt->-41-4-11.txt'), false, 'no fabricated Delta fan-in');
    const byId = new Map(layout.nodes.map((node) => [node.id, node]));
    const ordered = [...layout.nodes].sort((left, right) => left.column - right.column);
    assert.deepEqual(ordered.map((node) => node.row), ordered.map(() => 0), 'whole chain is one collinear lane');
    assert.deepEqual(ordered.map((node) => node.column), ordered.map((_, index) => index));
    ordered.forEach((node) => {
      assert.equal(node.x, node.column * node.columnPitch, 'column x is monotonic');
      assert.equal(node.x, node.column * layout.columnPitch);
    });
    [chain, deltaChain].forEach((ids) => {
      ids.forEach((id, index) => {
        if (index === 0) return;
        assert.equal(byId.get(id)!.column, byId.get(ids[index - 1])!.column + 1);
      });
    });
  });

  test('StoryChart reads navigation edges and no longer uses dagre/raw edges', () => {
    const source = fs.readFileSync('src/components/simulator/StoryChart.vue', 'utf8');
    assert.ok(source.includes('navigation.edgesForChapter('), 'chart uses navigation chapter edges');
    assert.ok(source.includes("from './chartLayout'"), 'chart uses the fixed grid layout');
    assert.ok(source.includes('CHAPTER_GROUPS'), 'groups remain sourced from edges.ts');
    assert.equal(source.includes('CHAPTER_EDGES['), false, 'raw edge map is not indexed directly');
    assert.equal(/import\s*\{[^}]*CHAPTER_EDGES/.test(source), false, 'raw edge map is not imported');
    assert.equal(source.includes('@dagrejs/dagre'), false, 'dagre layout is gone');
    assert.ok(source.includes('routeForEntry('), 'chart derives the active route from navigation');
    assert.ok(source.includes('route-active'), 'active route edges have a distinct class');
    assert.ok(source.includes('filter: drop-shadow(0 0 3px #fdb30055)'), 'active route keeps its glow');
    assert.equal(source.includes('story-route-arrow'), false, 'no arrowhead polygon is rendered');
    assert.equal(source.includes('<polygon'), false, 'no SVG polygon arrow definitions remain');
    assert.equal(source.includes('marker-end'), false, 'no SVG marker arrowheads remain');
  });

  test('long skip edges route through a clear corridor between rows', () => {
    const chapter = chapterById('main::EP. 10.75 Continuum Turbulence');
    const { layout } = chapterGraph(chapter);
    const byId = new Map(layout.nodes.map((node) => [node.id, node]));
    // Red Zone -> Final Order skips two columns on the same row as Vengeance.
    const redZone = byId.get('-26-3-1.txt')!;
    const finalOrder = byId.get('-26-15-2first.txt')!;
    const vengeance = byId.get('-26-5-1.txt')!;
    assert.equal(redZone.row, finalOrder.row, 'skip edge endpoints share a row');
    assert.equal(vengeance.row, redZone.row, 'Vengeance box blocks the direct straight line');
    const path = gridEdgePath(redZone, finalOrder, layout.nodes);
    assert.equal(path.startsWith('M '), true);
    assert.ok(path.includes(' C '), 'blocked rail detours with smooth curves');
    const corridorY = (redZone.row - 0.5) * ROW_PITCH + NODE_HEIGHT / 2;
    assert.ok(path.includes(` ${corridorY} `), 'route travels along the half-lane corridor');
    // An adjacent same-row edge is still one straight segment.
    const straight = gridEdgePath(byId.get('-24-1-1.txt')!, byId.get('-24-2-1.txt')!, layout.nodes);
    assert.equal(straight.includes(' C '), false);
  });
});
