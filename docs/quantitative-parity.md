# Quantitative parity check: live reader vs. archived native story footage

Date: 2026-12-24. Scope: scratch-only measurement. No runtime source,
tests, audio, or tracked assets were changed; the only tracked addition is
this report.
> Update 2026-12-29: the figures in the main body below are the 2026-12-24
> baseline. Later live recaptures are in **Round 130 live recapture** and
> **Round 130 follow-up — weather wiring restoration** at the end of this
> document; those newer sections supersede the rain/snow/comm numbers below.
> Exhaustive chapter-by-chapter native-frame certification remains open. Later
> live recaptures restored the dev server and recalibrated snow to 1450 / 362.5;
> see the Round 133 section at the end of this document.

Reproducible scripts and raw captures live under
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

## Goal round 1 live timing/geometry traces (2026-12-25)

Headless Edge CDP against the existing localhost:5173 reader (1280×720 unless
noted); scripts under `.scratch/round1-audit/` (`live-mask.mjs`,
`live-video.mjs`, `check-live*.mjs`). These are DOM-timing and painted-pixel
checks, not native-frame pixel certificates.

| Effect | Measured live result | Native/expected |
|---|---|---|
| `BlackMask1` fade (`-17-17-2first.txt`, advance on `...Bang!`) | mask opacity 0.0208 @387 ms, 0.0693 @466, 0.2572 @629, 0.4633 @822, 0.6027 @973, 0.8269 @1240, **1.0000 @1394 ms**; old text remains until the opaque frame, new line text commits at 1394 ms | linear 0→1 over 1.0 s + finish gate; measured rise ≈1007 ms from first visible sample to opaque, then next line's `BlackMask2` falls 1.000@1394 →0.7258@2003 →0.1678@2327 →0 |
| Delayed `BlackPoint1` data | 3 cues carry delay 4 s / 3 s / 3 s and `queueFxClip` now adds `delayMs` to the listEffect1 gate | previously played immediately; new gate includes delay |
| `202406_Hudie` | live canvas paints 3,350 sampled pixels inside bbox x528–738, y304–434 at 1280×720 (cell expected x523–757, y207–441 at anchor (640, 323.7)); reduced-motion canvas 0×0 / 0 painted pixels | native 375-unit particle in 10-row atlas; painted bbox lies inside the expected cell |
| `CJX_avg_hb` | DOM image `cj_avg_hb.png` natural 246×251, `object-fit: fill`, opacity 1, box x345 y196 w591 h328 | native quad 945×525 stage units → 590.625×328.125 at 1280×720 (344.7,195.9) |
| `202412_LIVE` | original `202407_tv.png` natural 1024×1024 in native 2048×2880 `contain` box: `[0,-540,1280,1800]` at 1280×720; `[-100,-675,1600,2250]` at 1400×900; `[-171,-576,1365,1920]` at 1024×768 | native full-width preserveAspect square on the uniform cover stage |
| `ink2` transition (`-44-a2-1.txt`) | video `/pv/ink2.mp4`, `muted:false`, playing (t=0.685 s), background `fullwhite.png`; after Space skip background `black.png`, overlay closed | native closeAudio=false and `endBackgroundId=9 → black` |
| `Credits2` endings (`-74-s-1`, `-74-s-3`) | `202412Activity_Video2.mp4` / `Video1.mp4` play in overlay (muted:false for Video2), Skip visible, close onto following dialogue | blocking native ending video; no end-background change |

### Goal round 2 item-showcase live traces (`item-live.mjs`, animationSpeed 25% so the 0.5 s native tween runs ~2 s wall)

| Item | Live geometry/transform samples | Native expectation |
|---|---|---|
| `Saga_Sakura_item` 1280×720 | embedded `cj_avg_hb.png` fill box `[377.5,212.3,525.0,295.4]`; icon `saga_sakura_item.png` (`contain`, natural 2048²) scale `0.304@188 ms → 0.4612@660 → 0.74856@1223 → 0.95451@1903 → 1.0@2523`, final box `[0,-280,1280,1280]` | mesh 840×472.704 stage ×0.625 = 525×295.44 centred; icon box 2048² ×0.625 =1280² centred; TweenPlay .304→1 over .5 s |
| `Saga_Junko_item` 1400×900 | mesh box `[371.9,265.4,656.2,369.3]`; icon scale `.304→.51908@665→.78988@1229→.96839@1903→1.0@2511`, final box `[75,-175,1250,1250]` | prefab variant box 1600² → 1250 px at stage scale .78125, centred on stage x=700; mesh 840×472.704 ×.78125=656.25×369.3 |
| `Medal_item` 1280×720 | `avg_medal.png` natural 1248×1460 scale `0@135/259 → .19654@667 → .47675@1205 → .71298@1927 → .75@2515`, final box `[347.5,17.8,585,684.4]` | root TweenPlay 0→1 OutSine .5 s × prefab scale .75; 1248×1460 ×.75 ×.625 =585×684.375 centred |

### Goal round 2 staging-only box-gone traces

- **Chaos' Abyss III `-44-b4-4-2.txt`** (raw1 empty `<黑屏1>0,10>`, raw2 galatea with `BlackMask2`): live initial and first four advances keep `.prologue-black-mask` opacity `0`, background `/images/background/2021white_galatea_old.png`, text advances normally, zero browser errors. Previously opacity went opaque after the first advance and stayed black.
- **`-25-12-2first.txt` staging raw8** (`<闪屏><黑屏1>` empty text between BOOM raw7 and raw9 narration): after advancing from `BOOM!`, mask opacity `0.0747@400 ms → 0.4869@800 → 0.9112@1250` while BOOM stays displayed; raw9 narration then loads on `black.png` with the queued Shake clip resetting mask to 0, and raw10 `BlackMask2` reveals afterwards. No stuck pending fade.

