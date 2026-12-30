<script setup lang="ts">
import {
  computed, nextTick, onMounted, onUnmounted, ref,
} from 'vue';

import { preloadedVideoUrl } from '../../story/assetCache';
import { isCompactViewport } from '../../story/readerLayout';
import { settings } from '../../story/settings';
import { forceLandscapeActive, logicalViewportSize } from '../../story/viewport';
import { credits2StageGeometry } from './NativeOldEdCreditsLayer.vue';
import {
  SLOW_SHOCK_CREDITS, SLOW_SHOCK_FILM_DURATION, SLOW_SHOCK_FILM_START,
  SLOW_SHOCK_LYRIC_DELAY_SECONDS, SLOW_SHOCK_OUTRO_LENGTH, clamp01, easeSlowShockTween,
  sampleHermite, sampleLinear, slowShockLineHeightPx, uguiTextAlignment, type HermiteKey,
} from '../../story/slowShockCredits';
import { storyVideoSrc } from '../../story/storyVideoRuntime';

const props = defineProps<{
  /** performance.now() timestamp when the raw BGM_23S_ED line started the song. */
  songStartedAt: number | null;
  /** Set for the blocking Credits2 presentation; omitted for the early lyric overlay. */
  creditsStartedAt?: number | null;
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  /** All closing cards have reached the end of the native 285.17s timeline. */
  (event: 'complete'): void;
}>();

const DATA = SLOW_SHOCK_CREDITS;
const isFull = computed(() => typeof props.creditsStartedAt === 'number');

const rootEl = ref<HTMLElement | null>(null);
const videoEl = ref<HTMLVideoElement | null>(null);
const nowMs = ref(typeof performance === 'undefined' ? 0 : performance.now());
const stageScale = ref(1);
const stagePlacement = ref<Record<string, string>>({});
const videoEndedAt = ref<number | null>(null);
/** Actual performance.now() when the film started playing after metadata was ready. */
const filmPlaybackStartedAt = ref<number | null>(null);
const filmStartPosition = ref(0);
const videoSrc = preloadedVideoUrl(storyVideoSrc('2023SpringEd_2'));
let rafHandle: number | undefined;
let videoStartTimer: ReturnType<typeof setTimeout> | undefined;
let resizeObserver: ResizeObserver | undefined;
let completeSent = false;

const videoOffset = computed(() => props.creditsStartedAt ?? 0);
const predictedVideoEndAt = computed(() => {
  if (filmPlaybackStartedAt.value !== null) {
    return filmPlaybackStartedAt.value
      + (SLOW_SHOCK_FILM_DURATION - filmStartPosition.value) * 1000;
  }
  return videoOffset.value
    + SLOW_SHOCK_FILM_START * 1000
    + SLOW_SHOCK_FILM_DURATION * 1000;
});

const stageStyle = computed(() => ({
  ...stagePlacement.value,
  transform: `translate(-50%, -50%) scale(${stageScale.value})`,
}));
const songTime = computed(() => {
  if (props.songStartedAt === null) {
    return -1;
  }
  return (nowMs.value - props.songStartedAt) / 1000;
});
/** Audible singing starts one second after the raw BGM cue. */
const lyricTime = computed(() => songTime.value - SLOW_SHOCK_LYRIC_DELAY_SECONDS);
const creditsTime = computed(() => {
  if (!isFull.value) {
    return -1;
  }
  return (nowMs.value - videoOffset.value) / 1000;
});

function measureStage() {
  const el = rootEl.value;
  const innerWidth = window.innerWidth || 0;
  const innerHeight = window.innerHeight || 0;
  const logical = logicalViewportSize(innerWidth, innerHeight);
  const forceLandscape = forceLandscapeActive();
  const compact = typeof document !== 'undefined'
    && (document.documentElement.dataset.logicalCompact === 'true'
      || forceLandscape
      || isCompactViewport(logical.width, logical.height));
  const geometry = credits2StageGeometry({
    width: el?.clientWidth || 0,
    height: el?.clientHeight || 0,
    innerWidth,
    innerHeight,
    logicalWidth: logical.width,
    logicalHeight: logical.height,
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    visualViewport: window.visualViewport,
    forceLandscape,
    compact,
  });
  stageScale.value = geometry.scale;
  // Only compact/mobile/rotated layouts get explicit left/top; desktop keeps
  // the native CSS 50%/50% + translate(-50%,-50%) scale(...) positioning.
  stagePlacement.value = geometry.left === null || geometry.top === null
    ? {}
    : { left: `${geometry.left}px`, top: `${geometry.top}px` };
}

