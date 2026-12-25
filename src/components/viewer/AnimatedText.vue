<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{
  html: string,
  durationMs?: number,
  /** False renders the complete line immediately (no pop-char timers). */
  enabled?: boolean,
  animating?: boolean,
}>();
const emit = defineEmits<{
  'update:animating': [value: boolean],
}>();
const textBox = ref<HTMLDivElement>();

function extractAllTexts(div: HTMLElement) {
  const texts: [Text, string][] = [];
  function process(node: HTMLElement) {
    node.childNodes.forEach((n) => {
      if (n.nodeName === '#text') {
        const text = n as Text;
        texts.push([text, text.nodeValue ?? '']);
        text.nodeValue = '\u200B';
      } else {
        process(n as HTMLElement);
      }
    });
  }
  process(div);
  return texts;
}

let timer: ReturnType<typeof setTimeout> | undefined;
let currentTexts: ReturnType<typeof extractAllTexts> = [];
let instantHtml: string | undefined;
let active = false;
let generation = 0;
function startAnimation() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  if (instantHtml !== undefined && instantHtml === props.html) {
    // showInstant already rendered this exact HTML.
    instantHtml = undefined;
    active = false;
    return;
  }
  instantHtml = undefined;
  const instant = props.enabled === false || !((props.durationMs ?? 42) > 0);
  if (instant) {
    // Typewriter disabled or zero/negative interval: render the full HTML in
    // one commit, with no timers/rAF and no animating state.
    generation += 1;
    active = false;
    currentTexts = [];
    const instantDiv = textBox.value;
    if (instantDiv) {
      instantDiv.style.display = '';
      instantDiv.innerHTML = props.html;
    }
    emit('update:animating', false);
    return;
  }
  active = true;
  generation += 1;
  const myGeneration = generation;
  const div = textBox.value;
  if (!div) {
    emit('update:animating', false);
    return;
  }
  emit('update:animating', true);
  div.style.display = 'none';
  div.innerHTML = props.html;
  const texts = extractAllTexts(div);
  currentTexts = texts;
  function popChar(i: number, n: number) {
    if (!active || myGeneration !== generation) {
      return;
    }
    if (i >= texts.length) {
      timer = undefined;
      active = false;
      emit('update:animating', false);
      return;
    }
    const [text, s] = texts[i];
    if (n >= s.length) {
      popChar(i + 1, 0);
      return;
    }
    text.nodeValue = s.substring(0, n + 1);
    timer = setTimeout(
      () => requestAnimationFrame(() => popChar(i, n + 1)),
      props.durationMs ?? 42,
    );
  }
  div.style.display = '';

  nextTick(() => requestAnimationFrame(() => popChar(0, 0)));
}

/**
 * Shows the given HTML immediately, without the pop-char animation. Used when
 * restoring a saved position, where the text was already read.
 */
function showInstant(html: string) {
  generation += 1;
  active = false;
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  instantHtml = html;
  const div = textBox.value;
  if (div) {
    div.style.display = '';
    div.innerHTML = html;
  }
  emit('update:animating', false);
}
/** Completes the currently playing animation; false when nothing is animating. */
function skip(): boolean {
  if (!active) {
    return false;
  }
  generation += 1;
  active = false;
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  const div = textBox.value;
  if (div) {
    div.style.display = '';
    if (currentTexts.length > 0) {
      // eslint-disable-next-line no-param-reassign
      currentTexts.forEach(([text, s]) => { text.nodeValue = s; });
    } else {
      div.innerHTML = props.html;
    }
  }
  currentTexts = [];
  emit('update:animating', false);
  return true;
}
defineExpose({ showInstant, skip });

startAnimation();
watch(() => props.html, startAnimation);
watch(
  () => props.enabled === false || !((props.durationMs ?? 42) > 0),
  (instant) => {
    // Turning the typewriter off (or making the interval non-positive) while a
    // line is still typing must complete that line immediately.
    if (!instant) return;
    startAnimation();
  },
);
watch(() => props.animating, (animating) => {
  if (animating) {
    return;
  }
  if (timer !== undefined || active) {
    clearTimeout(timer);
    timer = undefined;
    if (active) {
      active = false;
      generation += 1;
      // eslint-disable-next-line no-param-reassign
      currentTexts.forEach(([text, s]) => { text.nodeValue = s; });
    }
  }
});
</script>

<template>
  <div ref="textBox"></div>
</template>
