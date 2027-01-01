import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalImageUrl } from '../src/story/assetCache';
import { collectNodeAssetManifest } from '../src/story/nodeAssets';
import {
  isUsableAssetPath, REMOTE_MEDIA_ORIGIN, resolveMediaUrl, USE_REMOTE_MEDIA,
} from '../src/story/remote';

describe('malformed empty-basename asset paths', () => {
  it('rejects the stray </BIN> compiled artifact but keeps real assets', () => {
    expect(isUsableAssetPath('/images/background/.png')).toBe(false);
    expect(isUsableAssetPath('.png')).toBe(false);
    expect(isUsableAssetPath('/images/background/..png')).toBe(false);
    expect(isUsableAssetPath('/images/background/bg-djmaxcity.png')).toBe(true);
    expect(isUsableAssetPath('/images/background/作战室avg.png')).toBe(true);
    expect(isUsableAssetPath('/audio/bgm/DJMAX_OnlyForYou.m4a')).toBe(true);
    expect(isUsableAssetPath('https://gfstory-o3o.pages.dev/images/background/.png?v=1')).toBe(false);
    expect(canonicalImageUrl('/images/background/.png')).toBe('');
    expect(resolveMediaUrl('/images/background/bg-djmaxcity.png'))
      .toBe(USE_REMOTE_MEDIA
        ? `${REMOTE_MEDIA_ORIGIN}/images/background/bg-djmaxcity.png`
        : '/images/background/bg-djmaxcity.png');
  });

  it('does not preload the empty background from the real Glory Day script', () => {
    const source = fs.readFileSync('public/stories/-20-3-2end.txt', 'utf8');
    // Raw line 15 is a lone `</BIN>`; the mirror still compiles it to `.png`.
    expect(source).toContain('/images/background/.png');
    const manifest = collectNodeAssetManifest(source);
    expect(manifest.images).not.toContain('/images/background/.png');
    expect(manifest.images).toContain('/images/background/bg-djmaxcity.png');
    expect(manifest.images).toContain('/images/background/bg-djmaxlight.png');
    const synthetic = collectNodeAssetManifest([
      ':background[] /images/background/.png',
      ':background[] /images/background/valid.png',
    ].join('\n'));
    expect(synthetic.images).toEqual(['/images/background/valid.png']);
  });

  it('guards the interpreter, manifest collector and live background setter', () => {
    const read = (rel: string) => fs.readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');
    const interpreter = read('story/interpreter.ts');
    const nodeAssets = read('story/nodeAssets.ts');
    const teller = read('components/viewer/StoryTeller.vue');
    expect(interpreter).toContain('typeof item === \'string\' && isUsableAssetPath(item)');
    expect(nodeAssets).toContain('path !== \'\' && isUsableAssetPath(path)');
    expect(teller).toContain('if (isUsableAssetPath(nextBackground)) {');
    expect(teller).toContain("if (tags.background !== undefined) {\n        const nextBackground = toText(line.text ?? '');\n        if (isUsableAssetPath(nextBackground)) {");
  });
});
