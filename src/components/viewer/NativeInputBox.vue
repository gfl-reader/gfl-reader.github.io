<script setup lang="ts">
/**
 * Native Slow Shock password prompt (AVG InputBox prefab GO60439).
 * Extracted artwork lives under public/cg-fx/inputbox. Layout uses the prefab
 * RectTransforms and ButtonList spacing/offset fields in native 2048x1152 units.
 */
import {
  computed, onMounted, onUnmounted, reactive, ref, watch,
} from 'vue';
import { NATIVE_INPUT_BOX_KEYS, type NativeInputBoxCue } from '../../story/nativeInputBox';
import {
  NATIVE_INPUT_BOX_BUTTON_TINT, resolveInputBoxButtonTint,
  type InputBoxButtonColor, type InputBoxPointerPhase,
} from '../../story/inputBoxButtonTint';
import {
  inputBoxTintMatrix, NATIVE_INPUT_BOX_CONTROLLER,
  NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS, sampleInputBoxDashOpacity,
  sampleInputBoxNumberColor, type InputBoxResultPhase, type InputBoxRgba,
  type InputBoxSoundEvent,
} from '../../story/inputBoxController';

const props = defineProps<{ cue: NativeInputBoxCue; reduceMotion?: boolean }>();
const emit = defineEmits<{ solved: []; se: [event: InputBoxSoundEvent] }>();

const BODY_TINT_FILTER_ID = 'native-inputbox-tint-body';
const LEAD_TINT_FILTER_ID = 'native-inputbox-tint-lead';
const entered = ref('');
const attempts = ref(0);
const errorMessage = ref('');
const phase = ref<InputBoxResultPhase>('idle');
const phaseStartMs = ref(0);
const animationNow = ref(performance.now());
const blinkStartMs = ref(animationNow.value);
/** Sticky first-dash RGB after typing; ResetUIPassword is what restores white. */
const leadArmed = ref(false);
let resultTimer: ReturnType<typeof setTimeout> | undefined;
let frameRequest = 0;

const digits = computed(() => props.cue.password.split('').map((_, index) => entered.value[index] ?? ''));
const hint = computed(() => (attempts.value >= 3 ? props.cue.hint : ''));
const art = (name: string) => `/cg-fx/inputbox/${name}.png`;
const labels = NATIVE_INPUT_BOX_KEYS;
const EMPTY_POINTER_PHASE: InputBoxPointerPhase = Object.freeze({ inside: false, down: false });
const pointerPhases = reactive<Record<string, InputBoxPointerPhase>>({});

const resultTarget = computed<InputBoxRgba>(() => (
  phase.value === 'correct'
    ? NATIVE_INPUT_BOX_CONTROLLER.trueColor
    : NATIVE_INPUT_BOX_CONTROLLER.falseColor
));
/** DOColor on every password ExImage and non-leading dash: start white. */
const bodyTint = computed<InputBoxRgba>(() => {
  if (phase.value === 'idle') return NATIVE_INPUT_BOX_CONTROLLER.originalColor;
  return sampleInputBoxNumberColor(
    NATIVE_INPUT_BOX_CONTROLLER.originalColor,
    resultTarget.value,
    animationNow.value - phaseStartMs.value,
  );
});
/**
 * The first dash is paused solid cyan while a password is being entered, so
 * its Yoyo DOColor starts from cyan; idle dashes are white (or active cyan).
 */
