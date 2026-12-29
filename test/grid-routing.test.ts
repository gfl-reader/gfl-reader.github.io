import { assert, describe, test } from 'vitest';

import {
  layoutStoryChart, storyNodeWidth, type GridNode,
} from '../src/components/simulator/chartLayout';
import { CHAPTER_GROUPS, CHAPTER_VIRTUAL_NODES } from '../src/components/simulator/edges';
import {
  gridEdgeKey, routeGridEdges,
} from '../src/components/simulator/gridRouting';
import {
  buildStageChartGraph, canonicalRouteForDeadEnds, chapterHasDeadEnds,
} from '../src/components/simulator/stageChartGraph';
import { navigation } from '../src/story/navigation';
import type { Chapter } from '../src/types/assets';

interface Point {
  x: number;
  y: number;
}

function firstKey(story: { files: (string | string[])[] }): string {
  return typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0];
}

function chapterGraph(chapter: Chapter) {
  const inputs: { id: string; label: string; width: number }[] = chapter.stories.map((story) => ({
    id: firstKey(story), label: story.name, width: storyNodeWidth(story.name),
  }));
  const id = navigation.epForChapter(chapter) ?? '';
  (CHAPTER_VIRTUAL_NODES[id] ?? []).forEach(({ key, label }) => {
    inputs.push({ id: key, label, width: storyNodeWidth(label) });
  });
  const edges = navigation.edgesForChapter(chapter);
  const layout = layoutStoryChart(inputs, edges);
  return {
    edges, layout, routes: routeGridEdges(layout.nodes, edges),
  };
}

const mappedChapters = (
  Object.entries(navigation.chapters) as [string, Chapter[]][]
)
  .flatMap(([type, chapters]) => chapters.map((chapter) => ({
    id: `${type}::${chapter.name}`,
    chapter,
  })))
  .filter(({ id }) => Object.prototype.hasOwnProperty.call(CHAPTER_GROUPS, id));

