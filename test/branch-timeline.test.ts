import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import { prioritizeBranchOptions } from '../src/story/branches';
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

  test('a merge lists every unread branch frontier, topmost on the map first', () => {
    const chapter = (navigation.chapters.main ?? [])
      .find((candidate) => candidate.name === 'EP. 11.5 Isomer');
    if (!chapter) throw new Error('missing Isomer chapter');
    const graph = navigation.branchGraphForChapter(chapter);
    if (!graph) throw new Error('missing Isomer graph');
    const read = new Set(graph.nodeKeys.filter((key) => (
      key !== '-31-3a2-1.txt' && key !== '-31-1a11-1.txt'
    )));
    const choice = graph.convergingUnreadBranches('-31-3b7-1.txt', (key) => read.has(key));
    assert.deepEqual(choice, {
      mergeKey: '-31-3c1-1.txt',
      branches: [
        // Illusory Peace I Branch (order 5) sits above Lost Bargaining Chip II (31).
        { targetKey: '-31-1a11-1.txt', label: 'Branch A2' },
        { targetKey: '-31-3a2-1.txt', label: undefined },
      ],
    });
  });

  test('finishing a branch offers every unread feeder before the shared continuation', () => {
    const chapter = (navigation.chapters.main ?? [])
      .find((candidate) => candidate.name === 'EP. 11.5 Isomer');
    if (!chapter) throw new Error('missing Isomer chapter');
    const graph = navigation.branchGraphForChapter(chapter);
    if (!graph) throw new Error('missing Isomer graph');
    const routeA = [
      '-31-0-1.txt', '-31-1a1-1.txt', '-31-1a2-1.txt', '-31-1a21-1.txt',
      '-31-1a11-1.txt', '-31-1a3-1.txt', '-31-1a4-1.txt', '-31-1a5-1.txt', '-31-2a1-1.txt',
      '-31-2a11-1.txt', '-31-2a12-1.txt', '-31-2a2-1.txt', '-31-2a21-1.txt',
      '-31-2a3-1.txt', '-31-3a1-1.txt', '-31-3a2-1.txt', '-31-3a3-1.txt',
    ];
    const routeB = [
      '-31-1b1-1.txt', '-31-1b2-1.txt', '-31-1b3-1.txt', '-31-1b31-1.txt',
      '-31-1b4-1.txt', '-31-2b1-1.txt', '-31-2b11-1.txt', '-31-2b2-1.txt',
      '-31-2b3-1.txt', '-31-2b4-1.txt', '-31-3b1-1.txt', '-31-3b2-1.txt',
      '-31-3b3-1.txt', '-31-3b4-1.txt', '-31-3b5-1.txt', '-31-3b6-1.txt',
      '-31-3b7-1.txt',
    ];
    const afterA = new Set(routeA);
    // Finished Lost Bargaining Chip III: both Cat and Mouse I (B) and Beyond
    // the Border I (C) are unread, so both are offered with B highlighted first.
    assert.deepEqual(
      graph.convergingUnreadBranches('-31-3a3-1.txt', (key) => afterA.has(key)),
      {
        mergeKey: '-31-3c1-1.txt',
        branches: [
          { targetKey: '-31-1b1-1.txt', label: 'Branch B' },
          { targetKey: '-31-1c1-1.txt', label: 'Branch C' },
        ],
      },
    );
    const afterAB = new Set([...routeA, ...routeB]);
    assert.deepEqual(
      graph.convergingUnreadBranches('-31-3a3-1.txt', (key) => afterAB.has(key))?.branches,
      [{ targetKey: '-31-1c1-1.txt', label: 'Branch C' }],
    );
    // A branch that merged into the middle of this route still counts: after
    // reading A then C/Shark, B is the only unread feeder left.
    const routeC = [
      '-31-1c1-1.txt', '-31-1c2-1.txt', '-31-1c3-1.txt', '-31-1c4-1.txt',
      '-31-2c1-1.txt', '-31-2c2-1.txt',
    ];
    const shark = routeB.slice(routeB.indexOf('-31-3b1-1.txt'));
    const afterAC = new Set([...routeA, ...routeC, ...shark]);
    assert.deepEqual(
      graph.convergingUnreadBranches('-31-3b7-1.txt', (key) => afterAC.has(key))?.branches,
      [{ targetKey: '-31-1b1-1.txt', label: 'Branch B' }],
    );
    // Once every feeder is read, the merge is no longer held back.
    assert.equal(
      graph.convergingUnreadBranches('-31-3b7-1.txt', () => true),
      undefined,
    );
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

  test('branch labels nest contextually and expose route lengths', () => {
    const root = navigation.branchChoicesFor('-31-0-1.txt');
    if (!root) throw new Error('missing Isomer root split');
    assert.deepEqual(root.options.map((option) => option.label), [
      'Branch A', 'Branch B', 'Branch C',
    ]);
    // Side branches now wrap into the following numbered part, so every
    // Isomer route reaches the finale instead of stopping at a dead end.
    root.options.forEach((option) => {
      assert.ok(option.length > 0);
      assert.equal(option.deadEnd, false);
    });
    assert.equal(root.options[0].reconverges, true);
    assert.equal(root.options[1].reconverges, true);
    assert.equal(root.options[2].canonical, true);
    const nested = navigation.branchChoicesFor('-31-1a1-1.txt');
    if (!nested) throw new Error('missing nested Isomer split');
    assert.deepEqual(nested.options.map((option) => option.label), [
      'Branch A1', 'Branch A2',
    ]);
    nested.options.forEach((option) => assert.equal(option.deadEnd, false));
    const deeper = navigation.branchChoicesFor('-31-1a2-1.txt');
    assert.deepEqual(deeper?.options.map((option) => option.label), [
      'Branch A1a', 'Branch A1b',
    ]);
  });
});
