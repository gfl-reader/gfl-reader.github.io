import { assert, describe, test } from 'vitest';

import {
  alignColumnLeft, alignNearbyRows, routedNodeEdgePath, simplifyRoute,
} from '../src/components/simulator/edgeRouting';

describe('story map edge routing', () => {
  test('near-identical node rows align to the upper row with their edge points', () => {
    const nodes = new Map<string, { y: number }>([
      ['shark', { y: 177 }], ['above', { y: 183.5 }], ['branch', { y: 157 }], ['other', { y: 226.5 }],
    ]);
    const edge = { points: [{ x: 0, y: 183.5 }, { x: 1, y: 273 }, { x: 2, y: 157 }] };
    const graph = {
      nodes: () => [...nodes.keys()],
      node: (id: string) => nodes.get(id),
      edges: () => [{ v: 'above', w: 'other' }],
      edge: () => edge,
    };
    const moved = alignNearbyRows(graph);
    assert.deepEqual([...moved], [[183.5, 177]]);
    assert.equal(nodes.get('shark')?.y, 177);
    assert.equal(nodes.get('above')?.y, 177);
    assert.equal(nodes.get('branch')?.y, 157, 'branch lanes stay distinct');
    assert.equal(nodes.get('other')?.y, 226.5);
    assert.deepEqual(edge.points, [{ x: 0, y: 177 }, { x: 1, y: 273 }, { x: 2, y: 157 }]);
  });

  test('collinear dagre waypoints collapse into one straight run', () => {
    assert.deepEqual(simplifyRoute([
      { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 },
    ]), [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }]);
  });

  test('long branch route leaves the source, turns below other nodes and enters the target', () => {
    const path = routedNodeEdgePath(
      { x: 80, y: 167, width: 160 },
      { x: 1546, y: 263, width: 240 },
      [{ x: 185, y: 263 }, { x: 314, y: 263 }, { x: 1426, y: 263 }],
    );
    assert.equal(
      path,
      'M 80 167 C 132.5 167 132.5 263 185 263 L 1546 263',
    );
    // The horizontal run is at y=263: below the Cat and Mouse row (y=167, height 36).
    assert.ok(263 - 18 > 167 + 18, 'route clears the bottom of intermediate nodes');
  });

  test('a plain edge becomes a straight path between centers', () => {
    assert.equal(
      routedNodeEdgePath(
        { x: 80, y: 167, width: 160 },
        { x: 314, y: 167, width: 208 },
        [{ x: 185, y: 167 }],
      ),
      'M 80 167 L 314 167',
    );
  });

  test('a branch descending into another row approaches only from the left, with a smooth curve', () => {
    // Lost Bargaining Chip III -> Above the Hubbub I in Isomer.
    const path = routedNodeEdgePath(
      { x: 5326, y: 44.5, width: 280 },
      { x: 5632, y: 177, width: 232 },
      [{ x: 5491, y: 44.5 }],
    );
    assert.equal(
      path,
      'M 5326 44.5 L 5376 44.5 C 5446 44.5 5446 177 5516 177 L 5632 177',
    );
    // The final visible segment is horizontal at target-center height and enters at its left edge.
    assert.ok(path.endsWith(' 5516 177 L 5632 177'));
    assert.ok(!path.includes(' Q '), 'all bends use the same smooth cubic shape');
  });

  test('a long corridor curves gently into the left edge instead of entering through the top', () => {
    // Under the Wall II -> Above the Hubbub I, routed along the clear lane below the merged row.
    const path = routedNodeEdgePath(
      { x: 3064, y: 263, width: 240 },
      { x: 5632, y: 177, width: 232 },
      [{ x: 3237, y: 273 }, { x: 3414, y: 273 }, { x: 5326, y: 273 }, { x: 5491, y: 273 }],
    );
    assert.equal(
      path,
      'M 3064 263 C 3150.5 263 3150.5 273 3237 273 L 5394.4 273'
      + ' C 5455.2 273 5455.2 177 5516 177 L 5632 177',
    );
    // Every bend is a cubic and the arrival curve stays left of the target box.
    const targetLeft = 5632 - 232 / 2;
    const curves = path.match(/C [^CL]+/g) ?? [];
    assert.equal(curves.length, 2, 'departure and arrival use the same cubic transition');
    assert.ok(curves.every((curve) => {
      const numbers = curve.slice(1).trim().split(' ').map(Number);
      return numbers[0] === numbers[2];
    }), 'each S-curve uses a shared midpoint control x');
    const arrivalNumbers = curves[1].slice(1).trim().split(' ').map(Number);
    assert.ok(arrivalNumbers[0] <= targetLeft && arrivalNumbers[4] <= targetLeft);
  });

  test('a corridor that detours around intermediate nodes stays clear until its smooth return', () => {
    // Singularity: the long first-act rail dips below the row to avoid other nodes.
    const path = routedNodeEdgePath(
      { x: 3586, y: 44.5, width: 200 },
      { x: 5824, y: 44.5, width: 176 },
      [
        { x: 3711, y: 98 }, { x: 3844, y: 98 }, { x: 3977, y: 98 }, { x: 4114, y: 98 },
        { x: 4251, y: 98 }, { x: 4392, y: 98 }, { x: 4533, y: 98 }, { x: 4670, y: 98 },
        { x: 4807, y: 98 }, { x: 4916, y: 98 }, { x: 5025, y: 98 }, { x: 5138, y: 98 },
        { x: 5251, y: 98 }, { x: 5368, y: 98 }, { x: 5485, y: 98 }, { x: 5598, y: 98 },
        { x: 5711, y: 98 },
      ],
    );
    assert.ok(
      path.includes('L 5661.15 98 C 5698.58 98 5698.58 44.5 5736 44.5 L 5824 44.5'),
      'the route stays on the detour corridor and returns only near the target',
    );
    assert.equal(
      path,
      'M 3586 44.5 C 3648.5 44.5 3648.5 98 3711 98 L 5661.15 98'
      + ' C 5698.58 98 5698.58 44.5 5736 44.5 L 5824 44.5',
    );
  });

  test('an up-shifted adjacent node also starts and ends with horizontal tangents', () => {
    // Under the Wall II -> Shark and the Sea I in Isomer.
    const path = routedNodeEdgePath(
      { x: 3064, y: 263, width: 240 },
      { x: 3414, y: 177, width: 240 },
      [{ x: 3237, y: 236.5 }],
    );
    assert.equal(
      path,
      'M 3064 263 C 3179 263 3179 177 3294 177 L 3414 177',
    );
  });

  test('Defense Outpost 4 to Exploratory Attack leaves through the right side in one smooth cubic', () => {
    const path = routedNodeEdgePath(
      { x: 1402, y: 120.5, width: 224 },
      { x: 1680, y: 233, width: 232 },
      [{ x: 1539, y: 233 }],
    );
    assert.equal(path, 'M 1402 120.5 C 1483 120.5 1483 233 1564 233 L 1680 233');
    // Starts hidden at the layout centre and moves right immediately. Rendered
    // boxes can be narrower than reserved width, so starting at width/2 would
    // float outside the real right border and leave a gap.
    const controlX = Number(/^M 1402 120\.5 C (\d+(?:\.\d+)?)/.exec(path)?.[1]);
    assert.ok(controlX > 1402, 'first control pulls right, out through the source right border');
    assert.equal((path.match(/ C /g) ?? []).length, 1, 'no double-hook transition');
  });

  test('CT ending branches use clean single bends and straight same-row rails', () => {
    // Vengeance -> Final Order: a short adjacent-column rise.
    assert.equal(
      routedNodeEdgePath(
        { x: 992, y: 61, width: 160 },
        { x: 1210, y: 18, width: 176 },
        [{ x: 1097, y: 44.5 }],
      ),
      'M 992 61 C 1057 61 1057 18 1122 18 L 1210 18',
    );
    // Red Zone -> Final Order: same row; ignore dagre's 10px corridor jitter.
    assert.equal(
      routedNodeEdgePath(
        { x: 556, y: 18, width: 160 },
        { x: 1210, y: 18, width: 176 },
        [
          { x: 661, y: 8 }, { x: 774, y: 8 }, { x: 887, y: 8 }, { x: 992, y: 8 },
          { x: 1097, y: 8 },
        ],
      ),
      'M 556 18 L 1210 18',
    );
    // Signal Flare -> Yellow Zone: a shallow adjacent-column drop.
    assert.equal(
      routedNodeEdgePath(
        { x: 334, y: 77.5, width: 184 },
        { x: 774, y: 104, width: 176 },
        [{ x: 451, y: 114 }, { x: 556, y: 114 }, { x: 661, y: 114 }],
      ),
      'M 334 77.5 C 510 77.5 510 104 686 104 L 774 104',
    );
  });

  test('Black Doll endings align on one left edge with even arrow gaps', () => {
    const nodes = new Map<string, { x: number; y: number; width: number }>([
      ['black-doll', { x: 2204, y: 190, width: 168 }],
      ['safe', { x: 2450, y: 61, width: 200 }],
      ['short', { x: 2450, y: 147, width: 224 }],
      ['flight', { x: 2450, y: 233, width: 184 }],
      ['left-of-anchor', { x: 1958, y: 147, width: 224 }],
    ]);
    const graph = { nodes: () => [...nodes.keys()], node: (id: string) => nodes.get(id) };
    const moved = alignColumnLeft(graph, 'black-doll');
    assert.deepEqual([...moved], [['safe', -12], ['short', 0], ['flight', -20]]);
    ['safe', 'short', 'flight'].forEach((id) => {
      const node = nodes.get(id)!;
      assert.equal(node.x - node.width / 2, 2338);
      assert.equal(node.x - node.width / 2 - (2204 + 168 / 2), 50, `${id}: even arrow gap`);
    });
    assert.equal(nodes.get('left-of-anchor')?.x, 1958, 'nodes left of Black Doll are untouched');
  });
});
