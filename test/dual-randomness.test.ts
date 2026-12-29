import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import { chapters as chapterPresets } from '../src/story/chapterData';
import {
  DUAL_RANDOMNESS_BRIDGE_KEY,
  DUAL_RANDOMNESS_CHAPTER,
  DUAL_RANDOMNESS_CREDITS_STORY_KEY,
  DUAL_RANDOMNESS_FORESHADOWED_KEY,
  DUAL_RANDOMNESS_PARTS,
  DUAL_RANDOMNESS_POSTCREDITS_KEY,
  dualRandomnessCreditsReady,
  dualRandomnessHubKey,
  dualRandomnessLaneCompletion,
  dualRandomnessLaneJumpKey,
  dualRandomnessLocation,
  dualRandomnessNextKey,
  dualRandomnessNextUnreadKey,
  dualRandomnessPart,
  dualRandomnessPovChoice,
  dualRandomnessReadingOrder,
  dualRandomnessSelectorLabel,
  dualRandomnessShouldInjectCredits,
  isDualRandomnessChapterName,
} from '../src/story/dualRandomness';
import {
  buildDualRandomnessChart, dualRandomnessCreditsKey,
} from '../src/components/simulator/dualRandomnessChart';

const chapter = chapterPresets.main.find((item) => item.name === DUAL_RANDOMNESS_CHAPTER)!;
const unreadChart = buildDualRandomnessChart(chapter, () => 'unread');
const edgeKeys = new Set(unreadChart.edges.map((edge) => `${edge.source}->${edge.target}`));

function lane(id: string, laneId: 'commander' | 'angelia') {
  const found = dualRandomnessPart(id)?.lanes.find((item) => item.id === laneId);
  if (!found) throw new Error(`missing lane ${id}/${laneId}`);
  return found;
}

