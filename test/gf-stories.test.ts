import fs from 'fs/promises';

import { assert, it } from 'vitest';

import { compileMarkdown } from '../src/story/compiler';
import { StoryInterpreter } from '../src/story/interpreter';

async function readAllDir(dir: string): Promise<string[]> {
  const files = await fs.readdir(dir);
  return (await Promise.all(files.map(async (file) => {
    const path = `${dir}/${file}`;
    const stat = await fs.stat(path);
    if (stat.isDirectory()) {
      return readAllDir(path);
    }
    return [path];
  }))).flat();
}

const excluded = new Set([
  'public/stories/avgplaybackprofiles.txt',
  'public/stories/profiles.txt',
  'public/stories/chapters.json',
  'public/stories/stories.json',
]);
const stories = (await readAllDir('public/stories')).filter((story) => !excluded.has(story));

/** Compile and open every mirrored story as one aggregate check (bounded concurrency). */
it('compiles and opens every mirrored story', async () => {
  const failures: string[] = [];
  const batchSize = 32;
  const checkBatch = async (start: number): Promise<void> => {
    const results = await Promise.all(stories.slice(start, start + batchSize).map(async (story) => {
      try {
        const lua = await compileMarkdown(await fs.readFile(story, 'utf-8'));
        const interpreter = new StoryInterpreter();
        await interpreter.reload(lua, false);
        // Some battle-overlay scripts are directive-only (no dialogue lines).
        interpreter.next();
        return null;
      } catch (error) {
        return `${story}: ${error instanceof Error ? error.message : String(error)}`;
      }
    }));
    failures.push(...results.filter((result): result is string => result !== null));
    if (start + batchSize < stories.length) {
      await checkBatch(start + batchSize);
    }
  };
  await checkBatch(0);
  assert.deepEqual(failures, [], `${failures.length} mirrored stories failed`);
}, 600_000);
