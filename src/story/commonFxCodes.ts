/**
 * Native common effects are a set of simultaneously active prefabs: unrelated
 * overlays combine (e.g. a news plate + LCD filter + weather), while the same
 * overlay is never mounted twice. All NPC_TV_* codes target the single
 * Image_BG node, so a new news broadcast replaces the previous plate.
 */
export const NPC_NEWS_CODE = /^NPC_TV_\d+$/;

export function addCommonFxCode(codes: readonly string[], code: string): string[] {
  const active = NPC_NEWS_CODE.test(code)
    ? codes.filter((name) => !NPC_NEWS_CODE.test(name))
    : codes;
  return active.includes(code) ? active as string[] : [...active, code];
}
