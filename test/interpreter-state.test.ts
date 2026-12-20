import type { SelectLine, StoryLine, TextLine } from '@brocatel/mdc';
import { assert, test } from 'vitest';

import { compileMarkdown } from '../src/story/compiler';
import { StoryInterpreter } from '../src/story/interpreter';

function asText(line: StoryLine | null): TextLine {
  if (line === null || !('text' in line)) {
    throw new Error(`expected a text line, got ${JSON.stringify(line)}`);
  }
  return line;
}

function asSelect(line: StoryLine | null): SelectLine {
  if (line === null || !('select' in line)) {
    throw new Error(`expected a select line, got ${JSON.stringify(line)}`);
  }
  return line;
}

test('interpreter state can be saved and restored', async () => {
  const lua = await compileMarkdown(`first line

second line

- option A
- option B

after the choice
`);
  const interpreter = new StoryInterpreter();
  await interpreter.reload(lua, false);

  assert.equal(asText(interpreter.next()).text, 'first line');

  const save = interpreter.saveState();
  assert.ok(save.length > 0);

  const second = asText(interpreter.next());
  assert.equal(second.text, 'second line');

  interpreter.loadState(save);
  assert.equal(asText(interpreter.next()).text, second.text);

  const choice = asSelect(interpreter.next());
  assert.equal(choice.select.length, 2);
});
