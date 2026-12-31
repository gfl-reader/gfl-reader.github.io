import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import {
  activeStageEdgeIds, buildStageChartGraph,
} from '../src/components/simulator/stageChartGraph';
import { layoutStoryChart } from '../src/components/simulator/chartLayout';
import { navigation } from '../src/story/navigation';

function chapterNamed(name: string) {
  const found = (Object.values(navigation.chapters).flat() as {
    name: string;
  }[]).find((chapter) => chapter.name === name);
  if (!found) throw new Error(`missing chapter ${name}`);
  return found as Parameters<typeof navigation.edgesForChapter>[0];
}

function graphFor(name: string) {
  const chapter = chapterNamed(name);
  return buildStageChartGraph(chapter, navigation.edgesForChapter(chapter));
}

const edgeKeys = (edges: { source: string; target: string }[]) => (
  edges.map(({ source, target }) => `${source}->${target}`)
);

describe('stage selector media nodes (PV, credits, ED)', () => {
  test('Singularity shows its credits roll between Endgame and the Post-credits train episode', () => {
    const graph = graphFor('EP. 10.5 Singularity');
    const credits = graph.nodes.filter((node) => node.media === 'credits');
    assert.equal(credits.length, 1);
    const node = credits[0];
    assert.equal(node.id, 'credits-cue:-18-6-2first.txt:0');
    assert.equal(node.label, 'Credits');
    assert.deepEqual(graph.media[node.id], {
      kind: 'credits',
      label: 'Credits',
      missionId: '10087',
      cueStoryKey: '-18-6-2first.txt',
      nextKey: 'battleavg/-18-day3-6b.txt',
    });
    const keys = edgeKeys(graph.edges);
    assert.ok(keys.includes('-18-6-1.txt->credits-cue:-18-6-2first.txt:0'));
    assert.ok(keys.includes('credits-cue:-18-6-2first.txt:0->battleavg/-18-day3-6b.txt'));
    assert.ok(keys.includes('battleavg/-18-day3-6b.txt->-18-7-1.txt'));
    assert.ok(keys.includes('-18-7-1.txt->-18-8-1.txt'));
    assert.equal(
      keys.includes('-18-6-1.txt->battleavg/-18-day3-6b.txt'),
      false,
      'credits sit between Endgame and its post-credits node',
    );
    assert.equal(graph.nodes.length, 43);
  });

  test('Isomer shows PV before the root and credits on its branch', () => {
    const graph = graphFor('EP. 11.5 Isomer');
    const pv = 'event-media:EP. 11.5 Isomer:pv:0';
    const credits = 'credits-cue:-31-3c62-1.txt:0';
    const mediaNodes = graph.nodes.filter((node) => node.media);
    assert.deepEqual(mediaNodes.map((node) => [node.id, node.label, node.media]), [
      [credits, 'Credits', 'credits'],
      [pv, 'PV', 'pv'],
    ]);
    assert.equal(graph.media[credits].missionId, '10252');
    assert.equal(graph.media[credits].nextKey, '-31-4-1.txt');
    const keys = edgeKeys(graph.edges);
    assert.ok(keys.includes(`${pv}->-31-0-1.txt`), 'PV precedes the chapter root');
    assert.ok(keys.includes(`-31-3c62-1.txt->${credits}`));
    assert.ok(keys.includes(`${credits}->-31-4-1.txt`));
    assert.equal(keys.includes('-31-3c62-1.txt->-31-4-1.txt'), false);
  });

  test('Mirror Stage shows both PVs, its credits roll and ED in order', () => {
    const graph = graphFor('EP. 13.5 Mirror Stage');
    const pv1 = 'event-media:EP. 13.5 Mirror Stage:pv:0';
    const pv2 = 'event-media:EP. 13.5 Mirror Stage:pv:1';
    const credits = 'credits-cue:-44-b4-4-2.txt:0';
    const ed = 'event-media:EP. 13.5 Mirror Stage:song:0';
    const keys = edgeKeys(graph.edges);
    assert.ok(keys.includes(`${pv1}->${pv2}`), 'PV1 then PV2');
    assert.ok(keys.includes(`${pv2}->-44-a0-1.txt`), 'PV2 leads into the first story');
    assert.ok(keys.includes(`-44-b4-4-2.txt->${credits}`));
    assert.ok(keys.includes(`${credits}->-44-b4-4-2-postcredits.txt`));
    assert.ok(keys.includes('-44-b4-4-2-postcredits.txt->-44-n-0.txt'));
    assert.equal(graph.media[credits].missionId, '10741');
    assert.ok(keys.includes(`-44-n-4-d.txt->${ed}`), 'ED follows the last story');
    assert.equal(graph.nodes.filter((node) => node.media).length, 4);
  });

  test('terminal credits rolls sit between the last story and ED', () => {
    const polarized = graphFor('EP. 12.5 Polarized Light');
    const polarizedEd = 'event-media:EP. 12.5 Polarized Light:song:0';
    const polarizedCredits = 'credits-cue:-36-5-6end.txt:0';
    assert.equal(polarized.media[polarizedCredits].missionId, '10473');
    assert.equal(polarized.media[polarizedCredits].nextKey, undefined);
    const polarizedKeys = edgeKeys(polarized.edges);
    assert.ok(polarizedKeys.includes(`-36-5-6end.txt->${polarizedCredits}`));
    assert.ok(polarizedKeys.includes(`${polarizedCredits}->${polarizedEd}`));
    assert.ok(polarizedKeys.includes('event-media:EP. 12.5 Polarized Light:pv:0->-36-1-1.txt'));

    const dual = graphFor('EP. 13.25 Dual Randomness');
    const dualEd = 'event-media:EP. 13.25 Dual Randomness:song:0';
    const dualCredits = 'credits-cue:-41-6-2.txt:0';
    assert.equal(dual.media[dualCredits].missionId, '10579');
    const dualKeys = edgeKeys(dual.edges);
    assert.ok(dualKeys.includes(`-41-6-2.txt->${dualCredits}`));
    assert.ok(dualKeys.includes(`${dualCredits}->-41-6-2-postcredits.txt`));
    assert.ok(dualKeys.includes(`-41-6-2-postcredits.txt->${dualEd}`));
  });

  test('Quantum Fluctuation Event ED sits inside Perfect World before Post-credits', () => {
    const quantum = graphFor('EP. 15.9 Quantum Fluctuation');
    const ed = 'event-media:EP. 15.9 Quantum Fluctuation:song:0';
    const keys = edgeKeys(quantum.edges);
    assert.ok(keys.includes(`-77-a-46.txt->${ed}`), 'Event ED follows the pre-ED Perfect World node');
    assert.ok(keys.includes(`${ed}->-77-a-46-postcredits.txt`), 'Post-credits follows the Event ED');
    assert.ok(keys.includes('-77-a-46-postcredits.txt->-77-a-48.txt'), 'Re; follows Post-credits');
    assert.equal(keys.includes('-77-a-46.txt->-77-a-46-postcredits.txt'), false, 'no direct skip past the ED');
    assert.equal(keys.includes(`-77-a-48.txt->${ed}`), false, 'ED is not shown after Re;');
    assert.equal(quantum.media[ed].kind, 'song');
    assert.ok(quantum.nodes.some((node) => node.id === '-77-a-46-postcredits.txt' && node.label === 'Post-credits'));
  });

  test('media-augmented graphs lay out on distinct lanes with every branch split off', () => {
    const names = [
      'EP. 10.5 Singularity', 'EP. 11.5 Isomer', 'EP. 11.75 Shattered Connexion',
      'EP. 12.5 Polarized Light', 'EP. 13.25 Dual Randomness', 'EP. 13.5 Mirror Stage',
      'EP. 13.8 Fixed Point', 'EP. 13.75 Poincaré Recurrence',
      'EP. 13.9 Longitudinal Strain', 'EP. 14 Slow Shock', 'EP. 7.5 Arctic Warfare',
      'EP. 15.6 Convolutional Kernel',
    ];
    names.forEach((name) => {
      const graph = graphFor(name);
      const layout = layoutStoryChart(graph.nodes, graph.edges);
      assert.equal(layout.nodes.length, graph.nodes.length, `${name}: every node placed`);
      const byId = new Map(layout.nodes.map((node) => [node.id, node]));
      const cells = new Set<string>();
      layout.nodes.forEach((node) => {
        assert.ok(Number.isInteger(node.column) && Number.isInteger(node.row));
        const cell = `${node.column},${node.row}`;
        assert.equal(cells.has(cell), false, `${name}: duplicate cell ${cell}`);
        cells.add(cell);
      });
      const successors = new Map<string, string[]>();
      graph.edges.forEach(({ source, target }) => {
        const from = byId.get(source);
        const to = byId.get(target);
        assert.ok(from && to, `${name}: edge ${source}->${target} has both boxes`);
        assert.ok(to!.column > from!.column, `${name}: ${source}->${target} advances columns`);
        successors.set(source, [...(successors.get(source) ?? []), target]);
      });
      successors.forEach((targets, source) => {
        if (targets.length < 2) return;
        if (targets.length % 2 === 1) {
          const rows = targets.map((target) => byId.get(target)!.row).sort((a, b) => a - b);
          assert.equal(
            rows[(rows.length - 1) / 2],
            byId.get(source)!.row,
            `${name}: odd fan-out ${source} keeps a middle branch on the parent lane`,
          );
        } else {
          targets.forEach((target) => {
            assert.notEqual(byId.get(target)!.row, byId.get(source)!.row, `${name}: ${source}->${target}`);
          });
        }
      });
    });
  });

  test('chapters without media are unchanged and active route ids include media hops', () => {
    const chapter = chapterNamed('EP. 1 Awakening');
    const storyEdges = navigation.edgesForChapter(chapter);
    const graph = buildStageChartGraph(chapter, storyEdges);
    assert.deepEqual(graph.media, {});
    assert.equal(graph.nodes.length, chapter.stories.length);
    assert.deepEqual(graph.edges, storyEdges.map(({ source, target }) => ({ source, target })));

    const singularity = graphFor('EP. 10.5 Singularity');
    const active = activeStageEdgeIds(singularity.edges, singularity.media, [
      { nodeKey: '-18-6-1.txt' },
      { nodeKey: 'battleavg/-18-day3-6b.txt' },
      { nodeKey: '-18-7-1.txt' },
    ]);
    assert.ok(active.has('-18-6-1.txt_credits-cue:-18-6-2first.txt:0'));
    assert.ok(active.has('credits-cue:-18-6-2first.txt:0_battleavg/-18-day3-6b.txt'));
    assert.ok(active.has('battleavg/-18-day3-6b.txt_-18-7-1.txt'));
    const direct = activeStageEdgeIds(singularity.edges, singularity.media, [
      { nodeKey: '-16-2-1.txt' }, { nodeKey: '-16-3-1.txt' },
    ]);
    assert.ok(direct.has('-16-2-1.txt_-16-3-1.txt'));
  });

  test('chart, node styles and simulator wire the three media kinds', () => {
    const chart = fs.readFileSync('src/components/simulator/StoryChart.vue', 'utf8');
    assert.ok(chart.includes('buildStageChartGraph(chapterEntry, chapterEdges, CHAPTER_VIRTUAL_NODES[props.epName] ?? [])'));
    assert.ok(chart.includes('activeStageEdgeIds('));
    assert.ok(chart.includes('activeRoute.map((nodeKey) => ({ nodeKey }))'));
    assert.ok(chart.includes('data.media = media.kind'));
    assert.ok(chart.includes('data.media = dualMeta.media'));
    const node = fs.readFileSync('src/components/simulator/StoryNode.vue', 'utf8');
    assert.ok(node.includes('media-pv') && node.includes('media-song') && node.includes('media-credits'));
    const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    assert.ok(simulator.includes('playCreditsFromStageMap(key)'));
    assert.ok(simulator.includes('teller.value?.playCredits(pending.missionId, pending.nextKey)'));
    assert.ok(simulator.includes('openMediaFromChapter(key)'));
  });
});
