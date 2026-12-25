import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import { prioritizeBranchOptions } from '../src/story/branches';
import {
  ISOMER_PARTS, isomerLaneCompletion, isomerPovChoice,
} from '../src/story/isomer';
import {
  LOVE_BAKERY_LEAD_INS, LOVE_BAKERY_LANES, loveBakeryLaneCompletion,
  loveBakeryPovChoice, loveBakerySelectorLanes,
} from '../src/story/loveBakery';
import {
  contextualRouteLabel, hasMappedRouteChoice, resolveRouteChoice, ROUTE_CHOICES,
} from '../src/story/routeChoices';
import { compileMarkdown } from '../src/story/compiler';
import { StoryInterpreter } from '../src/story/interpreter';

describe('branch timeline routes', () => {
  test('Continuum Turbulence is one route through all three sequential trees', () => {
    const route = navigation.routeForEntry('-24-1-1.txt');
    if (!route) throw new Error('missing canonical route');
    assert.deepEqual(route.steps.map((step) => step.title), [
      'Ground Zero', 'Waste', 'Safe House', 'Auxiliary Power', 'Reserve Outpost',
      'The Last Day', 'Peaceful Negotiations', 'Fortunate?', 'Sangvis Elite Outpost',
      'Neural Fragments', 'Darkest Desire', 'Final Destination',
      'Unknown Enemy', '"Support"', 'Griffin Expendables', 'Defense Outpost 2',
      'Defense Outpost 3', 'Defense Outpost 4', 'Exploratory Attack', 'For the Future',
      'Black Doll', 'Final Flight', 'ELID-Infected', 'Signal Flare', 'Yellow Zone', 'Mark',
      'A New Hope', 'Vile Rats', 'Bad News', 'IED',
      'Stumbling Block', 'White Doll', 'Hurricane Rescue', 'Exile',
    ]);
    assert.equal(route.deadEnd, false);
    assert.equal(route.sectionEnd, true);
    assert.equal(route.nextSectionRootKey, undefined);
    assert.equal(route.steps[route.currentStepIndex + 1].nodeKey, '-24-2-1.txt');
    assert.equal(route.steps[11].nodeKey, '-24-15-1.txt');
    assert.equal(route.steps[12].nodeKey, '-25-1-1.txt');
    assert.equal(route.steps[21].nodeKey, '-25-16-2first.txt');
    assert.equal(route.steps[22].nodeKey, '-26-1-1.txt');
    assert.equal(route.steps[33].nodeKey, '-28-1-1.txt');
    assert.equal(route.steps[0].partKeys[0], '-24-1-1.txt');
  });

  test('side-branch endings of the first two trees stay real dead ends', () => {
    const nightfall = navigation.routeForEntry('-24-3-2first.txt');
    if (!nightfall) throw new Error('missing Nightfall route');
    assert.deepEqual(nightfall.steps.map((step) => step.title), [
      'Ground Zero', 'Waste', 'Nightfall',
    ]);
    assert.equal(nightfall.deadEnd, true);
    assert.equal(nightfall.sectionEnd, false);
    assert.equal(nightfall.splitNodeKey, '-24-2-1.txt');
    assert.equal(nightfall.splitTargetKey, '-24-3-2first.txt');

    const bloodless = navigation.routeForEntry('-24-9-2first.txt');
    if (!bloodless) throw new Error('missing Bloodless Battlefield route');
    assert.deepEqual(bloodless.steps.map((step) => step.title), [
      'Ground Zero', 'Waste', 'Safe House', 'Auxiliary Power', 'Reserve Outpost',
      'Farewell, Scarecrow', 'Bloodless Battlefield',
    ]);
    assert.equal(bloodless.deadEnd, true);
    assert.equal(bloodless.sectionEnd, false);
    assert.equal(bloodless.splitNodeKey, '-24-6-1.txt');
    const safeAndSound = navigation.routeForEntry('-25-14-2first.txt');
    if (!safeAndSound) throw new Error('missing second-tree branch ending');
    assert.equal(safeAndSound.deadEnd, true);
    assert.equal(safeAndSound.splitNodeKey, '-25-11-1.txt');
    assert.equal(safeAndSound.steps.at(-1)?.nodeKey, '-25-14-2first.txt');
  });

  test('a reconverging branch keeps going to the canonical ending', () => {
    const redZone = navigation.routeForEntry('-26-3-1.txt');
    if (!redZone) throw new Error('missing Red Zone route');
    assert.deepEqual(redZone.steps.slice(redZone.currentStepIndex).map((step) => step.title), [
      'Red Zone', 'Yellow Zone', 'Mark', 'A New Hope', 'Vile Rats', 'Bad News', 'IED',
      'Stumbling Block', 'White Doll', 'Hurricane Rescue', 'Exile',
    ]);
    assert.equal(redZone.deadEnd, false);
    assert.equal(redZone.sectionEnd, true);
    assert.equal(redZone.steps.length, 35);
    assert.equal(redZone.steps[0].nodeKey, '-24-1-1.txt');
  });

  test('endings of the final tree remain real dead ends with their latest split', () => {
    const finalOrder = navigation.routeForEntry('-26-15-2first.txt');
    if (!finalOrder) throw new Error('missing Final Order route');
    assert.equal(finalOrder.steps.length, 26);
    assert.equal(finalOrder.currentStepIndex, 25);
    const finalTail = finalOrder.steps.slice(finalOrder.currentStepIndex);
    assert.deepEqual(finalTail.map((step) => step.title), [
      'Final Order',
    ]);
    assert.equal(finalOrder.deadEnd, true);
    assert.equal(finalOrder.splitNodeKey, '-26-3-1.txt');
    assert.equal(finalOrder.splitTargetKey, '-26-15-2first.txt');

    const luck = navigation.routeForEntry('-26-10-2first.txt');
    if (!luck) throw new Error('missing Luck route');
    assert.equal(luck.deadEnd, true);
    assert.equal(luck.splitNodeKey, '-26-9-1.txt');
  });

  test('graph branches are offered at the split, including after deduplication', () => {
    const waste = navigation.branchChoicesFor('-24-2-1.txt');
    assert.deepEqual(waste?.options.map((option) => [
      option.key, option.canonical, option.deadEnd,
    ]), [
      ['-24-3-2first.txt', false, true],
      ['-24-4-1.txt', true, false],
    ]);
    const blackDoll = navigation.branchChoicesFor('-25-11-1.txt');
    assert.deepEqual(blackDoll?.options.map((option) => [
      option.key, option.canonical, option.deadEnd,
    ]), [
      ['-25-14-2first.txt', false, true],
      ['-25-15-2first.txt', false, true],
      ['-25-16-2first.txt', true, false],
    ]);
  });

  test('stubs and duplicate scenes are removed; contextual parts stay once', () => {
    const removed = [
      '-24-4-2first.txt', '-24-5-2first.txt', '-24-7-2first.txt', '-24-8-2first.txt',
      '-25-10-2first.txt', '-24-10-2.txt', '-24-12-2first.txt', '-24-12-2.txt',
      '-24-15-2.txt', '-24-2-2.txt', '-24-8-2.txt', '-24-10-2first.txt',
      '-24-13-2.txt', '-24-14-2.txt',
    ];
    removed.forEach((key) => {
      assert.equal(navigation.getEntry(key), undefined, `${key} should not be listed`);
      assert.equal(fs.existsSync(`public/stories/${key}`), false, `${key} should be deleted`);
    });
    const filesOf = (key: string) => navigation.getEntry(key)?.story.files.map((file) => (
      typeof file === 'string' ? file : file[0]
    ));
    assert.deepEqual(filesOf('-24-4-1.txt'), ['-24-4-1.txt', '-24-3-2.txt']);
    assert.deepEqual(filesOf('-24-5-1.txt'), ['-24-5-1.txt', '-24-4-2.txt']);
    assert.deepEqual(filesOf('-24-7-1.txt'), ['-24-7-1.txt', '-24-6-2.txt', '-24-7-2.txt']);
    assert.deepEqual(filesOf('-24-10-1.txt'), ['-24-10-1.txt', '-24-9-2.txt']);
    const chapter = navigation.chapters.main.find((item) => item.name.startsWith('EP. 10.75'));
    if (!chapter) throw new Error('missing CT chapter');
    const files = chapter.stories.flatMap((story) => story.files as string[]);
    assert.equal(new Set(files).size, files.length, 'each CT file listed once');
    assert.equal(files.length, 72);
    assert.ok(!files.some((file) => /told in full/i.test(fs.readFileSync(`public/stories/${file}`, 'utf8'))));
  });
});

