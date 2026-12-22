import { assert, describe, test } from 'vitest';

import { alignNearbyRows, routedNodeEdgePath, simplifyRoute } from '../src/components/simulator/edgeRouting';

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
      18,
    );
    assert.match(path, /^M 80 167 L 171\.72 250\.85 Q 185 263 203 263 L 1546 263$/);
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
      { x: 5632, y: 183.5, width: 232 },
      [{ x: 5491, y: 45 }],
    );
    assert.equal(
      path,
      'M 5326 44.5 C 5492 44.5 5492 183.5 5516 183.5 L 5632 183.5',
    );
    // The final visible segment is horizontal at target-center height and enters at its left edge.
    assert.ok(path.endsWith(' 5516 183.5 L 5632 183.5'));
    assert.ok(!path.includes(' Q '), 'no sudden rounded corner into the target');
  });

  test('a long corridor curves gently into the left edge instead of entering through the top', () => {
    // Under the Wall II -> Above the Hubbub I, routed along the clear lane below the merged row.
    const path = routedNodeEdgePath(
      { x: 3064, y: 263, width: 240 },
      { x: 5632, y: 183.5, width: 232 },
      [{ x: 3237, y: 273 }, { x: 3414, y: 273 }, { x: 5326, y: 273 }, { x: 5491, y: 273 }],
    );
    assert.equal(
      path,
      'M 3064 263 L 3219.03 271.96 Q 3237 273 3255 273 L 5401.55 273'
      + ' C 5492 273 5492 183.5 5516 183.5 L 5632 183.5',
    );
    // The cubic stays left of the target box until it reaches the left handle.
    const targetLeft = 5632 - 232 / 2;
    const cubicX = path.match(/C ([\d.]+) [^C]+? ([\d.]+) [\d.]+ ([\d.]+) [\d.]+ L/)?.slice(1).map(Number) ?? [];
    assert.equal(cubicX.length, 3);
    cubicX.forEach((x) => assert.ok(x <= targetLeft));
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
      path.includes('L 5661.15 98 C 5712 98 5712 44.5 5736 44.5 L 5824 44.5'),
      'the route stays on the detour corridor and returns only near the target',
    );
    assert.ok(!path.includes('M 3586 44.5 C 5712'), 'must not cut straight through the intermediate node');
  });

  test('an up-shifted adjacent node also starts and ends with horizontal tangents', () => {
    // Under the Wall II -> Shark and the Sea I in Isomer.
    const path = routedNodeEdgePath(
      { x: 3064, y: 263, width: 240 },
      { x: 3414, y: 177, width: 240 },
      [{ x: 3237, y: 237 }],
    );
    assert.equal(
      path,
      'M 3064 263 C 3270 263 3270 177 3294 177 L 3414 177',
    );
  });
});
