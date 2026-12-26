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
