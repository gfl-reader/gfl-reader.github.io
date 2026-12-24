<script setup lang="ts">
import {
  computed, onMounted, onUnmounted, ref, watch,
} from 'vue';
import COMMON_EFFECT_ASSETS from '../../data/common-effect-assets.json';
import {
  createRainParticles, createSnowParticles, type WeatherParticle,
} from './weatherFx';

const props = defineProps<{
  codes: string[];
  reduceMotion?: boolean;
  animationSpeed?: number;
  ambientEffects?: boolean;
}>();
const NATIVE_ITEM_CODES = new Set([
  'Medal_item', 'Saga_Ai_item', 'Saga_Junko_item', 'Saga_Lily_item', 'Saga_Saki_item',
  'Saga_Sakura_item', 'Saga_Tae_item', 'Saga_Yugiri_item',
]);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const heatVisible = ref(false);
const NPC_NEWS_CODE = /^NPC_TV_\d+$/;
/** Native `Image_BG` news plates: one full-screen backdrop behind the VN UI. */
const nativeNewsImages = computed(() => {
  const catalog = COMMON_EFFECT_ASSETS.codes as Record<string, {
    file: string;
    uses: { kind: string }[];
  }[]>;
  return [...new Set(props.codes)].flatMap((code) => {
    if (!NPC_NEWS_CODE.test(code)) {
      return [];
    }
    const entry = catalog[code]?.find((item) => (
      item.uses.some((use) => use.kind === 'sprite')
    ));
    return entry ? [`${COMMON_EFFECT_ASSETS.root}${entry.file}`] : [];
  });
});
/** Foreground item showcases and one-off static event cut-ins; combine freely. */
const nativeStaticImages = computed(() => {
  const catalog = COMMON_EFFECT_ASSETS.codes as Record<string, {
    file: string;
    uses: { kind: string }[];
  }[]>;
  return [...new Set(props.codes)].flatMap((code) => {
    if (!NATIVE_ITEM_CODES.has(code)
      && code !== '202410_FrontSight' && code !== '202412_Jet_a') {
      return [];
    }
    const entry = catalog[code]?.find((item) => (
      item.uses.some((use) => use.kind === 'sprite')
    ));
    return entry ? [`${COMMON_EFFECT_ASSETS.root}${entry.file}`] : [];
  });
});
let heatTimer: ReturnType<typeof setTimeout> | undefined;
let raf = 0;
let disposed = false;
let last = 0;
let width = 0;
let height = 0;

interface Particle {
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  life: number;
  length?: number;
  width?: number;
  alpha?: number;
  twinkle?: number;
  sway?: number;
  swayFreq?: number;
  color?: readonly [number, number, number];
}

let particles: Particle[] = [];
const oneShotMs: Record<string, number> = {
  AVG_chuxian_yan: 4000,
  CJ_zidan: 300,
  Snowstorm_02: 2500,
  Snowstorm_03: 2500,
  '202407_TVOff': 250,
  '202406_Hit': 2833,
  '202410_Nele_2': 2500,
  CJX_yanhua_bf: 3000,
  '202412_kx_yan': 4000,
  AVG_niuqubw: 3000,
};
let codeStarts: Record<string, number> = {};
const families: Record<string, 'rain' | 'snow' | 'speed' | 'bubble' | 'gold' | 'smoke' | 'dust' | 'petal' | 'zidan' | 'ash' | 'ribbon' | 'fire'> = {
  CJ_rain: 'rain',
  AVG_xiaxue: 'snow',
  CJ_snow: 'snow',
  Snowstorm_02: 'snow',
  Snowstorm_03: 'snow',
  CJ_suduxian: 'speed',
  AVG_qipao: 'bubble',
  changjing_huafen: 'gold',
  AVG_chuxian_yan: 'smoke',
  CJX_xm_yan: 'smoke',
  CJ_WC_piaofu: 'dust',
  AVG_yinghua: 'petal',
  AVG_yinghua_bai: 'petal',
  CJ_zidan: 'zidan',
  AVG_hui: 'ash',
  CJ_piaodai: 'ribbon',
  CJ_fire: 'fire',
  '202412_kx_yan': 'fire',
};

