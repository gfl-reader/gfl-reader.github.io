<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';
import { settings } from '../../story/settings';
import StoryTeller from '../viewer/StoryTeller.vue';
import { compileMarkdown } from '../../story/compiler';
import {
  observationKind, observationTitle, poincareGameplay, poincareInitialMission,
  poincareMission, type PoincareGameplayPoint, type PoincareGameplaySpot,
} from '../../story/poincareGameplay';

const props = defineProps<{
  /** Detective mission entered from the reading flow. */
  missionId?: string;
}>();
// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{ (event: 'continue', missionId: string): void;
}>();

const currentMissionId = ref(poincareInitialMission(props.missionId));
const investigated = ref<string[]>([]);
const activeSpotId = ref<string | null>(null);
const agentSpotId = ref('64318');
const showBriefing = ref(true);

const mission = computed(() => poincareMission(currentMissionId.value)!);
const layer = computed(() => mission.value.layers[0]);
const missionName = computed(() => mission.value.name.split('|')[0]);
const objective = computed(() => poincareGameplay.objectives[currentMissionId.value] ?? '');
const pins = computed(() => mission.value.points.filter((point) => point.layer === 0));
const pinSpotIds = computed(() => new Set(pins.value.map((point) => point.spotId)));
const visibleSpots = computed(() => (
  layer.value.spots.filter((spot) => !pinSpotIds.value.has(spot.id))
));
const activePin = computed(() => pins.value.find((pin) => pin.spotId === activeSpotId.value));
const activeScript = computed(() => mission.value.scripts
  .find((script) => script.id === activePin.value?.scripts[0]));
const activeTitle = computed(() => {
  if (!activeScript.value) return '';
  const title = observationTitle(activeScript.value.id);
  return settings.language === 'zh' ? title.zh : title.en;
});
const activeLines = computed(() => {
  const script = activeScript.value;
  if (!script) return [];
  return settings.language === 'zh' && script.zh?.length ? script.zh : script.en;
});
const isMansionDetective = computed(() => currentMissionId.value === '10801');
/** The chandelier room is the story goal; the other three clues are optional. */
const allInvestigated = computed(() => (
  isMansionDetective.value
    ? investigated.value.includes('64302')
    : pins.value.length > 0 && pins.value.every((pin) => investigated.value.includes(pin.spotId))
));
const agentSpot = computed(() => layer.value.spots.find((spot) => spot.id === agentSpotId.value));
const agentNeighbors = computed(() => {
  if (!isMansionDetective.value) return new Set<string>();
  const ids = new Set<string>();
  const walkable = new Map(layer.value.spots.map((spot) => [spot.id, spot]));
  const canEnter = (id: string) => walkable.get(id)?.kind === 'normal';
  layer.value.edges.forEach((edge) => {
    if (edge.source === agentSpotId.value && canEnter(edge.target)) ids.add(edge.target);
    if (edge.target === agentSpotId.value && canEnter(edge.source)) ids.add(edge.source);
  });
  return ids;
});
const speaker = computed(() => {
  if (!activePin.value) return 'Detective mode';
  return observationKind(activePin.value.scripts[0]) === 'data'
    ? 'Data Interface' : 'Investigation';
});
const dialogueSpeaker = computed(() => {
  if (allInvestigated.value) return 'Detective';
  if (activePin.value) return `${speaker.value} · ${activeTitle.value}`;
  return `${missionName.value} · Detective mode`;
});
const escapeHtml = (text: string) => text
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nativeChunk = ref('');
const nativeReader = ref<InstanceType<typeof StoryTeller> | null>(null);
let nativeFinished = false;
let compileGeneration = 0;

// Everything the player reads in a gameplay stage is rendered by the normal
// StoryTeller reader (same dialog, typing, log, Auto/Hide/Full controls).
watch([dialogueSpeaker, activePin, allInvestigated, () => settings.language], async () => {
  compileGeneration += 1;
  const generation = compileGeneration;
  nativeFinished = false;
  let lines = [objective.value];
  if (allInvestigated.value) lines = ['Investigation complete. Continue to the next story node.'];
  else if (activePin.value) lines = activeLines.value;
  const md = lines.map((line) => (
    `:sprites[/0/] :remote[] :narrator[${escapeHtml(dialogueSpeaker.value.split(' · ')[0])}] :color[#fff] <p>${escapeHtml(line)}</p>`
  )).join('\n\n');
  const compiled = await compileMarkdown(md);
  if (generation === compileGeneration) nativeChunk.value = compiled;
}, { immediate: true, deep: true });

