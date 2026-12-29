import { assert, describe, test } from 'vitest';

import {
  chapterPopupResumeAllowed, isResumableReadingRecord, isStartingLineReadingRecord,
  sequentialCheckpointPlan, unfinishedReadingTarget,
  type ReadingCursorRecord,
} from '../src/story/readingCheckpoint';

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

describe('reopening an unfinished chapter', () => {
  const keys = ['zero.txt', 'one.txt', 'two.txt', 'three.txt'];
  const finished: ReadingCursorRecord = {
    status: 'read',
    save: 'finished-save',
    snapshot: { ended: true },
    updatedAt: 10,
  };
  const reading = (updatedAt: number, save = `saved-at-${updatedAt}`): ReadingCursorRecord => ({
    status: 'reading',
    save,
    snapshot: { ended: false },
    updatedAt,
  });

  test('a saved unfinished node resumes even when it is not the first node', () => {
    assert.deepEqual(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
      'one.txt': finished,
      'two.txt': reading(20),
    }), { key: 'two.txt', resume: true });
  });

  test('the most recently updated unfinished node is the last read position', () => {
    assert.deepEqual(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
      'one.txt': reading(20),
      'two.txt': reading(30),
      'three.txt': reading(15),
    }), { key: 'two.txt', resume: true });
  });

  test('an unfinished node without a saved cursor starts its paragraph from the top', () => {
    const damaged: ReadingCursorRecord = {
      status: 'reading', snapshot: { ended: false }, updatedAt: 40,
    };
    assert.deepEqual(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
      'one.txt': damaged,
      'two.txt': reading(20),
    }), { key: 'two.txt', resume: true });
    assert.deepEqual(unfinishedReadingTarget(['zero.txt', 'one.txt'], {
      'zero.txt': finished,
      'one.txt': damaged,
    }), { key: 'one.txt', resume: false });
  });

  test('after finishing a node, the next unread node starts from its beginning', () => {
    assert.deepEqual(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
    }), { key: 'one.txt', resume: false });
    assert.deepEqual(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
      'one.txt': finished,
      'two.txt': { status: 'reading', updatedAt: 50 },
    }), { key: 'two.txt', resume: false });
  });

  test('untouched and fully read chapters start fresh instead of resuming', () => {
    assert.equal(unfinishedReadingTarget(keys, {}), undefined);
    assert.equal(unfinishedReadingTarget(keys, {
      'zero.txt': finished,
      'one.txt': finished,
      'two.txt': finished,
      'three.txt': finished,
    }), undefined);
    assert.equal(unfinishedReadingTarget([], { 'zero.txt': reading(1) }), undefined);
  });

  test('only an unfinished record with a visible saved cursor is resumable', () => {
    assert.equal(isResumableReadingRecord(reading(1)), true);
    assert.equal(isResumableReadingRecord(undefined), false);
    assert.equal(isResumableReadingRecord(finished), false);
    assert.equal(isResumableReadingRecord(reading(1, '')), false);
    assert.equal(isResumableReadingRecord({ status: 'reading', save: 's' }), false);
    assert.equal(isResumableReadingRecord({
      status: 'reading', save: 's', snapshot: { ended: true },
    }), false);
  });

  test('a saved cursor on the opening turn is not offered as a resume point', () => {
    const openingLine: ReadingCursorRecord = {
      ...reading(10), history: [{ narrator: '', line: 'First line' }],
    };
    const openingChoice: ReadingCursorRecord = { ...reading(11), history: [] };
    const afterFirst: ReadingCursorRecord = {
      ...reading(12),
      history: [
        { narrator: '', line: 'First line' },
        { narrator: '', line: 'Second line' },
      ],
    };
    assert.equal(isStartingLineReadingRecord(openingLine), true);
    assert.equal(isStartingLineReadingRecord(openingChoice), true);
    assert.equal(isStartingLineReadingRecord(afterFirst), false);
    assert.equal(isStartingLineReadingRecord(finished), false);
    assert.equal(isStartingLineReadingRecord(undefined), false);
    // Legacy/unbounded records have no display history; keep offering resume.
    assert.equal(isStartingLineReadingRecord(reading(13)), false);
  });

  test('end-card chapter jumps resume only when the unread chapter is not next', () => {
    assert.equal(chapterPopupResumeAllowed('ch4-start', 'ch2-start'), true);
    assert.equal(chapterPopupResumeAllowed('ch2-start', 'ch2-start'), false);
    assert.equal(chapterPopupResumeAllowed('ch4-start', undefined), false);
    assert.equal(chapterPopupResumeAllowed(undefined, 'ch2-start'), false);
  });
});