### Goal rounds 9-19 live quantitative traces
- **Comm entrance glitch (anniversary/388 first line, 1920x1920 WebGL canvas):** post-fix Wall-Clock burst sampled active RGB differences at ~408 ms and ~638 ms after mount, idle diffs 0 at 784 ms/1505 ms; earlier broken per-rAF version completed in ~0.1 s on fast refresh and skip-motion collapsed CSS lifecycle to 0.0001 ms, now removed. Native frame count 13-19 x 0.032 s => 0.416-0.608 s.
- **Departure Time I `-41-1-1first.txt`:** pre-fix first visible narration under mask opacity 1.0; post-fix initial + advances mask 0.0 on black.png narration visible; later raw4 background 作战室avg.png reveals.
- **Chaos' Abyss III `-44-b4-4-2.txt`:** initial + 4 advances mask 0.0 on 2021white_galatea_old.png, zero errors.
- **Singularity `-16-2-1.txt`:** mask 0.0 through opening raw2 '+' pages (p1-p3); after final page advance mask rises 0.1473 (BlackMask1 start), no early/repeated fade.
- **Blank-speaker dimming `-44-a4-1a.txt`:** c20 AN94/5 lit dimmed=false, RPK16/5 dimmed=true; blank narrator c22 pre-fix both dimmed=true (remote Set{''}), post-fix AN94/5 dimmed=false RPK16/5 dimmed=true, remote Set empty.

### Goal rounds 28-30 comm exit lifecycle trace
- `anniversary/388.txt` live advance: comm root initially `sprite comm-box comm-slot-M`, computed display `block`; on leaving it enters `sprite-leave-from sprite-leave-active` with computed display `block` (not hidden), so comm-hide lifecycle/exit burst remain visible after scoping ordinary portrait exit hide to `:not(.comm-box)`.

## Goal round 38 native `BIN_SlowIn` timing reference (binary-derived, not yet live/frame-captured)

Source of truth: installed EN build `resources.assets` TweenFade 229053 on `BackGroundTemp` GameObject 13354 + `GameAssembly.dll` bodies `TweenFade.Play` RVA 0x11A0690, `EaseManager.Evaluate` RVA 0x2F14600, `AVGBackgroundController.BackgroundSlowIn` RVA 0x1A31DA0, `OnBackgroundSlowInFinish` RVA 0x1A351F0. Serialized `duration=1.5f`, `delay=0`, `easeType=0` (Ease.Unset -> default OutQuad `u*(2-u)`), `from=0`, target = OriginalAlpha 1; invoke constant at VA 0x183D0F1DC = bytes `00 00 c0 3f` = 1.5f. Clone is destroyed only at the 1.5 s handoff, after alpha reaches 1.0, so there is no last-frame jump.

Reader model `binSlowInOpacityAt(elapsedMs, 1500)` in `src/story/binSlowIn.ts`; exact rational samples pinned in `test/bin-slow-in.test.ts`:

| elapsed ms | u=elapsed/1500 | OutQuad u*(2-u) | alpha / overlay opacity |
|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 |
| 250 | 1/6 | 11/36 | 0.305556 |
| 500 | 1/3 | 5/9 | 0.555556 |
| 750 | 1/2 | 3/4 | 0.750000 |
| 1000 | 2/3 | 8/9 | 0.888889 |
| 1250 | 5/6 | 35/36 | 0.972222 |
| 1500 | 1 | 1 | 1.000000 |

Coverage: 7/7 EN raw occurrences in `-20-3-2end.txt` mapped to compiled background lines [408,414,418,424,428,434,460]; 7/7 CN relocated tokens mapped to CN lines [414,420,424,430,434,440,466]. Static DOM wiring asserts the overlay is rendered above the base image and all advance/skim/disable paths finish the handoff. **Unverified this round:** no archived native frames were available for a pixel diff and the reader dev server was not running, so live DOM opacity samples and native-frame pixel identity for this transition remain open (the binary-derived duration/easing are exact, implementation wiring is unit-tested only).

## Goal round 36 quantitative checks (reader DOM/canvas, not native-frame pixel parity)
- **Narrator lead-in/typewriter:** fresh live load `-70-s-4.txt` at1280x720. First narrator DOM/text at same frame (t≈1633 ms after navigation start). Subsequent text samples: `■`→`■F`→`■FI`→`■FIL`→`■FILE`→`■FILE■`→`■FILE■ P`…; dialog opacity stayed1.000. Product dim opacity at those samples:0→0.11355→0.36626→0.54360→0.62396→0.77919→0.87035→0.93809→0.96081→1.000. Thus typewriter begins at symbol1 and dim rises only alongside visible text. Native binary establishes the500 ms gate; dim strength remains product-approximate.
- **CJ_fire coverage on `-42-4-2.txt`:** sampled canvas every4 px, alpha>8 threshold: before shape/noise correction bounds x400–896,6–7 columns. After recovered ShapeModule transforms bounds x0–1276, all16 columns; cumulative-noise version hits/avg alpha series 45323/83,46767/94,48152/104,49046/108,50258/112,50472/111. These are reader-only occupancy/density metrics; no native reference frame RMS/SSIM is available for fire yet.