function onViewportResize() {
  measureStage();
}

function startFilm(startedAt = performance.now()) {
  const video = videoEl.value;
  if (!video || filmPlaybackStartedAt.value !== null) {
    return;
  }
  // Native CommonTopStoryVideoPlayer activates on the timeline at 16.133s:
  // play from frame 0 only once the opening event/studio/title cards finish.
  filmStartPosition.value = 0;
  filmPlaybackStartedAt.value = startedAt;
  videoEndedAt.value = null;
  try {
    video.currentTime = 0;
  } catch (_) {
    // A very early metadata event can still throw; playback below retries.
  }
  video.muted = true;
  try {
    video.play()?.catch(() => { /* muted autoplay normally succeeds */ });
  } catch (_) {
    // Browser refusing muted autoplay: the predicted clock still closes the film.
  }
}

function setupFilm() {
  if (!isFull.value) {
    return;
  }
  const delayMs = SLOW_SHOCK_FILM_START * 1000;
  videoStartTimer = setTimeout(() => {
    const video = videoEl.value;
    if (!video) {
      return;
    }
    if (video.readyState >= 1) {
      startFilm(performance.now());
    } else {
      video.addEventListener('loadedmetadata', () => {
        if (!videoEndedAt.value) {
          startFilm(performance.now());
        }
      }, { once: true });
    }
  }, delayMs);
}

function onVideoEnded() {
  videoEndedAt.value = performance.now();
}

function tick(now: number) {
  nowMs.value = now;
  if (isFull.value && !completeSent) {
    const endAt = videoEndedAt.value ?? predictedVideoEndAt.value;
    if ((now - endAt) / 1000 >= SLOW_SHOCK_OUTRO_LENGTH) {
      completeSent = true;
      emit('complete');
    }
  }
  rafHandle = requestAnimationFrame(tick);
}

function boxStyle(
  pivotX: number,
  pivotY: number,
  width: number,
  height: number,
  pivotU: number,
  pivotV: number,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    left: `${1024 + pivotX - pivotU * width}px`,
    top: `${576 - pivotY - (1 - pivotV) * height}px`,
    width: `${width}px`,
    height: `${height}px`,
    ...extra,
  };
}

function tweenValue(
  item: { pivotX: number; pivotY: number; tweens: ReadonlyArray<{
    mode: number; duration: number; delay: number; from: number; to: number; ease: number;
  }> },
  mode: number,
  fallback: number,
  localTime: number,
): number {
  const matching = item.tweens.filter((tween) => tween.mode === mode);
  if (matching.length === 0) {
    return fallback;
  }
  let value = fallback;
  matching.forEach((tween) => {
    const progress = tween.duration > 0
      ? clamp01((localTime - tween.delay) / tween.duration)
      : 1;
    value = tween.from + (tween.to - tween.from) * easeSlowShockTween(tween.ease, progress);
  });
  return value;
}

// ---------- Opening event-logo cards (TweenPlay records) ----------
const logoVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.timings.logo.start
  && creditsTime.value < DATA.timings.logo.end);
const logoRender = computed(() => {
  if (!logoVisible.value) {
    return [];
  }
  const local = creditsTime.value - DATA.timings.logo.start;
  return DATA.intro.logo.map((item) => {
    const x = tweenValue(item, 0, item.pivotX, local);
    const y = tweenValue(item, 1, item.pivotY, local);
    const alpha = clamp01(tweenValue(item, 3, 1, local));
    return {
      key: item.key,
      src: item.src,
      name: item.name,
      preserveAspect: item.preserveAspect,
      style: boxStyle(x, y, item.width, item.height, item.pivotU, item.pivotV, {
        opacity: `${alpha}`,
        transformOrigin: `${item.pivotU * 100}% ${item.pivotV * 100}%`,
      }),
    };
  });
});

// ---------- Produce cards: sunborn / Mica Team native Animator clips ----------
const produceVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.timings.produce.start
  && creditsTime.value < DATA.timings.produce.end);