describe('Dual Randomness Parts and POV lanes', () => {
  test('six Parts: five shared chapter trees plus the Ending, with Part V linear and single-POV', () => {
    assert.deepEqual(DUAL_RANDOMNESS_PARTS.map((part) => part.label), [
      'Part I', 'Part II', 'Part III', 'Part IV', 'Part V', 'Ending',
    ]);
    DUAL_RANDOMNESS_PARTS.forEach((part) => {
      if (part.id === 'part-5') {
        assert.deepEqual(part.lanes.map((item) => item.id), ['angelia']);
        assert.equal(part.lanes[0]?.nodes.length, 5);
        // Rooftop Dash has no mirrored script and must not be invented.
        assert.equal(part.lanes[0]?.nodes[0], '-41-5-1first.txt');
      } else {
        assert.deepEqual(part.lanes.map((item) => item.id), ['commander', 'angelia']);
      }
      part.lanes.forEach((item) => {
        item.nodes.forEach((key) => {
          const entry = navigation.getEntry(key);
          if (!entry) {
            throw new Error(`${key} exists in the local catalog`);
          }
          assert.equal(entry.chapter.name, DUAL_RANDOMNESS_CHAPTER);
          assert.equal(dualRandomnessLocation(key)?.part.id, part.id);
        });
      });
    });
    assert.equal(dualRandomnessReadingOrder().length, 49);
    assert.equal(new Set(dualRandomnessReadingOrder()).size, 49);
    assert.equal(dualRandomnessSelectorLabel(dualRandomnessPart('part-1')!), 'Part I POV selector');
    assert.equal(dualRandomnessSelectorLabel(dualRandomnessPart('ending')!), 'Ending POV selector');
  });

  test('POV selector targets first unread node, falling back to lane start', () => {
    const commander = lane('part-1', 'commander');
    const none = () => false;
    assert.equal(dualRandomnessLaneJumpKey('part-1', 'commander', none)?.key, commander.nodes[0]);
    const firstRead = new Set([commander.nodes[0]]);
    assert.equal(
      dualRandomnessLaneJumpKey('part-1', 'commander', (key) => firstRead.has(key))?.key,
      commander.nodes[1],
    );
    const allRead = (key: string) => commander.nodes.includes(key);
    assert.equal(dualRandomnessLaneJumpKey('part-1', 'commander', allRead)?.key, commander.nodes[0]);
    assert.equal(dualRandomnessLaneJumpKey('part-1', 'commander', allRead)?.laneLabel, 'Commander');
  });

  test('finishing one POV names the other unread POV; once both are read it offers the next Part', () => {
    const commander = lane('part-1', 'commander');
    const angelia = lane('part-1', 'angelia');
    const onlyCommander = new Set(commander.nodes);
    const commanderDone = (key: string) => onlyCommander.has(key);
    const afterCommander = dualRandomnessLaneCompletion(commander.nodes[3], commanderDone)!;
    assert.equal(afterCommander.partComplete, false);
    assert.equal(afterCommander.otherUnreadKey, angelia.nodes[0]);
    assert.deepEqual(afterCommander.unreadOtherLanes.map((item) => item.label), ['Angelia']);
    // Lane-end choices are the selector choices minus finished lanes.
    const selectorChoices = [commander, angelia].map((item) => (
      dualRandomnessPovChoice(item, () => false)
    ));
    assert.deepEqual(
      afterCommander.unreadOtherLanes.map((item) => dualRandomnessPovChoice(item, commanderDone)),
      selectorChoices.filter((choice) => choice.title !== "Read Commander's POV"),
    );
    assert.deepEqual(
      afterCommander.unreadOtherLanes.map((item) => dualRandomnessPovChoice(item, commanderDone)),
      [{ key: angelia.nodes[0], title: "Read Angelia's POV" }],
    );
    assert.equal(afterCommander.nextPart?.label, 'Part II');
    assert.equal(dualRandomnessLaneCompletion(commander.nodes[2], () => false), undefined);

    const both = new Set([...commander.nodes, ...angelia.nodes]);
    const afterBoth = dualRandomnessLaneCompletion(angelia.nodes[1], (key) => both.has(key))!;
    assert.equal(afterBoth.partComplete, true);
    assert.equal(afterBoth.otherUnreadKey, undefined);
    assert.equal(afterBoth.nextPart?.label, 'Part II');

    // Part V has no selector; finishing Part IV leads straight into its first story.
    const partFourCommander = lane('part-4', 'commander');
    const partFourAngelia = lane('part-4', 'angelia');
    const partFourRead = new Set([...partFourCommander.nodes, ...partFourAngelia.nodes]);
    const partFourDone = (key: string) => partFourRead.has(key);
    const afterPartFour = dualRandomnessLaneCompletion(partFourCommander.nodes[4], partFourDone)!;
    assert.equal(afterPartFour.nextPart?.id, 'part-5');
    assert.equal(afterPartFour.nextPart?.lanes.length, 1);
  });

  test('Ending lanes must both be read before the shared credits; credits are gated at Bridge', () => {
    const foreshadowed = lane('ending', 'commander');
    const bridge = lane('ending', 'angelia');
    assert.equal(DUAL_RANDOMNESS_FORESHADOWED_KEY, foreshadowed.nodes[0]);
    assert.equal(DUAL_RANDOMNESS_BRIDGE_KEY, bridge.nodes[0]);
    assert.equal(DUAL_RANDOMNESS_CREDITS_STORY_KEY, bridge.nodes[0]);

    const none = () => false;
    assert.equal(dualRandomnessCreditsReady(none), false);
    assert.equal(dualRandomnessShouldInjectCredits(DUAL_RANDOMNESS_BRIDGE_KEY, none), false);

    const bridgeOnly = new Set(bridge.nodes);
    const bridgeDone = (key: string) => bridgeOnly.has(key);
    assert.equal(dualRandomnessCreditsReady((key) => bridgeOnly.has(key)), false);
    assert.equal(
      dualRandomnessShouldInjectCredits(DUAL_RANDOMNESS_BRIDGE_KEY, (key) => bridgeOnly.has(key)),
      false,
    );
    const afterBridgeOnly = dualRandomnessLaneCompletion(bridge.nodes[0], bridgeDone)!;
    assert.equal(afterBridgeOnly.partComplete, false);
    assert.equal(afterBridgeOnly.creditsReady, false);
    assert.equal(afterBridgeOnly.otherUnreadKey, foreshadowed.nodes[0]);
    assert.equal(afterBridgeOnly.isBridgeLane, true);

    const both = new Set([...foreshadowed.nodes, ...bridge.nodes]);
    const endingDone = (key: string) => both.has(key);
    assert.equal(dualRandomnessCreditsReady((key) => both.has(key)), true);
    assert.equal(
      dualRandomnessShouldInjectCredits(DUAL_RANDOMNESS_BRIDGE_KEY, (key) => both.has(key)),
      true,
    );
    assert.equal(
      dualRandomnessShouldInjectCredits('-41-5-1first.txt', none),
      true,
      'other stories never receive the shared ending credits cue',
    );
    const afterForeshadowedOnly = dualRandomnessLaneCompletion(foreshadowed.nodes[0], endingDone)!;
    assert.equal(afterForeshadowedOnly.partComplete, true);
    assert.equal(afterForeshadowedOnly.creditsReady, true);
    assert.equal(afterForeshadowedOnly.isBridgeLane, false);
    const afterBridgeBoth = dualRandomnessLaneCompletion(bridge.nodes[0], endingDone)!;
    assert.equal(afterBridgeBoth.partComplete, true);
    assert.equal(afterBridgeBoth.isBridgeLane, true);
  });

  test('navigation and next-unread enforce reading the second POV before moving on', () => {
    assert.equal(isDualRandomnessChapterName(chapter.name), true);
    assert.equal(navigation.canOpenStorylineConnections(chapter), true);
    assert.equal(navigation.branchGraphForChapter(chapter), undefined);

    const commander = lane('part-1', 'commander');
    const angelia = lane('part-1', 'angelia');
    const route = navigation.routeForEntry(commander.nodes[0])!;
    assert.deepEqual(route.steps.map((step) => step.nodeKey), [...commander.nodes]);
    assert.equal(route.currentStepIndex, 0);
    assert.equal(route.sectionIndex, 0);
    assert.equal(route.sectionCount, 6);
    assert.equal(route.deadEnd, false);
    const endRoute = navigation.routeForEntry(commander.nodes[3])!;
    assert.equal(endRoute.terminal, true);
    assert.equal(endRoute.sectionEnd, false);
    assert.deepEqual(
      navigation.routeForEntry(angelia.nodes[0])!.steps.map((step) => step.nodeKey),
      [...angelia.nodes],
    );
    assert.equal(navigation.nextInOrder(commander.nodes[3])?.key, angelia.nodes[0]);

    // Finishing Commander's Part I POV offers Angelia's unread Part I POV first.
    const commanderRead = new Set(commander.nodes);
    assert.equal(
      navigation.findNextUnread(commander.nodes[3], (key) => commanderRead.has(key))?.key,
      angelia.nodes[0],
    );
    // Finishing Angelia's Part I POV after both are read advances to Part II Commander.
    const partOneRead = new Set([...commander.nodes, ...angelia.nodes]);
    assert.equal(
      navigation.findNextUnread(angelia.nodes[1], (key) => partOneRead.has(key))?.key,
      lane('part-2', 'commander').nodes[0],
    );
    const partTwoCommander = lane('part-2', 'commander');
    assert.equal(
      dualRandomnessNextUnreadKey(partTwoCommander.nodes[0], () => false),
      partTwoCommander.nodes[1],
    );
    assert.equal(dualRandomnessNextKey(partTwoCommander.nodes[5]), lane('part-2', 'angelia').nodes[0]);
    const endingRead = new Set([
      ...lane('ending', 'commander').nodes, ...lane('ending', 'angelia').nodes,
    ]);
    assert.equal(
      dualRandomnessNextUnreadKey('-41-6-1.txt', (key) => endingRead.has(key)),
      DUAL_RANDOMNESS_POSTCREDITS_KEY,
    );
    assert.equal(dualRandomnessNextKey('-41-6-2.txt'), DUAL_RANDOMNESS_POSTCREDITS_KEY);
    const postRoute = navigation.routeForEntry(DUAL_RANDOMNESS_POSTCREDITS_KEY)!;
    const postRouteKeys = postRoute.steps.map((step) => step.nodeKey);
    assert.deepEqual(postRouteKeys, [DUAL_RANDOMNESS_POSTCREDITS_KEY]);
    assert.equal(postRoute.terminal, true);
  });

  test('shared credits open directly and the shared tail shows on both POV timelines', () => {
    const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    assert.ok(
      !simulator.includes('dualRandomnessCreditsReady'),
      'opening Dual Randomness credits is not gated by Ending POV progress',
    );
    assert.ok(!simulator.includes('Read both Ending POVs before watching the credits.'));
    assert.ok(simulator.includes('key: dualRandomnessCreditsKey(),'));
    assert.ok(simulator.includes('key: postCredits.key,'));
    assert.ok(simulator.includes('timelineItems.push(...media.end.map(mediaPart));'));
  });
});

