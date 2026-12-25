import {
  assert, test,
} from 'vitest';

import {
  clearSavedPosition, exportProgress, getStoryCheckpoint, importProgress, loadProgress,
  progress, recordStoryState, setLastStory, setStoriesRead, statsFor,
} from '../src/story/progress';

test('progress is counted, marked and exported', async () => {
  await loadProgress();
  setStoriesRead(['a.txt', 'b.txt'], true);
  assert.deepEqual(statsFor(['a.txt', 'b.txt', 'c.txt']), {
    total: 3,
    read: 2,
    reading: 0,
    unread: 1,
  });

  setStoriesRead(['a.txt'], false);
  assert.equal(statsFor(['a.txt']).read, 0);

  const backup = exportProgress();
  setStoriesRead(['b.txt'], false);
  assert.equal(statsFor(['b.txt']).read, 0);

  assert.equal(await importProgress(backup), true);
  assert.equal(statsFor(['b.txt']).read, 1);
  assert.equal(await importProgress('not json'), false);
});

test('marking a visited step read keeps its choice checkpoint', async () => {
  await loadProgress();
  const snapshot = {
    background: '',
    style: '',
    classes: [],
    narrator: '',
    narratorColor: '#fff',
    sprites: [],
    remote: [],
    text: 'Which way?',
    options: [],
    ended: false,
  };
  const save = 'checkpoint-save-state';
  recordStoryState('choice.txt', {
    save,
    snapshot,
    history: [],
    language: 'en',
    checkpoint: {
      save, snapshot, history: [], language: 'en',
    },
  });
  setStoriesRead(['choice.txt'], true);
  assert.equal(progress.stories['choice.txt']?.status, 'read');
  assert.equal(progress.stories['choice.txt']?.checkpoint?.save, save);
  assert.equal(progress.stories['choice.txt']?.save, save);
  setStoriesRead(['choice.txt'], false);
});

function snapshotFor(text: string) {
  return {
    background: '',
    style: '',
    classes: [],
    narrator: '',
    narratorColor: '#fff',
    sprites: [],
    remote: [],
    text,
    options: [],
    ended: false,
  };
}

test('only the last-read node keeps the saved reading position', async () => {
  await loadProgress();
  const keys = ['position-a.txt', 'position-b.txt'];
  try {
    const snapshotA = snapshotFor('Line A');
    recordStoryState(keys[0], {
      save: 'save-a',
      snapshot: snapshotA,
      history: [{ narrator: '', line: 'Line A' }],
      language: 'en',
      checkpoint: {
        save: 'save-a',
        snapshot: snapshotA,
        history: [{ narrator: '', line: 'Line A' }],
        language: 'en',
      },
    });
    recordStoryState(keys[1], {
      save: 'save-b',
      snapshot: snapshotFor('Line B'),
      history: [{ narrator: '', line: 'Line B' }],
      language: 'en',
    });

    // The earlier node keeps only its reading status, not a resumable point.
    assert.equal(progress.stories[keys[0]]?.status, 'reading');
    assert.equal(progress.stories[keys[0]]?.save, undefined);
    assert.equal(progress.stories[keys[0]]?.snapshot, undefined);
    assert.equal(progress.stories[keys[0]]?.history, undefined);
    assert.equal(progress.stories[keys[0]]?.checkpoint, undefined);
    // Its branch choice restore point survives separately for "Back to the choice".
    assert.equal(getStoryCheckpoint(keys[0])?.save, 'save-a');

    // Only the most recently read node is the saved position.
    assert.equal(progress.stories[keys[1]]?.save, 'save-b');
    assert.equal(progress.stories[keys[1]]?.snapshot?.text, 'Line B');
    assert.equal(progress.lastStory, keys[1]);
  } finally {
    setStoriesRead(keys, false);
  }
});

test('starting over removes the saved position and its restore point from memory and storage', async () => {
  await loadProgress();
  const key = 'start-over.txt';
  const snapshot = snapshotFor('Saved line');
  recordStoryState(key, {
    save: 'saved-point',
    snapshot,
    history: [{ narrator: '', line: 'Saved line' }],
    language: 'en',
    checkpoint: {
      save: 'saved-point', snapshot, history: [], language: 'en',
    },
  });
  clearSavedPosition(key);
  assert.equal(progress.stories[key]?.status, 'reading');
  assert.equal(progress.stories[key]?.save, undefined);
  assert.equal(progress.stories[key]?.snapshot, undefined);
  assert.equal(progress.stories[key]?.history, undefined);
  assert.equal(progress.stories[key]?.checkpoint, undefined);
  assert.equal(progress.stories[key]?.language, undefined);
  assert.equal(getStoryCheckpoint(key), undefined);
  // Immediate persistence matches the synchronous localStorage mirror.
  const stored = JSON.parse(exportProgress());
  assert.equal(stored.stories[key]?.save, undefined);
  assert.equal(stored.stories[key]?.snapshot, undefined);
  setStoriesRead([key], false);
});

test('setting the last-read node forgets other saved positions', async () => {
  await loadProgress();
  const keys = ['last-a.txt', 'last-b.txt'];
  try {
    recordStoryState(keys[0], {
      save: 'saved-a',
      snapshot: snapshotFor('A'),
      history: [],
      language: 'en',
    });
    setLastStory(keys[1]);
    assert.equal(progress.lastStory, keys[1]);
    assert.equal(progress.stories[keys[0]]?.save, undefined);
    assert.equal(progress.stories[keys[0]]?.snapshot, undefined);
    assert.equal(progress.stories[keys[0]]?.status, 'reading');
  } finally {
    setStoriesRead(keys, false);
  }
});

test('importing legacy multi-node positions keeps only the last-read node resumable', async () => {
  const stored = {
    version: 1,
    lastStory: 'legacy-b.txt',
    stories: {
      'legacy-a.txt': {
        status: 'reading',
        save: 'legacy-save-a',
        snapshot: snapshotFor('Legacy A'),
        history: [{ narrator: '', line: 'Legacy A' }],
        checkpoint: {
          save: 'legacy-save-a',
          snapshot: snapshotFor('Legacy A'),
          history: [],
          language: 'en',
        },
        updatedAt: 100,
      },
      'legacy-b.txt': {
        status: 'reading',
        save: 'legacy-save-b',
        snapshot: snapshotFor('Legacy B'),
        history: [{ narrator: '', line: 'Legacy B' }],
        updatedAt: 200,
      },
    },
    playedMedia: [],
  };
  assert.equal(await importProgress(JSON.stringify(stored)), true);
  try {
    assert.equal(progress.lastStory, 'legacy-b.txt');
    assert.equal(progress.stories['legacy-b.txt']?.save, 'legacy-save-b');
    assert.equal(progress.stories['legacy-a.txt']?.save, undefined);
    assert.equal(progress.stories['legacy-a.txt']?.snapshot, undefined);
    assert.equal(progress.stories['legacy-a.txt']?.checkpoint, undefined);
    assert.equal(getStoryCheckpoint('legacy-a.txt')?.save, 'legacy-save-a');
  } finally {
    setStoriesRead(['legacy-a.txt', 'legacy-b.txt'], false);
  }
});