const produceOpacity = computed(() => {
  if (!produceVisible.value) {
    return 0;
  }
  return clamp01(sampleHermite(DATA.intro.produceCanvasGroupAlpha, creditsTime.value));
});
const produceLocal = computed(() => creditsTime.value - DATA.timings.produce.start);

const sunbornRender = computed(() => {
  if (!produceVisible.value) {
    return [];
  }
  const local = produceLocal.value;
  const sun = DATA.intro.sunborn;
  const curves = sun.curves as unknown as Record<string, Array<[number, number]>>;
  const picDy = sampleLinear(sun.picDy as unknown as Array<[number, number]>, local);
  return sun.elements.map((el) => {
    const base = el.scaleCurve;
    const sx = sampleLinear(curves[String(base)], local);
    const sy = sampleLinear(curves[String(base + 1)], local);
    const pivotX = sun.centerX + el.anchorX;
    const pivotY = sun.centerY + picDy + el.anchorY;
    return {
      key: el.key,
      src: el.src,
      name: el.name,
      style: boxStyle(pivotX, pivotY, el.width, el.height, el.pivotU, el.pivotV, {
        transform: `scale(${sx}, ${sy})`,
        transformOrigin: `${el.pivotU * 100}% ${el.pivotV * 100}%`,
      }),
    };
  });
});
const sunbornNameRender = computed(() => {
  if (!produceVisible.value) {
    return null;
  }
  const sun = DATA.intro.sunborn;
  const curves = sun.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clamp01(sampleLinear(curves[String(sun.name.alphaCurve)], produceLocal.value));
  if (alpha <= 0) {
    return null;
  }
  return {
    src: sun.name.src,
    style: boxStyle(
      sun.centerX + sun.name.x,
      sun.centerY + sun.name.y,
      sun.name.width,
      sun.name.height,
      0.5,
      0.5,
      { opacity: `${alpha}` },
    ),
  };
});

const micaRender = computed(() => {
  if (!produceVisible.value) {
    return [];
  }
  const local = produceLocal.value;
  const { mica } = DATA.intro;
  const curves = mica.curves as unknown as Record<string, Array<[number, number]>>;
  const scaleX = sampleLinear(curves['0'], local);
  const scaleY = sampleLinear(curves['1'], local);
  const picY = sampleLinear(curves['31'], local);
  return mica.elements.map((el) => {
    const cx = sampleLinear(curves[String(el.curveX)], local);
    const cy = sampleLinear(curves[String(el.curveY)], local);
    const width = scaleX * sampleLinear(curves[String(el.curveW)], local);
    const height = scaleY * sampleLinear(curves[String(el.curveH)], local);
    const pivotX = mica.centerX + scaleX * cx;
    const pivotY = mica.centerY + picY + scaleY * cy;
    return {
      key: el.key,
      src: el.src,
      name: el.name,
      style: boxStyle(pivotX, pivotY, width, height, 0.5, 0.5),
    };
  });
});
const micaNameRender = computed(() => {
  if (!produceVisible.value) {
    return null;
  }
  const { mica } = DATA.intro;
  const curves = mica.curves as unknown as Record<string, Array<[number, number]>>;
  const alpha = clamp01(sampleLinear(curves[String(mica.name.alphaCurve)], produceLocal.value));
  if (alpha <= 0) {
    return null;
  }
  return {
    src: mica.name.src,
    style: boxStyle(
      mica.centerX + mica.name.x,
      mica.centerY + mica.name.y,
      mica.name.width,
      mica.name.height,
      0.5,
      0.5,
      { opacity: `${alpha}` },
    ),
  };
});

// ---------- Girls' Frontline title card ----------
const gfVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.timings.texGf.start
  && creditsTime.value < DATA.timings.texGf.end);
const gfOpacity = computed(() => {
  if (!gfVisible.value) {
    return 0;
  }
  return clamp01(sampleHermite(DATA.gf.alpha as HermiteKey[], creditsTime.value));
});

// ---------- Text card helpers ----------
interface TextBox { x: number; y: number; w: number; h: number }
const P = DATA.cv.positions as unknown as Record<string, TextBox>;
const EDP = DATA.ed.positions as unknown as Record<string, TextBox>;