describe('branch reading order and convergence', () => {
  test('unread branches stay in map order, with dead ends favored first', () => {
    // The graph supplies branches in map order A, B, C; length must not reorder them.
    const live = [
      { key: 'Branch A: Illusory Peace I', unread: true, deadEnd: false },
      { key: 'Branch B: Cat and Mouse I', unread: true, deadEnd: false },
      { key: 'Branch C: Beyond the Border I', unread: true, deadEnd: false },
    ];
    assert.deepEqual(prioritizeBranchOptions(live).map((option) => option.key), [
      'Branch A: Illusory Peace I', 'Branch B: Cat and Mouse I',
      'Branch C: Beyond the Border I',
    ]);
    const mixed = [
      { key: 'live-top', unread: true, deadEnd: false },
      { key: 'dead-lower', unread: true, deadEnd: true },
      { key: 'read-dead', unread: false, deadEnd: true },
      { key: 'dead-top', unread: true, deadEnd: true },
      { key: 'read-live', unread: false, deadEnd: false },
    ];
    assert.deepEqual(prioritizeBranchOptions(mixed).map((option) => option.key), [
      'dead-lower', 'dead-top', 'live-top', 'read-dead', 'read-live',
    ]);
  });

  test('Isomer POV completions prompt every unread teammate route before the next Part', () => {
    const part = ISOMER_PARTS[0];
    const read = new Set(part.lanes[0].nodes);
    const selectorChoices = part.lanes.map((lane) => isomerPovChoice(lane, () => false));
    const firstCompletion = isomerLaneCompletion('-31-1a5-1.txt', (key) => read.has(key));
    if (!firstCompletion) throw new Error('missing first Isomer lane completion');
    assert.equal(firstCompletion.partComplete, false);
    assert.deepEqual(firstCompletion.unreadOtherLanes.map((lane) => lane.label), [
      'Task Force DEFY', 'Angelia',
    ]);
    assert.equal(firstCompletion.otherUnreadKey, '-31-1b1-1.txt');
    // The end prompt keeps every selector choice except the finished lane.
    assert.deepEqual(
      firstCompletion.unreadOtherLanes.map((lane) => isomerPovChoice(lane, (key) => read.has(key))),
      selectorChoices.filter((choice) => choice.title !== "Read Commander's POV"),
    );
    assert.equal(firstCompletion.nextPart?.label, 'Part II');
    part.lanes[1].nodes.forEach((key) => read.add(key));
    const secondCompletion = isomerLaneCompletion('-31-1b4-1.txt', (key) => read.has(key));
    if (!secondCompletion) throw new Error('missing second Isomer lane completion');
    assert.deepEqual(secondCompletion.unreadOtherLanes.map((lane) => lane.label), ['Angelia']);
    assert.deepEqual(
      secondCompletion.unreadOtherLanes.map((lane) => (
        isomerPovChoice(lane, (key) => read.has(key))
      )),
      selectorChoices.filter((choice) => (
        choice.title !== "Read Commander's POV" && choice.title !== "Read Task Force DEFY's POV"
      )),
    );
    part.lanes[2].nodes.forEach((key) => read.add(key));
    const completed = isomerLaneCompletion('-31-1c4-1.txt', (key) => read.has(key));
    if (!completed) throw new Error('missing completed Isomer Part I lane');
    assert.equal(completed.partComplete, true);
    assert.deepEqual(completed.unreadOtherLanes, []);
    assert.equal(completed.otherUnreadKey, undefined);
    assert.equal(completed.nextPart?.label, 'Part II');
  });

  test('Isomer EX stages are linear between numbered stages, not nested branches', () => {
    const route = ISOMER_PARTS[0].lanes[0];
    assert.deepEqual(route.nodes.slice(0, 5), [
      '-31-1a1-1.txt', '-31-1a11-1.txt', '-31-1a2-1.txt', '-31-1a21-1.txt', '-31-1a3-1.txt',
    ]);
    assert.equal(navigation.branchChoicesFor('-31-1a1-1.txt'), undefined);
    assert.equal(navigation.branchChoicesFor('-31-1a2-1.txt'), undefined);
  });

  test('Love Bakery offers doll-named POV lanes at White Celebration and Persica after all dolls', () => {
    const root = navigation.branchChoicesFor('-50-1-4.txt');
    if (!root) throw new Error('missing Love Bakery POV choices');
    assert.deepEqual(root.options.map((option) => option.label), [
      'Lewis', 'Falcon', 'Type 79', 'Type 97', 'Hunter',
      'LWMMG', 'K5', 'M1 Garand', 'P22', 'T77',
    ]);
    assert.deepEqual(root.options.map((option) => option.key), [
      '-50-3-2.txt', '-50-3-3.txt', '-50-3-4.txt', '-50-3-5.txt', '-50-3-6.txt',
      '-50-3-7.txt', '-50-3-8.txt', '-50-3-9.txt', '-50-3-10.txt', '-50-3-11.txt',
    ]);
    assert.deepEqual(LOVE_BAKERY_LANES.find((lane) => lane.label === 'Lewis')?.nodes, [
      '-50-3-2.txt', '-50-2-1.txt',
    ]);
    const read = new Set<string>(['-50-3-2.txt', '-50-2-1.txt']);
    const selectorChoices = loveBakerySelectorLanes(() => false)
      .map((lane) => loveBakeryPovChoice(lane, () => false));
    const first = loveBakeryLaneCompletion('-50-2-1.txt', (key) => read.has(key));
    if (!first) throw new Error('missing Lewis completion');
    assert.equal(first.allComplete, false);
    assert.equal(first.unreadOtherLanes[0]?.label, 'Falcon');
    assert.equal(first.otherUnreadKey, '-50-3-3.txt');
    // Every remaining doll is offered in stage-selection top-to-bottom order;
    // nothing finished.
    assert.deepEqual(first.unreadOtherLanes.map((lane) => lane.label), [
      'Falcon', 'Type 79', 'Type 97', 'Hunter', 'LWMMG', 'K5', 'M1 Garand', 'P22', 'T77',
    ]);
    assert.deepEqual(
      first.unreadOtherLanes.map((lane) => loveBakeryPovChoice(lane, (key) => read.has(key))),
      selectorChoices.filter((choice) => choice.title !== "Read Lewis's POV"),
    );
    // An unfinished lane resumes at its first unread node instead of restarting.
    const partial = new Set([...read, '-50-3-3.txt']);
    const partialChoice = loveBakeryPovChoice(
      LOVE_BAKERY_LANES.find((lane) => lane.label === 'Falcon')!,
      (key) => partial.has(key),
    );
    assert.deepEqual(partialChoice, { key: '-50-2-2.txt', title: "Read Falcon's POV" });
    LOVE_BAKERY_LANES.filter((lane) => !lane.secret)
      .forEach((lane) => lane.nodes.forEach((key) => read.add(key)));
    assert.deepEqual(loveBakerySelectorLanes((key) => read.has(key)).map((lane) => lane.label), [
      ...LOVE_BAKERY_LANES.map((lane) => lane.label),
    ]);
    const lastDoll = loveBakeryLaneCompletion('-50-2-10.txt', (key) => read.has(key));
    if (!lastDoll) throw new Error('missing T77 completion');
    assert.deepEqual(lastDoll.unreadOtherLanes.map((lane) => lane.label), ['Persica']);
    assert.equal(lastDoll.otherUnreadKey, '-50-3-12.txt');
    assert.deepEqual(
      lastDoll.unreadOtherLanes.map((lane) => loveBakeryPovChoice(lane, (key) => read.has(key))),
      [{ key: '-50-3-12.txt', title: "Read Persica's POV" }],
    );
    read.add('-50-3-12.txt');
    const final = loveBakeryLaneCompletion('-50-3-12.txt', (key) => read.has(key));
    assert.equal(final?.allComplete, true);
    assert.deepEqual(final?.unreadOtherLanes, []);
    assert.equal(LOVE_BAKERY_LEAD_INS[3].key, '-50-1-4.txt');
  });
});

