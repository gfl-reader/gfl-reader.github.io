<script setup lang="ts">
import {
  computed, reactive, ref, watch,
} from 'vue';
import { ContentCopyFilled, DeleteFilled, DownloadFilled } from '@vicons/material';

import type { Chapter, ChapterType } from '../../types/assets';
import { CHAPTER_TYPE_ORDER, navigation } from '../../story/navigation';
import {
  backgroundDefaultCrop, coverForChapter, defaultDollPlacement, dollFaceAnchorX,
  hasPromotionalCover,
  modDollForChapter, promotionalCoverForChapter,
  savedCoverChoices, savedCoverCrops,
  type CoverCrop, type ModDoll,
} from '../../story/covers';
import {
  chapterCardKicker, chapterCardTitle, chapterDisplayName, isNightStageChapter,
} from '../../story/display';
import CHAPTER_TYPE_LABELS from '../simulator/chapterLabels';

interface Candidate {
  url: string;
  count: number;
  cg: boolean;
  promo?: boolean;
}

const candidateModules = import.meta.glob(
  '../../data/chapter-cover-candidates.json',
  { eager: true },
);
function readCandidates(): Record<string, Candidate[]> {
  const first = Object.values(candidateModules)[0] as
    | Record<string, Candidate[]>
    | undefined;
  if (!first) {
    return {};
  }
  const wrapped = (first as { default?: unknown }).default;
  if (wrapped && typeof wrapped === 'object') {
    return wrapped as Record<string, Candidate[]>;
  }
  return first;
}
const candidates = readCandidates();

interface Draft {
  choices: Record<string, string>;
  crops: Record<string, CoverCrop>;
}
const DRAFT_KEY = 'cover-audit-draft';
function readDraft(): Partial<Draft> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') as Partial<Draft>;
  } catch {
    return {};
  }
}
const draft = readDraft();
const choices = reactive<Record<string, string>>({
  ...savedCoverChoices,
  ...draft.choices,
});
const crops = reactive<Record<string, CoverCrop>>({
  ...savedCoverCrops,
  ...draft.crops,
});

watch([choices, crops], () => {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ choices, crops }));
  } catch {
    // Draft is a convenience; ignore quota errors.
  }
}, { deep: true });

const filter = ref('');
const onlyMissing = ref(false);
const copied = ref(false);
const remoteBase = ref(localStorage.getItem('cover-audit-remote-base') ?? '');
watch(remoteBase, (value) => {
  try {
    localStorage.setItem('cover-audit-remote-base', value);
  } catch {
    // Convenience only.
  }
});

/**
 * Candidate paths are local ("/images/..."). During development the assets may
 * live on a deployed site instead; the base is only used for display, the
 * exported choice stays a local path.
 */
function displayUrl(url?: string): string | undefined {
  if (!url) {
    return undefined;
  }
  if (/^(https?:|blob:|data:)/i.test(url)) {
    return url;
  }
  const base = remoteBase.value.trim().replace(/\/+$/, '');
  return base === '' ? url : `${base}${url}`;
}

const allChapters = computed(() => CHAPTER_TYPE_ORDER.flatMap(
  (type) => (navigation.chapters[type] ?? []).map((chapter) => ({ type, chapter })),
));

const rows = computed(() => allChapters.value.filter(({ chapter }) => {
  if (onlyMissing.value && hasPromotionalCover(chapter)) {
    return false;
  }
  if ((candidates[chapter.name]?.length ?? 0) === 0
    && coverForChapter(chapter) === undefined) {
    return false;
  }
  const search = filter.value.trim().toLowerCase();
  return search === '' || chapter.name.toLowerCase().includes(search);
}));

const chapterByName = new Map(
  Object.values(navigation.chapters).flat().map((chapter) => [chapter.name, chapter]),
);

function effectiveCover(chapter: Chapter): string | undefined {
  return choices[chapter.name] ?? coverForChapter(chapter);
}

