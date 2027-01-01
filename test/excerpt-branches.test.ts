import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { navigation } from '../src/story/navigation';
import {
  EXCERPT_GROUPS, excerptAdvisoryTarget, isExcerptAdvisoryLine,
} from '../src/story/excerpts';
import { sequentialCheckpointPlan } from '../src/story/readingCheckpoint';

const SWEET_DREAMS = {
  target: '-41-3-7.txt',
  excerpts: ['-41-3-8.txt', '-41-3-9.txt', '-41-3-10.txt', '-41-3-11.txt'],
  end: '-41-3-12.txt',
};
const DELTA_ATTACK = {
  target: '-41-4-6.txt',
  excerpts: ['-41-4-7.txt', '-41-4-8.txt', '-41-4-9.txt', '-41-4-10.txt'],
  end: '-41-4-11.txt',
};
const DUALS = [SWEET_DREAMS, DELTA_ATTACK] as const;

describe('excerpt advisory detection (EN/CN mirrors)', () => {
  test('all 16 EN and CN excerpt advisories are baked as blanked <p></p> lines', () => {
    let count = 0;
    ['public/stories', 'public/stories-cn'].forEach((dir) => {
      EXCERPT_GROUPS.forEach((group) => {
        group.excerptKeys.forEach((key) => {
          const source = fs.readFileSync(`${dir}/${key}`, 'utf8');
          const lines = source.split(/\r?\n/);
          const advisory = lines[group.advisoryLine - 1];
          assert.ok(advisory, `${dir}/${key}: missing advisory line`);
          assert.ok(advisory.trim().endsWith('<p></p>'), `${dir}/${key}: paragraph blanked`);
          assert.ok(advisory.includes(':sprites[/0/]'), `${dir}/${key}: directives preserved`);
          assert.equal(isExcerptAdvisoryLine(advisory), false, `${dir}/${key}: no advisory prose`);
          assert.equal(excerptAdvisoryTarget(advisory), undefined, `${dir}/${key}: no advisory target text`);
          assert.ok(!source.includes('please read this excerpt'), `${dir}/${key}: EN advisory removed`);
          assert.ok(!source.includes('阅读本碎片'), `${dir}/${key}: CN advisory removed`);
          count += 1;
        });
      });
    });
    assert.equal(count, 16);
  });

  test('native mission/advisory metadata is retained as evidence only', () => {
    assert.deepEqual(EXCERPT_GROUPS.map((group) => group.id), ['sweet-dreams-box', 'delta-attack']);
    EXCERPT_GROUPS.forEach((group) => {
      assert.equal(group.campaign, -41);
      assert.equal(group.branches.length, 5);
      assert.equal(group.branches[0].storyKey, group.mainKey);
      assert.deepEqual(
        group.branches.slice(1).map((branch) => branch.storyKey),
        [...group.excerptKeys],
      );
      group.branches.forEach((branch) => {
        assert.deepEqual(branch.requiredByMissions, [group.convergenceMissionId]);
      });
    });
    const [sweet, delta] = EXCERPT_GROUPS;
    assert.deepEqual(
      sweet.branches.map((branch) => branch.missionId),
      [10559, 10560, 10561, 10562, 10563],
    );
    assert.equal(sweet.convergenceMissionId, 10564);
    assert.deepEqual(sweet.branches.map((branch) => branch.requiresKeys), [
      ['1051203'], ['1051204'], ['1051205'], ['1051206'], ['1051207'],
    ]);
    assert.deepEqual(
      delta.branches.map((branch) => branch.missionId),
      [10565, 10566, 10567, 10568, 10569],
    );
    assert.equal(delta.convergenceMissionId, 10570);
    assert.deepEqual(delta.branches.map((branch) => branch.requiresKeys), [
      ['1051303'], ['1051304'], ['1051305'], ['1051306'], ['1051307'],
    ]);
  });
});

