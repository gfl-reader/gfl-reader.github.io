import { assert, describe, test } from 'vitest';

import { sequentialCheckpointPlan } from '../src/story/readingCheckpoint';

describe('sequential chapter reading checkpoint', () => {
  const nodes = ['zero.txt', 'one.txt', 'two.txt', 'three.txt', 'four.txt'];

  test('a fresh chapter begins at node zero with everything after it unread', () => {
    assert.deepEqual(sequentialCheckpointPlan(nodes, 'zero.txt'), {
      readBefore: [],
      clearFromTarget: nodes,
    });
  });

  test('moving forward checks in every earlier node and starts the target fresh', () => {
    assert.deepEqual(sequentialCheckpointPlan(nodes, 'three.txt'), {
      readBefore: ['zero.txt', 'one.txt', 'two.txt'],
      clearFromTarget: ['three.txt', 'four.txt'],
    });
  });

  test('going back clears the target and everything after it', () => {
    assert.deepEqual(sequentialCheckpointPlan(nodes, 'one.txt'), {
      readBefore: ['zero.txt'],
      clearFromTarget: ['one.txt', 'two.txt', 'three.txt', 'four.txt'],
    });
  });

  test('an unknown key does not fabricate a checkpoint', () => {
    assert.equal(sequentialCheckpointPlan(nodes, 'missing.txt'), undefined);
  });
});