function candidateList(chapter: Chapter): Candidate[] {
  const promo = promotionalCoverForChapter(chapter);
  const list = [...(candidates[chapter.name] ?? [])];
  if (promo) {
    list.unshift({
      url: promo, count: 0, cg: false, promo: true,
    });
  }
  const current = effectiveCover(chapter);
  if (current && !list.some((candidate) => candidate.url === current)) {
    return [{ url: current, count: 0, cg: false }, ...list];
  }
  return list;
}

function getCrop(name: string): CoverCrop {
  if (crops[name]) {
    return crops[name];
  }
  const chapter = chapterByName.get(name);
  const defaults = backgroundDefaultCrop(chapter ? effectiveCover(chapter) : undefined);
  return { x: defaults.x ?? 50, y: defaults.y ?? 50, zoom: defaults.zoom ?? 1 };
}

function setCrop(name: string, field: keyof CoverCrop, value: number | string | boolean) {
  crops[name] = { ...getCrop(name), [field]: value };
}

function onRange(name: string, field: keyof CoverCrop, event: Event) {
  setCrop(name, field, Number((event.target as HTMLInputElement).value));
}

function previewStyle(chapter: Chapter) {
  const crop = getCrop(chapter.name);
  return {
    objectPosition: `${crop.x}% ${crop.y}%`,
    transform: `scale(${crop.zoom})`,
    transformOrigin: `${crop.x}% ${crop.y}%`,
  };
}

function dollFor(chapter: Chapter): ModDoll | undefined {
  return modDollForChapter(chapter);
}

function dollPlacement(chapter: Chapter) {
  const doll = dollFor(chapter)!;
  const crop = getCrop(chapter.name);
  const fallback = defaultDollPlacement(doll);
  return {
    url: crop.dollUrl ?? doll.sprites[0].url,
    x: crop.dollX ?? fallback.x,
    y: crop.dollY ?? fallback.y,
    scale: crop.dollScale ?? fallback.scale,
  };
}

function dollSrc(chapter: Chapter): string | undefined {
  const doll = dollFor(chapter);
  if (!doll || doll.sprites.length === 0 || getCrop(chapter.name).dollHidden) {
    return undefined;
  }
  return dollPlacement(chapter).url;
}

function dollStyle(chapter: Chapter) {
  const doll = dollFor(chapter);
  const placement = dollPlacement(chapter);
  const offsetX = dollFaceAnchorX(doll, placement.url, placement.y, placement.scale);
  return {
    left: `${placement.x}%`,
    top: `${placement.y}%`,
    height: `${placement.scale}%`,
    transform: `translateX(-${Math.round(offsetX * 1000) / 10}%)`,
  };
}

function resetDoll(chapter: Chapter) {
  const doll = dollFor(chapter);
  if (!doll) {
    return;
  }
  const placement = defaultDollPlacement(doll);
  crops[chapter.name] = {
    ...getCrop(chapter.name),
    dollX: placement.x,
  };
}

function toggleDoll(chapter: Chapter, event: Event) {
  setCrop(chapter.name, 'dollHidden', !(event.target as HTMLInputElement).checked);
}

