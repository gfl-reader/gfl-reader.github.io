<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{
  html: string,
  durationMs?: number,
  /** False renders the complete line immediately (no pop-char timers). */
  enabled?: boolean,
  /** False renders the complete line immediately without pop-char (skimming). */
  instant?: boolean,
  /** Only start pop-char once the dialogue word is actually visible. */
  start?: boolean,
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
let heldForReveal = false;
let generation = 0;

function popChar(expectedGeneration: number, i: number, n: number) {
  if (!active || expectedGeneration !== generation) {
    return;
  }
  const texts = currentTexts;
  if (i >= texts.length) {
    timer = undefined;
    active = false;
    emit('update:animating', false);
    return;
  }
  const [text, s] = texts[i];
  if (n >= s.length) {
    popChar(expectedGeneration, i + 1, 0);
    return;
  }
  text.nodeValue = s.substring(0, n + 1);
  timer = setTimeout(
    () => requestAnimationFrame(() => popChar(expectedGeneration, i, n + 1)),
    props.durationMs ?? 42,
  );
}

function startAnimation() {
  heldForReveal = false;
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
  const instant = props.enabled === false || props.instant === true
    || !((props.durationMs ?? 42) > 0);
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
  div.style.display = '';
  if (props.start === false) {
    // The line is still behind a dialogue/cut-in reveal: hold every text node
    // at zero visible characters so fast Text speeds cannot pre-reveal a
    // prefix of the line before the word itself becomes visible.
    heldForReveal = true;
    return;
  }
  // Reveal the first glyph in the same commit that swaps the line text; the
  // remaining cadence stays on timer+rAF. Deferring even the first glyph paints
  // one frame of a fully visible but empty textbox between rapid turns.
  popChar(myGeneration, 0, 0);
}

/**
 * Shows the given HTML immediately, without the pop-char animation. Used when
 * restoring a saved position, where the text was already read.
 */
function showInstant(html: string) {
  generation += 1;
  active = false;
  heldForReveal = false;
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
/** Completes the currently playing animation; false when nothing is animating
 * or the line was still held behind a hidden dialogue reveal. */
function skip(): boolean {
  const wasHeld = heldForReveal;
  heldForReveal = false;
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
  // A held (still-invisible) line returns false so StoryScene knows the same
  // press must also snap the reveal to rest; StoryScene then consumes that
  // press instead of advancing past the completed line.
  return !wasHeld;
}
defineExpose({ showInstant, skip });

startAnimation();
watch(() => props.html, startAnimation);
watch(() => props.start, (start) => {
  if (!start || !heldForReveal) {
    return;
  }
  heldForReveal = false;
  // Reveal the first glyph synchronously in this pre-flush watcher instead of
  // restarting the animation next tick, so a fully visible dialogue word never
  // paints a frame of zero-width text (blank textbox) before typing begins.
  popChar(generation, 0, 0);
});
watch(
  () => props.enabled === false || props.instant === true
    || !((props.durationMs ?? 42) > 0),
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
      heldForReveal = false;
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