function chapterById(id: string): Chapter {
  const found = mappedChapters.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing chapter ${id}`);
  return found.chapter;
}

function cubicAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const inverse = 1 - t;
  return {
    x: inverse ** 3 * p0.x + 3 * inverse ** 2 * t * p1.x
      + 3 * inverse * t ** 2 * p2.x + t ** 3 * p3.x,
    y: inverse ** 3 * p0.y + 3 * inverse ** 2 * t * p1.y
      + 3 * inverse * t ** 2 * p2.y + t ** 3 * p3.y,
  };
}

/** Sample the router's M/L/C output; coarse enough for fast catalog checks. */
function samplePath(path: string): Point[] {
  assert.equal(/NaN|undefined/.test(path), false, `invalid path: ${path}`);
  const tokens = path.trim().split(/\s+/);
  const points: Point[] = [];
  let index = 0;
  let cursor: Point = { x: 0, y: 0 };
  while (index < tokens.length) {
    const command = tokens[index];
    index += 1;
    const x = Number(tokens[index]);
    const y = Number(tokens[index + 1]);
    index += 2;
    if (command === 'M') {
      cursor = { x, y };
      points.push(cursor);
    } else if (command === 'L') {
      const next = { x, y };
      const steps = Math.max(1, Math.ceil(Math.hypot(next.x - cursor.x, next.y - cursor.y) / 6));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        points.push({
          x: cursor.x + (next.x - cursor.x) * t,
          y: cursor.y + (next.y - cursor.y) * t,
        });
      }
      cursor = next;
    } else if (command === 'C') {
      const p1 = { x, y };
      const p2 = { x: Number(tokens[index]), y: Number(tokens[index + 1]) };
      const p3 = { x: Number(tokens[index + 2]), y: Number(tokens[index + 3]) };
      index += 4;
      for (let step = 1; step <= 36; step += 1) {
        points.push(cubicAt(cursor, p1, p2, p3, step / 36));
      }
      cursor = p3;
    } else {
      throw new Error(`unexpected path command ${command}`);
    }
  }
  return points;
}

function center(node: GridNode): Point {
  return { x: node.x + node.width / 2, y: node.y + node.height / 2 };
}

function inside(point: Point, node: GridNode, margin: number): boolean {
  return point.x > node.x - margin && point.x < node.x + node.width + margin
    && point.y > node.y - margin && point.y < node.y + node.height + margin;
}

describe('coordinated grid edge routing', () => {
  test('Queen\'s Gambit IV -> Survivor runs above the Castling row and enters Survivor from the left', () => {
    const chapter = chapterById('main::EP. 10.5 Singularity');
    const { layout, edges, routes } = chapterGraph(chapter);
    const byId = new Map(layout.nodes.map((node) => [node.id, node]));
    const queen = byId.get('-17-5-2first.txt')!;
    const survivor = byId.get('-17-18-1.txt')!;
    const castling = ['-17-6-2first.txt', '-17-7-2first.txt', '-17-8-2first.txt', '-17-9-2first.txt']
      .map((id) => byId.get(id)!);
    const path = routes.get(gridEdgeKey(queen.id, survivor.id))!;
    assert.ok(path, 'Queen\'s Gambit IV -> Survivor is routed');
    const points = samplePath(path);

    // It must not be the old direct S-curve cutting through Castling I.
    assert.ok(path.includes(' C '), 'the blocked direct curve is replaced by a lane and a bend');
    const topLaneY = center(queen).y;
    const aboveCastling = points.filter((point) => (
      point.x >= castling[1].x && point.x <= castling[3].x + castling[3].width
      && Math.abs(point.y - topLaneY) < 0.1
    ));
    assert.ok(aboveCastling.length > 0, 'the line travels along Queen\'s Gambit IV\'s own top lane');
    points.forEach((point) => {
      castling.forEach((box) => {
        assert.equal(inside(point, box, 0), false, 'Queen\'s Gambit IV -> Survivor clears every Castling box');
      });
    });
    assert.ok(
      points.every((point) => point.y >= topLaneY - 0.5 && point.y <= center(survivor).y + 0.5),
      'the detour stays between its endpoints instead of arching far above the chart',
    );
    // Same left-edge connection point as every other incoming edge.
    assert.ok(path.endsWith(` ${survivor.x} ${center(survivor).y} L ${center(survivor).x} ${center(survivor).y}`));
    assert.equal(
      edges.some((edge) => edge.source === queen.id && edge.target === survivor.id),
      true,
    );
  });

  test('blocked local fans take compact lanes instead of oversized arches', () => {
    const ct = chapterGraph(chapterById('main::EP. 10.75 Continuum Turbulence'));
    const ctById = new Map(ct.layout.nodes.map((node) => [node.id, node]));
    const outpost = ctById.get('-32-4-1.txt') ?? ct.layout.nodes.find((node) => node.label === 'Defense Outpost 3')!;
    const kidding = ct.layout.nodes.find((node) => node.label === 'Just Kidding')!;
    const ctPath = ct.routes.get(gridEdgeKey(outpost.id, kidding.id))!;
    const ctPoints = samplePath(ctPath);
    const low = Math.min(center(outpost).y, center(kidding).y) - 0.5;
    const high = Math.max(center(outpost).y, center(kidding).y) + 0.5;
    ctPoints.forEach((point) => {
      assert.ok(point.y >= low && point.y <= high, 'Continuum Turbulence detour stays between its endpoint rows');
    });
    assert.ok(ctPath.endsWith(` ${kidding.x} ${center(kidding).y} L ${center(kidding).x} ${center(kidding).y}`));

    const devil = chapterGraph(chapterById("colab::My Devil's Frontline"));
    const plastic = devil.layout.nodes.find((node) => node.label === 'Plastic Memory')!;
    const home = devil.layout.nodes.find((node) => node.label === 'The Journey Home')!;
    const life = devil.layout.nodes.find((node) => node.label === 'Life in a Bowl')!;
    const devilPath = devil.routes.get(gridEdgeKey(plastic.id, home.id))!;
    samplePath(devilPath).forEach((point) => {
      assert.equal(inside(point, life, 0), false, 'Plastic Memory -> The Journey Home clears Life in a Bowl');
    });
  });

  test('Continuum Turbulence detour starts on one standard S-curve, not a tight corner hook', () => {
    const chapter = chapterById('main::EP. 10.75 Continuum Turbulence');
    const inputs = chapter.stories.map((story) => ({
      id: firstKey(story), label: story.name, width: storyNodeWidth(story.name),
    }));
    const edges = navigation.edgesForChapter(chapter);
    const branchGraph = navigation.branchGraphForChapter(chapter);
    const layout = layoutStoryChart(inputs, edges, {
      canonicalRoute: canonicalRouteForDeadEnds(branchGraph),
    });
    assert.equal(chapterHasDeadEnds(branchGraph), true);
    const routes = routeGridEdges(layout.nodes, edges);
    const byLabel = (label: string) => layout.nodes.find((node) => node.label === label)!;
    const redZone = byLabel('Red Zone');
    const finalOrder = byLabel('Final Order');
    const path = routes.get(gridEdgeKey(redZone.id, finalOrder.id))!;
    const start = center(redZone);
    const tokens = path.split(' ');
    // M x y C x1 y1 x2 y2 x y L ...
    assert.equal(tokens[0], 'M');
    assert.equal(tokens[3], 'C');
    const p1 = { x: Number(tokens[4]), y: Number(tokens[5]) };
    const p2 = { x: Number(tokens[6]), y: Number(tokens[7]) };
    const p3 = { x: Number(tokens[8]), y: Number(tokens[9]) };
    assert.equal(tokens[10], 'L', 'departure is one cubic followed by the lane, not a second hook');
    assert.ok(p3.y < start.y, 'the detour climbs to a lane above Red Zone');
    assert.equal(p1.y, start.y);
    assert.equal(p2.y, p3.y);
    assert.ok(Math.abs(p1.x - p2.x) < 0.01, 'standard S-curve shares one midpoint control x');
    assert.ok(Math.abs(p1.x - (start.x + p3.x) / 2) < 0.01, 'symmetric horizontal tangents at both ends');
    // The symmetric cubic must leave through Red Zone's right border, not
    // spill out of its top edge first.
    let low = 0;
    let high = 1;
    for (let step = 0; step < 40; step += 1) {
      const middle = (low + high) / 2;
      if (cubicAt(start, p1, p2, p3, middle).x < redZone.x + redZone.width) low = middle;
      else high = middle;
    }
    const exitY = cubicAt(start, p1, p2, p3, (low + high) / 2).y;
    assert.ok(exitY > redZone.y && exitY < redZone.y + redZone.height, 'exits inside the right border');
    assert.ok(
      path.includes(` ${p3.x} ${p3.y} L `),
      `a straight lane follows the S-curve: ${path}`,
    );
  });

  test('Longitudinal Strain Credits fan-out gives each branch its own exit and S-curve', () => {
    const chapter = chapterById('main::EP. 13.9 Longitudinal Strain');
    const edges = navigation.edgesForChapter(chapter);
    const graph = buildStageChartGraph(chapter, edges);
    const branchGraph = navigation.branchGraphForChapter(chapter);
    const layout = layoutStoryChart(graph.nodes, graph.edges, {
      canonicalRoute: canonicalRouteForDeadEnds(branchGraph),
    });
    const routes = routeGridEdges(layout.nodes, graph.edges);
    const hub = layout.nodes.find((node) => node.id === '-54-o-15-postcredits.txt')!;
    const children = [
      '-54-t-1.txt', '-54-p-1.txt', '-54-k-1.txt',
      '-54-d-1.txt', '-54-w-1.txt', '-54-n-1.txt',
    ].sort((a, b) => (
      center(layout.nodes.find((node) => node.id === a)!).y
      - center(layout.nodes.find((node) => node.id === b)!).y
    ));
    const right = hub.x + hub.width;
    const start = center(hub);
    const exitY = (path: string) => {
      const tokens = path.split(' ');
      assert.equal(tokens[0], 'M');
      assert.equal(tokens[3], 'C');
      const p1 = { x: Number(tokens[4]), y: Number(tokens[5]) };
      const p2 = { x: Number(tokens[6]), y: Number(tokens[7]) };
      const p3 = { x: Number(tokens[8]), y: Number(tokens[9]) };
      if (p3.x <= right + 0.01) {
        return p3.y;
      }
      let low = 0;
      let high = 1;
      for (let step = 0; step < 40; step += 1) {
        const middle = (low + high) / 2;
        if (cubicAt(start, p1, p2, p3, middle).x < right) low = middle;
        else high = middle;
      }
      return cubicAt(start, p1, p2, p3, (low + high) / 2).y;
    };
    const exits = children.map((childId) => {
      assert.equal(
        graph.edges.some((edge) => edge.source === hub.id && edge.target === childId),
        true,
      );
      const path = routes.get(gridEdgeKey(hub.id, childId))!;
      assert.ok(path, `Credits -> ${childId} is routed`);
      return exitY(path);
    });
    // Branches leave top-to-bottom in target order with clear spacing, and
    // none is a corridor detour along a sibling row.
    exits.forEach((exit, index) => {
      assert.ok(exit > hub.y && exit < hub.y + hub.height, `exit ${exit} stays on the border`);
      if (index > 0) {
        assert.ok(exit - exits[index - 1] >= 4, 'fan-out exits stay separated');
      }
    });
    ['-54-n-1.txt', '-54-k-1.txt'].forEach((childId) => {
      const path = routes.get(gridEdgeKey(hub.id, childId))!;
      assert.equal(path.split(' C ').length - 1, 1, `${childId} uses one direct S-curve`);
    });
  });

  test('every mapped chapter routes every edge cleanly into the target left edge', () => {
    let routedEdges = 0;
    mappedChapters.forEach(({ id, chapter }) => {
      const { layout, edges, routes } = chapterGraph(chapter);
      const byId = new Map(layout.nodes.map((node) => [node.id, node]));
      const again = routeGridEdges(layout.nodes, edges);
      if (routes.size > 0) {
        assert.equal(again, routes, `${id}: routes are cached for the same graph`);
      }
      edges.forEach((edge: { source: string; target: string }) => {
        const source = byId.get(edge.source);
        const target = byId.get(edge.target);
        if (!source || !target || target.column <= source.column) return;
        routedEdges += 1;
        const path = routes.get(gridEdgeKey(source.id, target.id));
        assert.ok(path, `${id}: ${source.label} -> ${target.label} has a path`);
        const points = samplePath(path!);
        const start = center(source);
        const end = center(target);
        const last = points[points.length - 1];
        assert.ok(Math.hypot(points[0].x - start.x, points[0].y - start.y) < 0.02, `${id}: starts at source centre`);
        assert.ok(
          Math.hypot(last.x - end.x, last.y - end.y) < 0.02,
          `${id}: ends at target centre`,
        );
        const sourceRight = source.x + source.width;
        const others = layout.nodes.filter((box) => box.id !== source.id && box.id !== target.id);
        const clearSameRowRail = source.row === target.row && !others.some((box) => (
          box.row === source.row && box.column > source.column && box.column < target.column
        ));
        if (clearSameRowRail) {
          assert.equal(
            path,
            `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
            `${id}: ${source.label} -> ${target.label} stays one straight horizontal rail`,
          );
        }
        let violation: string | null = null;
        for (let index = 0; index < points.length && !violation; index += 1) {
          const point = points[index];
          if (!inside(point, source, 0)) {
            if (point.x < sourceRight - 0.75) {
              violation = 'leaves the source through a side other than the right';
            }
          }
          if (!inside(point, target, 0)) {
            if (point.x > target.x + 0.75) {
              violation = 'arrives at the target through a side other than the left';
            }
          }
          for (let boxIndex = 0; boxIndex < others.length && !violation; boxIndex += 1) {
            if (inside(point, others[boxIndex], 0.25)) {
              violation = `cuts through ${others[boxIndex].label}`;
            }
          }
        }
        assert.equal(
          violation,
          null,
          `${id}: ${source.label} -> ${target.label} ${violation}`,
        );
      });
    });
    assert.ok(routedEdges > 3500, `routed the full mapped catalog, got ${routedEdges}`);
  });
});