const leadTint = computed<InputBoxRgba>(() => {
  if (phase.value === 'idle') {
    return entered.value.length > 0 || leadArmed.value
      ? NATIVE_INPUT_BOX_CONTROLLER.activeDashColor
      : NATIVE_INPUT_BOX_CONTROLLER.originalColor;
  }
  return sampleInputBoxNumberColor(
    NATIVE_INPUT_BOX_CONTROLLER.activeDashColor,
    resultTarget.value,
    animationNow.value - phaseStartMs.value,
  );
});
const bodyTintMatrix = computed(() => inputBoxTintMatrix(bodyTint.value));
const leadTintMatrix = computed(() => inputBoxTintMatrix(leadTint.value));
/** Infinite Yoyo DOFade on the first dash; typing makes it solid cyan. */
const leadDashOpacity = computed(() => {
  if (props.reduceMotion || phase.value !== 'idle' || entered.value.length > 0) return 1;
  return sampleInputBoxDashOpacity(animationNow.value - blinkStartMs.value);
});

function needsAnimation(): boolean {
  if (props.reduceMotion) return false;
  if (phase.value === 'idle') return entered.value.length === 0;
  return animationNow.value - phaseStartMs.value < NATIVE_INPUT_BOX_NUMBER_FLICKER_TOTAL_MS;
}
function tickFrame(now: number) {
  animationNow.value = now;
  frameRequest = 0;
  if (needsAnimation()) frameRequest = requestAnimationFrame(tickFrame);
}
function ensureAnimationFrame() {
  if (frameRequest === 0 && needsAnimation()) frameRequest = requestAnimationFrame(tickFrame);
}
function clearResultTimer() {
  if (resultTimer !== undefined) {
    clearTimeout(resultTimer);
    resultTimer = undefined;
  }
}
function finishPendingResult() {
  if (phase.value === 'idle') return;
  const result = phase.value;
  clearResultTimer();
  phase.value = 'idle';
  animationNow.value = performance.now();
  if (result === 'correct') {
    entered.value = '';
    leadArmed.value = false;
    errorMessage.value = '';
    emit('solved');
    return;
  }
  // Invoke(nameof(ResetUIPassword), delayTime): hide digits, restore original
  // white and restart the first-dash blink tween.
  entered.value = '';
  leadArmed.value = false;
  blinkStartMs.value = animationNow.value;
  ensureAnimationFrame();
}
function skipPendingResult() {
  if (phase.value !== 'idle') finishPendingResult();
}
function startResult(result: Exclude<InputBoxResultPhase, 'idle'>) {
  emit('se', result === 'correct' ? 'correct' : 'error');
  phase.value = result;
  const now = performance.now();
  phaseStartMs.value = now;
  animationNow.value = now;
  if (props.reduceMotion) {
    finishPendingResult();
    return;
  }
  resultTimer = setTimeout(finishPendingResult, NATIVE_INPUT_BOX_CONTROLLER.delayTimeMs);
  ensureAnimationFrame();
}

function inputDigit(value: string) {
  if (phase.value !== 'idle') return;
  if (entered.value.length >= props.cue.password.length) return;
  if (!/^[0-9]$/.test(value)) return;
  errorMessage.value = '';
  leadArmed.value = true;
  entered.value += value;
  emit('se', 'input');
}

function eraseDigit() {
  if (phase.value !== 'idle') return;
  if (entered.value.length < 1) return;
  errorMessage.value = '';
  entered.value = entered.value.slice(0, -1);
  emit('se', 'backspace');
  if (entered.value.length === 0) {
    // CheckNowPassword -> Restart on the first dash's infinite fade tween.
    animationNow.value = performance.now();
    blinkStartMs.value = animationNow.value;
    ensureAnimationFrame();
  }
}

function submit() {
  if (phase.value !== 'idle') return;
  emit('se', 'enter');
  if (entered.value === props.cue.password) {
    errorMessage.value = '';
    startResult('correct');
    return;
  }
  // Native confirm has no length guard: incomplete/empty input is an error.
  attempts.value += 1;
  errorMessage.value = props.cue.errors[Math.min(attempts.value - 1, props.cue.errors.length - 1)] ?? '';
  startResult('wrong');
}

function pressKey(value: string) {
  const key = value.toLowerCase();
  if (key === 'del') eraseDigit();
  else if (key === 'confirm') submit();
  else inputDigit(value);
}

function onKeydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (/^[0-9]$/.test(event.key)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    inputDigit(event.key);
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    event.stopImmediatePropagation();
    eraseDigit();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    event.stopImmediatePropagation();
    submit();
  } else if (event.key === ' ') {
    event.preventDefault();
    event.stopImmediatePropagation();
    skipPendingResult();
  }
}

function pointerPhase(label: string): InputBoxPointerPhase {
  return pointerPhases[label] ?? EMPTY_POINTER_PHASE;
}
function updatePointerPhase(label: string, patch: Partial<InputBoxPointerPhase>) {
  pointerPhases[label] = { ...pointerPhase(label), ...patch };
}
function resetPointerTracking() {
  Object.keys(pointerPhases).forEach((label) => {
    pointerPhases[label] = EMPTY_POINTER_PHASE;
  });
}
function resetControllerState() {
  clearResultTimer();
  if (frameRequest !== 0) {
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }
  phase.value = 'idle';
  phaseStartMs.value = 0;
  animationNow.value = performance.now();
  blinkStartMs.value = animationNow.value;
  entered.value = '';
  leadArmed.value = false;
  attempts.value = 0;
  errorMessage.value = '';
  resetPointerTracking();
  ensureAnimationFrame();
}
watch(() => props.cue, resetControllerState);
watch(() => props.reduceMotion, (reduced) => {
  animationNow.value = performance.now();
  if (reduced) {
    if (phase.value !== 'idle') finishPendingResult();
    if (frameRequest !== 0) {
      cancelAnimationFrame(frameRequest);
      frameRequest = 0;
    }
    return;
  }
  if (phase.value === 'idle' && entered.value.length === 0) blinkStartMs.value = animationNow.value;
  ensureAnimationFrame();
});

function onKeyPointerEnter(label: string) {
  updatePointerPhase(label, { inside: true });
}
function onKeyPointerLeave(label: string) {
  updatePointerPhase(label, { inside: false });
}
function onKeyPointerDown(label: string, event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return;
  updatePointerPhase(label, { inside: true, down: true });
}
function releasePointerButtons(event: PointerEvent) {
  if (event.button !== 0) return;
  Object.keys(pointerPhases).forEach((label) => {
    if (pointerPhases[label].down) updatePointerPhase(label, { down: false });
  });
}
function cancelPointerTracking() {
  resetPointerTracking();
}

onMounted(() => {
  animationNow.value = performance.now();
  blinkStartMs.value = animationNow.value;
  window.addEventListener('keydown', onKeydown, true);
  window.addEventListener('pointerup', releasePointerButtons, true);
  window.addEventListener('pointercancel', cancelPointerTracking, true);
  window.addEventListener('blur', cancelPointerTracking);
  ensureAnimationFrame();
});
onUnmounted(() => {
  clearResultTimer();
  if (frameRequest !== 0) cancelAnimationFrame(frameRequest);
  window.removeEventListener('keydown', onKeydown, true);
  window.removeEventListener('pointerup', releasePointerButtons, true);
  window.removeEventListener('pointercancel', cancelPointerTracking, true);
  window.removeEventListener('blur', cancelPointerTracking);
});

/**
 * Selectable tints only m_TargetGraphic (the inputkey_btn Image). Its child
 * Tex_Num/del/confirm renderers keep their own colors and are not multiplied.
 */
function keyBackgroundStyle(label: string) {
  const color: InputBoxButtonColor = resolveInputBoxButtonTint(pointerPhase(label));
  return {
    filter: `brightness(${color[0]})`,
    opacity: String(color[3]),
    transitionDuration: props.reduceMotion
      ? '0ms' : `${NATIVE_INPUT_BOX_BUTTON_TINT.fadeDurationMs}ms`,
  };
}