function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function rebuild() {
  const active = props.codes.filter((code) => !code.endsWith('_destroy'));
  const kinds = new Set(active.map((code) => families[code]).filter(Boolean));
  const next: Particle[] = [];
  kinds.forEach((kind) => {
    if (kind === 'rain') {
      next.push(...(createRainParticles() as WeatherParticle[]));
      return;
    }
    if (kind === 'snow') {
      next.push(...(createSnowParticles() as WeatherParticle[]));
      return;
    }
    let count = 70;
    if (kind === 'smoke') count = 38;
    if (kind === 'ash') count = 64;
    if (kind === 'ribbon') count = 26;
    if (kind === 'fire') count = 58;
    for (let i = 0; i < count; i += 1) {
      const r1 = rand(i + kind.length * 99);
      const r2 = rand(i * 2.3 + kind.length);
      const r3 = rand(i * 5.1 + 7);
      next.push({
        kind,
        x: r1,
        y: r2,
        vx: (r3 - 0.5) * 0.04,
        vy: r3,
        size: 0.4 + r1 * 1.6,
        phase: r2 * Math.PI * 2,
        life: 0.2 + r3 * 0.8,
      });
    }
  });
  particles = next;
}

function render(now: number) {
  if (disposed) {
    return;
  }
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (w !== width || h !== height) {
      width = w;
      height = h;
      canvas.width = w;
      canvas.height = h;
    }
    const speed = Math.max(0, props.animationSpeed ?? 100) / 100;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * speed;
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    ctx.clearRect(0, 0, cw, ch);
    const live = props.codes.filter((code) => (
      code in oneShotMs ? now - (codeStarts[code] ?? now) < oneShotMs[code] : true
    ));
    const liveKinds = new Set<string>(live.map((code) => families[code]).filter(Boolean));
    if (live.length === 0) {
      raf = 0;
      return;
    }
    if (live.includes('RedScreen')) {
      ctx.fillStyle = 'rgba(127,0,0,0.36)';
      ctx.fillRect(0, 0, cw, ch);
    }
    if (live.includes('202407_TVOff')) {
      const progress = Math.min(1, (now - (codeStarts['202407_TVOff'] ?? now)) / 250);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = `rgba(245,248,255,${1 - progress * 0.7})`;
      const lineH = Math.max(1, ch * 0.5 * (1 - progress));
      const lineW = cw * (1 - progress * 0.92);
      ctx.fillRect((cw - lineW) / 2, (ch - lineH) / 2, lineW, lineH);
    }
    if (live.includes('202406_Hit')) {
      const elapsed = now - (codeStarts['202406_Hit'] ?? now);
      const fade = Math.max(0, 1 - elapsed / 1800);
      ctx.fillStyle = `rgba(255,132,28,${0.25 * fade})`;
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = `rgba(255,236,190,${0.7 * fade})`;
      ctx.lineWidth = 3;
      for (let ray = 0; ray < 24; ray += 1) {
        const angle = ray * (Math.PI / 12);
        const inner = 60 + elapsed * 0.12;
        ctx.beginPath();
        ctx.moveTo(cw / 2 + Math.cos(angle) * inner, ch / 2 + Math.sin(angle) * inner);
        ctx.lineTo(cw / 2 + Math.cos(angle) * cw, ch / 2 + Math.sin(angle) * cw);
        ctx.stroke();
      }
    }
    if (live.includes('202410_Nele_2')) {
      const elapsed = now - (codeStarts['202410_Nele_2'] ?? now);
      const flash = Math.max(0, 1 - elapsed / 1700);
      const gradient = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw * 0.65);
      gradient.addColorStop(0, `rgba(235,247,255,${0.8 * flash})`);
      gradient.addColorStop(0.45, `rgba(132,180,255,${0.28 * flash})`);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, cw, ch);
    }
    if (live.includes('202412_LIVE')) {
      ctx.fillStyle = 'rgba(20,34,48,0.18)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = 'rgba(230,240,255,0.05)';
      for (let y = (now * 0.03) % 4; y < ch; y += 4) ctx.fillRect(0, y, cw, 1);
      ctx.fillStyle = 'rgba(190,25,30,0.82)';
      ctx.fillRect(cw - 92, ch - 44, 72, 24);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('LIVE', cw - 76, ch - 27);
    }
    if (live.includes('CJX_yanhua_bf')) {
      const elapsed = now - (codeStarts.CJX_yanhua_bf ?? now);
      const colors = ['255,190,80', '255,90,130', '130,220,255', '190,255,150'];
      for (let burst = 0; burst < 5; burst += 1) {
        const age = (elapsed + burst * 260) % 1400;
        if (age <= 1150) {
          const bx = cw * (0.18 + 0.16 * burst);
          const by = ch * (0.24 + 0.08 * (burst % 2));
          const radius = 8 + age * 0.17;
          ctx.strokeStyle = `rgba(${colors[burst]},${Math.max(0, 1 - age / 1150)})`;
          ctx.lineWidth = 1.5;
          for (let spoke = 0; spoke < 18; spoke += 1) {
            const angle = spoke * (Math.PI / 9);
            ctx.beginPath();
            ctx.moveTo(
              bx + Math.cos(angle) * radius * 0.55,
              by + Math.sin(angle) * radius * 0.55,
            );
            ctx.lineTo(bx + Math.cos(angle) * radius, by + Math.sin(angle) * radius + age * 0.025);
            ctx.stroke();
          }
        }
      }
    }
    const itemCode = live.find((code) => (
      (code === 'Medal_item' || code.endsWith('_item')) && !NATIVE_ITEM_CODES.has(code)
    ));
    if (itemCode) {
      const elapsed = now - (codeStarts[itemCode] ?? now);
      const appear = Math.min(1, elapsed / 700);
      const bob = Math.sin(now * 0.0016) * ch * 0.008;
      const size = Math.min(cw, ch) * 0.34 * (0.78 + 0.22 * appear);
      const cx = cw / 2;
      const cy = ch * 0.46 + bob;
      const palettes: Record<string, [string, string]> = {
        Medal_item: ['255,205,110', '255,115,40'],
        Saga_Ai_item: ['255,170,210', '230,80,130'],
        Saga_Junko_item: ['220,225,240', '120,130,180'],
        Saga_Lily_item: ['190,245,220', '70,170,130'],
        Saga_Saki_item: ['245,160,140', '180,75,60'],
        Saga_Sakura_item: ['255,190,220', '230,120,165'],
        Saga_Tae_item: ['200,200,255', '110,100,220'],
        Saga_Yugiri_item: ['255,225,170', '210,150,60'],
      };
      const [light, dark] = palettes[itemCode] ?? ['220,230,240', '110,140,170'];
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 1.35);
      halo.addColorStop(0, `rgba(${light},${0.5 * appear})`);
      halo.addColorStop(0.5, `rgba(${dark},${0.22 * appear})`);
      halo.addColorStop(1, `rgba(${dark},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, cw, ch);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(elapsed * 0.0012) * 0.04);
      ctx.fillStyle = `rgba(18,24,38,${0.86 * appear})`;
      ctx.strokeStyle = `rgba(${light},${0.92 * appear})`;
      ctx.lineWidth = Math.max(2, size * 0.018);
      ctx.beginPath();
      const half = size / 2;
      ctx.moveTo(-half + size * 0.12, -half);
      ctx.lineTo(half, -half);
      ctx.lineTo(half, half - size * 0.12);
      ctx.lineTo(half - size * 0.12, half);
      ctx.lineTo(-half, half);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const emblem = ctx.createLinearGradient(-half, -half, half, half);
      emblem.addColorStop(0, `rgba(${light},${appear})`);
      emblem.addColorStop(1, `rgba(${dark},${appear})`);
      ctx.fillStyle = emblem;
      ctx.beginPath();
      const points = itemCode === 'Medal_item' ? 8 : 6;
      for (let point = 0; point < points * 2; point += 1) {
        const angle = point * (Math.PI / points) - Math.PI / 2;
        const radius = size * (point % 2 === 0 ? 0.24 : 0.12);
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (point === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    particles.forEach((particle, index) => {
      const p = { ...particle };
      if (!liveKinds.has(p.kind)) {
        return;
      }
      if (p.kind === 'rain') {
        // Weather fallbacks carry viewport-normalized speeds (heights/s).
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > 1.02) {
          p.y = -p.length! - 0.02 + (p.y - 1.02);
        }
        if (p.x < -0.1) p.x += 1.2;
        if (p.x > 1.1) p.x -= 1.2;
      } else if (p.kind === 'snow') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > 1.06) {
          p.y = -0.06 + (p.y - 1.06);
        }
        if (p.x < -0.08) p.x += 1.16;
        if (p.x > 1.08) p.x -= 1.16;
      } else {
        p.x += p.vx * dt * 2;
        p.y += p.vy * dt * 0.09;
        if (p.y > 1.08) {
          p.y = -0.08;
        }
        if (p.x < -0.05) {
          p.x = 1.05;
        }
        if (p.x > 1.05) {
          p.x = -0.05;
        }
      }
      const x = p.x * cw;
      const y = p.y * ch;
      const s = p.size;
      if (p.kind === 'rain') {
        const [cr, cg, cb] = p.color ?? [205, 226, 255];
        const lenPx = (p.length ?? 0.1) * ch;
        // Motion-blur slant follows the actual velocity vector, so streaks
        // remain aligned with their travel at every aspect ratio.
        const slant = (p.vx * cw) / (Math.max(0.01, p.vy) * ch);
        ctx.strokeStyle = `rgba(${cr},${cg},${cb},${p.alpha ?? 0.12})`;
        ctx.lineWidth = p.width ?? 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + slant * lenPx, y + lenPx);
        ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (p.kind === 'snow') {
        const [cr, cg, cb] = p.color ?? [244, 249, 255];
        const swayX = Math.sin(now * 0.001 * (p.swayFreq ?? 0.9) + p.phase)
          * (p.sway ?? 0.016) * ch;
        const rawAlpha = (p.alpha ?? 0.22)
          + Math.sin(now * 0.0024 + p.phase) * (p.twinkle ?? 0.05);
        const alpha = Math.max(0, Math.min(1, rawAlpha));
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
        ctx.beginPath();
        ctx.arc(x + swayX, y, Math.max(0.55, s * ch), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'speed') {
        const angle = p.phase + now * 0.00015;
        ctx.strokeStyle = `rgba(240,247,255,${0.1 + 0.24 * Math.abs(Math.sin(p.phase + now * 0.016))})`;
        ctx.lineWidth = 1 + s * 0.5;
        ctx.beginPath();
        ctx.moveTo(cw / 2 + Math.cos(angle) * cw * 0.1, ch / 2 + Math.sin(angle) * ch * 0.08);
        const dx = cw * (0.45 + p.life * 0.4);
        const dy = ch * (0.38 + p.life * 0.3);
        ctx.lineTo(cw / 2 + Math.cos(angle) * dx, ch / 2 + Math.sin(angle) * dy);
        ctx.stroke();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = `rgba(90,225,244,${0.25 + 0.25 * p.life})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + Math.sin(now * 0.001 + p.phase) * 11, y, 4 + s * 3, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'gold' || p.kind === 'dust') {
        ctx.fillStyle = p.kind === 'gold'
          ? `rgba(255,220,140,${0.25 + 0.45 * Math.abs(Math.sin(now * 0.002 + p.phase))})`
          : `rgba(225,220,205,${0.06 + 0.16 * p.life})`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(now * 0.0005 + p.phase) * 14, y, s * (p.kind === 'dust' ? 4 : 1.2), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke') {
        const r = 18 + s * 16 + p.life * 28;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(205,208,210,${0.08 * p.life})`);
        grad.addColorStop(1, 'rgba(205,208,210,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.phase + now * 0.001);
        ctx.fillStyle = props.codes.includes('AVG_yinghua_bai')
          ? 'rgba(255,250,248,0.78)' : 'rgba(255,176,196,0.75)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4 + s, 1.5 + s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'zidan') {
        ctx.strokeStyle = `rgba(255,244,190,${0.22 + 0.4 * Math.abs(Math.sin(p.phase + now * 0.006))})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 26 * s, y - 4 * s);
        ctx.stroke();
      } else if (p.kind === 'ash') {
        ctx.fillStyle = `rgba(155,158,162,${0.12 + 0.2 * Math.abs(Math.sin(p.phase + now * 0.0012))})`;
        ctx.fillRect(x + Math.sin(now * 0.0004 + p.phase) * 22, y, s * 1.4, s * 1.4);
      } else if (p.kind === 'ribbon') {
        ctx.strokeStyle = `rgba(235,240,248,${0.05 + 0.08 * p.life})`;
        ctx.lineWidth = 4 + s * 3;
        ctx.beginPath();
        const wave = Math.sin(now * 0.0008 + p.phase) * 28;
        ctx.moveTo(x - 80, y + wave);
        ctx.bezierCurveTo(x - 20, y - 60 + wave, x + 30, y + 80 - wave, x + 110, y + wave * 0.4);
        ctx.stroke();
      } else if (p.kind === 'fire') {
        const fx = cw * 0.5 + (p.x - 0.5) * cw * 0.16 + Math.sin(now * 0.005 + p.phase) * 8;
        const fy = ch * 0.78 - ((p.y + now * 0.00035 * (0.5 + p.life)) % 1) * ch * 0.3;
        const heat = 1 - Math.min(1, Math.max(0, (ch * 0.78 - fy) / (ch * 0.3)));
        const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, 12 + s * 14);
        glow.addColorStop(0, `rgba(255,${Math.round(110 + heat * 130)},25,${0.08 + heat * 0.3})`);
        glow.addColorStop(0.5, `rgba(255,90,20,${0.05 + heat * 0.12})`);
        glow.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, 12 + s * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      particles[index] = p;
    });
  }
  raf = requestAnimationFrame(render);
}