function startDollDrag(event: PointerEvent, chapter: Chapter) {
  if (!dollFor(chapter)) {
    return;
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const placement = dollPlacement(chapter);
  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const move = (ev: PointerEvent) => {
    // Move relative to the grab point, keeping the doll under the pointer
    // instead of snapping its top-left corner to the pointer coordinates.
    const dx = ((ev.clientX - startClientX) / rect.width) * 100;
    const dy = ((ev.clientY - startClientY) / rect.height) * 100;
    const x = Math.min(130, Math.max(-30, placement.x + dx));
    const y = Math.min(100, Math.max(-900, placement.y + dy));
    const current = getCrop(chapter.name);
    crops[chapter.name] = {
      ...current,
      dollX: Math.round(x * 10) / 10,
      dollY: Math.round(y * 10) / 10,
    };
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  event.preventDefault();
}

function selectCandidate(chapter: Chapter, url: string) {
  choices[chapter.name] = url;
}

function resetChapter(name: string) {
  delete choices[name];
  delete crops[name];
}

function resetAll() {
  Object.keys(choices).forEach((key) => delete choices[key]);
  Object.keys(crops).forEach((key) => delete crops[key]);
}

function chapterTypeLabel(type: ChapterType) {
  return CHAPTER_TYPE_LABELS[type];
}

const exportJson = computed(() => JSON.stringify({
  choices,
  crops,
}, null, 2));

async function copy() {
  try {
    await navigator.clipboard.writeText(exportJson.value);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 1500);
  } catch {
    // Clipboard may be unavailable without HTTPS.
  }
}

function download() {
  const blob = new Blob([exportJson.value], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cover-audit.json';
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <div class="audit">
    <header class="audit-toolbar">
      <div class="audit-title">
        <h1>Cover audit</h1>
        <p>{{ rows.length }} chapters</p>
      </div>
      <input v-model="filter" class="audit-search" placeholder="Filter chapters" />
      <input v-model="remoteBase" class="audit-search"
        placeholder="Remote asset base (optional)" />
      <label class="audit-check">
        <input v-model="onlyMissing" type="checkbox" />
        Without promotional cover
      </label>
      <button class="audit-button" @click="copy">
        <content-copy-filled />
        {{ copied ? 'Copied' : 'Copy JSON' }}
      </button>
      <button class="audit-button" @click="download">
        <download-filled />
        Download JSON
      </button>
      <button class="audit-button danger" @click="resetAll">
        <delete-filled />
        Reset all
      </button>
    </header>

    <main class="audit-list">
      <section v-for="row in rows" :key="row.chapter.name" class="audit-chapter">
        <header class="audit-chapter-head">
          <div>
            <span class="audit-kicker">
              {{ chapterCardKicker(row.chapter, row.type) || chapterTypeLabel(row.type) }}
            </span>
            <h2>{{ chapterCardTitle(row.chapter, row.type) }}</h2>
            <p>
          {{ chapterDisplayName(row.chapter.name) }}
              &middot; {{ candidates[row.chapter.name]?.length ?? 0 }} candidates
            </p>
          </div>
          <button class="audit-button small" @click="resetChapter(row.chapter.name)">
            Reset
          </button>
        </header>

        <div class="audit-preview-wrap">
          <div class="audit-preview"
            :class="{ 'night-stage': isNightStageChapter(row.chapter) }"
            @pointerdown="startDollDrag($event, row.chapter)">
            <img v-if="effectiveCover(row.chapter)"
              class="audit-preview-cover"
              :src="displayUrl(effectiveCover(row.chapter))"
              :style="previewStyle(row.chapter)" />
            <div class="audit-preview-shade"></div>
            <img v-if="dollSrc(row.chapter)" class="audit-doll" alt=""
              :src="displayUrl(dollSrc(row.chapter))" :style="dollStyle(row.chapter)"
              draggable="false" />
            <div class="audit-preview-text">
              <span v-if="chapterCardKicker(row.chapter, row.type)
                !== chapterCardTitle(row.chapter, row.type)">
                {{ chapterCardKicker(row.chapter, row.type) }}
              </span>
              <strong>{{ chapterCardTitle(row.chapter, row.type) }}</strong>
            </div>
          </div>
          <div class="audit-controls">
            <label>
              X
              <input type="range" min="0" max="100"
                :value="getCrop(row.chapter.name).x"
                @input="onRange(row.chapter.name, 'x', $event)" />
              <span>{{ Math.round(getCrop(row.chapter.name).x) }}</span>
            </label>
            <label>
              Y
              <input type="range" min="0" max="100"
                :value="getCrop(row.chapter.name).y"
                @input="onRange(row.chapter.name, 'y', $event)" />
              <span>{{ Math.round(getCrop(row.chapter.name).y) }}</span>
            </label>
            <label>
              Zoom
              <input type="range" min="1" max="3" step="0.05"
                :value="getCrop(row.chapter.name).zoom"
                @input="onRange(row.chapter.name, 'zoom', $event)" />
              <span>{{ getCrop(row.chapter.name).zoom.toFixed(2) }}</span>
            </label>
            <template v-if="dollFor(row.chapter)">
              <label class="audit-doll-toggle">
                <input type="checkbox" :checked="!getCrop(row.chapter.name).dollHidden"
                  @change="toggleDoll(row.chapter, $event)" />
                Show MOD doll ({{ dollFor(row.chapter)!.character }})
              </label>
              <template v-if="!getCrop(row.chapter.name).dollHidden">
              <div class="audit-doll-pick">
                <button v-for="sprite in dollFor(row.chapter)!.sprites" :key="sprite.url"
                  class="audit-doll-choice"
                  :class="{ selected: dollSrc(row.chapter) === sprite.url }"
                  :title="sprite.id" @click="setCrop(row.chapter.name, 'dollUrl', sprite.url)">
                  <img :src="displayUrl(sprite.url)" alt="" />
                </button>
              </div>
              <label>
                Doll X
                <input type="range" min="-30" max="130"
                  :value="dollPlacement(row.chapter).x"
                  @input="onRange(row.chapter.name, 'dollX', $event)" />
                <span>{{ Math.round(dollPlacement(row.chapter).x) }}</span>
              </label>
              <label>
                Doll Y
                <input type="range" min="-900" max="100"
                  :value="dollPlacement(row.chapter).y"
                  @input="onRange(row.chapter.name, 'dollY', $event)" />
                <span class="doll-y-value">
                  {{ Math.round(dollPlacement(row.chapter).y) }}%
                  <button class="doll-y-reset" title="Reset doll alignment"
                    @click="resetDoll(row.chapter)">Auto</button>
                </span>
              </label>
              <label>
                Doll zoom
                <input type="range" min="100" max="900" step="5"
                  :value="dollPlacement(row.chapter).scale"
                  @input="onRange(row.chapter.name, 'dollScale', $event)" />
                <span>{{ Math.round(dollPlacement(row.chapter).scale) }}%</span>
              </label>
              </template>
            </template>
          </div>
        </div>

        <div class="audit-candidates">
          <button v-for="candidate in candidateList(row.chapter)"
            :key="candidate.url" class="audit-candidate"
            :class="{ selected: effectiveCover(row.chapter) === candidate.url }"
            :title="candidate.url" @click="selectCandidate(row.chapter, candidate.url)">
            <img :src="displayUrl(candidate.url)" loading="lazy" alt="" />
            <span class="candidate-tag">
              {{ candidate.promo ? 'PROMO' : (candidate.cg ? 'CG' : 'BG') }}
              <template v-if="candidate.count > 0">x{{ candidate.count }}</template>
            </span>
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.audit {
  min-height: 100vh;
  background: #0b0b0d;
  color: #e8e8ea;
  font-family: 'Noto Sans SC', sans-serif;
  padding-bottom: 4em;
}
.audit-toolbar {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.7em;
  padding: 0.8em clamp(1em, 3vw, 2em);
  background: #0b0b0df2;
  border-bottom: 1px solid #ffffff14;
}
.audit-title h1 {
  margin: 0;
  font-size: 1.15em;
  font-weight: 500;
}
.audit-title p {
  margin: 0;
  font-size: 0.72em;
  color: #ffffff66;
}
.audit-search {
  background: #16161a;
  border: 1px solid #ffffff22;
  color: inherit;
  padding: 0.4em 0.6em;
  min-width: 14em;
}
.audit-check {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  font-size: 0.8em;
  color: #ffffffaa;
}
.audit-button {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  background: none;
  border: 1px solid #fdb300aa;
  color: #fdb300;
  padding: 0.35em 0.6em;
  font-size: 0.8em;
  cursor: pointer;
}
.audit-button:hover {
  background: #fdb3001a;
}
.audit-button.small {
  padding: 0.2em 0.5em;
  font-size: 0.72em;
}
.audit-button.danger {
  border-color: #ffffff33;
  color: #ffffff88;
}
.audit-button svg {
  width: 1em;
  height: 1em;
}
.audit-list {
  max-width: 1100px;
  margin: 0 auto;
  padding: 1.2em clamp(1em, 3vw, 2em);
}
.audit-chapter {
  margin-bottom: 2em;
  padding-bottom: 1.2em;
  border-bottom: 1px solid #ffffff12;
}
.audit-chapter-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1em;
  margin-bottom: 0.6em;
}
.audit-kicker {
  color: #fdb300;
  font-size: 0.68em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.audit-chapter-head h2 {
  margin: 0.1em 0;
  font-size: 1.2em;
  font-weight: 600;
}
.audit-chapter-head p {
  margin: 0;
  font-size: 0.75em;
  color: #ffffff66;
}
.audit-preview-wrap {
  display: flex;
  gap: 1em;
  align-items: stretch;
  flex-wrap: wrap;
}
.audit-preview {
  position: relative;
  flex: 1 1 480px;
  min-width: 300px;
  height: 118px;
  overflow: hidden;
  border: 1px solid #ffffff1a;
  background: #121216;
}
/* Match the cover card's night-stage treatment (StoryScene night recipe). */
.audit-preview.night-stage {
  background-color: #00f8;
  isolation: isolate;
}
.audit-preview.night-stage .audit-preview-cover {
  mix-blend-mode: multiply;
}
.audit-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.audit-preview-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #0b0b0df2 0%, #0b0b0dcc 40%, #0b0b0d33 100%);
}
.audit-preview img.audit-doll {
  position: absolute;
  width: auto;
  max-width: none;
  z-index: 1;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  filter: drop-shadow(0 4px 8px #000a);
}
.audit-doll-pick {
  display: flex;
  gap: 0.3em;
  flex-wrap: wrap;
}
.audit-doll-toggle {
  color: #fdb300 !important;
}
.audit-doll-choice {
  width: 38px;
  height: 38px;
  padding: 1px;
  background: #121216;
  border: 1px solid #ffffff26;
  cursor: pointer;
  overflow: hidden;
}
.audit-doll-choice.selected {
  border-color: #fdb300;
}
.audit-doll-choice img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: top center;
}
.audit-preview-text {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 1.2em;
  pointer-events: none;
}
.audit-preview-text span {
  color: #fdb300;
  font-size: 0.68em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.audit-preview-text strong {
  font-size: 1.6em;
  line-height: 1.1;
}
.audit-controls {
  flex: 0 1 320px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.35em;
}
.audit-controls label {
  display: flex;
  align-items: center;
  gap: 0.5em;
  font-size: 0.75em;
  color: #ffffffaa;
}
.audit-controls input[type="range"] {
  flex: 1;
  accent-color: #fdb300;
}
.audit-controls label > span {
  width: 3em;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.audit-controls label > span.doll-y-value {
  width: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
}
.doll-y-reset {
  background: none;
  border: 1px solid #ffffff33;
  color: #ffffffaa;
  font-size: 0.85em;
  padding: 0.05em 0.35em;
  cursor: pointer;
}
.doll-y-reset:hover {
  border-color: #fdb300;
  color: #fdb300;
}
.audit-candidates {
  display: flex;
  gap: 0.4em;
  margin-top: 0.7em;
  overflow-x: auto;
  padding-bottom: 0.3em;
}
.audit-candidate {
  position: relative;
  flex: none;
  width: 128px;
  height: 64px;
  padding: 0;
  border: 1px solid #ffffff1a;
  background: #121216;
  cursor: pointer;
  overflow: hidden;
}
.audit-candidate img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.8;
}
.audit-candidate:hover {
  border-color: #fdb30088;
}
.audit-candidate.selected {
  border-color: #fdb300;
  box-shadow: 0 0 0 1px #fdb300;
}
.candidate-tag {
  position: absolute;
  left: 3px;
  bottom: 3px;
  background: #000a;
  color: #fdb300;
  font-size: 0.62em;
  padding: 0.1em 0.35em;
  letter-spacing: 0.05em;
}
</style>