// ButtonList child order from the prefab: 7 8 9 / 4 5 6 / 1 2 3 / del 0 confirm.
function buttonStyle(index: number) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    left: `calc(var(--ib-u) * ${23 + col * 119})`,
    top: `calc(var(--ib-u) * ${18 + row * 119})`,
  };
}
function passwordSlotStyle(index: number) {
  const centerX = 185 + index * 110;
  return {
    left: `calc(var(--ib-u) * ${centerX - 39.5})`,
    top: 'calc(var(--ib-u) * 11)',
  };
}
function dashStyle(index: number) {
  const centerX = 185 + index * 110;
  return {
    left: `calc(var(--ib-u) * ${centerX - 39.5})`,
    top: 'calc(var(--ib-u) * 86)',
    opacity: index === 0 ? String(leadDashOpacity.value) : '1',
  };
}
const src = (name: string) => art(name);
</script>

<template>
  <div class="native-inputbox" role="dialog" aria-label="Enter passcode"
    @click.stop @mousedown.stop @pointerdown.stop>
    <!-- ExImage.color is RGB channel multiplication; keep it in display space. -->
    <svg class="native-inputbox__filter-defs" aria-hidden="true" focusable="false"
      width="0" height="0">
      <defs>
        <filter :id="BODY_TINT_FILTER_ID" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="bodyTintMatrix" />
        </filter>
        <filter :id="LEAD_TINT_FILTER_ID" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="leadTintMatrix" />
        </filter>
      </defs>
    </svg>
    <div class="native-inputbox__panel">
      <img class="native-inputbox__bg" :src="art('inputkey_bg')" alt="" draggable="false" />
      <div class="native-inputbox__password">
        <template v-for="(digit, index) in digits" :key="index">
          <img v-if="digit" class="native-inputbox__digit"
            :src="art(`inputkey_${digit}`)" :style="passwordSlotStyle(index)"
            alt="" draggable="false" />
          <img class="native-inputbox__dash"
            :class="{ 'native-inputbox__dash--lead': index === 0 }"
            :src="art('dash')" :style="dashStyle(index)"
            alt="" draggable="false" />
        </template>
      </div>
      <div v-if="errorMessage" class="native-inputbox__error" role="alert">{{ errorMessage }}</div>
      <div v-if="hint" class="native-inputbox__hint" role="status">{{ hint }}</div>
      <div class="native-inputbox__buttons">
        <button v-for="(label, index) in labels" :key="label" type="button"
          class="native-inputbox__key" :style="buttonStyle(index)"
          :aria-label="label === 'del' ? 'Delete' : label === 'confirm' ? 'Confirm' : label"
          @pointerenter="onKeyPointerEnter(label)" @pointerleave="onKeyPointerLeave(label)"
          @pointerdown="onKeyPointerDown(label, $event)"
          @click.stop="pressKey(label)">
          <img class="native-inputbox__key-bg" :src="art('inputkey_btn')"
            :style="keyBackgroundStyle(label)" alt="" draggable="false" />
          <template v-if="label === 'del'">
            <img class="native-inputbox__del" :src="src('inputkey_del')"
              alt="" draggable="false" />
          </template>
          <template v-else-if="label === 'confirm'">
            <img class="native-inputbox__confirm" :src="src('inputkey_conf')"
              alt="" draggable="false" />
          </template>
          <span v-else class="native-inputbox__num">{{ label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Exact Tex_Num font (PID 3196) is declared once in src/assets/ui-theme.css:
 * font-family: 'GFNovecentowideMedium';
 * src: url('/fonts/native/Novecentowide-Medium.otf') format('opentype');
 * .native-inputbox__num reuses it without a duplicate @font-face here. */
.native-inputbox {
  --ib-u: min(
    calc(var(--viewport-width, 100vw) * 0.00048828125),
    calc(var(--viewport-height, 100vh) * 0.00086805556)
  );
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  pointer-events: auto;
  user-select: none;
}
.native-inputbox__filter-defs {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}
.native-inputbox__panel {
  position: relative;
  width: calc(var(--ib-u) * 2048);
  height: calc(var(--ib-u) * 1152);
}
.native-inputbox__panel img {
  max-width: none;
  max-height: none;
  pointer-events: none;
}
.native-inputbox__bg {
  position: absolute;
  left: calc(var(--ib-u) * 584);
  top: calc(var(--ib-u) * 109.5);
  width: calc(var(--ib-u) * 880);
  height: calc(var(--ib-u) * 933);
}
.native-inputbox__password {
  position: absolute;
  left: calc(var(--ib-u) * 682);
  top: calc(var(--ib-u) * 180);
  width: calc(var(--ib-u) * 700);
  height: calc(var(--ib-u) * 180);
}
.native-inputbox__digit {
  position: absolute;
  width: calc(var(--ib-u) * 79);
  height: calc(var(--ib-u) * 98);
  object-fit: fill;
  filter: url(#native-inputbox-tint-body);
}
.native-inputbox__dash {
  position: absolute;
  width: calc(var(--ib-u) * 79);
  height: calc(var(--ib-u) * 38);
  object-fit: fill;
  filter: url(#native-inputbox-tint-body);
}
.native-inputbox__dash--lead {
  filter: url(#native-inputbox-tint-lead);
}
.native-inputbox__error {
  position: absolute;
  left: calc(var(--ib-u) * 682);
  top: calc(var(--ib-u) * 338);
  width: calc(var(--ib-u) * 700);
  color: #fdb300;
  font-family: 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;
  font-size: calc(var(--ib-u) * 28);
  line-height: 1.2;
  text-align: center;
  text-shadow: 0 1px 2px #000;
}
.native-inputbox__hint {
  position: absolute;
  left: calc(var(--ib-u) * 682);
  top: calc(var(--ib-u) * 370);
  width: calc(var(--ib-u) * 700);
  color: #bfe3ee;
  font-family: 'GFNotoSansHansMedium', 'GFNotoSansHans', 'Noto Sans SC', sans-serif;
  font-size: calc(var(--ib-u) * 24);
  line-height: 1.2;
  text-align: center;
  text-shadow: 0 1px 2px #000;
}
.native-inputbox__buttons {
  position: absolute;
  left: calc(var(--ib-u) * 817);
  top: calc(var(--ib-u) * 414.5);
  width: calc(var(--ib-u) * 403);
  height: calc(var(--ib-u) * 523);
}
.native-inputbox__key {
  position: absolute;
  width: calc(var(--ib-u) * 121);
  height: calc(var(--ib-u) * 127);
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
}
.native-inputbox__key:focus-visible {
  outline: 2px solid #fdb300;
  outline-offset: 2px;
}
.native-inputbox__key-bg {
  position: absolute;
  inset: 0;
  width: calc(var(--ib-u) * 121);
  height: calc(var(--ib-u) * 127);
  object-fit: fill;
  transition-property: filter, opacity;
  transition-timing-function: linear;
}
.native-inputbox__num {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #f5f6f5;
  font-family: 'GFNovecentowideMedium', 'Bahnschrift', 'Arial Narrow', sans-serif;
  font-size: calc(var(--ib-u) * 58);
  font-weight: 400;
  line-height: 1;
  text-shadow: 0 1px 2px #000;
}
.native-inputbox__del {
  position: absolute;
  left: calc(var(--ib-u) * 33);
  top: calc(var(--ib-u) * 64);
  width: calc(var(--ib-u) * 55);
  height: calc(var(--ib-u) * 34);
  object-fit: fill;
}
.native-inputbox__confirm {
  position: absolute;
  left: calc(var(--ib-u) * 33);
  top: calc(var(--ib-u) * 48.5);
  width: calc(var(--ib-u) * 54);
  height: calc(var(--ib-u) * 37);
  object-fit: fill;
}
</style>