function restart() {
  const now = performance.now();
  const nextStarts: Record<string, number> = {};
  new Set(props.codes).forEach((code) => {
    nextStarts[code] = props.codes.filter((entry) => entry === code).length
      !== (code in codeStarts ? 1 : 0) ? now : (codeStarts[code] ?? now);
  });
  codeStarts = nextStarts;
  if (heatTimer !== undefined) {
    clearTimeout(heatTimer);
    heatTimer = undefined;
  }
  const speed = Math.max(25, props.animationSpeed ?? 100);
  heatVisible.value = props.codes.includes('AVG_niuqubw') && props.ambientEffects !== false
    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0;
  if (heatVisible.value) {
    heatTimer = setTimeout(() => {
      heatVisible.value = false;
      heatTimer = undefined;
    }, Math.round(3000 * (100 / speed)));
  }
  rebuild();
  if (raf !== 0) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  if (props.codes.length > 0 && props.ambientEffects !== false
    && !props.reduceMotion && (props.animationSpeed ?? 100) > 0) {
    last = performance.now();
    raf = requestAnimationFrame(render);
  } else {
    const context = canvasRef.value?.getContext('2d');
    if (context && canvasRef.value) {
      context.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    }
  }
}

watch(() => [
  props.codes.join('|'), props.reduceMotion, props.animationSpeed, props.ambientEffects,
], restart);
onMounted(() => { disposed = false; restart(); });
onUnmounted(() => {
  disposed = true;
  if (heatTimer !== undefined) {
    clearTimeout(heatTimer);
    heatTimer = undefined;
  }
  cancelAnimationFrame(raf);
});
</script>