## Goal round 38 quantitative checks — InputBox keypad tint (reader DOM, not native-frame pixels)
- Live CDP `Input.dispatchMouseEvent` at1280x720, `-58-s1-2.txt`, button7 centre (562.8125,310), native rect75.625x79.375 CSS px.
- Stable computed background filter/opacity: normal `brightness(1)`/1; hover `brightness(0.960784)`/1; primary held `brightness(0.784314)`/1; release inside `brightness(0.960784)`/1; leave `brightness(1)`/1. Key8 hold-drag-out `brightness(1)`, re-enter while held `brightness(0.784314)`, release inside `brightness(0.960784)`, final leave `brightness(1)`. Computed `transition-duration:0.1s`, `transition-timing-function:linear`.
- rAF capture during each fade: 7–9 sampled frames while animation `currentTime` active. Compared computed brightness with start+(end-start)*clamp(currentTime/100,0,1): max absolute error hover2.1e-6, press5.7e-6, release9e-6, leave1.3e-6. Opacity samples all1.000.
- Renderer isolation: `.native-inputbox__num` for key7 reported filter none, opacity1, color rgb(245,246,245), zero running animations at normal/hover/held/released states. Disabled state opacity .5019608 is binary/test-only, not exercised live.
- Event coupling: mouse held on7 produced digits0 (no click yet); release produced digit sprite inputkey_7.png; key8 held-drag/re-entry/release produced two digit sprites inputkey_7.png,inputkey_8.png. These check reader output and timing against binary/config values; native-frame button pixels remain uncaptured.

## Goal round 39 quantitative checks — AVGInputBoxController visuals (reader frames vs binary-derived model)
Source model: resources.assets MB260288 raw colors/timings plus GameAssembly AVGInputBoxController methods and DOTween default OutQuad. Reader only; no native-game frame capture.
- Live headless CDP1280x720 `-58-s1-2.txt`,723 rAF frames with click-event timestamps. Initial cursor opacity fit:116 frames, max abs error4.9e-7; range observed.00004624.. .989428; other dashes exactly1.
- Wrong1234 pending:78 frames, max abs diagonal RGB error3.8e-10. Observed bodyG residual min.002007, leadR progress max.997993 near red at369.4ms; bodyR=1 and leadG=1 throughout. Lockout: six rAF frames across injected clicks remained4 digits and same error. Reset last full frame at+999.7ms, first empty at+1005.7ms; restored identity RGB/opacity1. Error localized shown.
- Delete to zero:129 blink frames, lead diag fixed(0,1,1,1) cyan, body identity; opacity range.00005776..1; fit max abs error4.9e-7, start-click.1ms. Wrong reset cleared cyan to white identity.
- Third wrong hint shown; Space-skip from marker+111.4ms to first empty frame8.9ms later, total120.3ms since confirm.
- Correct0000 pending:71 frames max RGB error7.5e-10. Body R/B and leadB progress residual min.000655 at628.2ms; G channels remain1. Last visible frame+1003.9ms, first root-absent frame+1010.0ms; advanced dialogue `Click. The door opens.`.
- Screenshot pixel probes typed1234/0000: dash0 bright peak RGB(0,205,137) cyan from orange source; dash1-3 peak(249,205,137) original; digit0 top region peaks(247,203,140)/(249,205,137) orange. This checks display-space channel multiplication and confirms only cursor/dash ExImages tinted while digits stay original until flicker.


## Goal round 46 stage-only movie metadata — M4OGAScutin (Shattered Connexion)

- Native source `StreamingAssets/Res/Pc/M4OGAScutin.usm.bytes`: 3,770,080 bytes,
  CRI USM containing one MPEG-1 1280x720 yuv420p 24/1 fps video stream, no audio
  stream. Decode count = 140 frames = 5.8333 s.
- Reader mirror `public/pv/M4OGAScutin.mp4`: H.264 High yuv420p 1280x720 24/1,
  2,047,928 bytes; ffprobe `-count_frames` = 140 frames; `-f null -` decode
  clean. Exact-frame transcode (`setpts=N/24/TB`, `-frames:v 140`).
- Trigger timing from installed `battle_action_config` id 9999: `M4OGAScutin`
  at effect delay 25 (duration 150), `cutin_m4shot_19summer` at delay 25,
  `-33-44-1First` tutorial AVG at delay 27, `m_19summer_song` at delay 28. The
  reader plays the video after the last line of `-33-42-1first.txt` and blocks
  until end/Skip; no native-frame screenshot comparison was captured for this
  gameplay-stage transition, so pixel identity is not certified.
- Audio follow-up (rounds 49/58): `Battle.acb` cue 215
  `cutin_m4shot_19summer` sequence 216/track 240 schedules waveform 228
  (MemoryAwbId 378; `cutin_m4shot_19summer_ui.m4a`, 2.900 s) at +1100 ms and
  waveform 229 (MemoryAwbId 377; `cutin_m4shot_19summer_shot.m4a`, 3.034 s)
  at +4000 ms. The reader mirrors both and schedules them at those offsets;
  story BGM/SE is stopped first and `m_19summer_song` is not played.


## Goal round 49 — Night background and M4OGAScutin dedicated SE