function onNativeStoryEnd(): void {
  if (nativeFinished) return;
  nativeFinished = true;
  if (allInvestigated.value) {
    emit('continue', currentMissionId.value);
    return;
  }
  if (activePin.value) {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    recordObservation();
    return;
  }
  // The opening objective is also native dialogue. Once dismissed, unmount
  // the reader so the box disappears and the next map point is unobstructed.
  showBriefing.value = false;
}

function recordObservation(): void {
  const pin = activePin.value;
  if (!pin) return;
  if (!investigated.value.includes(pin.spotId)) {
    investigated.value = [...investigated.value, pin.spotId];
  }
  activeSpotId.value = null;
}

watch(() => props.missionId, (id) => {
  currentMissionId.value = poincareInitialMission(id);
  investigated.value = [];
  activeSpotId.value = null;
  agentSpotId.value = '64318';
  showBriefing.value = true;
});

/** Frame the native map on its spots while keeping every node visible. */
const viewBox = computed(() => {
  const { spots } = layer.value;
  const xs = spots.map((spot) => spot.x);
  const ys = spots.map((spot) => spot.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.max(70, Math.min(135, Math.max(maxX - minX, maxY - minY) * 0.11));
  let width = Math.max(maxX - minX + pad * 2, ((maxY - minY + pad * 2) * 16) / 9);
  width = Math.min(width, 2048);
  const height = Math.min(2048, (width * 9) / 16);
  if (width < 2048) width = (height * 16) / 9;
  let left = (minX + maxX) / 2 - width / 2;
  let top = (minY + maxY) / 2 - height / 2;
  left = Math.max(0, Math.min(2048 - width, left));
  top = Math.max(0, Math.min(2048 - height, top));
  return `${left.toFixed(2)} ${top.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}`;
});

function spotDescription(spot: PoincareGameplaySpot): string {
  if (spot.kind === 'enemy') return `Enemy ${spot.label ?? ''}${spot.building ? ` · ${spot.building}` : ''} (spot ${spot.id})`;
  if (spot.kind === 'ally') return `Friendly ${spot.label ?? 'unit'} (spot ${spot.id})`;
  if (spot.kind === 'port' || spot.kind === 'neutral-port') return `Heliport (spot ${spot.id})`;
  return `Map node ${spot.id}`;
}

function pinLabel(pin: PoincareGameplayPoint): string {
  const title = observationTitle(pin.scripts[0]);
  const text = settings.language === 'zh' ? title.zh : title.en;
  const done = investigated.value.includes(pin.spotId) ? ', investigated' : '';
  return `Investigate spot ${pin.spotId}: ${text}${done}`;
}

function inspectPin(pin: PoincareGameplayPoint): void {
  if (allInvestigated.value) return;
  activeSpotId.value = pin.spotId;
}

function moveAgent(spotId: string): void {
  if (!isMansionDetective.value || activePin.value || allInvestigated.value) return;
  if (!agentNeighbors.value.has(spotId)) return;
  agentSpotId.value = spotId;
  const pin = pins.value.find((item) => item.spotId === spotId);
  if (pin && !investigated.value.includes(spotId)) inspectPin(pin);
}

function openPin(pin: PoincareGameplayPoint): void {
  if (isMansionDetective.value) {
    moveAgent(pin.spotId);
    return;
  }
  inspectPin(pin);
}

let endPoll: number | undefined;
onMounted(() => {
  endPoll = window.setInterval(() => {
    if (document.querySelector('.poincare-gameplay .viewer-overlay .end-card')) onNativeStoryEnd();
  }, 80);
});
onUnmounted(() => {
  if (endPoll !== undefined) window.clearInterval(endPoll);
  compileGeneration += 1;
});
</script>

<template>
  <div class="poincare-gameplay">
    <div class="gp-viewport">
      <svg class="gp-map" :viewBox="viewBox" preserveAspectRatio="xMidYMid slice"
        role="img" :aria-label="`${missionName} native gameplay map`">
        <image :href="layer.image" x="0" y="0" width="2048" height="2048"
          preserveAspectRatio="none" />
        <g class="gp-edges">
          <line v-for="edge in layer.edges" :key="`${edge.source}-${edge.target}`"
            :x1="layer.spots.find((spot) => spot.id === edge.source)?.x"
            :y1="layer.spots.find((spot) => spot.id === edge.source)?.y"
            :x2="layer.spots.find((spot) => spot.id === edge.target)?.x"
            :y2="layer.spots.find((spot) => spot.id === edge.target)?.y" />
        </g>
        <g class="gp-nodes">
          <g v-for="spot in visibleSpots" :key="spot.id"
            class="gp-node"
            :class="[`gp-node--${spot.kind}`, { reachable: agentNeighbors.has(spot.id) }]"
            @click.stop="moveAgent(spot.id)">
            <title>{{ spotDescription(spot) }}</title>
            <circle class="gp-node-outer" :cx="spot.x" :cy="spot.y" r="21" />
            <circle class="gp-node-inner" :cx="spot.x" :cy="spot.y"
              :r="spot.kind === 'port' || spot.kind === 'neutral-port' ? 16.5 : 17.5" />
            <g v-if="spot.kind === 'ally' || spot.kind === 'port'" class="gp-port-mark">
              <path :d="`M ${spot.x} ${spot.y - 10} L ${spot.x + 10} ${spot.y}
                L ${spot.x} ${spot.y + 10} L ${spot.x - 10} ${spot.y} Z`" />
              <circle :cx="spot.x" :cy="spot.y" r="3.2" />
            </g>
          </g>
        </g>
        <g class="gp-marks">
          <g v-for="pin in pins" :key="pin.spotId" class="gp-mark"
            :class="[
              `gp-mark--${observationKind(pin.scripts[0])}`,
              {
                active: activeSpotId === pin.spotId,
                done: investigated.includes(pin.spotId),
              },
            ]"
            role="button" tabindex="0" :aria-label="pinLabel(pin)"
            @click.stop="openPin(pin)"
            @keydown.enter.prevent.stop="openPin(pin)"
            @keydown.space.prevent.stop="openPin(pin)">
            <title>{{ pinLabel(pin) }}</title>
            <circle class="gp-mark-hit" :cx="pin.x" :cy="pin.y" r="43" />
            <circle class="gp-mark-ring" :cx="pin.x" :cy="pin.y" r="30" />
            <circle class="gp-mark-disc" :cx="pin.x" :cy="pin.y" r="24" />
            <g :transform="`translate(${pin.x}, ${pin.y})`">
              <path v-if="investigated.includes(pin.spotId)" d="M -10 0 L -3 7 L 11 -8"
                fill="none" stroke="#10201c" stroke-width="4.5"
                stroke-linecap="round" stroke-linejoin="round" />
              <template v-else>
                <circle cx="-2.5" cy="-2.5" r="7" fill="none" stroke="#17130c" stroke-width="3.3" />
                <line x1="3" y1="3" x2="11" y2="11" stroke="#17130c"
                  stroke-width="3.8" stroke-linecap="round" />
              </template>
            </g>
          </g>
        </g>
        <g v-if="isMansionDetective && agentSpot" class="gp-agent" aria-label="Agent J">
          <title>Agent J at spot {{ agentSpot.id }}</title>
          <ellipse :cx="agentSpot.x" :cy="agentSpot.y + 19" rx="24" ry="7" fill="#00000088" />
          <image :href="'/images/npc-keven/pic_NPC-Keven_0.png'"
            :x="agentSpot.x - 100" :y="agentSpot.y - 180" width="200" height="240"
            preserveAspectRatio="xMidYMid meet" />
        </g>
      </svg>

      <StoryTeller
        v-if="activePin || allInvestigated || showBriefing"
        ref="nativeReader"
        class="gp-native-reader"
        :story-key="`gameplay:${mission.id}`"
        :chunk="nativeChunk"
        :loading="!nativeChunk"
        :track-progress="false"
        :resizable="false"
      />
    </div>
  </div>
</template>

<style scoped>
.poincare-gameplay {
  --gp-gold: #fdb300;
  box-sizing: border-box;
  width: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  color: #ecebe6;
}
.gp-viewport {
  position: relative;
  width: min(100%, 1480px);
  aspect-ratio: 16 / 9;
  max-height: calc(100vh - 24px);
  overflow: hidden;
  border: 1px solid #ffffff1f;
  background: #08090b;
  box-shadow: 0 14px 50px #000c;
}
.gp-map {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
}
.gp-edges {
  pointer-events: none;
}
.gp-edges line {
  stroke: #fffdf5;
  stroke-width: 3.4px;
  stroke-dasharray: 3 7.5;
  stroke-linecap: round;
  opacity: .92;
  vector-effect: non-scaling-stroke;
}
.gp-node {
  pointer-events: none;
}
.gp-node.reachable {
  pointer-events: auto;
  cursor: pointer;
}
.gp-node.reachable .gp-node-inner {
  stroke: #ffc552;
  stroke-width: 2;
}
.gp-agent {
  pointer-events: none;
  filter: drop-shadow(0 2px 3px #000c);
}
.gp-node-outer {
  fill: #17191d;
  stroke: #0a0b0e;
  stroke-width: 1.5;
}
.gp-node-inner {
  fill: #f7f4e9;
  stroke: #d8d3c3;
  stroke-width: 1.2;
}
.gp-node--enemy .gp-node-inner {
  fill: #ca433c;
  stroke: #f29286;
}
.gp-node--enemy .gp-node-outer {
  fill: #401617;
  stroke: #1a0a0a;
}
.gp-node--ally .gp-node-inner {
  fill: #3b90d2;
  stroke: #bde4ff;
}
.gp-node--ally .gp-node-outer {
  fill: #11314b;
  stroke: #071725;
}
.gp-node--neutral-port .gp-node-inner {
  fill: #6f747b;
  stroke: #bcc2c9;
}
.gp-node--neutral-port .gp-node-outer {
  fill: #272b31;
}
.gp-port-mark path {
  fill: none;
  stroke: #eaf6ff;
  stroke-width: 2.4;
  stroke-linejoin: round;
}
.gp-port-mark circle {
  fill: #eaf6ff;
}
.gp-mark {
  cursor: pointer;
  outline: none;
}
.gp-mark-hit {
  fill: transparent;
}
.gp-mark-disc {
  fill: #ffc552;
  stroke: #1b1407;
  stroke-width: 2.8;
  filter: drop-shadow(0 2px 3px #000a);
  transition: transform .12s ease, filter .12s ease;
  transform-origin: center;
  transform-box: fill-box;
}
.gp-mark--data .gp-mark-disc {
  fill: #67d4e8;
}
.gp-mark.done .gp-mark-disc {
  fill: #63e2b7;
}
.gp-mark-ring {
  fill: none;
  stroke: #ffe7a3;
  stroke-width: 1.8;
  opacity: .25;
  animation: gp-pulse 2.4s ease-in-out infinite;
}
.gp-mark--data .gp-mark-ring {
  stroke: #c4f6ff;
}
.gp-mark:hover .gp-mark-disc,
.gp-mark:focus-visible .gp-mark-disc,
.gp-mark.active .gp-mark-disc {
  filter: drop-shadow(0 0 9px #ffc552);
  transform: scale(1.08);
}
.gp-mark:hover .gp-mark-ring,
.gp-mark:focus-visible .gp-mark-ring,
.gp-mark.active .gp-mark-ring {
  opacity: .95;
  stroke-width: 2.4;
}
.gp-mark.done {
  cursor: default;
}
.gp-mark.done .gp-mark-ring {
  animation: none;
  opacity: .35;
  stroke: #8af2ce;
}
.gp-mark.done .gp-mark-disc {
  filter: drop-shadow(0 0 5px #63e2b799);
}
@keyframes gp-pulse {
  0%, 100% { opacity: .22; }
  50% { opacity: .7; }
}
@media (prefers-reduced-motion: reduce) {
  .gp-mark-ring { animation: none; }
}
.gp-native-reader {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
.gp-native-reader :deep(.background-image),
.gp-native-reader :deep(.chapter-end-card) {
  display: none;
}
.gp-native-reader :deep(.dialog),
.gp-native-reader :deep(.button-slot) {
  pointer-events: auto;
}
@media (max-width: 760px) {
  .poincare-gameplay { padding: 4px; }
}
</style>

<style>
.poincare-gameplay .viewer-overlay:has(.end-card) {
  display: none !important;
}
</style>
