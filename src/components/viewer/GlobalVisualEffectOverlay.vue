<script setup lang="ts">
/**
 * Full-stage native white-mask / screen-flash layer.
 *
 * - `<白屏1>` / `<白屏2>`: AVGEffectController WhiteMask1/2 recolour the
 *   shared full-screen mask Image to white and animate alpha 0->1 / 1->0.
 * - `<闪屏>`: WhiteFlash coroutine flashes imgMask opaque white for
 *   duration frames, with optional transparent gaps and repeated cycles.
 * - `<白屏3/4>`: native clips supported for completeness (no raw authoring).
 * - `<白屏闪光>`: explicitly heuristic compatibility pulse (not in the
 *   installed native DecodeLine).
 *
 * The layer is pure CSS opacity on a white box, pointer-events:none, and
 * never blocks reader input. It sits in StoryScene's overlay slot above the
 * dialogue stage like the native masks. No native textures are used.
 */
import {
  computed, onBeforeUnmount, onMounted, ref, watch,
} from 'vue';

import {
  sampleVisualOpacity,
  visualCommandFinished,
  visualCommandWallMs,
  visualCommandEffectId,
  type VisualEffectCommand,
} from '../../story/globalVisualEffects';
import type {
  AnimationEffectId, ResolvedEffectControl,
} from '../../story/animationControls';

type EffectControls = Readonly<Record<AnimationEffectId, ResolvedEffectControl>>;

const props = withDefaults(defineProps<{
  /** Latest visual command; undefined/null clears the overlay. */
  command?: VisualEffectCommand | null;
  /** Change to cancel any running effect and clear opacity. */
  resetKey?: string | number;
  reduceMotion?: boolean;
  /** 100 = native timing. */
  animationSpeed?: number;
  ambientEffects?: boolean;
  /** Resolved per-effect controls; when present they override the legacy props. */
  effectControls?: EffectControls;
}>(), {
  command: null,
  resetKey: 0,
  reduceMotion: false,
  animationSpeed: 100,
  ambientEffects: true,
  effectControls: undefined,
});

const opacity = ref(0);
const visible = ref(false);
let frame = 0;
let startedAt = 0;

function cancelFrame(): void {
  if (frame) {
    window.cancelAnimationFrame(frame);
    frame = 0;
  }
}

function clearVisual(): void {
  cancelFrame();
  opacity.value = 0;
  visible.value = false;
  startedAt = 0;
}

const background = computed(() => ({ opacity: opacity.value }));

function commandControl(command: VisualEffectCommand): ResolvedEffectControl | undefined {
  return props.effectControls?.[visualCommandEffectId(command.kind)];
}

function commandOptions(command: VisualEffectCommand) {
  const control = commandControl(command);
  if (control) {
    return {
      reduceMotion: props.reduceMotion,
      enabled: control.enabled,
      animationSpeed: 100,
      ambientEffects: control.enabled,
    };
  }
  return {
    reduceMotion: props.reduceMotion,
    animationSpeed: props.animationSpeed,
    ambientEffects: props.ambientEffects,
  };
}

/** Playback scale for elapsed clip time; 0 while the owning effect is off. */
function commandScale(command: VisualEffectCommand): number {
  const control = commandControl(command);
  if (control) {
    return control.enabled ? 1 : 0;
  }
  if (props.reduceMotion) {
    return 0;
  }
  const speed = props.animationSpeed ?? 100;
  return speed > 0 && Number.isFinite(speed) ? speed / 100 : 0;
}

function step(now: number): void {
  const { command } = props;
  if (!command) {
    frame = 0;
    return;
  }
  const scale = commandScale(command);
  if (!(scale > 0)) {
    clearVisual();
    return;
  }
  const elapsed = ((now - startedAt) / 1000) * scale;
  opacity.value = sampleVisualOpacity(command, elapsed);
  if (opacity.value > 0) {
    visible.value = true;
  }
  if (visualCommandFinished(command, elapsed)) {
    frame = 0;
    startedAt = 0;
    if (opacity.value <= 0) {
      visible.value = false;
    }
    return;
  }
  frame = window.requestAnimationFrame(step);
}

function playCommand(command: VisualEffectCommand | null | undefined): void {
  cancelFrame();
  startedAt = 0;
  if (!command) {
    clearVisual();
    return;
  }
  const wallMs = visualCommandWallMs(command, commandOptions(command));
  if (wallMs <= 0) {
    clearVisual();
    return;
  }
  startedAt = performance.now();
  const first = sampleVisualOpacity(command, 0);
  opacity.value = first;
  visible.value = first > 0 || wallMs > 0;
  if (first > 0) {
    visible.value = true;
  }
  frame = window.requestAnimationFrame(step);
}

watch(
  () => props.command,
  (command) => {
    if (props.reduceMotion) {
      clearVisual();
      return;
    }
    // A new command replaces the current native Animator state immediately.
    playCommand(command);
  },
);
watch(
  () => [props.resetKey, props.reduceMotion],
  () => clearVisual(),
);
watch(
  () => {
    const { command } = props;
    if (!command) {
      return '';
    }
    const control = commandControl(command);
    if (control) {
      return String(control.enabled);
    }
    if (command.kind === 'flicker' || command.kind === 'white-pulse') {
      return `${props.animationSpeed}:${props.ambientEffects}`;
    }
    return String(props.animationSpeed);
  },
  () => {
    if (props.command) {
      playCommand(props.command);
    }
  },
);

/** Advance/input skip: snap the full-stage flash/mask away immediately. */
function skipVisualEffect(): boolean {
  const running = frame !== 0 || visible.value || opacity.value > 0;
  clearVisual();
  return running;
}
defineExpose({ skipVisualEffect });

onMounted(() => {
  if (props.command) {
    playCommand(props.command);
  }
});
onBeforeUnmount(cancelFrame);
</script>

<template>
  <div
    v-show="visible && opacity > 0"
    class="global-visual-fx"
    aria-hidden="true"
    :style="background"
  ></div>
</template>

<style scoped>
.global-visual-fx {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: block;
  background: #fff;
  pointer-events: none;
  will-change: opacity;
}
</style>