- Reader line 122 (`-33-42-1first.txt`, raw line 38) background crop mean
  (`200x200+900+250` at 1280x800): tinted Night `#58a0ff` multiply
  `R=.0796 G=.1110 B=.1869`; manually untinted `R=.2308 G=.1770 B=.1869`.
  Corresponding sprite crop stayed `R=.212/.217` (night/nonight) with max
  `0.996`; dialogue text max `0.961`, proving the background multiply was the
  only changed layer. The native Night material is restored in the reader.
- Dedicated `M4OGAScutin` audio cue: Battle.acb cue 215/sequence 216/track
  240 has two timed notes verified by reading TrackEventTable commands:
  +1100 ms note-on synth 240 -> waveform 228 (127890 samples, 2.900 s) and
  +4000 ms note-on synth 241 -> waveform 229 (133799 samples, 3.034 s).
  Mirrored as `_ui.m4a` (47,670 B) and `_shot.m4a` (37,559 B), scheduled from
  the post-story video start.
- InputBox sound events: extracted AVG.acb subsongs 224-228 (names
  `AVG_2023Slow_Keyboard_Backspace/Correct/Enter/Error/Input`) to five AAC
  clips in `public/audio/se/`; NativeInputBox emits accepted-digit/delete/
  confirm/correct/error events and StoryTeller plays the matching clip via
  the shared voice map. Event mapping and asset presence are unit-tested.


## Native data appendix (2026-12-31) — recovered geometry/timing ledgers

These are native-source numeric ledgers, not captured-frame pixel diffs
(capture requires an authorized running dev server/browser).

### 202412_Jet_a (-74-a-8.txt line 632; 1 occurrence)
- Three ExImage layers share `202412_jet_a.png` (512x512).
- Native stretched box: width `2048 - 898.085693359375 = 1149.914306640625`;
  height `1439.11474609375`; preserveAspect fits the square sprite to
  `1149.9143 x 1149.9143`.
- Anchored centers (relative stage center, Unity Y-up): `anim_1 (-1773,-855)`,
  `anim_2 (-2254,-779)`, `anim_3 (-2142,-1294)`; native euler-Z `+29.718 deg`
  (Y-up CCW), rendered in Y-down CSS as `rotateZ(-29.718deg)`.
- Raw AnimationClip arrays position/rotation/compressed-rotation/euler/scale/
  float/pptr all have count 0 (duration 1.1667 s / 60 Hz metadata only).

### AVG_hui (2 occurrences: -58-1-b5.txt line 360, -58-3-f20.txt line 228)
- `AVG_hui`: kxz_yan.png, 150 max particles, 150/s, life 2-5 s, cone/volume
  radius 11.66, 3x4 UV sheet, size 0.20-0.50, speed 0.3-2.5, 5 s length.
- `AVG_hui_lz`: wsj_dlz.png, additive, 100 max, 100/s, life 2-5 s,
  size 0.08-0.15, speed 0.3-2.5, 5 s length.
- Material shaders: `Particles/BlendDissolve` (exactly reproduced in Canvas2D,
  see round 94) and legacy additive (reproduced).

### CJX_yanhua_bf (-48-4-13.txt line 200; 1 occurrence)
- 35 native emitters: 28 qms_lz.png particles, 7 sgd_bzgq.png glow flashes.
- 14 SubModule Birth links (type 0, properties 0, probability 1.0), 7 groups:
  `yanhua_fashe` (idx 0/5/10/15/20/25/30) -> `yanhua_fashe_tw` idx +1;
  `yanhua_baozha` (idx 2/7/12/17/22/27/32) -> `yanhua_baozha_tw` idx +1.

### M4OGAScutin stage cut-in audio
- Battle.acb cue `cutin_m4shot_19summer`: cue id 215 -> sequence 216 -> track
  240. Delays: +1100 ms (synth 240 -> wave 228, MemoryAwbId 378, 127890
  samples / 44.1 kHz stereo = 2.900 s UI clip), +4000 ms (synth 241 -> wave
  229, MemoryAwbId 377, 133799 samples = 3.034 s shot clip).

### Verification snapshot
- Latest full suite: 151 files / 5536 tests pass (before round-65 sub-emitter
  edits); round-65 targeted native overlay/coverage 25 pass + type-check 0.


### AVG_hui exact BlendDissolve constants (round 94)
- Material `AVG_hui`: `_MainTex=kxz_yan` (256x256, 3x4 atlas), `_DissolveTex=dapai_kpsctx_rj`
  (1024x1024), `_TintColor=(0.5220588,0.5220588,0.5220588,1)`,
  `_DissolveColor=(1.0,0.2689655,0,1)`, `_Value=0.28`, `_DissolveWidth=0.337`.
- Fragment: `v=d.r*d.a`; discard `v<0.27`; `t=clamp((v-0.18)/0.337,0,1)`;
  `s=t*t*(3-2*t)`; RGB=`main*Tint*(s+2*Dcol.rgb*(1-s))`;
  A=`main.a*(s+2*Dcol.a*(1-s))` (clamped blend factor).
- Live CDP module check at the running dev server: 3x4 bake cell 85x64,
  30.23% of all 12-cell pixels survive erosion, max alpha 1.0; no fallback.

