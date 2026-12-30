import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const simulator = read('../src/components/simulator/StorySimulator.vue');
const scene = read('../src/components/viewer/StoryScene.vue');

describe('reader root sizing and removed script viewer', () => {
  it('keeps the lazily loaded reader wrapper at full viewport height', () => {
    // StoryTeller/StoryScene load asynchronously, so their `.story-background
    // { height: 100% }` style is injected after StorySimulator's styles. The
    // n-config-provider wrapper must therefore have a definite height.
    expect(simulator).toMatch(/#app \{\s+height: 100vh;\s+height: 100dvh;\s+\}/);
    expect(simulator).toMatch(
      /#app > \.n-config-provider \{\s+height: 100%;\s+\}/,
    );
    expect(scene).toContain('.story-background, .story {\n  position: relative;\n  width: 100%;\n  height: 100%;');
    expect(simulator).not.toMatch(/#app,\s*\.story-background/);
  });

  it('removed the View script button and its modal/parser code', () => {
    expect(simulator).not.toContain('View script');
    expect(simulator).not.toContain('showText');
    expect(simulator).not.toContain('plain-text');
    expect(simulator).not.toContain('micromark');
    expect(simulator).not.toContain('script-button');
    // Stage selection modal and settings drawer remain.
    expect(simulator).toContain('Stage selection');
    expect(simulator).toContain('>Speaker name size<');
  });
});