<template>
  <!-- Opaque native Image_BG plates live in one isolated stacking context
       below the VN UI so they can never cover dialogue, portraits or toolbar. -->
  <div class="common-fx-backdrop" aria-hidden="true">
    <img v-for="source in nativeNewsImages" :key="`${source}-${codes.length}`"
      v-show="ambientEffects !== false && !reduceMotion && (animationSpeed ?? 100) > 0"
      class="native-news-layer" :src="source" alt="">
  </div>
  <!-- Translucent filter/particle overlays intentionally render over the
       textbox (native weather, tints, heat haze, static cut-ins). -->
  <canvas v-show="codes.length > 0 && ambientEffects !== false" ref="canvasRef"
    class="common-effects-layer" aria-hidden="true"></canvas>
  <div v-if="heatVisible" class="common-heat-haze" aria-hidden="true"></div>
  <svg v-if="heatVisible" class="common-heat-defs" aria-hidden="true">
    <filter id="common-heat-distort" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.027" numOctaves="2"
        seed="3" result="heatNoise">
        <animate attributeName="baseFrequency"
          values="0.009 0.027;0.013 0.041;0.009 0.027"
          :dur="`${(1.8 * (100 / Math.max(25, animationSpeed ?? 100))).toFixed(2)}s`"
          repeatCount="indefinite" />
      </feTurbulence>
      <feDisplacementMap in="SourceGraphic" in2="heatNoise" scale="16"
        xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>
    <img v-for="source in nativeStaticImages" :key="`${source}-${codes.length}`"
      v-show="ambientEffects !== false && !reduceMotion && (animationSpeed ?? 100) > 0"
      class="native-static-layer" :src="source" alt="">
</template>

<style scoped>
.common-fx-backdrop {
  position: absolute;
  inset: 0;
  /* Isolated stacking context below .story (portraits/dialogue), the toolbar
   * and the timeline: opaque news plates cannot escape above the VN UI. */
  z-index: var(--z-backdrop-fx, 1);
  isolation: isolate;
  pointer-events: none;
}
.common-effects-layer {
  position: absolute;
  inset: 0;
  z-index: var(--z-filter-fx, 5);
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.common-heat-haze {
  position: absolute;
  inset: 0;
  z-index: calc(var(--z-filter-fx, 5) + 1);
  pointer-events: none;
  backdrop-filter: url(#common-heat-distort);
  -webkit-backdrop-filter: url(#common-heat-distort);
}
.common-heat-defs {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}
.native-news-layer {
  position: absolute;
  inset: 0;
  /* Native Image_BG node: lowest layer inside the backdrop stack. */
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
}
.native-static-layer {
  position: absolute;
  inset: 0;
  z-index: calc(var(--z-filter-fx, 5) + 2);
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
}
</style>
