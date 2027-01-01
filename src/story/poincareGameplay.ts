import rawData from '../data/poincare-gameplay-maps.json';

/** The catalog chapter whose native maps are contained in the dataset. */
export const POINCARE_GAMEPLAY_CHAPTER = 'EP. 13.75 Poincaré Recurrence';

export type GameplaySpotKind = 'normal' | 'enemy' | 'ally' | 'port' | 'neutral-port';

export interface PoincareGameplaySpot {
  id: string;
  type: number;
  /** Position in the native 2048 px map texture. */
  x: number;
  y: number;
  kind: GameplaySpotKind;
  allyId?: string;
  label?: string;
  building?: string;
  /** A native Console / other object whose mission skill opens a script. */
  interactive?: boolean;
}

export interface PoincareGameplayEdge {
  source: string;
  target: string;
}

export interface PoincareGameplayLayer {
  resource: string;
  image: string;
  spots: PoincareGameplaySpot[];
  edges: PoincareGameplayEdge[];
}

export interface PoincareGameplayScript {
  id: string;
  label: string;
  en: string[];
  zh?: string[];
}

export interface PoincareGameplayPoint {
  spotId: string;
  layer: number;
  x: number;
  y: number;
  scripts: string[];
  /** Native table relationship that binds this script to the spot. */
  binding: string;
}

export interface PoincareGameplayMission {
  id: string;
  sub: number;
  name: string;
  type: string;
  layers: PoincareGameplayLayer[];
  scripts: PoincareGameplayScript[];
  points: PoincareGameplayPoint[];
  /** Point-like source scripts in this mission that native tables do not pin. */
  unbound: string[];
}

export interface PoincareGameplayDataset {
  source: string;
  chapter: string;
  campaign: string;
  objectives: Record<string, string>;
  missions: PoincareGameplayMission[];
}

export const poincareGameplay = rawData as unknown as PoincareGameplayDataset;

/** Stage ③, the first narrative gameplay map and entry point of the viewer. */
export const POINCARE_DEFAULT_GAMEPLAY_MISSION = '10801';

export function hasPoincareGameplayMap(chapterName: string | undefined): boolean {
  return chapterName === POINCARE_GAMEPLAY_CHAPTER;
}

export function poincareMission(id: string): PoincareGameplayMission | undefined {
  return poincareGameplay.missions.find((mission) => mission.id === id);
}

export function poincareInitialMission(id?: string): string {
  return id && poincareMission(id) ? id : POINCARE_DEFAULT_GAMEPLAY_MISSION;
}

export type ObservationKind = 'clue' | 'data' | 'note';

export function observationKind(scriptId: string): ObservationKind {
  if (/-EXT-/i.test(scriptId)) return 'note';
  if (/^-48-4-4-point/i.test(scriptId)) return 'data';
  return 'clue';
}

export function observationTitle(scriptId: string): { en: string; zh: string } {
  const titles: Record<string, { en: string; zh: string }> = {
    '-48-1-2-point1': { en: 'Bullet holes in the wall', zh: '墙上的弹孔' },
    '-48-1-2-point2': { en: 'Severed 512 / blood splatter', zh: '断成两截的HK512与血迹' },
    '-48-1-2-point3': { en: 'Bloodstain drawing', zh: '奇怪的血迹图画' },
    '-48-1-2-point4': { en: 'Smashed chandelier', zh: '砸碎的吊灯' },
    '-48-4-4-point1': { en: 'Data Interface · Message 1', zh: '数据接口 · 信息1' },
    '-48-4-4-point2': { en: 'Data Interface · Message 2', zh: '数据接口 · 信息2' },
    '-48-EXT-4-3-2': { en: 'Field note · Secret passage', zh: '战场提示 · 秘密通道' },
    '-48-EXT-5-2-2': { en: 'Field note · Weapons Rack', zh: '战场提示 · 武器架' },
    '-48-EXT-6-1': { en: 'Field note · Defense Gate', zh: '战场提示 · 防御门' },
  };
  return titles[scriptId] ?? { en: scriptId, zh: scriptId };
}

export const POINCARE_GAMEPLAY_KEY_PREFIX = 'gameplay:poincare:';
export const POINCARE_DETECTIVE_MISSION_IDS = ['10801', '10813'] as const;