### AVG_niuqubw native GrabPass distortion (round 93; proxy gap)
- `LD/daoguang_rongjie`: `_Diffuse=JZS_shui_bw02`, `_Noise=dapai_kpsctx_rj`,
  `_0_=-1`, `_1_=0`, `_2_diffuse=0`, `_3_color=(.8,.3,.1,1)`, `_4_=0.291`.
  Native offset: `grabUV=screenUV+(diff.r,diff.g)*diff.a*vertexAlpha*0.0291`;
  no `_Time`/scroll. 3 one-shot billboards (start 0/0.3/0.6 s, life 3 s,
  size curve 0->1, random rotation +/-60 deg/s, alpha keys 0->1@13.82%->0);
  visible span 3.6 s. Reader proxy is full-screen SVG turbulence (now 3600 ms),
  not pixel-equivalent; exact needs scene FBO/GrabPass.

### Prologue final transition timing (live CDP probe, start11 line32->36)
- Pre-fix: dialog hide 0-342 ms; background switches to antirain at ~1239 ms
  (after BlackPoint1 866 ms gate); old M4A1 sprite remained opacity 1 from
  1239 ms until next line commit at ~2084 ms; `.fade-in` animated `.sprites`
  0->1 during the gate; old sprite left 2084-2344 ms over the new background.
- Post-fix: at 1218-2090 ms story classes include
  `native-mask-transition transition-content-pending`, dialog visibility hidden,
  outgoing sprite hidden; gate ends 2090 ms, new textbox reveal 2153-2399 ms,
  old sprite `display:none` from 2090 ms and removed 2619 ms.

## Round 130 live recapture (2026-12-29)

Fresh `node .scratch/parity-metrics/capture.mjs all` (112.954 s; ran with
`$env:PARITY_BASE_URL='http://localhost:5173/index.html'` because the running
dev server listens on `::1:5173`) and `python .scratch/parity-metrics/compare.py`
(17.238 s), both exit 0. Exact results are in
`.scratch/parity-metrics/results/summary.{md,json}`. No runtime/source files were
changed; the historical tables above remain intact.

**Selector caveat:** `capture.mjs` still probes the old prologue DOM
(`.cg-dirty-effect__*`, `.prologue-eye-overlay`), whereas the current
`CgEffectsLayer.vue` uses `.cg-effects-layer__*`. Its
`spark_first_nonzero_canvas_ms: null` (0 alpha pixels in all 259 samples) is
therefore a stale-selector artifact, not proof that Spark is missing. Snow's
`.native-fx-canvas` was `display: none` in all 596 DOM samples.

Stage-top ROI (640×360, `x0..640, y42..248`), reference vs live reader:

| Domain / window | Mean luma | Temporal std mean | Temporal std p95 | Active >1 | Active >2 | Absdiff/sec |
|---|---:|---:|---:|---:|---:|---:|
| Prologue steady burn — ref abs 29.9–32.5 s | 68.0906 | 1.2864 | 4.5552 | 0.37743 | 0.15413 | 5.8407 |
| Prologue steady burn — reader 3523.5–6013.0 ms | 70.8874 | 0.4148 (0.323×) | 1.6063 (0.353×) | 0.08272 | 0.04127 | 1.5228 (0.261×) |
| Rain `CJ_rain` — ref abs 15504.0–15508.1 | 74.5581 | 3.9133 | 8.1323 | 0.91387 | 0.75070 | 34.5571 |
| Rain `CJ_rain` — reader 37 f / 4.109 s | 74.1208 | 1.5104 (0.386×) | 7.9436 (0.977×) | 0.20234 | 0.13648 | 5.3053 (0.154×) |
| Snow `AVG_xiaxue` — ref abs 1340.0–1349.9 | 100.9459 | 1.2713 | 4.0753 | 0.42191 | 0.19194 | 0.4365 |
| Snow `AVG_xiaxue` — reader 88 f / 9.905 s | 99.0821 | 0.2499 (0.197×) | 1.5333 (0.376×) | 0.08299 | 0.02953 | 0.6092 (1.396×) |

Prologue reveal: reference 10→90% rise 2566.7 ms; reader DOM background
transform 2650.3 ms (**+83.6 ms**), overlay visible 1771.7 ms; screenshot rise
3040.5 ms (+473.8 ms, sparse-frame sampling).

Comm swap/dim: stage dim ratio (active/baseline) now **0.6299 vs 0.6189** ref
(Δ +0.0110), superseding the stale 0.9935 headline — stage dimming is fixed.
Dimmed/active card luma ratio **0.5628 vs 0.5252** (Δ +0.0376; stale 0.5535);
active card luma 138.539 vs 136.935 ref (corr 0.966), dimmed 77.966 vs 71.483
ref. Ordering still mismatched: reference bright card plateau → cyan text
**+533.4 ms** (swap 66.6 ms); reader cyan span at line onset 1558.6 ms while
`comm-dimmed` still present, active/not-dimmed 1825.4 ms (**266.8 ms** enter;
cyan precedes active card by 266.8 ms, ~800 ms ordering gap). Return
`comm-dimmed` on Kalina 1450.3 ms (stale 1527.0 ms).

Superseded stale/round-41 headlines: rain 0.628× / 0.4623 active>1 / 9.7272
absdiff/sec (and round-41 0.950× / 0.886 / 16.66) → **0.386× / 0.20234 /
5.3053**; snow round-41 1.005× std / 0.399 active>1 → **0.197× / 0.08299**
with `.native-fx-canvas` hidden; prologue screenshot rise −238 ms → **+473.8 ms**
(DOM +83.6 ms unchanged); comm stage dim 0.9935 → **0.6299**, enter 320.1 ms →
**266.8 ms**, active card +4.70 → **+2.427**.

