import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(vue|ts)$/.test(entry.name) ? [full] : [];
  });
}

describe('branch selectors', () => {
  test('keep the branch choices without asking which branch the reader wants', () => {
    const files = sourceFiles(path.resolve(process.cwd(), 'src'));
    const offenders = files.filter((file) => (
      /which branch do you want to read\?/i.test(fs.readFileSync(file, 'utf8'))
    ));
    expect(offenders).toEqual([]);

    const tellerPath = path.resolve(process.cwd(), 'src/components/viewer/StoryTeller.vue');
    const teller = fs.readFileSync(tellerPath, 'utf8');
    const endCard = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/viewer/ChapterEndCard.vue'),
      'utf8',
    );
    const simulatorFile = 'src/components/simulator/StorySimulator.vue';
    const simulator = fs.readFileSync(path.resolve(process.cwd(), simulatorFile), 'utf8');
    // Story branches on the end card still list their real choices.
    expect(teller).toContain('<chapter-end-card v-else-if="ended && !endPanelDismissed');
    expect(endCard).toContain('v-if="(branchChoices?.length ?? 0) > 0" class="end-action end-action-branch"');
    expect(endCard).toContain('v-for="branch in branchChoices ?? []"');
    // The POV branch menu still lists its choices.
    expect(simulator).toContain('v-for="branch in dualPartMenuChoices"');
  });
});