export interface PoincareGameplayStageNode {
  key: string;
  missionId: string;
  /** Official chapter stage name, matching the surrounding story nodes. */
  label: string;
  /** Stage-chart node that precedes this gameplay stage. */
  afterStoryKey: string;
  /** Narrative node reached when the detective stage is completed. */
  continueKey: string;
}

/**
 * Only the three stages with native investigation interactions become reader
 * nodes. Each row is [preceding narrative node, stages in native order,
 * narrative node after the stage]. Delta precedes its EX variant; after EX
 * (or after stage ③) the reading flow returns to the next narrative node.
 */
const STAGE_GROUPS_AFTER: readonly (readonly [string, readonly string[]])[] = [
  ['-48-1-1.txt', ['10801']],
  ['-48-4-3.txt', ['10813']],
];

const NEXT_NARRATIVE_AFTER: Record<string, string> = {
  '-48-1-1.txt': '-48-1-3.txt',
  '-48-4-3.txt': '-48-4-5.txt',
};

/** Official names of the campaign stages represented by the detective maps. */
const STAGE_TITLES: Record<string, string> = {
  10801: 'Decreasing Entropy ③',
  10813: 'Falling Star Delta',
  10833: 'Falling Star Delta-EX',
};

/** Native stage map music from the installed audio template. */
const STAGE_BGMS: Record<string, string> = {
  10801: 'GF_21summer_avg_SecretAgent',
  10813: 'GF_21summer_battle_4',
  10833: 'GF_21summer_battle_4',
};

export function poincareDetectiveBgm(missionId: string): string | undefined {
  const bgm = STAGE_BGMS[missionId];
  return bgm ? `/audio/bgm/${bgm}.m4a` : undefined;
}

/** Every native stage-map BGM referenced by the Poincaré detective stages. */
export const POINCARE_STAGE_BGM_PATHS: readonly string[] = Array.from(new Set(
  Object.values(STAGE_BGMS).map((bgm) => `/audio/bgm/${bgm}.m4a`),
));

export function poincareGameplayStageKey(missionId: string): string {
  return `${POINCARE_GAMEPLAY_KEY_PREFIX}${missionId}`;
}

export function parsePoincareGameplayKey(key: string): string | undefined {
  if (!key.startsWith(POINCARE_GAMEPLAY_KEY_PREFIX)) return undefined;
  const id = key.slice(POINCARE_GAMEPLAY_KEY_PREFIX.length);
  return POINCARE_DETECTIVE_MISSION_IDS.some((missionId) => missionId === id) ? id : undefined;
}

/** Gameplay stages as real timeline/stage-selector node descriptors. */
export function poincareGameplayStageNodes(): PoincareGameplayStageNode[] {
  return STAGE_GROUPS_AFTER.flatMap(([afterStoryKey, ids]) => (
    ids.flatMap((missionId) => {
      const match = poincareMission(missionId);
      if (!match) return [];
      return [{
        key: poincareGameplayStageKey(missionId),
        missionId,
        label: STAGE_TITLES[missionId] ?? `${match.name.split('|')[0]} · Map`,
        afterStoryKey,
        continueKey: NEXT_NARRATIVE_AFTER[afterStoryKey],
      }];
    })
  ));
}

/** The detective stage entered after finishing this narrative node. */
export function nextPoincareDetectiveStage(
  storyKey: string,
): PoincareGameplayStageNode | undefined {
  return poincareGameplayStageNodes().find((stage) => stage.afterStoryKey === storyKey);
}

/** Continue into DETECTIVE delta-EX first, otherwise return to the story. */
export function poincareAfterDetective(
  missionId: string,
): { key: string; gameplay: boolean } | undefined {
  const stages = poincareGameplayStageNodes();
  const index = stages.findIndex((stage) => stage.missionId === missionId);
  if (index < 0) return undefined;
  const nextStage = stages[index + 1];
  if (nextStage && nextStage.afterStoryKey === stages[index].afterStoryKey) {
    return { key: nextStage.key, gameplay: true };
  }
  return { key: stages[index].continueKey, gameplay: false };
}