describe('in-script route choice mapping', () => {
  test('maps every Continuum Turbulence route decision to a graph branch', () => {
    assert.equal(resolveRouteChoice('-24-2-1.txt', 'Go to the helipad for repairs')?.targetKey, '-24-4-1.txt');
    assert.equal(resolveRouteChoice('-24-2-1.txt', 'Fight your way to the Sangvis command post')?.targetKey, '-24-3-2first.txt');
    assert.equal(resolveRouteChoice('-24-6-1.txt', 'Rescue the Griffin T-Dolls (eliminate all enemies to buy time)')?.targetKey, '-24-8-1.txt');
    assert.equal(resolveRouteChoice('-24-6-1.txt', 'Capture the enemy command post (abandon the rescue)')?.targetKey, '-24-7-1.txt');
    assert.equal(resolveRouteChoice('-25-4-1.txt', 'Occupy the enemy command post (forgo the rescue)')?.targetKey, '-25-13-2first.txt');
    assert.equal(resolveRouteChoice('-25-4-1.txt', 'Mount a rescue (escort the hostages to the helipad)')?.targetKey, '-25-5-1.txt');
    assert.equal(resolveRouteChoice('-25-5-1.txt', 'Mount a rescue (escort the hostages to the helipad)')?.targetKey, '-25-7-1.txt');
    assert.equal(resolveRouteChoice('-25-5-1.txt', 'Occupy the enemy command post (forgo the rescue)')?.targetKey, '-25-6-1.txt');
    assert.equal(resolveRouteChoice('-25-7-1.txt', 'Take the risk: mount the rescue')?.targetKey, '-25-8-1.txt');
    assert.equal(resolveRouteChoice('-25-7-1.txt', 'Forgo the rescue')?.targetKey, '-25-6-1.txt');
    assert.equal(resolveRouteChoice('-25-11-1.txt', 'Radar: leave Squad 404 and join Griffin')?.targetKey, '-25-14-2first.txt');
    assert.equal(resolveRouteChoice('-25-11-1.txt', 'Command post: stay behind for Griffin\'s special operation')?.targetKey, '-25-16-2first.txt');
    assert.equal(resolveRouteChoice('-25-11-1.txt', 'Helipad: regroup with Squad 404')?.targetKey, '-25-15-2first.txt');
    assert.equal(resolveRouteChoice('-26-2-1.txt', 'Launch the signal flare over the Red Zone (shorter route, higher radiation)')?.targetKey, '-26-3-1.txt');
    assert.equal(resolveRouteChoice('-26-2-1.txt', 'Launch the signal flare over the Yellow Zone (more enemies)')?.targetKey, '-26-4-1.txt');
    assert.equal(resolveRouteChoice('-26-9-1.txt', 'Everyone enters the building (AK-12 and AN-94 retreat from a friendly helipad)')?.targetKey, '-26-10-2first.txt');
    assert.equal(resolveRouteChoice('-26-9-1.txt', 'Only DEFY and Ange enter (establish a supply line and draw the enemies away)')?.targetKey, '-26-11-1.txt');
    assert.equal(hasMappedRouteChoice('-25-2-1.txt'), false);
  });

  test('contextual route labels name the actual action at each CT strongpoint', () => {
    Object.entries(ROUTE_CHOICES).forEach(([source, rules]) => {
      rules.forEach((rule) => {
        if (!rule.targetKey) return;
        const label = contextualRouteLabel(source, rule.targetKey);
        assert.ok(label.length > 0, `${source} -> ${rule.targetKey} has contextual wording`);
        assert.ok(!label.includes('('), `${source} -> ${rule.targetKey} has no stage-name suffix: ${label}`);
      });
    });
    const do2 = contextualRouteLabel('-25-4-1.txt', '-25-5-1.txt');
    const do3 = contextualRouteLabel('-25-5-1.txt', '-25-7-1.txt');
    const do4 = contextualRouteLabel('-25-7-1.txt', '-25-8-1.txt');
    assert.ok(do2.includes('Strongpoint No.2') && do2.includes('9A-91'));
    assert.ok(do3.includes('Strongpoint No.3') && do3.includes('Thompson'));
    assert.ok(do4.includes('Strongpoint No.4') && do4.includes('MP40'));
    assert.notEqual(do2, do3, 'identical source wording gets distinct contextual labels');
    assert.equal(contextualRouteLabel('-25-4-1.txt', '-25-13-2first.txt'), 'Seize the command post and abandon Strongpoint No.2');
    assert.ok(contextualRouteLabel('-25-5-1.txt', '-25-6-1.txt').includes('Withdraw'));
    assert.equal(contextualRouteLabel('-25-2-1.txt', '-25-3-1.txt'), 'Hold the supply line with 416 until reinforcements arrive');
    assert.equal(contextualRouteLabel('-26-9-1.txt', '-26-11-1.txt'), 'Only DEFY and Ange enter; establish a supply line and draw the enemies away');
    // Gameplay-outcome splits without option lines also get action-based names.
    const synthetic: [source: string, target: string, action: string][] = [
      ['-25-2-1.txt', '-25-3-1.txt', 'Hold the supply line'],
      ['-25-2-1.txt', '-25-12-2first.txt', 'Fail to hold the line'],
      ['-26-3-1.txt', '-26-4-1.txt', 'AK-12'],
      ['-26-3-1.txt', '-26-15-2first.txt', 'Push on through the Red Zone'],
      ['-26-4-1.txt', '-26-6-1.txt', 'Trace the rescue team'],
      ['-26-4-1.txt', '-26-5-1.txt', 'Give up finding the mark'],
      ['-26-5-1.txt', '-26-7-1.txt', 'Hold the trench'],
      ['-26-5-1.txt', '-26-15-2first.txt', 'Fail to hold out'],
      ['-26-7-1.txt', '-26-8-2first.txt', 'Fight our way out'],
      ['-26-7-1.txt', '-26-9-1.txt', 'Sneak out'],
      ['-26-12-1.txt', '-26-13-1.txt', 'Hold out long enough'],
      ['-26-12-1.txt', '-26-18-2first.txt', 'Fail to finish the IEDs'],
    ];
    synthetic.forEach(([source, target, action]) => {
      const label = contextualRouteLabel(source, target);
      assert.ok(label.includes(action), `${source} -> ${target}: ${label}`);
    });
  });

  test('reconverging choices keep the split they were picked at', () => {
    const viaDo3 = navigation.routeForTransition('-25-5-1.txt', '-25-6-1.txt');
    if (!viaDo3) throw new Error('missing Do3 -> Just Kidding route');
    assert.deepEqual(viaDo3.steps.slice(12, 21).map((step) => step.title), [
      'Unknown Enemy', '"Support"', 'Griffin Expendables', 'Defense Outpost 2',
      'Defense Outpost 3', 'Just Kidding', 'General Offensive', 'Black Doll', 'Final Flight',
    ]);
    assert.equal(viaDo3.deadEnd, false);
    assert.equal(viaDo3.sectionEnd, true);
    assert.equal(viaDo3.steps.length, 33);
    assert.equal(viaDo3.steps[21].nodeKey, '-26-1-1.txt');
    assert.equal(viaDo3.steps[32].nodeKey, '-28-1-1.txt');
    const viaDo4 = navigation.routeForTransition('-25-7-1.txt', '-25-6-1.txt');
    if (!viaDo4) throw new Error('missing Do4 -> Just Kidding route');
    assert.deepEqual(viaDo4.steps.slice(12, 22).map((step) => step.title), [
      'Unknown Enemy', '"Support"', 'Griffin Expendables', 'Defense Outpost 2',
      'Defense Outpost 3', 'Defense Outpost 4', 'Just Kidding', 'General Offensive',
      'Black Doll', 'Final Flight',
    ]);
    assert.equal(viaDo4.steps.length, 34);
    assert.equal(viaDo4.steps[22].nodeKey, '-26-1-1.txt');
    assert.equal(viaDo4.steps[33].nodeKey, '-28-1-1.txt');
  });

  test('interpreter state saved at a choice can restore and pick a branch', async () => {
    const markdown = fs.readFileSync('public/stories/-24-2-1.txt', 'utf8');
    const lua = await compileMarkdown(markdown);
    const interpreter = new StoryInterpreter();
    await interpreter.reload(lua, false);
    let line = interpreter.next();
    let save = '';
    let optionKeys: number[] = [];
    while (line) {
      if (line && 'select' in line) {
        optionKeys = line.select.map((option) => option.key);
        if (line.select.some((option) => String(option.option?.text).includes('helipad'))) {
          save = interpreter.saveState();
          break;
        }
      }
      line = interpreter.next();
    }
    assert.ok(save);
    interpreter.loadState(save);
    const helipadKey = optionKeys.find((key) => key === 2);
    assert.ok(helipadKey);
    const first = interpreter.next(2);
    assert.ok(first && 'text' in first && first.text.includes('helipad for repairs'));
    interpreter.loadState(save);
    const second = interpreter.next(3);
    assert.ok(second && 'text' in second && second.text.includes('Sangvis command post'));
  });

  test('Isomer Souvenir exposes team-named Part I POV choices and route lengths', () => {
    const root = navigation.branchChoicesFor('-31-0-1.txt');
    if (!root) throw new Error('missing Isomer Souvenir POV choices');
    assert.deepEqual(root.options.map((option) => option.label), [
      'Commander', 'Task Force DEFY', 'Angelia',
    ]);
    assert.deepEqual(root.options.map((option) => option.length), [7, 5, 4]);
    assert.deepEqual(root.options.map((option) => option.key), [
      '-31-1a1-1.txt', '-31-1b1-1.txt', '-31-1c1-1.txt',
    ]);
    root.options.forEach((option) => {
      assert.equal(option.deadEnd, false);
      assert.equal(option.reconverges, false);
    });
    assert.equal(root.options[0].canonical, true);
    assert.equal(root.options[1].canonical, false);
    assert.equal(root.options[2].canonical, false);
    assert.equal(navigation.branchChoicesFor('-31-1a1-1.txt'), undefined);
  });
});