Ordered remaining quantitative gaps: (1) rain coverage/dynamics (active>1
0.202 vs 0.914, absdiff/sec 0.154×, static ROI MAE 9.541 vs stale 4.527);
(2) snow native overlay inactive (tstd 0.197×, active>1 0.083 vs 0.422);
(3) prologue steady burning motion (tstd 0.323×, absdiff/sec 0.261×);
(4) comm cyan-text/card ordering (~800 ms reversed) and dimmed card +6.483
luma / cyan pixels 1596 vs 544.

## Round 130 follow-up — weather wiring restoration (2026-12-29)

The Round 130 recapture above exposed a real regression, not just stale docs:
the round-41 composite weather tuning survived in `weatherFx.ts` /
`nativeSnowFx.ts` (with tests) but its runtime wiring had been lost.

- **Rain `CJ_rain`**: once `public/common-fx/default_particle.png` existed,
  native emulation took over with the bare 200-particle / 0.2–0.4 s emitter.
  `StoryTeller.vue` now defaults `CJ_rain` to the calibrated procedural multi-
  scale table (`DEFAULT_NATIVE_FX_FALLBACKS`, reset-safe).
- **Snow `AVG_xiaxue`**: `tuneNativeSnowSpec`, `nativeSnowSpeed` and snow sway
  were orphaned. `NativeCommonFxOverlay.vue` now applies the tuned spec and
  sway, and `nativeSnowFx.ts` scales particle `size` (not `renderScale`, which
  would also expand the ShapeModule spawn footprint off-screen) and converts
  normalized fall speed into native stage units. Population/emission is 1150 /
  287.5/s. Two `.native-fx-canvas` elements exist (below/above portraits):
  snow renders on the second (`display: block`, 640×360), so the capture
  harness's `querySelector` reported `display: none` from the empty first one.
- **Harness fix**: `capture.mjs` now queries `.cg-effects-layer__*` (matching
  `CgEffectsLayer.vue`) instead of obsolete `.cg-dirty-effect__*`; Spark canvas
  now logs first nonzero alpha at 3075.4 ms (1148 px).

Same reference clips, stage ROI, and 30 Hz reference; commands:
`PARITY_BASE_URL=http://localhost:5173/index.html node .scratch/parity-metrics/capture.mjs <mode>`
and `python .scratch/parity-metrics/compare.py`.

| Domain / window | Mean luma | Temporal std mean | Temporal std p95 | Active >1 | Active >2 | Absdiff/sec |
|---|---:|---:|---:|---:|---:|---:|
| Rain `CJ_rain` — ref abs 15504.0–15508.1 | 74.5581 | 3.9133 | 8.1323 | 0.91387 | 0.75070 | 34.5571 |
| Rain `CJ_rain` — reader 26 f / 4.114 s | 75.2031 | **4.0403 (1.032×)** | 10.2767 (1.264×) | **0.8782** | 0.6611 | 18.9051 (0.547×) |
| Snow `AVG_xiaxue` — ref abs 1340.0–1349.9 | 100.9458 | 1.2702 | 4.0735 | 0.4220 | 0.1919 | 0.4379 |
| Snow `AVG_xiaxue` — reader 80 f / 9.878 s | 99.2880 | **1.1380 (0.896×)** | 5.1481 (1.264×) | **0.3291** | 0.1425 | 2.7689 (6.323×) |

Prologue (unchanged, re-captured with fixed selectors): mean luma 70.8896 vs
68.0906 ref, temporal std 0.311×, absdiff/sec 0.248×. A native-source audit
confirmed raw `startavg/start0.txt:2` has only `<睁眼>`, `<火花>1.7</火花>`,
`<SE1>` and `<BIN>11</BIN>` in the steady-burn window; both animations are
already implemented and calibrated, so the residual is capture cadence plus
Spark shader/compositing fidelity, not a missing emitter.

Ordered remaining quantitative gaps after this fix: (1) prologue steady
burning motion (0.311× std, 0.248× rate — shader/cadence, no missing native
cue); (2) comm cyan-text/card ordering (~800 ms reversed), dimmed card
+6.483 luma, cyan pixels 1596 vs 544; (3) snow active fraction 0.329 vs 0.422
and absdiff/sec excess from static-background vs slow-camera drift mismatch;
(4) rain p95 std 1.264× and absdiff/sec 0.547× (cadence-sensitive).

## Round 131 comm card timing + user-preference note (2026-12-29)

- Native `AVGCommunicationBoxController.Loop` (deltaTime 0.03, lerpSpeed 10)
  expands 273→825 in 4 × 16.667 ms steps (66.667 ms plateau) while
  `DoFadePosition` slides ±79 over 233.333 ms. `CommBoxArt.vue` now uses
  14-step 60 Hz `comm-show` keyframes with `--comm-height-duration: 66.667ms`
  and `delay: 0` on the FocusOrDefocus tint (native show path never colorLerps).
- The native chain explains the reference's 533.4 ms card-plateau→cyan-text
  delay (`PicEffectFinish("Communication")" → DialogueBoxIn 333.333 ms →
  InitDialogueContent`), but **per user preference the delay is intentionally
  not implemented**: comm text starts immediately like normal dialogue.
  Live post-revert recapture: cyan span first at 1436.5 ms = narrator onset
  1436.5 ms; active/not-dimmed 1875.5 ms (439.0 ms); active card luma 139.086
  vs 136.112 ref (corr 0.960); stage dim ratio 0.6299 vs 0.6189 ref; dimmed
  card +6.475 luma. Capture harness now measures first *visible* cyan glyph
  (`visibleText`, `textDisplay`), and `capture.mjs` uses current
  `.cg-effects-layer__*` selectors.
