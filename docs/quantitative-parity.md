# Quantitative parity check: live reader vs. archived native story footage

Date: 2026-12-24. Scope: scratch-only measurement. No runtime source,
tests, audio, or tracked assets were changed; the only tracked addition is
this report. Reproducible scripts and raw captures live under
`.scratch/parity-metrics/`; reference clips under `.scratch/youtube-refs/`.

## Reproduce

```powershell
# requires the running Vite reader at http://127.0.0.1:5173/index.html
node .scratch/parity-metrics/capture.mjs all
python .scratch/parity-metrics/compare.py
```

`capture.mjs` drives the real reader in headless Edge over CDP and saves
640×360 JPEG frame streams plus ~40 Hz in-page computed-style logs and
1280×720 PNG stills to `.scratch/parity-metrics/reader/`. `compare.py` decodes
the 640×360 30 fps reference clips, computes masked pixel/temporal/timing
metrics, and writes `.scratch/parity-metrics/results/{summary.json,summary.md,*.csv}`
plus temporal-std heatmaps. Both scripts are deterministic given the
already-downloaded reference clips; captures are fresh recordings.

### References used

- Prologue `startavg/start0.txt`: [Shoul Opening Story Collection](https://www.youtube.com/watch?v=cMjbpHonqd8),
  local clip absolute 00:19.0–00:46.0 (burning CG/eye-open) and 00:47.5–00:65.0 (burning stage).
- Rain `CJ_rain`, `-44-B2-3-D.txt`: [Shoul Mirror Stage Ch I & II](https://www.youtube.com/watch?v=MWFVA_kGg5c),
  abs 04:18:21–04:18:51.
- Snow `AVG_xiaxue`, `-58-1-a2.txt` (**not `-58-1-a1`** — see caveat below):
  [Shoul Slow Shock](https://www.youtube.com/watch?v=MMVBejqrEd0), abs 00:22:20.0–00:22:30.0,
  trimmed to `.scratch/youtube-refs/clips/MMVBejqrEd0-slow-shock-a2-snow-abs22-20-00-22-30-00-360p.mp4`.
- Comm swap/dim, Ground Zero `-24-1-1.txt` lines 26–30: [Shoul Continuum Turbulence](https://www.youtube.com/watch?v=Cora1tKOgbk),
  abs 00:02:35–00:02:50 (clips already in `.scratch/youtube-refs/clips/`).

All are plain story capture with no commentary; H.264 video-only 640×360 30 fps.

## Method and comparability

- Live reader viewport for temporal runs is **640×360** (same as references);
  final inspection stills are 1280×720. Reader temporal streams are JPEG q90–92
  captured with `Page.captureScreenshot`, which runs at ~6–10 fps for
  rain/prologue/comm and ~1 fps for the native snow canvas under headless
  SwiftShader.
- Pixel regions at 640×360: stage top `x0..640, y42..248` (excludes the
  top toolbar and bottom dialogue box, where the reader also has a different
  Timeline/Menu chrome); comm card `x355..530, y55..245`; comm stage speaker
  sample `x170..320, y80..240`.
- **Luma** = 0.2126R+0.7152G+0.0722B. **Temporal std** is per-pixel standard
  deviation over the stated frame window, averaged over the region; it is
  less sensitive to sample rate than per-frame difference. **Mean absdiff per
  second** normalizes frame-pair differences by capture interval. **Active
  fraction** is the fraction of region pixels whose temporal std exceeds 1
  (or 2) gray levels. These are composite-recording metrics: reference
  compression and reader JPEG both add noise, and reference includes native
  toolbar/text motion outside the mask only if it reaches the region.
- Reader timing for transitions comes from DOM logs sampled every 25 ms
  (`performance.now()`), independent of slow screenshots. Absolute start
  alignment between reader press and reference video is not asserted;
  durations/relative order are compared, with ~±0.2 s uncertainty in the
  YouTube timestamp offset and ~±30 ms image sampling for the 30 fps reference.
- No audio was downloaded or compared; all conclusions are visual/temporal.

## Measured results

### 1. Prologue `startavg/start0.txt` — eye-open and first burning CG / Spark

Reference window abs 00:19.0–46.0. Masked top-stage luma baseline 0.00 →
plateau 63.41. Reveal starts at **27.20 s**, reaches 50% at **29.60 s**,
90% at **29.77 s** → **2567 ms** from onset to 90%. (The 1.47 s dense clip
starts before this threshold; full-clip analysis is authoritative here.)

| Measure | Reference | Reader | Delta |
|---|---:|---:|---:|
| Reveal timing anchor | abs 27.20 s | DOM eye overlay first non-null at 751.4 ms (press ~351 ms) | — |
| Background-transform/eye duration | 2567 ms pixel 10→90% | **2649.1 ms** DOM background transform; overlay visible 2023.9 ms | **+82 ms** vs ref rise (DOM) |
| Rise from luma samples | 2567 ms | 2329 ms (screenshot frames at ≥200 ms spacing) | −238 ms (within sampling) |
| Steady-burn ROI mean luma | 68.09 | 70.99 | +2.90 |
| Steady-burn temporal std | ref abs 29.9–32.5 s | reader capture 3424–6004 ms | reader/ref **0.334** |
| Steady mean absdiff per second | ref 30 fps | reader JPEG stream | reader/ref **0.261** |

Reader DOM: background transform ends 2649 ms after eye start; overlay hides
after 2023.9 ms. Spark canvas first has non-zero alpha at **3100.4 ms**
(2349.0 ms after eye start; the script's `delaySeconds=1.7` schedules its
start earlier, then first particles become visible). **Timing of the eye
reveal is close to reference (DOM within ~82 ms; screenshot delta inside
sampling error).** The clear visual gap is **steady burning motion**: reader
CG+ember activity has only ~26–33% of reference temporal variance/rate,
meaning the reference has much stronger continuously animated flames/embers
while the reader frame is mostly static between sparse embers. Highest-value
prologue fix: more/denser animated burning particles and flame movement, not
reveal duration.

### 2. Ambient rain `CJ_rain` — `-44-B2-3-D.txt` line 16

Reference steady slice abs 15504.0–15508.1 (124 frames, 4.10 s), reader
38 frames/4.13 s (median interval 0.10 s).

| Masked stage metric | Reference | Reader | Reader/ref or delta |
|---|---:|---:|---:|
| Mean ROI luma | 74.56 | 74.64 | Δ **+0.09** |
| Static ROI MAE (gray, mid-frame) | — | — | 4.53 |
| Temporal std mean | 3.913 | 2.457 | **0.628** |
| Temporal std p95 | 8.132 | 9.096 | 1.119 |
| Active fraction temporal std>1 | 0.9139 | 0.4623 | **−0.4516 (−49%)** |
| Active fraction temporal std>2 | 0.7507 | 0.3633 | **−0.3874** |
| Mean absdiff per second | 34.557 | 9.727 | **0.281** |

Reader brightness matches well and its brightest streak pixels (p95) reach
reference amplitude, but **the reader procedural rain affects only about half
the stage area with ≥1-level temporal variation and carries roughly 28% of
the reference frame-to-frame motion rate**. Reference rain is denser/wetter
across the skyline. Highest rain fix: increase rain streak coverage/density
and motion continuity; not overall exposure.

### 3. Ambient snow `AVG_xiaxue` — `-58-1-a2.txt` opening snow scene (see note)

Reference abs 00:22:20.0–00:22:30.0 (10.0 s, 295 frames analyzed), reader first
9.81 s of its capture (9 frames; native canvas screenshot median interval
1.23 s). Both at 640×360.

| Masked stage metric | Reference | Reader | Reader/ref or delta |
|---|---:|---:|---:|
| Mean ROI luma | 100.95 | 101.66 | Δ **+0.72** |
| Static ROI MAE (gray, mid-frame) | — | — | 5.83 |
| Temporal std mean | 1.268 | 0.370 | **0.292** |
| Temporal std p95 | 4.074 | 1.571 | **0.386** |
| Active fraction temporal std>1 | 0.4214 | 0.1000 | **−0.3214** |
| Active fraction temporal std>2 | 0.1918 | 0.0324 | −0.1594 |
| Mean absdiff per second | 0.441 | 0.223 | **0.507** |

Reader snow exposure/background match within one level, but the native-like
snow particle canvas moves **roughly one third as much (temporal std) and
touches ~24% as many pixels with meaningful motion**. Fewer/smaller/dimmer
falling flakes than the source capture. Highest snow fix: increase flake
density/size and fall speed; keep the matched exposure.

**Reference correction:** Slow Shock abs 00:04:15–00:04:30 is raw `-58-1-a1`
(vinyl-record intro, then “In the winter of 2047…” with no `AVG_xiaxue` tag).
It was initially mis-labeled as `-58-1-a2`; inspecting the archive showed the
true `-58-1-a2` snowy street (with AVG_xiaxue / “It's snowing again”) starts at
archive title card 00:22:18 and runs 00:22:20.0–00:22:30.0. The metrics above
use the corrected trimmed clip; `.scratch/youtube-refs/report.md` carries the
same correction. Reader capture already targeted `-58-1-a2.txt`.

### 4. Comm screen — `-24-1-1.txt` lines 26→28→30

Reference abs 155–170 s, same Ground Zero dialogue. The card swap is very
fast in the 30 fps recording: baseline card ROI luma 55.67 until abs157.200,
partial 76.19 at157.267, active 133.57 at157.333, stable ~136.3 from157.467
→ **swap divergence→plateau 66.6 ms (2 frames)**. Cyan remote text
(thresholded cyan pixels >20) first at **157.8667 s**, i.e. **533.4 ms after
the new card plateau**, and lasts through164.4667; return to bright stage
speaker begins165.20. Active stage-speaker ROI luma 82.90 vs baseline133.95
→ **dim ratio 0.619**.

Live reader DOM for the corresponding line transition:

- Thompson line/cyan span first at **1295.0 ms** after logger start;
  `.comm-box` loses `comm-dimmed` at **1615.1 ms** → reader enter **320.1 ms**.
  Relative to the reference swap plateau, reader card enters ~**253 ms slower**
  (and reference transition spans only 2 frames).
- Reader cyan text and card enter start together at1295 ms; the card does not
  clear dimmed state until1615 ms. Reference shows **bright new card ~533 ms
  before cyan text**. Thus text/card ordering is reversed/too early by about
  **~0.85 s relative to plateau** even though absolute transitions are both
  visually quick.
- Return to Kalina line: reader `comm-dimmed` on Kalina at **1527.0 ms**;
  reference card dimming starts164.80 and stage is bright by165.20.

Steady image comparison (1280×720 reader stills area-downscaled to640×360
versus reference abs160.0 active and abs168.0 dimmed):

| Measure | Reference | Reader | Delta |
|---|---:|---:|---:|
| Active card ROI mean luma | 136.112 | 140.811 | +4.70 |
| Active card ROI mean RGB (R,G,B) | (128.74,139.79,144.15) | (137.37,142.23,142.57) | R +8.63, G +2.44, B −1.58; card ROI grayscale corr **0.953** |
| Dimmed card ROI mean luma | 71.483 | 77.944 | +6.46 |
| Dimmed/active card luma ratio | 0.5252 | 0.5535 | +0.0284 |
| Stage-speaker ROI active/baseline luma ratio | **0.6189** | **0.9935** | **+0.3746** |

The active yellow card frame bbox is nearly identical: reference
`x356..527, y52..75, 172×24 px` vs reader `x356..527, y51..75, 172×25 px`
(the reader's yellow mask has more saturated pixels: 402 vs 265). Dimmed card
RGB reference `(65.23,73.52,77.69)` vs reader `(73.16,79.51,82.66)`, grayscale
correlation 0.888. Exact values are in `results/summary.json`.

**Highest comm mismatch:** when the remote comm speaker talks, the native
recording visibly dims the live stage speaker (≈38% luma drop in the sample
ROI) while the reader leaves that portrait essentially unchanged (≈0.7%
drop). Card artwork itself is close (corr 0.953; active luma +4.7/136 ≈+3.5%;
dimmed card +9% brighter) and the dimmed/active ratio is within0.028. Next
comm timing fixes: (1) dim stage portrait during comm-active speaker,
(2) enter new comm card faster/harder cut (~67 ms observed reference vs
320 ms reader), and (3) delay cyan text appearance until the new card is
bright (~0.53 s later in reference; currently text starts at line onset).

## Files

- `.scratch/parity-metrics/cdp-lib.mjs`, `capture.mjs`, `compare.py` — capture
  and analysis scripts (scratch only).
- `.scratch/parity-metrics/reader/{prologue,rain,snow,comm}/` — JPEG frame
  streams, `frames.json` timestamps, 25 ms DOM logs, 1280×720 PNG stills.
- `.scratch/parity-metrics/results/` — `summary.json`, `summary.md`,
  `prologue_ref_luma.csv`, `prologue_reader_luma.csv`, `comm_ref_metrics.csv`,
  `comm_reader_swap_metrics.csv`, `comm_reader_return_metrics.csv`, and
  temporal-std heatmaps `{rain,snow}_{ref,reader}_temporal_std_heat.png`.
- `.scratch/youtube-refs/clips/` — corrected snow clip plus prologue, rain,
  comm clips and metadata. `.scratch/youtube-refs/report.md` documents the
  source archive channels and downloads.

## Highest-error concrete mismatches (ordered)

1. **Comm active speaker does not dim stage portrait** — reference ratio
   0.619, reader 0.994; visually dominant difference during remote comm lines.
2. **Rain `CJ_rain` too sparse/insufficiently dynamic** — reader/ref active
   pixel fraction 0.46/0.91 (std>1) and motion rate per second 0.28×.
3. **Snow `AVG_xiaxue` too sparse/weak motion** — temporal std 0.29×,
   active fraction 0.10 vs0.42, rate 0.51× although mean brightness matches.
4. **Prologue burning CG/Spark under-animated** — steady temporal std0.33×,
   rate per second0.26×; eye reveal itself matches within ~0.08 s/2.6 s.
5. **Comm timing ordering** — reference bright card precedes cyan text by
   ~0.53 s; reader enters over0.32 s and renders cyan text at line onset
   (before the active class clears). Card active luma is ~3.5% brighter.

## Caveats / unmeasured

- Cropped/compressed YouTube reference and JPEG reader frames are not
  lossless native pixels; metrics are evidence of relative magnitude and
  timing, not a native frame-by-frame certificate.
- Reader temporal sampling is below30 fps, especially snow native canvas
  (~1 fps); temporal std/active fractions are more reliable than per-frame
  differences. No audio/SFX or full chapter coverage was measured.
- The rope/eye-open overlay periods differ slightly when headless rAF is
  loaded; DOM durations above are the observed live run. The reference
  `prologue_b` (00:47.5–65) burning-stage clip and other ambient codes were
  not part of this metrics pass. Snow reference is only 10 s because the
  archive cuts to classroom at abs1350.0.

## Round 41 tuning update (2026-12-24)

Same 640x360 JPEG q92 ROI/method; see `.scratch/fxmotion/**` for captures and metric tables. These remain relative compressed-video comparisons, not pixel-exact native certificates.

| Live path | Metric | Reference | Before | After | After/ref |
|---|---|---:|---:|---:|---:|
| CJ_rain procedural | mean ROI luma | 75.61 | 75.56 | 76.29 | 1.009 |
| CJ_rain procedural | temporal std mean | 3.913 | 2.307 | 3.717 | 0.950 |
| CJ_rain procedural | active fraction std>1 | 0.914 | 0.422 | 0.886 | 0.970 |
| CJ_rain procedural | active fraction std>2 | 0.751 | 0.314 | 0.688 | 0.917 |
| AVG_xiaxue live native overlay | mean ROI luma | 101.44 | 102.29 | 102.46 | 1.010 |
| AVG_xiaxue live native overlay | temporal std mean | 1.272 | 0.366 | 1.278 | 1.005 |
| AVG_xiaxue live native overlay | active fraction std>1 | 0.422 | 0.100 | 0.399 | 0.946 |
| AVG_xiaxue live native overlay | active fraction std>2 | 0.192 | 0.032 | 0.1995 | 1.039 |
| AVG_xiaxue procedural fallback (blocked texture harness) | temporal std mean | 1.254 | 1.495 | 1.173 | 0.936 |
| AVG_xiaxue procedural fallback (blocked texture harness) | active fraction std>1 | 0.394 | 0.247 | 0.375 | 0.951 |
| AVG_xiaxue procedural fallback (blocked texture harness) | p95 temporal std | 4.059 | 8.732 | 3.908 | 0.963 |

- Rain now combines bright long fast streaks with dense fine drizzle; canvas coverage rose ~2.5% -> ~12.7%. Rain mean absolute difference per second rose 7.24 -> 16.66 (reference 34.56), but per-second absolute differences are cadence-sensitive: headless reader captured ~6 fps versus 30 fps reference, while per-frame reader delta is 2.94 vs reference 1.15. Active fraction >4 is 0.360 vs reference 0.443, so some fine-motion intensity remains below reference.
- Snow is routed through NativeCommonFxOverlay (not the procedural fallback) when native assets load. Snow-only presentation tuning increases particle capacity/emission, uses direct original `xuehua.png` drawing, rounder/larger flakes and slower composited fall/lower alpha to avoid overexposure; native lifetime, size range, prewarm and alpha curve remain preserved. Other emitters (including fire) keep their prior branch. Final live native capture reached ~10.3 fps after removing the per-particle offscreen recolour.
- Snow residual: mean absdiff/sec is 3.90 vs reference 0.435 (per-frame 0.369 vs 0.0145). The archived reference's residual is dominated by slow background/camera/tree drift across a static scene, whereas the reader background is static and motion comes from flakes. Temporal std/active area now match closely, but matching both smooth background delta and cumulative temporal std is unresolved. Procedural fallback residual: mean temporal std -6%, active>1 -5%, active>2 -15%, p50 -20%.
- The comm measurements above are retained as the baseline; comm work is being handled separately and was not modified in this pass. Prologue burning-CG steady motion and fire custom-shader transfer remain open gaps, as do full-corpus traversal and native-frame pixel certification.