function textStyle(
  box: TextBox,
  fontSize: number,
  lineSpacing: number,
  alignment: number,
  family: string,
  color: string,
  shadow: boolean,
  extra: Record<string, string> = {},
): Record<string, string> {
  const { justifyContent, textAlign } = uguiTextAlignment(alignment);
  return boxStyle(box.x, box.y, box.w, box.h, 0.5, 0.5, {
    justifyContent,
    textAlign,
    fontSize: `${fontSize}px`,
    lineHeight: `${slowShockLineHeightPx(family, fontSize, lineSpacing)}px`,
    fontFamily: family,
    color,
    textShadow: shadow ? '2px 1px 0 rgba(0, 0, 0, 0.891)' : 'none',
    ...extra,
  });
}
// ---------- Voice cast card ----------
const cvVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.cv.active.start && creditsTime.value < DATA.cv.active.end);
const cvOpacity = computed(() => {
  if (!cvVisible.value) {
    return 0;
  }
  return clamp01(sampleHermite(DATA.cv.alpha as HermiteKey[], creditsTime.value));
});
const cvStaticStyles = {
  title: textStyle(
    { ...P['CV/Tex_CV'], x: P['CV/Tex_CV'].x + DATA.cv.rootX },
    40,
    1,
    4,
    "'SSFangzheng', serif",
    '#ffffff',
    true,
  ),
  left: textStyle(
    { ...P['CV/Tex_CVListL'], x: P['CV/Tex_CVListL'].x + DATA.cv.rootX },
    35,
    0.75,
    5,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
  right: textStyle(
    { ...P['CV/Tex_CVListR'], x: P['CV/Tex_CVListR'].x + DATA.cv.rootX },
    35,
    0.75,
    3,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
};

// ---------- ED song credits card ----------
const edVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.ed.active.start && creditsTime.value < DATA.ed.active.end);
const edOpacity = computed(() => {
  if (!edVisible.value) {
    return 0;
  }
  return clamp01(sampleHermite(DATA.ed.alpha as HermiteKey[], creditsTime.value));
});
const edStaticStyles = {
  label: textStyle(
    { ...EDP['ED/Tex_ED'], x: EDP['ED/Tex_ED'].x + DATA.ed.rootX },
    32,
    1,
    6,
    "'SSBorda', serif",
    '#9f9f9f',
    true,
  ),
  title: textStyle(
    { ...EDP['ED/Tex_ED_Name'], x: EDP['ED/Tex_ED_Name'].x + DATA.ed.rootX },
    40,
    1,
    6,
    "'SSFangzheng', serif",
    '#ffffff',
    true,
  ),
  producer: textStyle(
    { ...EDP['ED/Tex_ED_Producer'], x: EDP['ED/Tex_ED_Producer'].x + DATA.ed.rootX },
    35,
    0.75,
    0,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
};

// ---------- Acknowledgment / producer cards (empty in EN localization) ----------
const ackVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.ack.active.start && creditsTime.value < DATA.ack.active.end
  && (DATA.ack.title.trim() !== '' || DATA.ack.list.trim() !== ''));
const ackOpacity = computed(() => (ackVisible.value
  ? clamp01(sampleHermite(DATA.ack.alpha as HermiteKey[], creditsTime.value)) : 0));
const ackStaticStyles = {
  title: textStyle(
    {
      x: DATA.ack.rootX, y: 176.4, w: 2048, h: 799.2,
    },
    40,
    1,
    4,
    "'SSFangzheng', serif",
    '#ffffff',
    true,
  ),
  list: textStyle(
    {
      x: DATA.ack.rootX, y: -222.5, w: 2048, h: 576.6,
    },
    35,
    1,
    1,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
};
const prodVisible = computed(() => isFull.value
  && creditsTime.value >= DATA.producer.active.start && creditsTime.value < DATA.producer.active.end
  && (DATA.producer.producer.text.trim() !== '' || DATA.producer.company.text.trim() !== ''));
const prodProducerOpacity = computed(() => (prodVisible.value
  ? clamp01(sampleHermite(DATA.producer.producer.alpha as HermiteKey[], creditsTime.value)) : 0));
const prodCompanyOpacity = computed(() => (prodVisible.value
  ? clamp01(sampleHermite(DATA.producer.company.alpha as HermiteKey[], creditsTime.value)) : 0));
// Native Producer root is offset x=929 in the prefab; text transforms sit around x=-631/-632.
const prodTextBaseX = 929 - 631.1;
const prodStaticStyles = {
  producer: textStyle(
    {
      x: prodTextBaseX, y: 0, w: 2048, h: 1152,
    },
    35,
    1,
    4,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
  company: textStyle(
    {
      x: prodTextBaseX - 1.15, y: 0, w: 2048, h: 1152,
    },
    35,
    1,
    4,
    "'SSNotoDemi', sans-serif",
    '#ffffff',
    true,
  ),
};
const gfStyle = textStyle(
  {
    x: 0, y: 0, w: 2048, h: 1152,
  },
  60,
  1,
  4,
  "'SSFangzheng', serif",
  '#dbdbdb',
  false,
);

// ---------- Bottom lyrics (song-clock synced) ----------
const lyricBox = {
  x: 0, y: -506.4, w: 1572.6, h: 121.9,
};
const lyricBaseStyle = textStyle(lyricBox, 44, 0.85, 4, "'SSBorda', serif", '#9a9a9a', true, {
  // Native lyric Text objects are single-line strings (including their
  // surrounding dashes); never let the browser wrap a trailing dash.
  whiteSpace: 'nowrap',
});
const lyricRender = computed(() => DATA.lyrics.map((line) => ({
  key: line.key,
  text: line.text,
  opacity: clamp01(sampleHermite(line.keys as HermiteKey[], lyricTime.value)),
})));

// ---------- Film veil + closing cards anchored to actual/predicted film end ----------
const effectiveVideoEndAt = computed(() => videoEndedAt.value ?? predictedVideoEndAt.value);
const outroTime = computed(() => {
  if (!isFull.value) {
    return -1;
  }
  return (nowMs.value - effectiveVideoEndAt.value) / 1000;
});
const blackAlpha = computed(() => {
  if (!isFull.value) {
    return 0;
  }
  const ct = creditsTime.value;
  if (ct < SLOW_SHOCK_FILM_START) {
    return 1;
  }
  if (outroTime.value >= 0) {
    return 1;
  }
  if (filmPlaybackStartedAt.value === null) {
    return 1;
  }
  // Film time (song-relative picture position) while hidden pre-roll or playing.
  const filmPos = filmStartPosition.value
    + Math.max(0, (nowMs.value - filmPlaybackStartedAt.value) / 1000);
  if (filmPos <= 1.2) return 1;
  if (filmPos <= 4.7667) return 1 + (0.061 - 1) * ((filmPos - 1.2) / (4.7667 - 1.2));
  if (filmPos <= 247.05) return 0.061 + (0 - 0.061) * ((filmPos - 4.7667) / (247.05 - 4.7667));
  if (filmPos <= 250.9167) return 0 + (1 - 0) * ((filmPos - 247.05) / (250.9167 - 247.05));
  return 1;
});
const filmVisible = computed(() => isFull.value
  && creditsTime.value >= SLOW_SHOCK_FILM_START
  && filmPlaybackStartedAt.value !== null
  && videoEndedAt.value === null
  && outroTime.value < 0);

const thanksState = computed(() => {
  if (!isFull.value) {
    return null;
  }
  const start = DATA.outro.filmEndToThanksSeconds;
  const local = outroTime.value - start;
  const t = DATA.outro.thanks;
  if (local < 0 || local > 3.12) {
    return null;
  }
  const reveal = clamp01((local - t.revealStartLocal) / (t.revealEndLocal - t.revealStartLocal));
  const fade = local <= t.fadeStartLocal
    ? 1
    : clamp01((t.fadeEndLocal - local) / (t.fadeEndLocal - t.fadeStartLocal));
  return { width: 600 * reveal, opacity: fade };
});

const gfLogoState = computed(() => {
  if (!isFull.value) {
    return null;
  }
  const local = outroTime.value - DATA.outro.filmEndToEasterEggSeconds;
  if (local < 0 || local > 4.233) {
    return null;
  }
  // Native timeline time when the film ends is 267.133; closing-card keys are absolute.
  const absoluteTimeline = 267.1333 + outroTime.value;
  const alpha = clamp01(
    sampleHermite(DATA.outro.easterEgg.alpha as HermiteKey[], absoluteTimeline),
  );
  return { alpha };
});

const continueState = computed(() => {
  if (!isFull.value) {
    return null;
  }
  const local = outroTime.value - DATA.outro.filmEndToContinueSeconds;
  if (local < 0 || local > 2.933) {
    return null;
  }
  const absoluteTimeline = 267.1333 + outroTime.value;
  const alpha = clamp01(sampleHermite(DATA.outro.continue.alpha as HermiteKey[], absoluteTimeline));
  return { alpha };
});

const thankAgainChinese = computed(() => settings.language === 'zh');
const thankAgainEnglishText = 'Many thanks.';

const thankAgainState = computed(() => {
  if (!isFull.value) {
    return null;
  }
  const local = outroTime.value - DATA.outro.filmEndToThankAgainSeconds;
  if (local < 0 || local > 3.2) {
    return null;
  }
  const curves = DATA.outro.thankAgain.curves as unknown as Record<string, Array<[number, number]>>;
  return {
    local,
    scaleX: sampleLinear(curves['0'], local),
    scaleY: sampleLinear(curves['1'], local),
    thankAlpha: clamp01(sampleLinear(curves['3'], local)),
  };
});

const thanksTextStyle: Record<string, string> = {
  position: 'absolute',
  left: '0px',
  top: '0px',
  width: '615.5px',
  height: '100px',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  textAlign: 'left',
  whiteSpace: 'pre-wrap',
  fontSize: '50px',
  lineHeight: '75px',
  fontFamily: "'SSNotoRegular', sans-serif",
  color: '#ffffff',
  overflow: 'visible',
};
const continueTextStyle = textStyle({
  x: 0, y: 0, w: 2048, h: 1152,
}, 50, 1, 4, "'SSNotoRegular', sans-serif", '#c1c1c1', false);
const thankCnStyle = textStyle({
  x: 0, y: 20.9, w: 706.2, h: 328.4,
}, 80, 1, 4, "'SSNotoDemi', sans-serif", '#ffffff', false);
const thankEnStyle = textStyle(
  {
    x: 0, y: -43.9, w: 706.2, h: 181.37,
  },
  57,
  1,
  4,
  "'SSMohave', sans-serif",
  '#ffffff',
  false,
  { transform: 'scale(1, 0.8)', transformOrigin: '50% 50%' },
);
onMounted(() => {
  measureStage();
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measureStage);
    if (rootEl.value) resizeObserver.observe(rootEl.value);
  }
  window.addEventListener('resize', onViewportResize);
  window.addEventListener('orientationchange', onViewportResize);
  window.visualViewport?.addEventListener('resize', onViewportResize);
  window.visualViewport?.addEventListener('scroll', onViewportResize);
  if (isFull.value) {
    nextTick(setupFilm);
  }
  rafHandle = requestAnimationFrame(tick);
});
onUnmounted(() => {
  if (rafHandle !== undefined) cancelAnimationFrame(rafHandle);
  if (videoStartTimer !== undefined) clearTimeout(videoStartTimer);
  resizeObserver?.disconnect();
  window.removeEventListener('resize', onViewportResize);
  window.removeEventListener('orientationchange', onViewportResize);
  window.visualViewport?.removeEventListener('resize', onViewportResize);
  window.visualViewport?.removeEventListener('scroll', onViewportResize);
  const video = videoEl.value;
  if (video) {
    try { video.pause(); } catch (_) { /* already detached */ }
  }
});
</script>

<template>
  <div ref="rootEl" class="ss-credits-root"
    :class="isFull ? 'ss-full' : 'ss-float'" aria-hidden="true">
    <div class="ss-stage" :style="stageStyle">
      <template v-if="isFull">
        <video ref="videoEl" class="ss-film" :class="{ visible: filmVisible }"
          :src="videoSrc" muted playsinline preload="auto"
          :controls="false" :disable-picture-in-picture="true"
          :disable-remote-playback="true"
          controlslist="nodownload noplaybackrate noremoteplayback nofullscreen"
          @contextmenu.prevent @ended="onVideoEnded"></video>
        <div class="ss-black-veil" :style="{ opacity: `${blackAlpha}` }"></div>

        <div v-if="logoVisible" class="ss-logo-card">
          <img v-for="item in logoRender" :key="item.key" :src="item.src" :alt="item.name"
            :style="item.style" :class="{ contain: item.preserveAspect }" draggable="false" />
        </div>

        <div v-if="produceVisible" class="ss-produce-card"
          :style="{ opacity: `${produceOpacity}` }">
          <div class="ss-sunborn-card">
            <img v-for="item in sunbornRender" :key="item.key" :src="item.src" :alt="item.name"
              :style="item.style" draggable="false" />
            <img v-if="sunbornNameRender" :src="sunbornNameRender.src" alt="Sunborn"
              :style="sunbornNameRender.style" draggable="false" />
          </div>
          <div class="ss-mica-card">
            <img v-for="item in micaRender" :key="item.key" :src="item.src" :alt="item.name"
              :style="item.style" draggable="false" />
            <img v-if="micaNameRender" :src="micaNameRender.src" alt="Mica Team"
              :style="micaNameRender.style" draggable="false" />
          </div>
        </div>

        <div v-if="gfVisible" class="ss-gf-card" :style="{ ...gfStyle, opacity: `${gfOpacity}` }">
          {{ DATA.gf.text }}
        </div>

        <div v-if="cvVisible" class="ss-card ss-cv-card" :style="{ opacity: `${cvOpacity}` }">
          <div class="ss-textbox" :style="cvStaticStyles.title">{{ DATA.cv.title }}</div>
          <div class="ss-textbox" :style="cvStaticStyles.left">{{ DATA.cv.left }}</div>
          <div class="ss-textbox" :style="cvStaticStyles.right">{{ DATA.cv.right }}</div>
        </div>

        <div v-if="edVisible" class="ss-card ss-ed-card" :style="{ opacity: `${edOpacity}` }">
          <div class="ss-textbox" :style="edStaticStyles.label">{{ DATA.ed.label }}</div>
          <div class="ss-textbox" :style="edStaticStyles.title">{{ DATA.ed.title }}</div>
          <div class="ss-textbox" :style="edStaticStyles.producer">{{ DATA.ed.producer }}</div>
        </div>

        <div v-if="ackVisible" class="ss-card ss-ack-card" :style="{ opacity: `${ackOpacity}` }">
          <div class="ss-textbox" :style="ackStaticStyles.title">{{ DATA.ack.title }}</div>
          <div class="ss-textbox" :style="ackStaticStyles.list">{{ DATA.ack.list }}</div>
        </div>

        <div v-if="prodVisible" class="ss-card ss-producer-card">
          <div class="ss-textbox"
            :style="{ ...prodStaticStyles.producer, opacity: `${prodProducerOpacity}` }">
            {{ DATA.producer.producer.text }}
          </div>
          <div class="ss-textbox"
            :style="{ ...prodStaticStyles.company, opacity: `${prodCompanyOpacity}` }">
            {{ DATA.producer.company.text }}
          </div>
        </div>
      </template>

      <div class="ss-lyrics-layer">
        <div v-for="line in lyricRender" :key="line.key" class="ss-textbox ss-lyric-line"
          :style="{ ...lyricBaseStyle, opacity: `${line.opacity}` }">{{ line.text }}</div>
      </div>

      <template v-if="isFull">
        <div v-if="thanksState" class="ss-thanks-mask"
          :style="{ width: `${thanksState.width}px`, opacity: `${thanksState.opacity}` }">
          <div class="ss-textbox" :style="thanksTextStyle">{{ DATA.outro.thanks.text }}</div>
        </div>

        <img v-if="gfLogoState" class="ss-easter-egg-logo"
          src="/credits/old-ed/sprites/crop_11_9072735847254559280.png"
          alt="" :style="{ opacity: `${gfLogoState.alpha}` }" draggable="false" />

        <div v-if="continueState" class="ss-textbox"
          :style="{ ...continueTextStyle, opacity: `${continueState.alpha}` }">
          {{ DATA.outro.continue.text }}
        </div>

        <div v-if="thankAgainState" class="ss-thank-again">
          <img class="ss-thank-kalina"
            src="/credits/old-ed/sprites/crop_11_7315840765538143355.png" alt=""
            :style="{
              opacity: `${thankAgainState.thankAlpha > 0 ? 1 : 1}`,
              transform: `scale(${thankAgainState.scaleX}, ${thankAgainState.scaleY})`,
            }" draggable="false" />
          <div class="ss-thank-thanks" :style="{ opacity: `${thankAgainState.thankAlpha}` }">
            <template v-if="thankAgainChinese">
              <div class="ss-textbox" :style="thankCnStyle">{{ DATA.outro.thankAgain.cn }}</div>
              <div class="ss-textbox" :style="thankEnStyle">{{ DATA.outro.thankAgain.en }}</div>
            </template>
            <div v-else class="ss-textbox" :style="thankCnStyle">{{ thankAgainEnglishText }}</div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style>