describe('Dual Randomness stage-selector graph', () => {
  test('PV precedes the spine; every Part fork splits to both POV lanes and converges on the next node', () => {
    const pv = 'event-media:EP. 13.25 Dual Randomness:pv:0';
    const ed = 'event-media:EP. 13.25 Dual Randomness:song:0';
    assert.ok(edgeKeys.has(`${pv}->${dualRandomnessHubKey('part-1')}`));
    assert.equal(unreadChart.edges.length, 61);

    DUAL_RANDOMNESS_PARTS.forEach((part) => {
      const partIndex = part.index;
      const hub = dualRandomnessHubKey(part.id);
      if (part.id === 'part-5') {
        assert.equal(
          unreadChart.nodes.some((node) => node.id === hub),
          false,
          'Part V is linear and has no selector node',
        );
        assert.equal(unreadChart.meta.has(hub), false);
      } else {
        assert.ok(edgeKeys.has(`${hub}->${lane(part.id, 'commander').nodes[0]}`));
        assert.ok(edgeKeys.has(`${hub}->${lane(part.id, 'angelia').nodes[0]}`));
      }
      part.lanes.forEach((item) => {
        const ids = [...item.nodes];
        ids.forEach((key, index) => {
          if (part.id === 'part-5') {
            if (index === 0) return;
            assert.ok(edgeKeys.has(`${ids[index - 1]}->${key}`));
            return;
          }
          if (index === 0) {
            assert.ok(edgeKeys.has(`${hub}->${key}`), `${part.id}/${item.id} -> ${key}`);
          }
          if (index > 0) {
            assert.ok(edgeKeys.has(`${ids[index - 1]}->${key}`), `${ids[index - 1]} -> ${key}`);
          }
        });
        const terminal = ids[ids.length - 1];
        const nextPart = DUAL_RANDOMNESS_PARTS[partIndex + 1];
        if (part.id === 'ending') {
          assert.ok(edgeKeys.has(`${terminal}->${dualRandomnessCreditsKey()}`));
        } else if (nextPart?.id === 'part-5') {
          assert.ok(edgeKeys.has(`${terminal}->${lane('part-5', 'angelia').nodes[0]}`));
        } else {
          assert.ok(edgeKeys.has(`${terminal}->${dualRandomnessHubKey(nextPart!.id)}`));
        }
        // No POV terminal loops back to its own selector, and no lane crosses
        // into another Part's lane or the other character's lane.
        assert.equal(edgeKeys.has(`${terminal}->${hub}`), false);
        part.lanes.forEach((other) => {
          if (other.id === item.id) return;
          assert.equal(
            edgeKeys.has(`${terminal}->${other.nodes[0]}`),
            false,
            `${part.id}/${item.id} must not connect to ${other.id}`,
          );
        });
      });
    });

    // Part IV's two POV lanes converge directly on Part V's linear first node.
    const partFourTerminals = ['-41-4-5.txt', '-41-4-11.txt'];
    partFourTerminals.forEach((terminal) => {
      assert.ok(edgeKeys.has(`${terminal}->-41-5-1first.txt`));
    });
    lane('part-5', 'angelia').nodes.slice(1).forEach((key, index, nodes) => {
      const previous = index === 0 ? '-41-5-1first.txt' : nodes[index - 1];
      assert.ok(edgeKeys.has(`${previous}->${key}`));
    });
    assert.ok(edgeKeys.has('-41-5-5.txt->dual-pov:ending'));
    // Ending's two POV nodes both converge on the single shared credits node.
    const credits = dualRandomnessCreditsKey();
    const rawCredits = 'credits-cue:-41-6-2.txt:0';
    assert.equal(credits, rawCredits);
    assert.ok(edgeKeys.has(`-41-6-1.txt->${credits}`));
    assert.ok(edgeKeys.has(`-41-6-2.txt->${credits}`));
    assert.ok(edgeKeys.has(`${credits}->${DUAL_RANDOMNESS_POSTCREDITS_KEY}`));
    assert.ok(edgeKeys.has(`${DUAL_RANDOMNESS_POSTCREDITS_KEY}->${ed}`));
    assert.equal(unreadChart.meta.get(credits)?.kind, 'media');
    assert.equal(unreadChart.meta.get(DUAL_RANDOMNESS_POSTCREDITS_KEY)?.kind, 'story');
    assert.equal(unreadChart.creditsKey, credits);
  });

  test('chart runs linearly left-to-right with Commander above Angelia and small POV labels', () => {
    const byId = new Map(unreadChart.nodes.map((node) => [node.id, node]));
    unreadChart.edges.forEach((edge) => {
      const source = byId.get(edge.source)!;
      const target = byId.get(edge.target)!;
      assert.ok(source && target, `${edge.source} -> ${edge.target} exist`);
      assert.ok(target.column > source.column, `${edge.source} -> ${edge.target} advances right`);
    });
    DUAL_RANDOMNESS_PARTS.forEach((part) => {
      const hubLabel = dualRandomnessSelectorLabel(part);
      const hubNode = byId.get(dualRandomnessHubKey(part.id));
      if (part.id === 'part-5') {
        assert.equal(hubNode, undefined);
        part.lanes[0]!.nodes.forEach((key) => assert.equal(byId.get(key)?.row, 0));
      } else {
        assert.equal(hubNode?.label, hubLabel);
        assert.equal(unreadChart.meta.get(hubNode!.id)?.kind, 'hub');
        assert.equal(hubNode?.row, 0);
        const commander = lane(part.id, 'commander');
        const angelia = lane(part.id, 'angelia');
        commander.nodes.forEach((key) => assert.equal(byId.get(key)?.row, -1, `${key}: top POV`));
        angelia.nodes.forEach((key) => assert.equal(byId.get(key)?.row, 1, `${key}: bottom POV`));
        assert.equal(byId.get(commander.nodes[0])!.column, byId.get(angelia.nodes[0])!.column);
        assert.equal(byId.get(commander.nodes[0])!.column, hubNode!.column + 1);
      }
    });
    const credits = byId.get(dualRandomnessCreditsKey())!;
    assert.equal(credits.label, 'Credits');
    assert.equal(credits.row, 0);
    const ed = byId.get('event-media:EP. 13.25 Dual Randomness:song:0')!;
    const postCredits = byId.get(DUAL_RANDOMNESS_POSTCREDITS_KEY)!;
    assert.equal(postCredits.label, 'Post-credits');
    assert.equal(postCredits.row, 0);
    assert.equal(postCredits.column, credits.column + 1);
    assert.equal(ed.column, postCredits.column + 1);
    assert.equal(unreadChart.meta.get(ed.id)?.kind, 'media');

    const commanderLabels = unreadChart.laneLabels.filter((label) => label.laneId === 'commander');
    const angeliaLabels = unreadChart.laneLabels.filter((label) => label.laneId === 'angelia');
    assert.equal(commanderLabels.length, 5);
    assert.equal(angeliaLabels.length, 6);
    assert.ok(commanderLabels.every((label) => label.label === 'Commander' && label.y === -76));
    assert.equal(angeliaLabels.filter((label) => label.label === 'Angelia' && label.y === 40).length, 5);
    assert.equal(
      angeliaLabels.filter((label) => label.y === -18).length,
      1,
      'Part V linear lane label sits above its row-0 story',
    );
    // Labels sit just above each lane's first node, for every branching Part and Part V.
    assert.equal(unreadChart.laneLabels.length, 11);
    unreadChart.laneLabels.forEach((label) => {
      const [, partId, laneId] = label.id.split(':');
      const part = dualRandomnessPart(partId)!;
      const laneNode = part.lanes.find((item) => item.id === laneId)!.nodes[0];
      const target = byId.get(laneNode)!;
      assert.equal(label.x, target.x);
      assert.equal(label.y, target.y - 18);
    });
  });
});