describe('excerpts remain in the original LINEAR catalog flow', () => {
  test('Dual Randomness keeps raw linear lane edges: no excerpt branch choices or splits', () => {
    const chapter = navigation.chapters.main
      .find((candidate) => candidate.name === 'EP. 13.25 Dual Randomness');
    if (!chapter) throw new Error('missing Dual Randomness chapter');
    assert.equal(navigation.canOpenStorylineConnections(chapter), true, 'POV selector map is available');
    const edges = navigation.edgesForChapter(chapter);
    assert.equal(edges.length, 48, 'raw generated linear map has 48 edges');
    const edgeSet = new Set(edges.map((edge) => `${edge.source}->${edge.target}`));
    DUALS.forEach((spec) => {
      assert.ok(edgeSet.has(`${spec.target}->${spec.excerpts[0]}`), `${spec.target} -> first excerpt`);
      spec.excerpts.forEach((key, index) => {
        const next = spec.excerpts[index + 1] ?? spec.end;
        assert.ok(edgeSet.has(`${key}->${next}`), `${key} -> ${next}`);
        assert.equal(navigation.branchChoicesFor(key), undefined, `${key} is not a split`);
      });
      assert.equal(edgeSet.has(`${spec.target}->${spec.end}`), false, 'no excerpt bypass edge');
      assert.equal(navigation.branchChoicesFor(spec.target), undefined, `${spec.target} is not a split`);
    });
    assert.deepEqual(
      navigation.graphSuccessors(SWEET_DREAMS.target).map((entry) => entry.key),
      [SWEET_DREAMS.excerpts[0]],
    );
    assert.deepEqual(
      navigation.graphSuccessors(SWEET_DREAMS.excerpts[0]).map((entry) => entry.key),
      [SWEET_DREAMS.excerpts[1]],
    );
  });

  test('routes stay inside their POV lane while the raw flow still lists every excerpt in order', () => {
    const chapter = navigation.chapters.main
      .find((candidate) => candidate.name === 'EP. 13.25 Dual Randomness');
    if (!chapter) throw new Error('missing Dual Randomness chapter');
    const ordered = navigation.flowOrderForChapter(chapter).map((entry) => entry.key);
    DUALS.forEach((spec) => {
      const expected = [spec.target, ...spec.excerpts, spec.end];
      const at = ordered.indexOf(spec.target);
      assert.deepEqual(ordered.slice(at, at + expected.length), expected);
      const route = navigation.routeForEntry(spec.target);
      if (!route) throw new Error(`missing route for ${spec.target}`);
      const keys = route.steps.map((step) => step.nodeKey);
      assert.deepEqual(keys, expected, `${spec.target}: lane route is the complete POV lane`);
      assert.equal(route.currentStepIndex, 0);
      assert.equal(route.deadEnd, false);
      assert.equal(route.splitNodeKey, undefined);
      spec.excerpts.forEach((excerptKey, index) => {
        const excerptRoute = navigation.routeForEntry(excerptKey);
        if (!excerptRoute) throw new Error(`missing route for ${excerptKey}`);
        const excerptKeys = excerptRoute.steps.map((step) => step.nodeKey);
        assert.deepEqual(excerptKeys, expected, `${excerptKey}: same POV lane`);
        assert.equal(excerptRoute.currentStepIndex, index + 1);
        assert.equal(excerptRoute.deadEnd, false);
        assert.equal(excerptRoute.splitNodeKey, undefined);
      });
    });
  });

  test('skipping ahead marks earlier linear excerpt nodes read and clears the target onward', () => {
    const chapter = navigation.chapters.main
      .find((candidate) => candidate.name === 'EP. 13.25 Dual Randomness');
    if (!chapter) throw new Error('missing Dual Randomness chapter');
    const ordered = navigation.flowOrderForChapter(chapter).map((entry) => entry.key);

    // Jumping straight to the second Sweet Dreams excerpt checks in Beginning
    // and the first excerpt, then starts the target and later nodes fresh.
    const target = SWEET_DREAMS.excerpts[1];
    const plan = sequentialCheckpointPlan(ordered, target);
    if (!plan) throw new Error('missing checkpoint plan');
    [SWEET_DREAMS.target, SWEET_DREAMS.excerpts[0]].forEach((key) => {
      assert.ok(plan.readBefore.includes(key), `${key} marked read`);
    });
    assert.ok(plan.readBefore.includes(SWEET_DREAMS.target));
    assert.ok(plan.readBefore.includes(SWEET_DREAMS.excerpts[0]));
    assert.equal(plan.clearFromTarget[0], target);
    SWEET_DREAMS.excerpts.slice(1).concat(SWEET_DREAMS.end).forEach((key) => {
      assert.ok(plan.clearFromTarget.includes(key), `${key} cleared at/after target`);
    });
    assert.equal(plan.clearFromTarget.includes(SWEET_DREAMS.excerpts[0]), false);
    assert.equal(plan.readBefore.includes(target), false);

    // Jumping back to Beginning checks in earlier chapter nodes and clears
    // Beginning, every later excerpt, End and the rest of the chapter.
    const back = sequentialCheckpointPlan(ordered, SWEET_DREAMS.target);
    if (!back) throw new Error('missing back checkpoint plan');
    const beginningIndex = ordered.indexOf(SWEET_DREAMS.target);
    assert.deepEqual(back.readBefore, ordered.slice(0, beginningIndex));
    assert.deepEqual(back.clearFromTarget, ordered.slice(beginningIndex));
    [SWEET_DREAMS.target, ...SWEET_DREAMS.excerpts, SWEET_DREAMS.end].forEach((key) => {
      assert.ok(back.clearFromTarget.includes(key), `${key} cleared when rewinding`);
    });
  });

  test('runtime applies the sequential timeline checkpoint to POV chapters', () => {
    const simulator = fs.readFileSync('src/components/simulator/StorySimulator.vue', 'utf8');
    const start = simulator.indexOf('function applySequentialReadingCheckpoint');
    const block = simulator.slice(start, simulator.indexOf('\n}', start));
    assert.ok(start >= 0, 'checkpoint helper exists');
    assert.ok(block.includes('isIndependentCollectionChapter(target.chapter)'));
    assert.equal(block.includes('canOpenStorylineConnections'), false, 'POV chapters use the timeline cursor');
    assert.ok(block.includes('const ordered = checkpointTimelineKeys(target);'));
    assert.ok(block.includes('sequentialCheckpointPlan(ordered, target.key)'));
    assert.ok(block.includes('setStoriesRead(plan.clearFromTarget, false)'));

    const helper = simulator.slice(
      simulator.indexOf('function checkpointTimelineKeys'),
      simulator.indexOf('function applySequentialReadingCheckpoint'),
    );
    assert.ok(helper.includes('isomerLocation(target.key)'));
    assert.ok(helper.includes('currentLocation?.lane.id'));
    assert.ok(helper.includes('part.lanes.length === 1'));
    assert.ok(helper.includes('navigation.routeForEntry(target.key)'));

    const menuCss = simulator.slice(simulator.indexOf('.viewer-overlay.dual-part-menu'));
    assert.ok(menuCss.includes('position: fixed;'));
    assert.ok(menuCss.includes('inset: 0;'));
    assert.ok(menuCss.includes('.dual-part-menu .overlay-card {'));
  });
});