- Comm card static-image recovery (round 131 pixel audit): the yellow corner
  square used the dot-tile scale 51.1875 cu instead of native 39 cu (top
  6.5625→9.5 cu), and `.comm-dimmed .comm-backdrop` now applies native
  FocusOrDefocus `brightness(0.4)` to the teal backdrop exposed by the
  shader's transparent bands. Live recapture: dimmed card luma 74.323 vs
  71.483 ref (Δ +2.840, down from +6.475), dim/active ratio 0.5367 vs 0.5252
  (Δ +0.0115, down from +0.0362), active card luma 138.486 vs 136.112
  (corr 0.969), yellow saturated px 287 vs 265 active / 282 vs 270 dimmed
  (down from 388/386).
- CN residual recovery (round 131): `-38-5-1end.txt` EN 100 → CN 204
  (`BlackMask1,1,0` + `box-gone-last`) verified and regenerated
  (44520/44575 mapped, 55 unmapped; remaining 55 proven unrecoverable).
- Particle continuity: repeated `spark-start` / `pan-start` / `common_fx` cues
  while active no longer respawn; `storyHasActiveSparkStart()` carries a live
  Spark emitter across story-node files (native `InvokeSpark` null guard).

## Archived reference clip inventory (all 6 clips, 2026-12-29)

Offline full-clip stage-top ROI (`x0..640, y42..248`, 30 fps) summary of every
archived native reference in `.scratch/youtube-refs/clips/`, generated by
`.scratch/parity-metrics/ref_clip_inventory.py` into
`results/ref_clip_inventory.csv`. These are **whole-clip** figures (including
reveals/transitions), not the steady-window slices used in the per-domain
comparisons above; they give target baselines for future chapter segments.

| Reference clip | Frames / s | Mean luma | Temporal std | Active >1 | Absdiff/s |
|---|---:|---:|---:|---:|---:|
| Prologue dark-to-fire (abs 19.0–46.0) | 810 / 26.97 | 38.310 | 30.890 | 0.9999 | 23.382 |
| Prologue burning-stage (abs 47.5–65.0) | 525 / 17.47 | 48.751 | 4.447 | 0.9506 | 14.093 |
| Mirror Stage rain (abs 04:18:21–51) | 900 / 29.97 | 75.797 | 5.689 | 0.9960 | 35.252 |
| Slow Shock snow a2 (abs 22:20–30) | 300 / 9.97 | 101.436 | 1.277 | 0.4313 | 0.452 |
| Slow Shock snow alt (abs 255.0–270.5) | 465 / 15.47 | 37.350 | 14.406 | 0.9998 | 12.908 |
| Ground Zero comm swap/dim (abs 155–170) | 451 / 15.00 | 110.487 | 15.962 | 0.7623 | 12.009 |

## AVG_niuqubw dual-quad displacement error (Chromium-verified, round 133)

Native material `LD/daoguang_rongjie` (`_4_=0.291`, `_Diffuse=JZS_shui_bw02`,
`_Noise=dapai_kpsctx_rj`, `_Cutoff=0.5`) uses
`grabUV = screenUV + diff.rg * diff.a * vertexAlpha * 0.0291` on two live
billboards (0 s and 0.6 s bursts, third at 0.3 s has probability 0), alpha
0@0 -> 1@0.1382 -> 0@1 over 3 s, random start rotation and +/-60 deg/s.

An earlier SVG filter using `feComposite arithmetic k1=1 k4=0.5` was assumed
exact from algebra, but Chromium's implementation produced R ~0.987 instead of
the intended ~0.56, causing ~9 px uniform drift; earlier "0.000 px error"
claims were based on the assumed formula, not Chromium's rendered output.

Round 133 replaced that chain with a one-time Canvas2D baked half-amplitude
diffuse data URI (`127.5 + 127.5*diff.rg*diff.a`), two per-quad filters
`#common-heat-distort-{0,1}` with independent `niuqubwQuadScaleAt` scales,
aspect-corrected G channel, and tight `0%/100%` filter region (removing the
prior 10% UV stretch of `110%`). Against a sequential native GrabPass reference
on a triangle-ramp backdrop (10 timestamps 0.2-3.5 s, 0.25 px recovery
precision), mean absolute displacement error dropped **4.113 px -> 0.610 px
(85.2%)**, p95 7.984 -> 3.076 px; on a random-block backdrop masked luma error
dropped 41.8-54.6 -> 9.5-23.5. The earlier shared max-envelope bound
(1.613 px mean / 8.618 px max) is eliminated by construction. Live Chromium
check on `memoir/162_1.txt` line 106 confirmed distinct per-quad filter scales
and visible distortion. Residual: baked-map resampling (~0.610 px mean),
deterministic sample of native random rotations, and speculative `_Noise`
black-mask threshold (shader DXBC not disassembled).

