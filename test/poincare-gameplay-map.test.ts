/* eslint-disable max-len */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  observationKind, observationTitle, poincareAfterDetective, poincareDetectiveBgm, poincareGameplay,
  poincareGameplayStageNodes, poincareMission,
  nextPoincareDetectiveStage, parsePoincareGameplayKey,
} from '../src/story/poincareGameplay';

function mission(id: string) {
  const found = poincareMission(id);
  if (!found) throw new Error(`missing mission ${id}`);
  return found;
}

function script(id: string, scriptId: string) {
  const found = mission(id).scripts.find((item) => item.id === scriptId);
  if (!found) throw new Error(`missing script ${scriptId} in ${id}`);
  return found;
}

describe('Poincare Recurrence detective gameplay nodes', () => {
  const hasLocalImages = fs.existsSync('public/images/background/black.png');
  it('ships the native map artwork, spots and dotted routes for every recovered map', () => {
    expect(poincareGameplay.chapter).toBe('EP. 13.75 Poincaré Recurrence');
    expect(poincareGameplay.missions).toHaveLength(43);
    poincareGameplay.missions.forEach((item) => {
      expect(item.layers.length, item.id).toBeGreaterThan(0);
      item.layers.forEach((layer) => {
        const image = path.join('public', layer.image.replace(/^\//, ''));
        if (hasLocalImages) expect(fs.existsSync(image), layer.image).toBe(true);
        const ids = new Set(layer.spots.map((spot) => spot.id));
        expect(ids.size, item.id).toBeGreaterThan(0);
        layer.spots.forEach((spot) => {
          expect(spot.x).toBeGreaterThanOrEqual(0);
          expect(spot.x).toBeLessThanOrEqual(2048);
          expect(spot.y).toBeGreaterThanOrEqual(0);
          expect(spot.y).toBeLessThanOrEqual(2048);
        });
        layer.edges.forEach((edge) => {
          expect(ids.has(edge.source), edge.source).toBe(true);
          expect(ids.has(edge.target), edge.target).toBe(true);
        });
      });
    });
    expect(Object.keys(poincareGameplay.objectives)).toEqual(['10801', '10813', '10833']);
    Object.values(poincareGameplay.objectives).forEach((text) => {
      expect(text).toContain('Click each marker');
    });
    expect(poincareGameplay.objectives['10801']).not.toMatch(/chandelier/i);
    expect(poincareDetectiveBgm('10801')).toBe('/audio/bgm/GF_21summer_avg_SecretAgent.m4a');
    expect(poincareDetectiveBgm('10813')).toBe('/audio/bgm/GF_21summer_battle_4.m4a');
  });

  it('projects stage ③ OPS71_Y with four clickable observations covering their nodes', () => {
    const stage = mission('10801');
    expect(stage.name).toBe('③');
    expect(stage.layers[0]).toMatchObject({
      resource: 'OPS71_Y', image: '/images/gameplay/poincare/ops71_y.webp',
    });
    expect(stage.layers[0].spots).toHaveLength(27);
    expect(stage.layers[0].edges).toHaveLength(31);
    expect(stage.unbound).toEqual([]);
    const spots = new Map(stage.layers[0].spots.map((spot) => [spot.id, spot]));
    expect(spots.get('64318')).toMatchObject({
      x: 1024, y: 1267.2, kind: 'ally', label: 'Agent J',
    });
    expect(spots.get('64322')).toMatchObject({ kind: 'enemy', label: '6480101' });
    expect(stage.points.map((point) => [point.spotId, point.scripts[0], point.binding])).toEqual([
      ['64306', '-48-1-2-point1', 'detective layout (observation script + native adjacent spot)'],
      ['64305', '-48-1-2-point2', 'detective layout (observation script + native adjacent spot)'],
      ['64307', '-48-1-2-point3', 'story_util.point'],
      ['64302', '-48-1-2-point4', 'story_util.point'],
    ]);
    stage.points.forEach((point) => {
      const spot = spots.get(point.spotId)!;
      expect(spot).toMatchObject({
        x: point.x, y: point.y, kind: 'normal', interactive: true,
      });
      expect(observationKind(point.scripts[0])).toBe('clue');
    });
    expect(script('10801', '-48-1-2-point1').en.join(' ')).toContain('bullet holes');
    expect(script('10801', '-48-1-2-point2').en.join(' ')).toContain('blood splatter');
    expect(script('10801', '-48-1-2-point3').en.join(' ')).toContain('strange bloodstain');
    expect(script('10801', '-48-1-2-point4').en.join(' ')).toContain('chandelier');
    expect(observationTitle('-48-1-2-point4').zh).toBe('砸碎的吊灯');
  });

  it('binds delta and delta-EX Data Interface consoles to their two messages', () => {
    const binding = 'building.active_mission_skill -> special_spot_config[avg]';
    expect(mission('10813').points).toMatchObject([
      {
        spotId: '74020', layer: 0, scripts: ['-48-4-4-point1'], binding,
      },
      {
        spotId: '74021', layer: 0, scripts: ['-48-4-4-point2'], binding,
      },
    ]);
    expect(mission('10833').points).toMatchObject([
      {
        spotId: '74047', layer: 0, scripts: ['-48-4-4-point1'], binding,
      },
      {
        spotId: '74049', layer: 0, scripts: ['-48-4-4-point2'], binding,
      },
    ]);
    [mission('10813'), mission('10833')].forEach((stage) => {
      expect(stage.layers[0].resource).toBe('OPS72_Y');
      expect(stage.unbound).toEqual([]);
      expect(stage.points.map((point) => point.scripts[0])).toEqual(['-48-4-4-point1', '-48-4-4-point2']);
      stage.points.forEach((point) => {
        const spot = stage.layers[point.layer].spots.find((item) => item.id === point.spotId);
        expect(spot).toMatchObject({
          x: point.x, y: point.y, building: 'Data Interface', interactive: true,
        });
        expect(observationKind(point.scripts[0])).toBe('data');
        expect(script(stage.id, point.scripts[0]).zh?.length).toBeGreaterThan(0);
      });
      expect(script(stage.id, '-48-4-4-point1').en.join(' ')).toContain('layout and atmosphere');
      expect(script(stage.id, '-48-4-4-point2').en.join(' ')).toContain('Destroy all the equipment');
    });
  });

  it('publishes only the two distinct detective stages as real reader nodes in flow order', () => {
    const stages = poincareGameplayStageNodes();
    expect(stages.map((stage) => [stage.key, stage.label, stage.afterStoryKey, stage.continueKey])).toEqual([
      ['gameplay:poincare:10801', 'Decreasing Entropy ③', '-48-1-1.txt', '-48-1-3.txt'],
      ['gameplay:poincare:10813', 'Falling Star Delta', '-48-4-3.txt', '-48-4-5.txt'],
    ]);
    expect(parsePoincareGameplayKey('gameplay:poincare:10833')).toBeUndefined();
    expect(nextPoincareDetectiveStage('-48-1-1.txt')?.missionId).toBe('10801');
    expect(nextPoincareDetectiveStage('-48-4-3.txt')?.missionId).toBe('10813');
    expect(nextPoincareDetectiveStage('-48-4-5.txt')).toBeUndefined();
    expect(poincareAfterDetective('10801')).toEqual({ key: '-48-1-3.txt', gameplay: false });
    expect(poincareAfterDetective('10813')).toEqual({ key: '-48-4-5.txt', gameplay: false });
    expect(parsePoincareGameplayKey('gameplay:poincare:10813')).toBe('10813');
    expect(parsePoincareGameplayKey('gameplay:poincare:10802')).toBeUndefined();
    expect(parsePoincareGameplayKey('10801')).toBeUndefined();
    const catalog = JSON.parse(fs.readFileSync('src/assets/chapters.json', 'utf8')) as {
      main: { name: string; stories: { files: string[] }[] }[];
    };
    const keys = catalog.main.find((item) => item.name === poincareGameplay.chapter)!
      .stories.flatMap((story) => story.files);
    stages.forEach((stage) => {
      expect(keys.includes(stage.afterStoryKey), stage.key).toBe(true);
      expect(keys.includes(stage.continueKey), stage.key).toBe(true);
    });
  });

  it('wires automatic entry, investigation markers and continue-to-story in the reader', () => {
    const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
    const component = read('src/components/simulator/PoincareGameplayMap.vue');
    const teller = read('src/components/viewer/StoryTeller.vue');
    const simulator = read('src/components/simulator/StorySimulator.vue');
    const chart = read('src/components/simulator/StoryChart.vue');
    const node = read('src/components/simulator/StoryNode.vue');
    expect(component).toContain('@click.stop="openPin(pin)"');
    expect(component).toContain('@keydown.enter.prevent.stop="openPin(pin)"');
    expect(component).toContain(':href="layer.image"');
    expect(component).not.toContain('gp-edges');
    expect(component).not.toContain('gp-nodes');
    expect(component).not.toContain('gp-agent');
    expect(component).not.toContain('moveAgent');
    expect(component).not.toContain('agentNeighbors');
    expect(component).not.toContain('pic_NPC-Keven');
    expect(component).toContain("import StoryTeller from '../viewer/StoryTeller.vue';");
    expect(component).toContain('import { compileMarkdown }');
    expect(component).toContain('<StoryTeller');
    expect(component).toContain(':chunk="nativeChunk"');
    expect(component).toContain(':track-progress="false"');
    expect(component).toContain('function onNativeStoryEnd()');
    expect(component).not.toContain('advance()');
    expect(component).toContain('const showBriefing = ref(true)');
    expect(component).toContain('showBriefing.value = false');
    expect(component).not.toContain('v-if="activePin || showBriefing"');
    expect(component).toContain(':class="{ \'gp-reader-idle\': readerIdle }"');
    expect(component).toContain(':timeline="readerTimeline"');
    expect(component).toContain('@timeline-select="onTimelineSelect"');
    expect(component).toContain(':instant-node-changes="true"');
    expect(component).toContain(':preserve-history="true"');
    expect(component).toContain(':continuous-bgm="true"');
    expect(component).toContain(':fallback-bgm="stageBgm"');
    expect(component).toContain("if (!activePin.value) return 'Investigation';");
    expect(component).not.toContain('Detective mode');
    expect(component).toContain('@mousedown.prevent');
    expect(component).toContain('menu-button');
    expect(component).toContain('@menu="onMenu"');
    expect(component).not.toContain('Investigation complete');
    expect(component).toContain("if (allInvestigated.value) emit('continue', currentMissionId.value);");
    expect(component).not.toContain('nativeReader.value?.restartStory()');
    expect(component).toContain("investigated.value.includes('64302')");
    expect(component).toContain('isMansionDetective.value');
    expect(component).not.toContain('gp-dialogue');
    expect(component).not.toContain('gp-hud');
    expect(component).not.toContain('gp-progress"');
    expect(component).not.toContain('gp-hint');
    expect(component).not.toContain('gp-continue');
    expect(component).not.toContain('gp-observation');
    expect(component).not.toContain('no map binding');
    expect(teller).toContain('parsePoincareGameplayKey(key)');
    expect(teller).toContain('instantNodeChanges?: boolean');
    expect(teller).toContain('&& !props.instantNodeChanges');
    expect(teller).toContain("kind?: 'pv' | 'song' | 'credits' | 'hub' | 'gameplay'");
    expect(teller).not.toContain('open-gameplay-map');
    expect(teller).not.toContain('hasGameplayMap');
    expect(simulator).toContain('const detectiveNext = nextPoincareDetectiveStage(current.key);');
    expect(simulator).toContain('function continueDetectiveStage(missionId: string)');
    expect(simulator).toContain('<poincare-gameplay-map :mission-id="gameplayMapMission"');
    expect(simulator).toContain(':timeline="chapterTimeline"');
    expect(simulator).toContain('@continue="continueDetectiveStage"');
    expect(simulator).toContain('@timeline-select="selectGameplayTimeline"');
    expect(simulator).toContain('class="gameplay-fade-cover"');
    expect(simulator).toContain('function transitionGameplay(action: () => void, waitForStory = false)');
    expect(simulator).toContain('class="poincare-gameplay-screen"');
    expect(simulator).not.toContain('gameplay-map-modal');
    expect(chart).toContain('function withPoincareGameplayStages(input: StageChartGraph)');
    expect(chart).toContain("media: 'gameplay'");
    expect(node).toContain('MapFilled');
    expect(node).toContain("data.media === 'gameplay'");
  });
});