@font-face {
  font-family: 'SSBorda';
  src: url('/fonts/old-ed/OldEd-Borda.otf') format('opentype');
  font-display: swap;
}
@font-face {
  font-family: 'SSFangzheng';
  src: url('/fonts/old-ed/OldEd-FZYaSong.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'SSNotoDemi';
  src: url('/fonts/old-ed/OldEd-NotoDemi.otf') format('opentype');
  font-display: swap;
}
@font-face {
  font-family: 'SSNotoRegular';
  src: url('/fonts/slow-shock/SlowShock-NotoRegular.otf') format('opentype');
  font-display: swap;
}
@font-face {
  font-family: 'SSMohave';
  src: url('/fonts/old-ed/OldEd-Mohave.otf') format('opentype');
  font-display: swap;
}
.ss-credits-root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}
.ss-credits-root.ss-full {
  z-index: 20;
  background: #000;
  pointer-events: auto;
}
.ss-credits-root.ss-float {
  z-index: 19;
}
.ss-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 2048px;
  height: 1152px;
  transform-origin: 50% 50%;
  background: transparent;
  overflow: hidden;
}
.ss-full .ss-stage {
  background: #000;
}
.ss-film,
.ss-black-veil {
  position: absolute;
  inset: 0;
  width: 2048px;
  height: 1152px;
}
.ss-film {
  object-fit: fill;
  background: #000;
  opacity: 0;
}
.ss-film.visible {
  opacity: 1;
}
.ss-black-veil {
  background: #000;
  pointer-events: none;
}
.ss-stage img {
  position: absolute;
  display: block;
  max-width: none;
  user-select: none;
  pointer-events: none;
}
.ss-stage img.contain {
  object-fit: contain;
}
.ss-stage > div {
  position: absolute;
  inset: 0;
}
.ss-textbox {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  white-space: pre-wrap;
  overflow: visible;
  font-kerning: normal;
  font-synthesis: none;
  margin: 0;
  padding: 0;
  border: 0;
}
.ss-gf-card {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #dbdbdb;
  font-family: 'SSFangzheng', serif;
  font-size: 60px;
  line-height: 1;
  text-align: center;
  white-space: pre;
}
.ss-lyrics-layer {
  z-index: 50;
  pointer-events: none;
}
.ss-lyric-line {
  /* UGUI horizontal overflow lets the measured native line extend slightly
     past its centered 1572.6px box (e.g. Tex_Lyrics15 is ~25px wider in the
     extracted Borda face); keep the trailing dash visible on one line. */
  overflow: visible;
  white-space: nowrap;
  font-weight: 400;
  letter-spacing: 0;
}
.ss-thanks-mask {
  position: absolute;
  left: 724px;
  top: 526px;
  height: 100px;
  overflow: hidden;
  z-index: 45;
}
.ss-thanks-mask .ss-textbox {
  position: absolute;
  left: 0;
  top: 0;
  width: 615.5px;
  height: 100px;
}
.ss-easter-egg-logo {
  position: absolute;
  left: 822px;
  top: 507px;
  width: 404px;
  height: 138px;
  object-fit: fill;
  z-index: 45;
}
.ss-thank-again {
  position: absolute;
  inset: 0;
  z-index: 46;
}
.ss-thank-kalina {
  position: absolute;
  left: 1729.5px;
  top: 890px;
  width: 175px;
  height: 164px;
  transform-origin: 50% 50%;
  filter: brightness(0.25735294818878174);
}
.ss-thank-thanks {
  position: absolute;
  inset: 0;
}
</style>
