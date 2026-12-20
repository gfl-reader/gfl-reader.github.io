import {
  assert, test,
} from 'vitest';

import {
  exportProgress, importProgress, loadProgress, setStoriesRead, statsFor,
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
