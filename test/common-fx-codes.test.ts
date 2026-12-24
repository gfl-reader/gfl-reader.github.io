import { describe, expect, it } from 'vitest';

import { addCommonFxCode } from '../src/story/commonFxCodes';

describe('common effect overlay combination', () => {
  it('combines unrelated overlays rather than clearing earlier codes', () => {
    let codes: string[] = [];
    codes = addCommonFxCode(codes, 'NPC_TV_14');
    codes = addCommonFxCode(codes, '202412_LIVE');
    codes = addCommonFxCode(codes, 'CJ_rain');
    expect(codes).toEqual(['NPC_TV_14', '202412_LIVE', 'CJ_rain']);
  });

  it('never mounts two of the same overlay at once', () => {
    const codes = addCommonFxCode(addCommonFxCode([], 'CJ_rain'), '202412_LIVE');
    const again = addCommonFxCode(codes, 'CJ_rain');
    expect(again).toEqual(codes);
    expect(again.filter((code) => code === 'CJ_rain')).toHaveLength(1);
  });

  it('replaces the previous Image_BG news plate while keeping other overlays', () => {
    const codes = ['NPC_TV_0', '202412_LIVE', 'CJ_rain'];
    expect(addCommonFxCode(codes, 'NPC_TV_1')).toEqual(['202412_LIVE', 'CJ_rain', 'NPC_TV_1']);
    expect(addCommonFxCode(codes, 'NPC_TV_0')).toEqual(['202412_LIVE', 'CJ_rain', 'NPC_TV_0']);
  });
});
