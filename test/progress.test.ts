import {
  assert, test,
} from 'vitest';

import {
  exportProgress, importProgress, loadProgress, progress, recordStoryState,
  setStoriesRead, statsFor,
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