Prologue burning-stage (abs 47.5–65.0) and the second Slow Shock snow clip
(abs 255.0–270.5) have not yet been compared against live reader captures:
their YouTube timestamps need script-line alignment to the reader before a
meaningful pixel/timing diff can be computed, and the dev server was stopped
externally before that work could be recorded. No visual confirmation was used.
Middle-80% steady-window targets (`.scratch/parity-metrics/ref_clip_steady_80.py`,
`results/ref_clip_steady_80.csv`) for the two unmeasured segments: prologue
burning-stage abs47.5–65 mean luma 49.220, tstd 3.793, active>1 0.8923,
absdiff/s 14.069; Slow Shock snow alt abs255–270.5 mean luma 34.108, tstd
3.134, active>1 0.2071, absdiff/s 1.659. Both use the same 640x360 stage-top
ROI and drop the first/last 10% of frames to avoid reveal/cut transitions.
Snow population was tuned live after restoring the dev server. At 1350 /
337.5 per second: tstd 1.2989 vs 1.2734 (1.020×), active>1 0.3802, active>2
0.1688. At the final 1450 / 362.5 per second: mean luma 99.3525 vs 100.9459
(Δ -1.59), temporal std 1.3775 vs 1.2713 (**1.083×**), active>1 **0.4038 vs
0.4219** (up from 0.3291), active>2 **0.1819 vs 0.1919**, p95 1.455×,
absdiff/sec 3.5221 vs 0.4365. 1450 was chosen by lower combined normalized
error on tstd + active>1 + active>2.

**Game-data verdict on snow absdiff (no native drift):** installed raw
`-58-1-a2.txt` (`.scratch/bg-move/raw-installed/`, 221 lines) has zero
`<bg_move>`, `<平移>`, `<镜头移动>`, `<下雪>`; background
`2023slow_beslan_city_day.png` is a static installed Texture2D; `AVG_xiaxue`
prefab has one ParticleSystem and no Animator, stock `Particles/Alpha Blended`
`xuehua_ab` material with no UV scroll (`prefabs_summary.txt:1417-1423`),
400 particles / 100/s / size 0.03-0.05. Blurred ±4 px translation search at
lags 0.5/1/2/5 s finds (0,0) drift for both reference and reader. Reference
frame-diff is 4.3-5.2x concentrated on H.264 gradient edge-ringing with
residual snow blobs mean 1.09 px / max 3 px; reader blobs mean 3.42 px / max
25 px. The absdiff gap is therefore the deliberate composite-enlargement
trade-off needed to match the compressed reference's temporal std/active
fraction, **not** a missing native camera/background motion; snow code was
left unchanged (`.scratch/r130-diag/snow_absdiff_evidence.md`).
Native NoiseModule restoration (round 133): exported 767 `noise*` fields
across 76 emitter rows (33 `noiseEnabled: true`) from installed
`avgpicprefabs`, fixing the parent/child emitter-name bug in
`.scratch/particle-audit/update_emitters.py`. `AVG_xiaxue` native noise:
strength -0.3..0.3, frequency 0.5, damping true, octaves 1, positionAmount 1.
`NativeCommonFxOverlay.vue` now uses native `noiseDisplacement()` for all
noise-enabled emitters (removing the invented sine sway), and snow uses native
fall speed 50..100 stage px/s with composite calibration 1550 particles /
387.5/s / drawScale 4.0 / alphaScale 0.15 / noiseStrengthScale 0.30. Live
recomparison: tstd 1.060x (was 1.083x), active>1 0.4057 vs 0.4219 (was
0.4038), absdiff/s 3.1023 vs 3.5221 (-12%).
An offline snow coverage model
(`.scratch/r130-diag/snow_coverage_model.py` + `snow_coverage_fit.py`) could
not jointly calibrate the earlier 1150-flake pair, so the final choice was
made from live recapture rather than simulation.
Live prologue burning-stage comparison (after restoring the dev server):
reader anchored at compiled line 56 (`打海猫.png`, Scratch off, Spark on)
measured mean luma 54.001 vs 48.751 ref, temporal std 0.998 vs 4.447
(0.224×), p95 5.085 vs 10.407 (0.489×), active>1 0.2352 vs 0.9506,
absdiff/s 2.486 vs 14.093 (0.176×). Native-source audit confirmed no missing
emitter on this line. Spatial heatmap: reference temporal std is spread across
the whole stage (2.69–7.14 per 160×52 block) while the reader concentrates
it centrally (0.17–2.45); Gaussian blur (σ=2) drops reference std only
4.447 -> 3.199 (reader 0.998 -> 0.571), so ~28% of the reference variance is
compression noise and the rest is coherent motion not reproduced by the static
background PNG + native-descriptor Spark embers. Because Spark uses exact
native descriptors (round 40) and the reference is a YouTube capture of a
potentially different cut, ember density was not altered to fit the video;
the deficit remains an honest shader/capture-fidelity gap.
The Slow Shock snow-alt clip (abs 255.0–270.5) remains unaligned: the
`-58-1-c8.txt` cabin-snow regex could not be reached by linear Space presses
and the first harness attempt landed on a black `Bang!` frame (mean luma
5.648, zero variance). Increasing the press limit reached the cabin-snow anchor
(`-58-1-c8.txt` `冰湖.png`), but its mean luma 95.137 vs reference 34.108 shows
it is a different (daylight vs night) scene, so `compare-snow-alt.py` output is
not a valid parity match either. A second night-scene hypothesis
(`-58-1-c8.txt` `:classes[night]` `2023slow_lastwords_c.png`, "Haha...",
4.4 s capture) measured mean luma 72.233, tstd 13.537, active>1 0.9916 vs
34.108 / 3.134 / 0.2071 ref, so it is not a match either. The clip remains
unaligned without further native timestamp evidence.
