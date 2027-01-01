<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { settings } from '../../story/settings';
import { resolveAnimationControls } from '../../story/animationControls';
import type { CreditsSequence, CreditsSpan } from '../../story/storyCredits';

const props = defineProps<{
  credits: CreditsSequence;
  /** Remaining credit-song seconds at roll start (falls back to full song). */
  durationSeconds?: number;
  /** Wall-clock performance.now() instant when the credit song ends. */
  songEndsAt?: number;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  /** The roll reached its natural end and is now holding there. */
  (event: 'hold'): void;
}>();

const controls = computed(() => resolveAnimationControls(settings));
/** The roll spans the whole credit song so the last line scrolls off naturally. */
const baseDurationSeconds = computed(() => props.durationSeconds
  ?? props.credits.bgmDurationSeconds
  ?? Math.min(95, Math.max(14, props.credits.lines.length * 0.5)));
/**
 * The master "Disable animations" switch turns the roll into the static
 * scrollable list; there is no separate credits-roll toggle or speed setting.
 */
const creditsStatic = computed(() => !controls.value.enabled);
const durationMs = computed(() => baseDurationSeconds.value * 1000);

const stageEl = ref<HTMLElement | null>(null);
const rollEl = ref<HTMLElement | null>(null);
const held = ref(false);
let rafHandle: number | undefined;
let startedAt = 0;
let scrollEndsAt = 0;
let scrollDistance = 0;

function markHeld() {
  if (held.value) {
    return;
  }
  held.value = true;
  emit('hold');
}

function waitForEnd(endAt: number) {
  if (endAt <= window.performance.now()) {
    markHeld();
    return;
  }
  const tick = (now: number) => {
    if (now >= endAt) {
      rafHandle = undefined;
      markHeld();
      return;
    }
    rafHandle = window.requestAnimationFrame(tick);
  };
  rafHandle = window.requestAnimationFrame(tick);
}

function animateRoll(now: number) {
  const roll = rollEl.value;
  if (!roll) {
    return;
  }
  const span = scrollEndsAt - startedAt;
  const progress = span > 0 ? Math.min(1, Math.max(0, (now - startedAt) / span)) : 1;
  roll.style.transform = `translateY(${(-scrollDistance * progress).toFixed(2)}px)`;
  if (progress < 1) {
    rafHandle = window.requestAnimationFrame(animateRoll);
    return;
  }
  rafHandle = undefined;
  markHeld();
}

onMounted(() => {
  nextTick(() => {
    const now = window.performance.now();
    // When the song was already playing before the cue, anchor the roll to its
    // absolute end time so mount/startup delay cannot push the credits past
    // the music.
    scrollEndsAt = typeof props.songEndsAt === 'number'
      && Number.isFinite(props.songEndsAt)
      ? props.songEndsAt
      : now + durationMs.value;
    if (creditsStatic.value) {
      // Reduced-motion / effects-off view shows the full list statically and
      // auto-advances when the credit song finishes.
      waitForEnd(scrollEndsAt);
      return;
    }
    const stage = stageEl.value;
    const roll = rollEl.value;
    if (!stage || !roll) {
      return;
    }
    // Start just below the viewport and scroll until the entire roll has
    // passed above the top; no line is ever paused or centred.
    scrollDistance = (stage.clientHeight || window.innerHeight) + roll.offsetHeight;
    startedAt = now;
    if (scrollEndsAt <= startedAt) {
      roll.style.transform = `translateY(${(-scrollDistance).toFixed(2)}px)`;
      markHeld();
      return;
    }
    rafHandle = window.requestAnimationFrame(animateRoll);
  });
});

// Toggling the master switch on mid-roll stops the scroll and leaves the
// static view up until the song's natural end, when it auto-advances.
watch(creditsStatic, (staticRoll) => {
  if (!staticRoll || held.value) return;
  if (rafHandle !== undefined) {
    window.cancelAnimationFrame(rafHandle);
    rafHandle = undefined;
  }
  waitForEnd(scrollEndsAt);
});

onUnmounted(() => {
  if (rafHandle !== undefined) {
    window.cancelAnimationFrame(rafHandle);
    rafHandle = undefined;
  }
});

function spanStyle(span: CreditsSpan): Record<string, string> {
  const style: Record<string, string> = {};
  if (span.color) {
    style.color = span.color;
  }
  if (span.size) {
    style.fontSize = `${(span.size / 45).toFixed(3)}em`;
  }
  if (span.bold) {
    style.fontWeight = '700';
  }
  return style;
}
</script>

<template>
  <div ref="stageEl" class="credits-stage" :class="{ static: creditsStatic, held }"
    role="dialog" aria-modal="true" :aria-label="credits.label" @mousedown.stop>
    <div ref="rollEl" class="credits-roll">
      <div v-for="(line, lineIndex) in credits.lines" :key="lineIndex" class="credits-line">
        <template v-if="line.spans.length > 0">
          <span v-for="(span, spanIndex) in line.spans" :key="spanIndex"
            :style="spanStyle(span)">{{ span.text }}</span>
        </template>
        <span v-else>&nbsp;</span>
      </div>
    </div>
  </div>
</template>

<style>
.credits-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: #fff;
  /* Native AVGCreditsController renders centered serif text on black. */
  font-family: 'Times New Roman', 'Tinos', serif;
  font-size: clamp(16px, calc(var(--viewport-width, 100vw) * 0.03516), 120px);
  font-weight: 400;
  line-height: 1.25;
  text-align: center;
  cursor: default;
}
.credits-stage.static {
  overflow-y: auto;
  padding: 3.4em calc(var(--viewport-width, 100vw) * 0.06) 5em;
  cursor: default;
}
.credits-roll {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  padding: 0 calc(var(--viewport-width, 100vw) * 0.06);
  will-change: transform;
}
.credits-stage.static .credits-roll {
  position: static;
  animation: none;
  padding: 0;
  transform: none !important;
}
.credits-line {
  min-height: 1.25em;
  text-align: center;
  /* The raw credits pad lines with leading spaces; keep them for alignment. */
  white-space: pre;
}
.credits-stage.held {
  cursor: default;
}
</style>
