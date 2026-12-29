# Native AVG reader parity ledger

Research artifacts from the installed Steam client live under `.scratch/avg-*`
(ignored; not runtime assets). Runtime recreations use CSS/SVG/code and the
reader's existing mirrored sprite files. Public repo pin stays
`2c5c602b5946deeeb98b020c7924ac319533cebbf9ed0c5b29831dd00c764b55`.

## Implemented and live-verified

- Native portrait sizing from all 911 DialoguePicHolder prefabs
  (`src/data/portrait-prefabs.json`), resolved by mirrored image path; orderScale
  and scripted Scale multiply the 1024 controller scale. Vertical placement is
  always stage-centered (donor pivot is not applied). Reader-side artwork
  normalization (`src/data/portrait-artwork-normalization.json`) aligns
  repacked expression/artwork variants to their character's canonical sprite
  with a per-asset scale, x/y recentering and rotation: 175 entries covering
  ST AR-15 (AR15_T) plus 174 expression variants across 85 character families
  (M4A1, M16, HK416, UMP45, UMP9, Type100, Weaver, NPC-Helian and others).
  Variants whose artwork differs beyond repacked face/expression placement
  (alternate outfits, poses, damage states) stay native. The same transform
  applies in dialogue portraits and comm boxes. Portrait enter/exit slides
  ±79 logical units over 233.333ms linear while opacity fades over the same
  duration with prefab TweenFade Ease.Unset → OutQuad (`portraitMotion.ts`).
- Native stage units are `min(W/2048,H/1152)`. Slots L x=-271, R x=371, M x=0,
  vertical base -320 units plus authored script Position; muted non-speakers use
  neutral multiply brightness .4 with native linear timings.
- Dialogue panel: transparent clipped `dialog-bg` fill rgba(16,12,13,.702) with
  additive dot grid; text paints above it at opacity 1. One continuous SVG
  mitered outline (3px measured at2560) replaces the earlier fading even-odd
  ring. Yellow accent starts at the bevel end and spans to the right edge.
  Responsive resizable textbox (horizontal pill + whole header drag), fit-to-box
  font scaling 30–180 size, line spacing 24–400, global hidden scrollbar.
- Dialogue hide/reveal WAAPI transition tables (`dialogTransition.ts`) driven by
  settings `animateTextbox`, `animatePortraits`, `reduceMotion`,
  `animationSpeed` 25–300%. Cross-fade timing verified live; typewriter
  content starts at reveal per the user's restored earlier textbox behavior.
- Top toolbar: smaller squares with fixed translucent fill, frost blur, no
  gradients, lighter condensed lower labels; timeline chamfer button retained.
  Home/reading-order cards and library rows restyled; next-chapter arrow is a
  solid color (no gradient).
- Communication boxes (`communicationBox.ts`, `CommBoxArt.vue`): fixed 587-unit
  9-slice vector frame/tile SVG (no runtime native PNG), mask-clipped portrait
  sized from native prefab scales, centered grow 273→825 on 30Hz samples,
  slide -79 units over 233ms linear, linear opacity on entrance, collapse/
  stepped-frame fade hide; CSS scanline fallback. Live verified centered
  geometry, show/hide animation and settled reference-size art. WebGL scan and
  glitch now port the shipped `Unlit/UGUITexEffect` pixel shader (scrolling
  recreated `line2` scan SVG with two identical bright bands, UV warp/channel-
  split, `_Step`-parity row tearing without blacking the portrait silhouette,
  `line`-texture red-channel blend, scan/subtract-max compositing, vertex-color
  dimming/focus tween, native random ranges over the 13–19-frame `PlayEffect`
  burst at a 60 Hz reference cadence ≈0.217–0.317s, and linear 233ms
  portrait/comm spawn fades). The scan/line SVGs are reader recreations,
  not the original Texture2D
  assets, and the CSS fallback keeps the previous soft teal gradient. Scan
  contribution alpha follows the recreated band luminance and the constant
  teal haze is limited to portrait coverage so transparent non-band pixels keep
  the audio box/background visible through the mask. Node-switch veils hold new
  portraits/comm cards in their enter pose while the veil is opaque, then run
  the normal fade/slide/card-expand transitions as the veil starts fading out.
  Reminiscence tint is implemented across dialogue box, portraits, and
  background (rounds 106+); type24 vibrate has no shipped line reaching it.
- Prologue CG effects: exact script cue tags injected onto mirrored physical
  lines (`PROLOGUE_EFFECT_CUES`) drive Spark start (line20, 1.7s delay), stop
  (40), Scratch + grunge frame + pan on storycg5 (42), frame/Scratch stop and
  new Spark (54), Spark stop (66). `CgEffectsLayer.vue` renders procedural
  film-scratch plates, Spark embers, and the native `<边框>2` CGframe matte
  (black rounded rough border reproduced from measured depth/alpha statistics).
  Native `<平移>` is a six-second linear sweep of a 3540×2655 stretched
  duplicate from +745 to −745 stage units; the cropped mirrored CG5 art keeps
  native 3540-unit width and visible artwork height, centered at stage y576.
  Live verified matte, Scratch, pan transform and correct undistorted framing
  at 2320×1268; ember shape and Spark/Scratch pixel identity remain
  approximate and reduced-motion shows the static frame without pan.
- Native `<bg_move>`: 116 native-applied occurrences (one narrator-prefix tag is
  inert per native parser) injected into mirrored lines; rAF interpolation of
  pivot/sizeDelta with native linear timing and reduced-motion/speed handling.
  Live verified first move of -72-a-22. Resume mid-move does not yet restore
  motion state.
- Progress: jumping forward on a timeline marks prior timeline entries/parts
  read; Home from the final timeline bit marks the current bit read. Both live
  verified.

## Recovered / still missing (current summary)

- Covered: all 89 common_effect codes / 343 mapped occurrences route to a
  renderer; native UI layers (including reachable InputBox and ShootPanel),
  weather, particles, AVG_hui, CJX fireworks (including 14 SubModule Birth
  links), 202412_Jet_a static layers, video/PV cues, global visual cues and M4
  stage cut-in SFX are implemented as detailed in the rounds below.
- Rounds 98–101 restored the Steel Rain prelude cue families, added named-speaker narrator pages, and implemented native `<闪屏>` CG background and `<Pic>` cast swaps. Native mid-chapter cutscene PVs play inline from script cues; replayable timeline/stage-map PV nodes were intentionally removed in the later mid-chapter PV-node cleanup (see round 130 audit).
- Corpus audit (round 131, current source): zero unimplemented native effects
  or missing local media across all 297 chapters — 225 distinct raw literals in
  3,713 US scripts, 89/89 common-effect codes routed, 63/63 textured codes
  asset-backed, 54 local MP4s, and all PV/cut-in/credits/old-ED cues mapped.
  `<OldEffect>` has zero raw occurrences; inert literals absent from native
  DecodeLine are documented in `docs/quantitative-parity.md`.
- Remaining exact-fidelity gaps: `AVG_niuqubw` full-scene GrabPass distortion
  (13 occ / 6 stories; native shader math recovered in round 93, DOM proxy
  cannot sample the scene framebuffer without a full FBO compositor; the
  SVG proxy now applies native `diff.rg * diff.a` weighting + 0.5 re-centre,
  reducing mean UV displacement error at vertexAlpha=1 from 7.411 px to 0.0 px
  at 640 px, the `_Noise=dapai_kpsctx_rj` black-mask chain, and dynamic
  vertexAlpha ramp scaling via `:scale="heatDisplacementScale"` driven by
  `niuqubwAlphaAt` (native 0@0 -> 1@0.1382 -> 0@1 over 3 s, max envelope of
  the 0 s / 0.6 s quads), all verified in headless Chromium with data-URI
  textures; backdrop-filter samples the live composited scene behind the quad,
  so the native GrabPass formula is matched up to shared vs per-quad alpha), Spark
  shader compositing / capture-cadence (prologue steady burn measured 0.311×
  temporal std; native source audit found no missing emitter), and exact bitmap
  font/material parity. Font/material audit (round 133, `.scratch/r130-diag/REPORT.md`):
  installed `resources.assets` has 14 Font objects (PIDs 3185–3198); 7 unique
  real binaries were already present, and PID 3192 `MICROGME`
  (`public/fonts/native/MicrogrammaDMedExt.ttf`, 55,796 B, SHA-256
  `525a6b89…`) was restored and wired as `GFMicrogrammaDMedExt` /
  `--font-avg-language`. All 13 Font Materials use the built-in UI shader
  with white `_Color` and dynamic glyph atlas (no custom outline/shadow
  material); duplicate jsDelivr @font-face rules removed from `StoryScene.vue`,
  `NativeInputBox` hints use the native Noto stack explicitly. Per user
  decision, shared `--font-ui` / `--font-body` (timeline, menu, homepage chrome)
  were restored to the original Bahnschrift / Noto Sans SC stacks; native AVG
  font faces remain explicit only in reader-mode dialogue and InputBox.
  `AVG_hui` `Particles/BlendDissolve` erosion is now
  reproduced exactly in Canvas2D via baked atlas cells (round 94). The
  XDZY_TY2 ShootPanel muzzle/blood/shock FX now reproduces all 23 native
  emitters, 10 textures and the `niuqu_yuanhuan` plane flash through a
  deterministic descriptor sampler (rounds 123–129). Stretch/Mesh quad
  geometry and `PriorityParticleAddSoft` blend state are now exact (round 133):
  Stretch width `size`, signed height `size*(lengthScale+velocityScale*speed)`
  with native cone-spread rotation (lengthScale -1 V mirror preserved), Mesh
  `plane_1` 2.5×2.5 quad with local rotation, blend `One OneMinusSrcColor`.
  Depth fade and plane dissolve remain alpha-fade approximations because no
  `_CameraDepthTexture`/GrabPass exists in the 2D web canvas. Installed
  `LD/daoguang_rongjie` DXBC (pid 8795761292877886163 in `assetshader.ab`)
  was disassembled in round 133: `grabUV = screenUV + baseUV * _Diffuse.a *
  vertexColor.a * (_4_ * 0.1)`, confirming the `_4_/10` distortion coefficient
  (0.02 for `niuqu_yuanhuan` `_4_=0.2`, 0.0291 for `AVG_niuqubw` `_4_=0.291`);
  exact `sampleShootPanelFxPlaneGrabUv/Fragment` and `grabDistortionScale` are
  now ported, with the DOM/Pixi 2D GrabPass gap documented honestly. Six
  emitter shader descriptor strings fixed to exact `Particles/Alpha Blended`.
- Audio: `AVG_2023Slow_Heart_telescreen3` (raw `-64-5-2.txt` line 62) is absent
  from installed `AVG.acb`; the mirrored `.m4a` is an HTML stub. Five BGM
  names are also absent from installed ACBs (round 95): `bossbattle_loop`,
  `GF_xBH2_Menu`, `BGM_SpecialOPS`, `SpecialActivity`, `m_va_spirit_potion`.
  Only commented legacy audio-config aliases exist for `BGM_SpecialOPS` and
  `SpecialActivity`; no active aliases are evidenced. Other tiny audio stubs
  are control tokens or un-evidenced aliases (see round 66).
- CommBox was restored to its previous state per user decision; type24
  vibrate has no shipped line, and stage reminiscence tint is implemented
  (dialogue box, portraits, background).
- Structural chapter traversal (round 132, `.scratch/parity-metrics/traverse-chapters.mjs`):
  all 297 catalog chapters (11 groups) opened in headless Chromium at 640x360
  with 0 JS errors / 0 exceptions; 4 initial empty-background samples were
  node-switch veils, 1 was a staging-only opening line, and 100 high-opacity
  mask samples were active `native-mask-transition` fades (191/297 cleared
  within 2 advances, the remaining 3 flagged opaque samples also carry
  `native-mask-transition` / `transition-content-pending`, not stuck overlays).
  This is structural coverage, **not** native-frame pixel certification.
- Full corpus story-load traversal (`traverse-stories.mjs`,
  `results/story-load-check.jsonl`): all **4,434** EN story files referenced by
  the catalog loaded at 640x360 with 0 issues, 0 JS errors, 0 exceptions,
  every first line showing dialogue (min textLen 1) and a background image.
  Structural/coverage check only; per-line visual effects and native-frame
  pixel equivalence are not certified by this sweep.
- CN mirror story-load traversal (`traverse-stories-cn.mjs`,
  `results/cn-story-load-check.jsonl`): all **4,595** CN scripts loaded with
  0 JS errors / 0 exceptions; 1,906 first lines carried no `:background[]`
  directive (native keeps previous/black background) and 2 were early
  typewriter samples. Combined EN+CN structural coverage: **9,029 scripts**.
- Machine-readable gap ledger: `.scratch/parity-metrics/results/gap-ledger.json`
  consolidates verified metrics, open exact-fidelity gaps, deliberate user
  decisions, and unrecoverable/absent-source items with evidence paths.
- Verification gap: exhaustive chapter-by-chapter native-frame pixel/timing
  certification remains open; live browser structural checks now cover all
  297 chapters and 9,029 EN/CN scripts plus 5 archived reference segments
  (typewriter reveal behavior is intentionally the earlier reader behavior
  per user decision).
  Space/advance hold-bypass now finishes camera/mask/eye clips, BIN slow-in
  and bg_move transitions. CN relocation leaves 55 effect tokens unmapped
  after the round-131 audit (29 wholesale-divergent/cut CN beats, 24 absent CN
  stories, 2 no-corresponding-line tokens) and 2 CN
  sprite overrides unmapped (absent-CN stories); `202509Activity_ED1` uses
  the hosted Event ED inline because its local MP4 is absent by user decision.

## Round-four status

- Native prologue Animator clips, opening-eye SVG overlay, global Spark and
  text-aligned eye-open cues are wired; Space skips active native camera, mask
  and eye motion, and auto-advance is still animated.
- Comms frame is split into vector AUDIO, GRAPHIC and label layers (Conthrax
  labels in their own 9-sliced layer) with an audio-layer shadow; WebGL
  rendering is uncapped per rAF at DPR up to 2x, scan stripes repeat every
  6.74 s, and the original localized scanline distortion is kept without the
  wide halo haze. Portrait enter/leave opacity and focus brightness transitions
  are active, and the portrait keeps its source colours (native Image tint is
  white). Frame art and GPU shader parity remain approximate, not
  pixel-certified.
- Timeline fill uses the toolbar frosted alpha with complete chamfer border and
  matching hover/pressed fills. Entire chapter traversal and native-frame pixel
  comparisons remain incomplete.

## Latest integrated coverage (round eight)

- All 34 native AVG video cues are mapped: 11 narrative cutscenes, 7 ink
  transitions and 16 TV-static overlays; all 18 movie files are mirrored as
  H.264 MP4 under public/pv (22.36 MB). Ink transitions run non-blocking,
  cutscenes/wait overlays gate script flow and Space/click skips them.
- Whole-corpus global Animator/mask cues are injected: Shake, RunFast, Fire,
  BlackScale and BlackMask1/2; BlackPoint1/2 remain scheduled but not drawn.
- Verified: type-check/lint exit0, 30 Vitest files / 4648 tests pass, production
  build passes. Ink audio, promo trailers, approximate effects and pixel-level
  native reference certification remain open.

## Round nineteen status

- 343 common_effect cues mapped across 89 codes/191 stories. Runtime now
  injects every non-PV cue; procedural canvas layer covers RedScreen, rain,
  snow/blizzards, speed lines, bubbles, gold motes, smoke, dust, petals and
  bullet flashes with reduce-motion/speed controls and one-shot lifetimes.
- All 34 video cues are mapped; 11 cutscenes, 7 ink transitions (with AAC audio)
  and TV-static overlays play from public/pv H.264 MP4s. Global Shake/RunFast/
  Fire/BlackScale/BlackMask/BlackPoint cues are injected and scheduled.
- Native texture/shader/shape fidelity for many common_effect families remains
  approximate or unimplemented (NPC_TV images, event hit-ins, items, fireworks,
  heat distortion, fire/smoke textures, exact comm shader/frame art, Spark and
  Scratch/grunge). Whole-chapter native-frame traversal is still not certified.
- Verified: type-check/lint exit0, full Vitest31 files/4657 tests passed,
  production build exit0.

Default-settings screenshots are **not certified pixel-identical**. The goal
remains open until exhaustive chapter playback matches native frames.

## Round 39 status — global CGframe dirty borders, comm slide/scan focus

- Every mirrored raw `<边框>2</边框>` occurrence is now mapped through the
  original StoryTranspiler chunk instrumentation: **2,965 raw tags in 115 
  stories** produce **372 frame-start/frame-stop transitions**. Seven tags in
  two raw-only stories without an EN mirror are recorded as excluded. Cues are
  injected into compiled lines by `getGlobalFrameEvents` in `cgEffects.ts`, so
  the Seven-Step Puzzle opening (`-1-1-1.txt`, raw lines 1–5) shows the dirty
  frame from compiled line 6 and clears it at compiled line 26 when the CG
  leaves. Live-verified canvas border alpha (255 corner / 228 top / 206 left)
  and transparent centre; after advancing past the CG the canvas is hidden with
  alpha 0.
- `CgEffectsLayer.vue` now draws the extracted native `CGframe` texture
  (`public/cg-fx/CGframe.png`, Unity Texture2D 1400 / Sprite 6720, 512×288 RGBA
  black with alpha grunge, SHA-256 `438c6666…acef2e`) stretched to the
  viewport. The procedural depth/alpha matte remains a loading/error fallback.
- Comm cards now tween `translate` linearly over the reader portrait move
  duration (`233.333ms × animationSpeed`, zero under reduced motion / disabled
  portrait animation). Live-verified -1-1-1 line 106 (centre slot) → line 108
  (right slot): `translate` moved through intermediate values
  `-48.758 → -9.08 → 10.80 → 50.44 → 109.95 → … → 228.98 px`; card left edge
  moved smoothly from x=402 to x=680 rather than snapping. The reverse slot
  transition uses the same property.
- When `dimmed` / out of focus, the WebGL scanline emission and alpha are
  multiplied by `0.08` via `u_scanFocus` (on top of the unfocused portrait
  brightness); CSS fallback scanlines drop to opacity `0.08`. Focused emission
  is unchanged. Covered by comm art regression test. This is a perceptual
  calibration; native GPU pixel identity is not yet certified.

## Round 40 — native common-effect overlay integrated

- Added `NativeCommonFxOverlay.vue` + `nativeCommonFx.ts` with tracked
  descriptors `native-common-fx-{ui,animations,emitters}.json`. `StoryTeller`
  routes native-covered common-effect codes to this overlay and keeps
  non-native/static codes (`NPC_TV_*`, items, FrontSight, Jet, LIVE, RedMoon,
  niuqubw, hui, yanhua_bf, Hudie, etc.) in `CommonEffectsLayer`. Texture load
  failures clear the native layer and fall back to the procedural layer.
- Recovered the actual UI Animator curves (`m_MuscleClip.m_Clip.data.m_StreamedClip`
  decoded through a scratch-only tool): **40 clips, 93 scalar channels, 811
  keys**. The overlay evaluates native cubic Hermite keys for anchoredPosition,
  sizeDelta, scale, Euler z and ExImage alpha with native sibling order and
  original PNG textures (plus five native-derived white quads). Covered codes
  include TVOff, Hit, Nele1/Nele2, RPKDeath, RPKBLACK, Lunasia, AK12, Henshin,
  Stealth, City1, City2 and UAV. Only decoded scalar channels are applied;
  RGB tint curves, 3D tilt and shader effects are not modelled.
- Recovered **29 native particle emitters across 13 codes** with anchors,
  renderScale, prewarm, rate, bursts, max/life/size/speed/start-alpha, force,
  shape radius and UV tile/animation cells. Canvas renderer slices original
  atlas cells and uses additive blending for fire/gold/spark/bullet. It is an
  approximate particle integrator (simplified noise/force/rotation, fixed tint,
  no exact bloom), not a Unity ParticleSystem port.
- Controls: `reduceMotion`, `ambientEffects=false` and speed<=0 clear DOM/canvas
  and stop rAF; 25–400% speed scales native keyframes and particles. Native
  prefab-derived display windows (e.g. TVOff 0.25s, Hit 2.833s, Nele2 2.5s,
  Lunasia 120s, RPKDeath 13.5s) remain finite reader approximations because
  those prefabs have no intrinsic auto-destroy.
- Verified: full tracked Vitest **36 files / 4698 tests** passed, type-check
  exit 0, lint exit 0, production build exit 0. Native overlay tests 6/6;
  headless Edge harnesses confirmed real textures/keyframes, missing-texture
  fallback events, and a live harbor deep link with native City layers active.
- Remaining gaps: exact particle shader/bloom/tint parity, 3D/tint channels of
  the UI clips, `niuqubw`/`hui`/`yanhua_bf`/`Hudie` shader or fallback fidelity,
  and whole-chapter native-frame pixel certification.


## Common-effect runtime ledger (round 25)

- Catalog: 343 raw `<common_effect>` occurrences, 89 codes, 191 stories; all mapped.
- Procedural/CSS exact-intent layer: 15 codes / 166 occurrences (RedScreen,
  rain, snow/blizzard, speed lines, bubbles, gold motes, smoke, dust, petals,
  bullet streaks). These are code-drawn approximations for textured particle
  families except RedScreen's recovered tint.
- Code-drawn fallback proxies for otherwise image-backed families: 51 of 119
  occurrences (CJ_fire, 202412_kx_yan, ash, ribbons, TV-off collapse, hit flash,
  Nele flash, LIVE scanline, fireworks). Not pixel-faithful art.
- Native image families still without a renderer: 68 occurrences, chiefly
  NPC_TV_0..19 news plates (41), event character/city cut-ins, item showcases.
- Native shader AVG_niuqubw: 13 occurrences have an SVG turbulence/displacement
  backdrop proxy, not GPU-native parity.
- Video: 34 cues, 18 mirrored MP4 assets; ink transitions include decoded AAC.
- Destroy-only helper occurrences: 11 handled by removal.


## Animation controls status

Reduce Motion and animation-speed controls apply to native clips, ambient
particles and fallback overlays. Appearance settings also provide independent
toggles for textbox motion, portrait motion, and ambient particle/overlay
effects (`ambientEffects`, default on). Disabling ambient effects stops and
clears the layer. These controls are not per-effect-code toggles, and settings
have not been exhaustively validated against every renderer path.

## Round 41 verified integration status

- Native asset recovery is now in the runtime where documented below:
  - `public/cg-fx/CGframe.png` (native Texture1400 RGBA 512x288) draws the CG dirty matte; `public/cg-fx/scratch-plate-0..4.png` are the five native RGBA512x286 Scratch film textures. Vector/procedural code remains loading/error fallback only.
  - `public/cg-fx/Transition0.25.png` (native Sprite11551/Texture2358) renders BlackPoint as a native-derived Sliced image: uniform patterned artwork plus black tail, uniformly cover-scaled, rotating the second panel 180 degrees.
  - `public/common-fx/` + `NativeCommonFxOverlay.vue` use recovered native PNG atlases and native Animator curves for 40 UI clips and 29 particle emitters. Native RGBA curves, Euler Y, Hermite size/atlas curves, start colors, RGB-over-life, alpha hold, rotation modules and real prewarm are applied. Fire no longer uses a fixed tint table or invented additive gains; this corrected the previously thin/flat look. Canvas integration and custom Unity material transfer remain approximations, with noise/ClampVelocity/renderMode gaps documented in `.scratch/common-effect-research/runtime-overlay-report.md`.
  - `GlobalVisualEffectOverlay.vue` is wired for the 876 mapped white-screen/flash cues across 308 stories using decoded native WhiteMask curves and flicker timing.
- Reader ordering and controls: LOG is modal and cannot advance or close via Space/click/auto; Chapter 0 and Reading Order cards jump directly to node 0 without the Storyline Connections modal or resume prompt; expression swaps recompute portrait geometry and artwork alignment (scale, x/y offset, rotation) so repacked variants no longer move the whole sprite (175 normalized assets; ST AR-15 kept its native 1050x1050 frame in the 2048->1024 live check, now joined by M4A1 and the other expression families); eye-open reveals the background first and holds the tagged dialogue/portrait until the eyelids finish. Independent agents' automatic sequential rollover, navigationPending input lock, single-cursor timeline progress and Continuum Turbulence dead-end correction are retained.
- Mid-chapter PVs: 34 AVG video cues across 27 stories are modeled in `pv-cues.json`/`pvCues.ts` (11 narrative cutscene inserts AllSeeingEye01-04 + DoomsdayClock01-07, 7 ink transitions, 16 NoiseVideo overlays) with 18 mirrored H.264 assets in `public/pv/`. Runtime playback is wired through `video:` directives in `cgEffects.ts` and StoryTeller's `.pv-overlay`; detailed runtime verification status is tracked by the current PV QA pass.
- Quantitative parity: `docs/quantitative-parity.md` records compressed-video relative measurements for rain, snow, prologue burning CG and comm. Eye-open timing rise is close to reference; procedural rain/snow and steady burning-CG motion were under-active and comm timing/dim mismatches were identified. These are relative metrics, not pixel-exact certification, and the goal remains active.
- Verification at this integration: `pnpm lint:check` exit0, `pnpm type-check` exit0, production `pnpm build-only` exit0, full tracked Vitest 40 files / 4723 tests passed before the latest concurrent Continuum Turbulence dead-end correction; targeted story/checkpoint/PV/reader suites (58 tests) and type-check passed after that correction. No commit/push/publication was made.

## Round 42 backend and transition reliability update

- Chinese backend now receives all relocated native-effect directives through CN structural alignment (`cnEffectInjection.ts`, `cn-effect-cues.json`): 29,304 of 29,470 cue occurrences across 2,980 CN stories mapped; 166 intentionally unmapped in divergent/absent counterparts. Chinese prologue live-verified with native CG matte, scratch/pan/spark cues and translated dialogue. Portrait scale/position overrides remain EN-only on CN.
- Native `<CGDelay>` is implemented (`cgDelayCues.ts`, 2,915 mapped occurrences): max(2*d) unscaled real-time hold after dialogue-box disappearance, with skippable/cancellable runtime. 20 occurrences in 18 unmirrored stories remain unmapped. No live native wall-clock capture was made; fake-timer tests and compiled-injection verification only.
- Textbox state-machine fixes: skipping an outgoing collapse finishes at native hidden pose and stays hidden through box-less staging/RunFast instead of snapping to rest; fast double advance during RunFast is guarded; cross-node swaps suppress old sprite leave ghosts and hold the incoming dialogue reveal until the veil fully fades; eye-open holds the previous box hidden then uses ordinary sprite/dialogue reveals; CG dirty matte now fits uniformly on all sides with black letterbox continuation rather than cropping borders at 16:10. LOG stays closable via visible LOG toggle or Escape while still blocking story progression.
- The thin vertical line seen in the native dotted-wipe reference screenshot is not added by our current uniform slice renderer; if pixel-exact reproduction of that native seam artifact is wanted, it needs an explicit decision. Full amplified parity remains active/incomplete.

## Round 43 update

- Chinese portrait `<Scale>`/`<Position>` overrides: 16,016 of 16,098 override occurrences (99.49%) mapped onto 16,010 distinct CN sprite occurrences across 529 of 533 stories. 82 conservative skips: 79 divergent counterparts, 2 missing CN stories, 1 character mismatch. Runtime deterministic/idempotent; not individually live-certified.
- LOG history view: toolbar stays hidden; click outside the expanded log textbox (or Escape) collapses log without advancing; inside clicks do not close.
- Animation skipping: any active presentation clip can now be skipped with advance; outgoing collapses finish at the native hidden pose and hold until the next reveal, RunFast skip goes cleanly to the next turn's normal box reveal, and eye-open skip cancels overlay/eye state cleanly without stuck dialog state. Verified via live timing samples for double-Space through RunFast and repeated Space during eye-open.
- BlackPoint dotted wipe seam removed by overlapping the opaque black tail 8px under the atlas's solid right edge; 2560x1600 scan found no vertical translucent anomaly. Native-style thin seam line is intentionally not reproduced.

## Round 44 update

- Interaction: fixed real-pointer LOG open/close; disabled textbox text selection; timeline track scrolls horizontally with mouse wheel; dirty CG canvases confined beneath the dialogue box; Cross Base EN/CN spoiler advisory paragraphs omitted in-memory without shifting line/directive indices; suppressed transpiler CSS fade when recovered native masks/white overlays own a transition (Burning Sea of Suffering duplicate-layer cause).
- Long-history LOG now renders bounded pages of 80 rows with Earlier/Later navigation instead of mounting entire history; live seeded 261-entry check mounted 80 rows and navigated ranges correctly.
- Restored compiled cast-wide dim/bright markers (2,502 compiled lines with 同时置暗), reminiscence palette mask (#C5A17A/#FFE5C9 portraits, #EA6B05 dialogue, warm #DB9169 background multiply), and GradientShow/Hide portrait brightness tweens (EN 124 tokens/74 stories, CN 125/75). Blink remains inert due absent native evidence.
- Verified native particle spawn anchors/radii project through one uniform cover stage at six viewport aspect ratios including wide and portrait; no spawn defect found. This is geometry/data verification, not per-effect native frame recapture.
- Checks: 48 tracked test files / 4,813 tests passed; lint exit 0 with one generator warning; type-check exit 0. Full native-frame pixel certification and timing across all chapters remain open.

## Round 45 update

- Native portrait judder implemented from IL2CPP evidence (PicShake type28: six OutQuad DOLocalMoveX segments +11/-8/+7 stage units over8 frames at30fps after optional raw seconds delay). EN1,798 runtime tokens;634 delayed cues recovered across226 stories; CN1,818 tokens with632 delayed cues relocated to225 stories,2 divergent cues skipped. Natural-line live CDP observed the expected positive/negative translation and rest; CN follow-up verified by data/tests only.
- The sole malformed portrait token (`-69-a-6.txt:258`) is restored as the bare immediate native `<Shake>` intended by raw source via robust compiled sprite token parsing; it is no longer excluded.
- Particle initial horizontal velocity now converts stage-height/second units to stage-width fractions by H/W, removing the1.777x lateral cone stretch at native16:9. Spawn anchor/radius projection checks remain green. No shader/bloom or per-effect native-frame recapture claimed.
- Remaining gaps: PicDelay type30 (5 compiled tokens), grey/size/leaked line-level tokens semantically inert per available native evidence, native shake elision on same-update enter/focus precedence not modeled, full native-frame certification open.
- Checks:49 tracked test files /4,827 tests passed; lint exit0 with one generator warning; type-check exit0.

## Round 46 update

- Added native PicDelay portrait update hold (5 mapped tokens EN/CN; one visibly holds existing ART556 on -43-2-4:82) and ControlledShake background-only DOTween-type shake (715 EN occurrences/253 stories,708 CN relocated; only background moves,2x delay start).
- Added Gamepad API controls with live hotplug/compatibility detection, contextual glyphs attached to real controls (pill homepage only), Select=timeline, Start=menu, fixed reading-order focus and timeline layout shift. Stubbed lifecycle live checks39/39; physical hardware retest not performed here.
- All eight EN and eight CN excerpt advisory lines hidden in-memory; excerpt stories remain ordinary linear entries in original catalog order and navigation/StoryChart use only the raw linear edges (no excerpt branch routes, bypasses or optional checkpoint exemptions). Native Steam `stc` metadata was decoded for evidence only: `stcStory_utilList` (5044) maps the scripts to missions 10559–10570 and `stcMissionList` (5016) marks them `special_type=9` (`Story`), with `open_mission_keys`/`drop_mission_key` showing five parallel campaign -41 branches (main beginning plus four excerpts) each gated by its own battle prerequisite and all required by End (10564/10570). This mission graph is retained in `src/data/native-excerpt-graph.json` as research metadata and is not injected into the reader graph.
- Header reading percentage now prose-line weighted: read nodes' displayed prose turns divided by all nodes' prose turns (EN reading-order123,831 lines,CN123,983). Generated EN4417/CN4588-node counts.
- LOG pager removed; newest80 rows mount on open and earlier rows load automatically at top scroll preserving position (live261-entry test).
- Fixed delayed duplicate fade on prologue "Sangvis scum!" by keeping CSS fade suppression for the whole compiled fade-in episode.
- Concrete gaps: 震屏3/NewShake type36 raw1421 occurrences still uncovered; PicDelay new-portrait UI confirmation pending; native excerpt mission metadata has no character or dialogue-line anchors; zero-line nodes weight0; full native-frame pixel certification open.
- Checks:54 test files/4,913 tests passed; lint exit0 with generator warning; type-check exit0.

## Round 47 pre-push milestone
- Implemented 震屏3/NewShake type36 (EN1,401 mapped effects/CN1,388), native stc excerpt metadata extracted, then reader graph restored to raw linear order per user; hint lines still hidden and skip-ahead marks earlier linear nodes read.
- Fixed-grid chart layout across285 chapters, CT linear tail, center-aligned edges, glowing active route without arrowheads, orange timeline progress rail.
- Settings reorganized with reduceMotion master tying effect toggles; reduced motion removes CG scratch/spark/pan and comm glitch.
- AR-15 AR15_T artwork repack normalized to pic_AR15 visible size (chapter0).
- Checks:59 tracked test files/4,942 tests passed; lint exit0 one generator warning; type-check exit0; build exit0. Mobile responsive follow-up remains pending; exhaustive native-frame certification not complete.


## Round 48 update
- PR #1 event PV/ED links integrated through shared StoryVideoRuntime/StoryVideoLayer with native in-chapter PV cues untouched (overlap audit for Mirror Stage, Poincare, Fixed Point, Slow Shock).
- Mobile normalized dialogue sizing, fixed-size toolbar/timeline button, compact timeline, speaker-tab-only vertical resize, immediate resize observers, mobile Stage selection root-cause fix and label rename.
- Published repo generated asset catalogs restored for CI. Checks:62 files/4,973 tests, lint0 warning, typecheck0, build0.

## Goal round 1 (2026-12-25) — common FX, global masks, credits, Credits2 videos, comm parity

- **Common-effect runtime partition (audited, test-pinned):** all 89 codes / 343
  occurrences in `common-effect-catalog.json` route to a handler. Native overlay
  now owns **49 codes / 205 occurrences**: 12 animated UI cut-ins, 13 particle
  codes (29 emitters + `202406_Hudie`), 1 mesh (`CJX_avg_hb`), `202412_LIVE`,
  20 `NPC_TV_*` news plates and `202410_FrontSight`. Remaining: procedural
  weather 5 codes/56 (non-native `CJ_rain`, `CJ_snow`, `CJ_suduxian`,
  `Snowstorm_02/03`), procedural proxies 4/26 (`AVG_hui`, `AVG_niuqubw`,
  `CJX_yanhua_bf`, `RedScreen`), static item/cut-in images 9 codes/11
  occurrences, video 17 codes/34 occurrences, destroy-only 5/11.
- **Restored native renderers:** `202406_Hudie` (`-69-a-24.txt`: `AVG_HUDIE`
  additive 49×635 texture, burst 2 capped to 1 particle, 10-row random UV
  sheet, 375 native-unit diameter at anchor y .4496, removed by its destroy
  pair). `CJX_avg_hb` (`-48-2-4.txt`, `-48-2-15.txt`: 246×251 native texture
  alpha-blended over the hierarchy-scaled 945×525 quad, `2*_TintColor`
  transfer). `202412_LIVE` now draws the original 1024×1024 `202407_tv.png`
  in the native 2048×2880 preserveAspect ExImage layout instead of the
  synthetic canvas LIVE ticker. The same static layout now owns the 20 NPC
  news plates and `202410_FrontSight`, fixing non-16:9 cover drift.
  `CJX_avg_hb`'s `CJ_hbdh` Animator (0.4167 s loop) has no decoded scalar or
  transform curves, so the mesh renders its recovered static material/quad;
  any vertex/UV motion is still unknown.
- **Known static-image gaps:** item showcases (`Medal_item`, 7 `Saga_*_item`,
  10 occurrences) still render only their recovered placeholder sprite; the
  native prefab scale tweens (Saga Img_icon 0.304→1 over 0.5 s; Medal root
  0→1 over 0.5 s ease 3), Saga's embedded `CJ_avg_hb` child, and Medal's two
  particle systems/HZ_zz_dh animator are not yet animated. `202412_Jet_a`
  remains a single static sprite although the prefab has three animated layers
  whose clip channel data is not present in the extraction.
- **Global native clips:** `BlackMask1` (`黑屏1`) is no longer filtered out.
  All 10,218 mapped `BlackMask1` cues now run at the native
  `dialogueBoxDisappear` phase with the native 1.0 s alpha 0→1 fade and the
  listEffect1 finish gate before the next line loads. Live trace on
  `-17-17-2first.txt` `...Bang!`: opacity 0.0208@387 ms → 1.000@1394 ms after
  advance, next line commits at the opaque frame, then its line-start
  `BlackMask2` fades 1.000→0 over ~1 s. This also fixed a pre-existing gate
  bug: `nextLine()` wiped `pendingFxGateMs` immediately after `story.next()`,
  discarding the gate armed by box-disappear clips.
  Dialogue-box-disappear clips now retain their native delay; the 3 delayed
  `BlackPoint1` cues (`-19-2-2first:568` d4, `-19-3-1:58/80` d3) delay and gate
  correctly. Specialized stories bypass generic `avg_anim`, so their explicit
  injection gained the 12 missing `BlackMask2` cues in `8-1-2e.txt`
  (lines 34,42,66,80,92,98,104,108,116,120,124,142) and the final raw-21 cue in
  `0-4-1.txt` line 102.
- **In-chapter credits:** `<名单>` text rolls now cover all 5 raw occurrences:
  10087 Singularity, 10252 Isomer (`-31-3c62-1.txt:60`), 10473 Polarized Light
  (`-36-5-6end.txt:56`, CN line 58 via `cnLine`), 10579 Dual Randomness
  (`-41-6-2.txt:540`), 10741 Mirror Stage. The 3 new blocks come from native
  `Language_AVG_US`; credits injection is language-aware (`usedLanguage`).
  `<名单2>` Credits2 audit found 10 installed ending films across 9 stories
  (`202412Activity_Video1-4`, `202412Activity_ED`,
  `202509Activity_ED1/2`), mirrored as 7 H.264/AAC MP4s in `public/pv` with
  exact native frame counts (187 MB total). They are blocking cutscene cues;
  audio-bearing native movies are now unmuted using `embeddedAudio` metadata
  (silent movies keep relying on prefab AudioTriggers). Five legacy
  `*_Credit` cues have no exact-name installed USM and remain recorded
  unresolved (never injected); `-99-1-1.txt` is recorded as an excluded unused
  development test.
- **`endBackgroundId` restore:** native video endings now restore the prefab
  background (`9 → /images/background/black.png`, `183 → fullwhite.png`) on
  ended/error/skip/dismissed and direct advance close; reset clears it. Live:
  `-44-a2-1.txt` `ink2` plays unmuted over fullwhite and returns to black on
  Space-skip. Credits/embedded media do not restore.
- **SFX ledger:** the 8 same-line dropped BGM tags now inject as
  `sfx_drop:bgm:…` and apply after the primary `:audio[]` update (later native
  BGM wins). `8-1-2e.txt` raw5 secondary SE `m4a1_013a` is restored on its
  text chunk compiled line 30. The 664 stop-loop tokens and other ledger items
  remain as documented.
- **Comm box parity:** `isCommDimmedPortrait` now dims every non-active stage
  portrait under an active comm box, including the framed comm portrait when
  a live stage speaker talks; the lone remote fallback only applies when the
  speaker label does not resolve. The invented 0.8 glitch trim was removed and
  the native PlayEffect sheet advances one 0.032 s frame per rAF frame. Type24
  vibrate and orange reminiscence tint remain unimplemented: audit found no
  type24 producer in the corpus and no native evidence for a non-null material
  tint on ordinary comm frames. Shader gain/frame art remain approximate.
- **Animation controls:** pure per-effect registry/resolver
  (`src/story/animationControls.ts`, 10 effect ids, legacy flag inheritance,
  master reduce-motion, per-effect enable/speed 25–300, video never
  time-scaled) and 22 tests were added. **Not wired into settings/UI/renderers
  yet**; coarse controls are unchanged. Hold-to-skip, per-effect wiring and
  typewriter content-start remain open.
- **Remaining audit gaps (not yet fixed):** `黑屏1` in CN still only has EN
  cues through `cn-effect-cues` alignment limits; CN 166 unmapped + 35 silently
  absent visual occurrences and 30 raw-CN-only effect stories lack cue data;
  32 EN eye-open and 15 EN white/flicker occurrences fail alignment; effect-
  segment `Shake` 40 (14 without compiled token), `Delay` 7, `GradientShow` 3;
  non-prologue `刮花` 7/5 stories, `平移` `7-4-2.txt:35`, `打海猫2`
  `8-1-2e.txt:8`; native-recognized `hide_dialogue` 13, `ShootPanel` 3,
  `CloseOldEffect` 2, `BIN_SlowIn` 7, `tips` 8, `InputBox` 2; pathological
  SE drop/case/stop-loop rows; item/tween/Jet gaps above; shader/particle pixel
  certification and full-chapter native-frame comparison remain open.
- **Checks this round:** targeted regression batch 26 tracked files / 266 tests
  passed; `pnpm type-check` exit 0; `pnpm build-only` exit 0 (35.7 s); ESLint
  on every changed/agent-owned file exit 0. Full tracked suite: **71 files /
  5,089 tests passed** (`test --exclude .scratch/**`), including the
  concurrent catalog/reading-order work from another session.

## Goal round 2 (2026-12-25) — item showcases, resolved cues, staging-only clips, simple motion toggles

- **Item showcases restored natively** (`nativeCommonFx.ts`,
  `NativeCommonFxOverlay.vue`): all 8 item codes now route through
  `NATIVE_FX` instead of the static viewport-cover item layer. Each uses its
  own prefab icon box (Ai/Lily/Sakura/Tae 2048, Junko 1600, Saki 1800,
  Yuugiri 1024; Medal `avg_medal.png` 1248×1460 at scale .75), the enabled
  `TweenPlay` scale tween only (Saga `.304→1` over 0.5 s with the disabled
  `-274→0` move tween left inert; Medal root `0→1` over 0.5 s ease 3/OutSine),
  and the embedded `CJ_avg_hb` mesh (hierarchy box 840×472.704) under every
  Saga icon. Live traces in `docs/quantitative-parity.md` confirm final boxes
  and tween progression at 1280×720 and 1400×900. **Still open:** Medal's two
  child particle systems (`HZ_zz` custom mask shader + `HZ_zz_dh` animator,
  `HZ_zz_xx` additive burst) and `202412_Jet_a`'s three Animator layers whose
  channel data is absent from extraction.
- **Eye-open coverage:** added the 32 previously unaligned EN occurrences
  (27 new stories) to `eye-open-cues.json` from structure candidates
  (26 high confidence, 6 reviewed medium). Totals 174→**206 mapped / 187
  stories**; catalog anchors are the compiled dialogue `<p>` lines and all
  now inject `eye-open`. Medium anchors remain semantically inferred rather
  than native-frame proven.
- **White/flicker coverage:** added the 15 unresolved EN cues (10 `白屏2`
  white-out + 5 `闪屏` flicker, 10 stories) to
  `global-visual-effect-cues.json`; 8 high-confidence block-structure/exact
  candidates, 7 medium semantic DP. Totals 876→**891 mapped / 317 stories**,
  ignored 36→**21** (all no-EN). Remaining visual-anchor defects are **not**
  fixed yet: the audit identified 39 dialogue-bearing cues anchored to another
  raw node's line (e.g. 8 in `skin/2408`, 12 in `-69-a-8`, 11 in `-70-a-16`)
  and 263 blank/staging fallback anchors needing review.
- **Audit corrections:** effect-segment `Shake` (40), `Delay` (7) and
  `GradientShow` (3) are decoded only inside the native picture-prefix
  `PicInfo` loop; after `||` they are inert and must not be added to portrait
  catalogs. CN's "35 silently absent" occurrences are duplicate same-line
  visual directives collapsed by EN; fixing EN misanchoring then regenerating
  CN should resolve them. `CloseOldEffect` is observationally a no-op because
  `<OldEffect>` has zero raw occurrences. Full report:
  `.scratch/round2-audit/alignment-audit.md`.
- **Chaos' Abyss III / staging-only box-gone clips (regression + corpus fix):**
  enabling `BlackMask1` exposed that box-gone cues on raw lines without a
  visible dialogue turn (empty raw text) were queued and then fired on a much
  later line's advance. In `-44-b4-4-2.txt` raw1 is empty-text `<黑屏1>0,10>`
  on black, raw2 is the galatea reveal with `BlackMask2`; the stale pending
  fade fired after the first line and never recovered. Fix: when a
  staging-only blank paragraph (no visible dialogue text) is skipped,
  `flushBoxGoneClips()` now fires its queued box-gone clips immediately at
  that raw node, and any remaining stale pending clips are cleared when a new
  raw line's `avg_anim` arrives. Live: Chaos initial/advances keep mask 0 on
  galatea; `-25-12-2first` BOOM staging raw8 fades mask .0747@400 ms →
  .4869@800 → .9112@1250 then raw9 narration on black passes to raw10's
  `BlackMask2` reveal. Audit found **4,692 BlackMask1, 1,601 BlackPoint1 and
  4 RunFast cues on empty-text raw lines**, all routed through this staging
  flush instead of being deferred to unrelated later advances.
- **Simple motion controls (per user direction):**
  - Motion drawer is plain checkbox toggles only: **Textbox motion, Text
    reveal, Portrait motion, Comm motion, CG effects, Camera & background
    motion, Screen masks, Ambient particles**. No helper descriptions, no
    per-effect speed controls, no video/PV or credits-roll rows.
  - Master toggle is labeled **"Disable animations"** and turns every
    animation off; stored per-effect choices restore when turned off.
  - Removed all persisted/UI animation-speed config (`animationSpeed` removed
    from settings/backup/UI); enabled motion runs at fixed native 100% timing.
  - Removed the **Input** category; **Enable gamepad** now sits in Reading.
  - **Hold Space skim:** holding Space repeats rapid advances
    (`advanceHold.ts`: 250 ms initial delay, 100 ms ticks), bypasses/skips
    normal presentation animations while held, and pauses **500 ms on every
    `.txt`/node swap**, automatically resuming if still held. Release/blur/
    unmount stops it; OS key-repeat is ignored.
  - **Panning is never skipped by advancing/hold:** the 6 s CG pan continues
    normally during line progression and held skim (tests pin this).
  - Video stays real-time with embedded-audio unmute; credits roll uses fixed
    base timing and only master "Disable animations" makes it static.
- **Checks this round:** targeted 26 files / **296 tests passed**; full tracked
  suite **74 files / 5,147 tests passed**; `pnpm type-check` exit 0; ESLint on
  all changed files exit 0; `pnpm build-only` exit 0 (49.4 s); live home and
  story routes load with zero errors.
- **Still open beyond the gaps above:** full CN masking/retokenization gaps,
  `hide_dialogue`/`tips`/`InputBox`/`ShootPanel` native UI effects
  (`BIN_SlowIn` restored in goal round 38),
  non-prologue Scratch/pan/打海猫2 cues, shader/particle pixel identity, and
  native-frame pixel/timing certification across every chapter.

## Goal round 3 (2026-12-25) — visual cue misanchors corrected

- **39 misanchored EN white/flicker cues fixed** in `global-visual-effect-cues.json`: each dialogue-bearing raw line was mapped to another raw node's compiled line by the old first-occurrence text lookup. Replaced `compiledLine` with structure-verified `trueFirstCompiledLine` from `.scratch/round2-audit/visual-anchor-audit.json` for all 39 `outside-node` rows across 26 stories. Largest clusters: `skin/2408.txt` 8 flickers (148 -> 170/186/204/214/222/232/238/250), `-70-a-16.txt` raw132 474->500 and raw200 618->768, `-32-4-2first.txt` raw37 16->168, `-24-13-2first.txt` raw6 18->22, `va11/va11_8.txt` 101->296 and 163->468. Totals remain 891 mapped / 317 stories; ignored remains 21 all no-EN.
- Regression assertions added in `test/global-visual-effects.test.ts` for the clusters/samples above. CN cue generator still needs rerunning later so CN inherits corrected EN anchors; 263 blank/staging fallback anchors remain a reviewed timing approximation.
- **Checks:** dependent suites 5 files / 73 tests passed, `pnpm type-check` exit 0, ESLint on changed test exit 0.

## Goal round 4 (2026-12-25) — native hide_dialogue + tips cue support

- Added `src/data/native-ui-cues.json` with all **13 high-confidence `hide_dialogue` cues across 11 stories** and the 8 identical `<tips>` guide texts (linear puzzle Chapter 58 and `-77-a-44` shooting panel lines): `-58-2-r4`, `-58-s1-1`, `-58-s1-2`, `-58-s2-2`, `-58-s2-3`, `-58-s3-3`, `-58-s3-4`, `-58-s4-2`, `-58-s5`, `-58-s6`, `-77-a-44` (lines 152/184/230).
- `injectCgEffectTags` now merges `hide-dialogue` and encoded `tips:<text>` directives onto the mirrored compiled dialogue lines. `StoryTeller` sets line-only `hideDialogueBox`/`nativeDialogueTip` refs in `applyCgEffectTag`, clears them each compiled line, passes `:hide-dialogue` to `StoryScene` (which hides only the `.dialog` box, not the whole UI/timeline) and renders the tip as a static guide strip (`.native-tips`). Interactive `InputBox`/`ShootPanel` minigames remain unsupported shells; `BIN_SlowIn` native TweenFade parameters still missing.
- Added `test/native-ui-cues.test.ts` (data counts, injection including merge on existing cue lines, wiring assertions). Targeted tests 31 passed (native-ui/global-effects/cg-effects); `pnpm type-check` exit0; ESLint on changed files exit0. Full-suite not rerun this round; previous round green at 74 files/5147.

## Goal round 5 (2026-12-25) — non-prologue native Scratch and pan cues

- Added `src/data/native-cg-cues.json` from the round-2 alignment audit (all high-confidence identical-block anchors): **7 non-prologue `刮花` occurrences** in 5 stories (`-7-1-2end.txt` raw23 c100→stop c104 and raw24 c104→stop c108; `-32-5-2first.txt` raw111 c324→stop c336 and raw117 c344→stop c422; `-48-1-4.txt` raw55 c178→stop c212; `-71-a-22.txt` raw150 c464 no later background assignment so persists to EOF/reset; `memoir/171_4.txt` raw96 c292→stop c460) and the **`7-4-2.txt` raw35 pan** at compiled line 130. Prologue aliases stay owned by `PROLOGUE_EFFECT_CUES` and are excluded.
- `injectCgEffectTags` merges `scratch-start`/`scratch-stop`/`pan-start` directives onto those compiled lines; existing `CgEffectsLayer`/`StoryTeller` renderers now drive them outside the prologue (pan remains non-skippable by advance/hold). Note `-32-5-2first` raw117 stop at c422 is the same-URL `black.png` background reassignment; c426 next-different-URL is the documented alternative. `打海猫2` remains missing because its native prefab visuals have no decoded cue/asset metadata.
- Added `test/native-cg-cues.test.ts` (3 tests) and made the eye-open anchor test tolerant of concurrently pruned unreferenced mirror files. Targeted suites 4 files / 34 tests passed; `pnpm type-check` exit 0; ESLint changed files exit 0.

## Goal round 6 (2026-12-25) — CN relocated cue dataset rebuilt

- Regenerated `src/data/cn-effect-cues.json` with `pnpm exec vite-node test/build-cn-effect-cues.ts` from the updated EN injectors + structural alignment. Counts moved `cueOccurrences 29470→29526`, `mappedOccurrences 29304→29360`, unmapped unchanged 166. CN now inherits corrected visual anchors (white-out mapped 406→424, flicker 112→126), new eye cues (175→206 mapped, 1 unmapped), new Credits2 ending videos (cutscene 11→21 mapped), hide_dialogue 13/13, tips 8/8, dropped BGM/SE sfx_drop 564→570, non-prologue Scratch/pan (scratch-start 9, scratch-stop 8, pan-start 3), secondary SE 7/7. Note EN story set shifted with concurrent catalog curation (EN stories 4417→4431, cue stories 2998→2994; some pruned files no longer contribute).
- Updated `test/cn-effect-injection.test.ts` expected totals/family counts accordingly; `test/cn-sprite-overrides.test.ts` still passes. CN-only scripts (618) still have no source cue dataset.
- Checks: CN suites 14 tests passed; `pnpm type-check` exit0; ESLint changed test exit0.

## Goal round 7 (2026-12-25) — cumulative verification gate

- Full tracked suite after rounds 1–6 (including CN cue rebuild, item showcases, corrected anchors, staging-only clip fix, simple motion toggles/hold skim, native UI/CG cues) — **77 files / 5,162 tests passed, exit 0** (`.scratch/round7-vitest.log`). Type-check exit 0, ESLint changed files exit 0, production build exit 0 from round 6 state. No new runtime changes this round; parity gap ledger unchanged and still open.

## Goal round 8 (2026-12-25) — CN coverage ledger cleanup
- Grouped CN `tips:` directives under stable family key `tips` in test/build-cn-effect-cues.ts and regenerated cn-effect-cues.json; synced counts with restored catalog source: cueOccurrences29601, mapped29435, unmapped166, eye-open207 mapped, flicker126 mapped, sfx_drop572, frame-start190/frame-stop178, video cutscene21, tips8/8, hide-dialogue13/13. CN suites 14 tests passed, type-check exit0, changed tests eslint clean.


## Goal round 9 (2026-12-25) — comm appearance glitch regression (user report: gone / sometimes appears too fast)

- **Cause:** controls wiring rewrote `CommBoxArt` glitch stepping from wall-clock `startedAt` to `glitchBurst.frame += 1` once per `requestAnimationFrame`, so high-refresh displays burned through the 13–19 native frames in ~0.1–0.25 s; additionally `SpriteImage.skipPortraitMotion()` called `commRef.skipMotion()` on every single advance, adding `comm-skip-motion` which collapsed the comm `comm-show` CSS lifecycle and entrance shader burst to 0.0001 ms. The author's round-2 wiring tests pinned that broken per-rAF counter.
- **Fix:** restored wall-clock timing in `CommBoxArt.vue`: burst stores `startedAt = performance.now()` and duration `burst.frames * COMM_GLITCH_FRAME_STEP_SECONDS` (0.416–0.608 s for native 13–19 frames); `drawFrame` computes `elapsedMs`, clears at wall duration, and samples envelope with continuous `step = elapsedMs / (0.032*1000)`. Removed `skipMotion`/`fastForward`/`comm-skip-motion` and the `SpriteImage` call to it; advancing no longer cancels the comm appearance glitch or CSS entrance, while held-Skim still suspends via `skimMotion` prop. Updated `test/comm-box-art.test.ts` and `test/animation-wiring.test.ts` to assert wall-clock contract and absence of skip, and fixed stale `advance-hold.test.ts` setHoldSkimming assertion (`dialogPreReveal.value = false;`).
- **Verification:** targeted comm/control/skim suites **8 files / 87 tests passed**; `pnpm type-check` exit0; ESLint changed files exit0. Live Chromium probe of `anniversary/388.txt` first-line comm canvas: non-idle WebGL pixel differences present from mount across ~0.65 s then zero baseline (1920² backing buffer), confirming entrance burst visible rather than instant. Full suite to follow.

## Goal round 10 (2026-12-25) — Singularity box-gone node timing, blank-speaker dimming, portrait exit flash
- **Singularity fade repeats/stuck:** box-gone clips queued on a raw node were flushed after its first compiled '+' paragraph. Generated `src/data/box-gone-last-lines.json` (13,500 cues/2,992 stories; 3,182 multi-page) mapping final compiled paragraph per raw node. `injectCgEffectTags` adds `box-gone-last`; StoryTeller only flushes `flushBoxGoneClipsAtAdvance()` on marked final paragraph, keeping batch pending across internal advances; new-raw avg_anim boundary flushes leftover. New `test/box-gone-node-timing.test.ts` covers Singularity pages. Live `-16-2-1`: mask stayed 0 through first three raw2 pages, began fading only after final page advance.
- **Blank-speaker dimming:** live trace showed `remote` was `Set{''}` from empty `:remote[]`; comm branch treated '' as speaker and dimmed every portrait. Filter empty ids in StoryTeller and `commFocusSpeakerId`; comm branch now passes `retainedSpeakerId`. Live `-44-a4-1a` blank narrator now AN94 bright (`dimmed:false`), RPK16 dimmed (`true`). `test/portrait-dimming-retains.test.ts`.
- **Portrait leave flash:** `.sprite.sprite-leave-active { display:none !important; }` so removed portraits vanish into the transition instead of painting over incoming background. Targeted suites 6 files/46 tests passed; ESLint changed files exit0. Concurrent external edits still break advance-hold/black-point/chart tests; not touched.

## Goal round 14 (2026-12-25) — Departure Time I opening opaque mask fix
- Live trace of `-41-1-1first.txt` reproduced init/first line mask opacity 1 over opening narration: raw1 staging-only empty text carries `<黑屏1>0,10` (BlackMask1 speed10), which staging flush queued as a real clip; raw2 has no BlackMask2 reveal, so mask stayed opaque until an advance reset cleared it.
- StoryTeller now tracks `hasDisplayedDialogue`; staging-only blank nodes before the first displayed dialogue turn drop queued `pendingBoxGoneClips` instead of applying an outgoing-box fade with no box. Mid-scene staging transitions (e.g. `-25-12-2first` raw8 after BOOM) still flush normally. Live `-41-1-1first`: init and all advances show mask0 with narration visible on black background, then command-room background + fade reveal at raw4. Targeted box-gone/dimming/global 4 files/28 tests passed; eslint clean.

### Round 35 BIN_SlowIn disassembly evidence (parameters recovered and implemented in goal round 38)
- Re-read AVGBackgroundController.BackgroundSlowIn RVA 0x1A31DA0 (.scratch/avg-reverse/work/bg_1a31da0.txt): clones prefabBackgroundTemp, calls TweenFade.Play on clone, parents clone under controller, calls ChangeBackgroundImage(new BIN), then Invoke(OnBackgroundSlowInFinish, constant at 0x183D0F1DC). Goal round 38 decoded that constant as **1.5 s** and recovered the serialized TweenFade (see below).

## Goal round 38 (2026-12-25) — native `BIN_SlowIn` background fade restored

- **Native parameters extracted (not guessed):** `AVGBackgroundController.prefabBackgroundTemp` (field +0x68) resolves to `BackGroundTemp` GameObject 13354 in `resources.assets` (RectTransform 158792, CanvasRenderer 89630, Image 227638, TweenFade 229053). Serialized TweenFade values: `from=0`, `to=1`, `usefrom=1`, `toOriginal=1`, `duration=1.5 s`, `delay=0`, `easeType=0` (DOTween `Ease.Unset`), `loop=0`, `looptype=0`, `PlayWhenStart=0`, `hideAlphaWhenAwake=0`, `switchMode=1`. The template has no CanvasGroup; `TweenFade.Play()` calls Awake, which adds one (alpha 1.0) and records `OriginalAlpha=1`, then `Play()` passes `Forward=true, Moveto=true` and sets alpha to `from=0` before `DOFade(OriginalAlpha=1, 1.5 s)`. `Ease.Unset` falls through the ease switch to the default `u*(2-u)` (OutQuad) branch (`EaseManager.Evaluate` RVA 0x2F14600). The native invoke constant at VA 0x183D0F1DC is bytes `00 00 c0 3f` = **1.5f** (the round-35 note of 1.0 s was a misread).
- **Native sequence:** `BackgroundSlowIn` clones the template, parents it, starts the TweenFade, then calls `ChangeBackgroundImage(cloneImage, incomingBIN)`. The controller's own old background remains underneath. At 1.5 s `OnBackgroundSlowInFinish` calls `PlayEffect2(backgroundInfo)`, which installs the incoming BIN on the controller's base Image via `ChangeBackgroundImage`, then immediately destroys the clone. Net visible result: incoming BIN fades in over the old one with alpha `0→1` OutQuad over 1500 ms, with a seamless handoff at 1.5 s.
- **Reader implementation:** new `src/story/binSlowIn.ts` (native constants, OutQuad sampler, overlay type); new `src/data/native-bg-slow-in-cues.json` maps all **7 raw occurrences** in `-20-3-2end.txt` (raw 86–91, 94; BIN 34/98/55/84/99/86/142) to compiled background lines 408/414/418/424/428/434/460 with their exact mirrored background URLs. `injectCgEffectTags` adds `bin-slow-in` to those lines (first one merges with `frame-start`).
- **Runtime:** `StoryTeller.vue` consumes the directive on the same `:background` line and keeps the old background as base while passing an incoming overlay to `StoryScene.vue`; a wall-clock rAF samples `binSlowInOpacityAt(elapsed, 1500)` and at 1500 ms promotes the incoming URL/style and removes the overlay. The effect is owned by the existing plain **Camera & background motion** (`camera-shake`) toggle and master **Disable animations** (`reduceMotion`): disabled starts directly on the new background, turning it off mid-flight completes the handoff immediately, and reset/snapshot/unmount cancels cleanly. **Space/click/auto advance and held-skim** skip paths call `finishBackgroundSlowIn()` after the existing skip hooks, so slow fades are skippable by advancing/holding Space without altering any other motion path. No new UI/speed controls were added.
- **CN propagation:** rebuilt `src/data/cn-effect-cues.json` with the current generator; CN now maps the same 7 `bin-slow-in` tokens onto CN background lines 414/420/424/430/434/440/466 (7 mapped / 0 unmapped). The regeneration also synced previously ungenerated `box-gone-last` tokens (13,462 total / 13,384 mapped), moving dataset totals to 43,070 occurrences / 42,826 mapped / 244 unmapped; `test/cn-effect-injection.test.ts` expectations updated.
- **Checks:** new `test/bin-slow-in.test.ts` 4 tests + adjacent cue suites 50 tests passed; motion/wiring/advance/skim/CN regression batch 17 files 143 tests passed; `pnpm build-only` exit 0 (33.68 s) on the final SlowIn runtime edits; ESLint on agent-changed source/tests exit 0. A later rebuild after type-only cleanup was blocked by the concurrent external `src/story/covers.ts` mid-edit (`COLLECTION_PORTRAIT_CROP` export missing), and workspace `pnpm type-check` reports only that external file's `dollX`/`CoverCrop` error (our new/changed files type-clean); full tracked suite 5,208/5,219 with 11 failures confined to external catalog/cue-inventory generators (none in SlowIn/CN suites).
- **Still open for this effect:** no live DOM timing trace or archived native-frame pixel comparison was captured this round (reader dev server not running); native binary disassembly/constants are exact, and the reader uses the same curve/duration, but pixel-level native-frame certification of the transition remains pending. Other unimplemented native effects (e.g. InputBox/ShootPanel interactions, native frame/shader/particle identity, `打海猫2`, full-chapter native-frame ledger) remain.

## Goal round 20/21 (2026-12-25) — reachable native interactive UI audit; InputBox restored
- **Reachability clarified:** catalog `main[40]` EP. 14 Slow Shock contains 59 scripts; directed map from `-58-start.txt` reaches 37 nodes, including both InputBox stories `-58-s1-2.txt` (via `-58-s1-1.txt`, compiled86) and `-58-2-r4.txt` (via `-58-2-t4.txt`, compiled124). They are not absent puzzle chapters.
- **Native InputBox implemented:** extracted UGUIPrefabs/AVG/InputBox GO60439 original sprites to `public/cg-fx/inputbox` (15 PNG: bg880x933, btn121x127, del55x34, conf54x37, dash79x38, digits57/79x98). New `src/story/nativeInputBox.ts` + `src/components/viewer/NativeInputBox.vue` use recovered stage layout (button list403x523 at817,414.5 with spacing119/offset23,18; password700x180 at682,180 with110 spacing), clickable12-key keypad, physical digit/Backspace/Enter/Space capture, four slots, wrong-code localized error + clear, correct-code solved advance; StoryTeller gates advancing/auto and resets. Digit buttons use the extracted native Novecentowide-Medium.otf (45684 bytes, Font asset3196), bound as GFNovecentowideMedium. Correction (round 39): the five AVG_2023Slow_Keyboard_{Input,Backspace,Enter,Correct,Error} strings are the controller's inputSEName/backspaceSEName/enterSEName/correctSEName/errorSEName sound-event identifiers, not animation clip names; their SE playback remains unimplemented. Live verified `-58-s1-2` wrong1234 then correct0000 advancing to door-open line. r4 has data/tests but no separate live run.
- **Remaining interactive native UI:** `<ShootPanel>` raw `-77-a-44.txt`:41,53,69 is also reachable (catalog `main[50]` EP. 15.9 Quantum Fluctuation,21 stories; map edges20). It requests live2d picture NPC_William_live2d_2_New_Live2D bgnum890, manualCount, wait/shoot/gun motion states, pistol audio and CloseOldEffect on later prompts. No faithful shot/aim/hit implementation yet; documented gap, not claimed restored. Full native-frame pixel/timing certification remains open.

## Goal round 22 (2026-12-25) — passcode clue audit and help
- Both reachable InputBox passcodes occur explicitly in the supplied EN text: Judge confirms `0000` at `-58-s1-2.txt:82` before prompt86; the paper bag reads `9367` at `-58-2-r4.txt:52` before prompt124.
- `NativeInputBox.vue` now shows a small cyan reminder after the third failed submission (below the native Chinese error, above the keypad), persisting through later digits: Judge/Mercury clue for0000 and bright red marker/paper bag clue for9367. Live verified on `-58-s1-2`: hint appears at third wrong `1234`, clears only on solve; correct `0000` advances normally. `test/native-input-box.test.ts` updated; no new commit/push.

## Goal round 25 (2026-12-25) — narrator dim audit and scope update
- Native `AVGController.NarratorEnter`/`NarratorExit` RVA1a480e0/1a481a0 only DOFade `canvasGroupNarratorNode` (offset0x1F8) to alpha1/0 over0.5s, completing into dialogue-content/box-disappear events. `NarratorNode` GO78376 contains only `Text_Narrator` under that CanvasGroup; no native background dim graphic/opacity was found. Reader's requested `rgba(0,0,0,.5)` dim is therefore an unverified product approximation, not a native-recovered value.
- Poincaré detective sequences dropped from this agent per user; another agent owns them. All reconstructed text/schematic detective code was removed.

## Goal round 26 (2026-12-25) — native narrator text fade
- Applied the recovered `NarratorEnter` DOFade curve: narration dialog and the requested coupled dim fade opacity 0→1 over500ms OutQuad (`native-narrator-fade-in`), including on native-mask-transition lines where generic CSS suppression previously blocked it. Master Disable animations still turns it off; Hide removes text and dim together.
- Live `-70-s-4`: dialog animation `native-narrator-fade-in`, duration0.5s; about350ms after Show dim/dialog opacity0.90832 (~u=.7 OutQuad .91). Exit fade (`NarratorExit` DOFade→0 over.5s before box-disappear callback) is decoded but outgoing fade not yet implemented. Dim strength itself remains the unverified product 50% approximation.

## Goal round 27 (2026-12-25) — native narrator exit fade
- Implemented decoded `NarratorExit`: outgoing narration animates cascade opacity 1→0 over500ms OutQuad before pending advance; skippable via existing dialog transition skip paths. Next narration line restarts native enter fade each turn (important stylesheet override restarted with forced style flush); dim follows product-coupled ramp.
- Live `-70-s-4`: mid-exit133ms opacity0.539304 (expected≈.539); next line at610ms opacity0.385702 with new running500ms enter animation at109ms; settled1. Narrator tests6 pass, ESLint0. Workspace type-check blocked only by concurrent external `getNativeOldEd` reference in StoryTeller, not these changes.


## Goal round 28 (2026-12-25) — narration motion toggle
- Narrative enter/exit fades now respect the plain Textbox motion toggle: disabling it removes CSS narration/dim animations while leaving text and dim statically visible (dim base opacity1, animation keyframe supplies start0). Master Disable animations remains handled separately.


## Goal round 29 (2026-12-25) — native weather emitters
- Extracted installed `Default-Particle`64² texture and appended native emitter definitions for CJ_rain (PSR43,200/s,size.02-.05,life.2-.4s), CJ_snow (PSR43,prewarmed10-20s fall), CJ_suduxian speed-lines (PSR43,renderMode1) and Snowstorm_01/02/03 (additive xiaoxue dhsd_lz order44 + source-over daxue penqi_yan order43). Runtime routes them away from procedural `CommonEffectsLayer` into native ambient canvas below portraits. Generic canvas still approximates native shape-type distributions and blend shaders; no pixel-exact weather comparison yet.
- Live rain on `-44-b2-3-d`: procedural canvas display none, native canvas z1 1280x720 visible with sampled nonzero particles. Targeted weather/common-assets/native-overlay/layer/medal 28 tests pass, ESLint0.


## Goal round 31 (2026-12-25) — corrected weather shape emission
- Retracted the round-30 snow apex/speed-line circumference claims: Unity Cone(4) emits over its circular base and Circle(10) over its disk area, so those retain the existing sqrt-distributed area spawn. `shapeType` metadata remains on every particle spec. Only CJ_rain SingleSidedEdge(12) uses specialized horizontal-line birth positions along its recovered ±1100-unit width; negative native speed falls through the stage. Weather tests remain green; ConeVolume snowstorm volume distribution and shader/blend exactness remain open.



## Goal round 32 (2026-12-25) — curve-mode snowstorm emission
- Fixed extractor dropping MinMaxCurve animated `rateOverTime`. Native snowstorms now carry normalized [time, particles/s] keys at scalar500: xiaoxue peaks500/s around48% of its2.5s system life; daxue peaks500/s around38% of1.5s life (max particle caps500/250). Runtime samples curve by pool age before integration; legacy fixed/range emitters unchanged.
- Live CJ_snow on -48-1-14: procedural hidden, native ambient canvas visible z1 with ~13k sampled nonzero pixels. Snowstorm curve descriptors/runtime unit-tested; startSpeed curve-mode still approximated as0 (forceY remains), so exact snowfall velocity is an open gap.



## Goal round 33 (2026-12-25) — snowstorm velocity curves
- Preserved native curve-mode startSpeed channels for all three snowstorms (`speedKeysMax/Min` multiplied by recovered scalar/minScalar). Runtime samples both curves at each emission age and picks the native random range; warm, continuous and burst spawn paths pass their actual emission time. Recovered xiaoxue speed spans roughly4–78 native units/s across life, daxue ~7–69.
- Weather/native overlay tests18 pass, ESLint0. Snowstorm changes are descriptor/unit verified; no separate live visual trace or native-frame pixel certification. Type-check blocked only by concurrent external NativeOldEdEnding type edits.



## Goal round 34 (2026-12-25) — CJ_fire full-stage emitter transforms
- User-reported center-only fire confirmed by live audit (bounds x400–896 of1280,6–7 columns). Root cause: extraction dropped ShapeModule m_Position/m_Rotation/m_Scale and NoiseModule. Recovered and wired hy01 cone ellipse scale13×4 below centre, hy02 box emitter line25 units wide spanning ±.61035 normalized (beyond both screen edges), hx SingleSidedEdge12 units wide below stage. Live after fix covers all16 columns x0–1276 with ~43k→50k sampled nonzero pixels as effect fills. Noise strength/frequency recovered into descriptors; turbulence itself still approximated by existing sway. Native-frame pixel comparison remains open.



## Goal round 35 (2026-12-25) — fire turbulence and stretched weather billboards
- CJ_fire now drives lateral/depth oscillation from recovered NoiseModule amplitude (±strength × hierarchy scale in native units) and frequency rather than the generic fixed sway. Live -42-4-2 still spans x0–1276 all16 columns; sampled nonzero pixels~45.8k–50.8k as effect accumulates.
- Native renderMode1 weather (CJ_suduxian speed-lines, Snowstorm xiaoxue flakes) now aligns stretch along particle velocity and uses serialized lengthScale2.0/velocity metadata; legacy firework lizi03 path retained. Native-frame colour/alpha certification remains open.



## Goal round 36 (2026-12-25) — narrator content sequencing and cumulative fire turbulence
- **Narrator supersedes rounds26–27 enter-opacity behavior:** native NarratorEnter completion callback invokes InitDialogueContent, which assigns line text and starts DialogueShowContent. Reader now gates a newly displayed narration line for the native500ms lead-in (subject to Textbox motion toggle; advancing skips). No extra CSS text opacity fade is layered on top. When content starts, dialog opacity is1 and typewriter begins from its first symbol; the requested product dim starts only then. Live fresh load -70-s-4: first symbol■ at gate completion, subsequent samples ■F→■FI→■FILE■→..., dialogOpacity1, dim opacity0→.113→.366→…→1. NarratorExit outgoing fade remains as decoded.
- **Fire turbulence:** CJ_fire displacement now accumulates recovered Noise strength × hierarchy scale with particle age, modulating lateral/vertical turbulence by recovered frequency, instead of a fixed-amplitude sway. Live -42-4-2 spans all16 columns x0–1276 with sampled nonzero pixels~45.3k–50.5k. Noise remains a bounded mathematical approximation to Unity Perlin turbulence; no native-frame pixel certification.



## Goal round 37 (2026-12-25) — native InputBox digit typography
- Extracted installed resources.assets Font3196 `Novecentowide-Medium` (internal family Novecento wide, 45684-byte OTF) to public/fonts/native/Novecentowide-Medium.otf and added GFNovecentowideMedium @font-face in NativeInputBox.vue; keypad numeric spans now use it first instead of Bahnschrift fallback. Test native-input-box5 passes and live -58-s1-2 prompt reported computed family GFNovecentowideMedium loaded true. Native controller animation names Input/Backspace/Enter/Correct/Error still not reproduced; font licensing inherited from installed game asset.


## Goal round 38 (2026-12-26) — native InputBox keypad button ColorTint
- Installed `resources.assets` MonoBehaviour 275630 (`Btn_7`, 304 bytes) decodes as stock UnityEngine.UI.Button/Selectable serialization, not a bespoke pressed-scale tween. All 12 InputBox keys (`Btn_7..Btn_0`, `Btn_del`, `Btn_confirm`) carry the same 304-byte payload apart from target-graphic refs. `m_Transition=ColorTint(1)`, `ColorMultiplier=1`, `FadeDuration=0.1s`; ColorBlock normal=(1,1,1,1), highlighted=(245/255,245/255,245/255,1), pressed=(200/255,200/255,200/255,1), disabled=(200/255,200/255,200/255,128/255). `m_TargetGraphic` points to Image 257813 on the same key GameObject, sprite `inputkey_btn`, initial color white.
- Managed GameAssembly evidence: `UnityEngine.UI.Selectable.StartColorTween` RVA 0x2EE3170 reads ColorBlock.FadeDuration unless instant and calls target Graphic CrossFadeColor; `UpdateSelectionState` RVA 0x2EE34A0 / `InternalEvaluateAndTransitionToSelectionState` RVA 0x2EE23A0 resolve in-bounds pointer-down as Pressed, hovered as Highlighted, outside as Normal and non-interactable as Disabled. Only the target CanvasRenderer is tinted; separate child digit/icon renderers keep their colors. Native CanvasRenderer.CrossFadeColor is an engine icall; 100 ms linear interpolation is the product implementation, not independently disassembled native easing.
- Added `src/story/inputBoxButtonTint.ts` (raw tint constants plus pointer-state resolver). `NativeInputBox.vue` now animates `filter:brightness(...)` and alpha only on `.native-inputbox__key-bg` over serialized 100 ms linear, tracks primary-pointer enter/leave/down/up/cancel/blur, removes the `:active { brightness(1.35) }` boost, and keeps digits/icons/outline un-tinted. `StoryTeller.vue` supplies master reduce-motion so the tint snaps with zero duration when animations are disabled. No per-effect UI changed.
- Tests: `test/inputbox-button-tint.test.ts` 3 + `test/native-input-box.test.ts` 5 = 8 pass; targeted ESLint clean; `pnpm type-check` exit 0. Live CDP mouse trace on `-58-s1-2.txt`: normal brightness(1) → hover .960784 → held .784314 → release-inside .960784 → leave 1; hold-drag-out 1 → re-enter-held .784314 → release-inside .960784 → leave1. Computed opacity stayed1, duration .1s, timing linear. Sampled transition frames matched linear 100 ms interpolation within max absolute error 9e-6 (CSS filter rounded output). Digit `.native-inputbox__num` stayed `filter:none`, opacity1, `rgb(245,246,245)` with zero animations in all states. Holding key7 produced 0 digits; release produced inputkey_7.png; re-entry release produced inputkey_8.png.
- Superseded in round 39: the five AVG_2023Slow_Keyboard_* strings are sound-event identifiers, not visual animation clips. Runtime controller visuals were recovered and implemented in round 39; audio SE playback and native error-toast identity remain open. The disabled tint is recovered/tested in the helper but native keys are interactable and the product does not currently exercise a disabled state.

## Goal round 39 (2026-12-26) — AVGInputBoxController visual state machine recovered
- Corrected earlier interpretation: raw MB260288 is `AVGInputBoxController`, 408 bytes. Its five `AVG_2023Slow_Keyboard_{Input,Backspace,Enter,Correct,Error}` strings are fields `inputSEName`(0xB0), `backspaceSEName`(0xB8), `enterSEName`(0xC0), `correctSEName`(0xC8), `errorSEName`(0xD0), passed to `CommonAudioController.PlayAVGSE`: they are sound-event names, not animation clips. Audio playback was implemented in round 49.
- Raw serialized fields after the ten digit-sprite PPtrs: originalColor at0x78 white(1,1,1,1), trueColor0x88 green(0,1,0,1), falseColor0x98 red(1,0,0,1), delayTime0x74=1.0s, flickerTime0xA8=1.0s, numberFlickerTime0xD8=0.25 multiplied by .5 in code (125ms half-cycle), numberFlickerCount0xDC=3, maxErrorMsgCount0x70 initially0 (runtime config).
- GameAssembly annotations/disassembly (`ann_1decb50_ib`, `1dece60`, `1dee400`, `1dee5d0`, `1dee880`, `1dee9d0`, `1deea70`, `1deeb30`, `1deedd0`, `1deefb0` under `.scratch/avg-reverse/work`): Start collects each PasswordList slot's two ExImage components into listPassword(list digits) and listDash(list dashes). InitUIElements binds clicks, sets static tips, jumps ResetUIPassword. ResetUIPassword sets needWait=false, hides tips and every digit, calls CheckNowPassword(false), then restores originalColor immediately to all digits and dashes.
- CheckNowPassword: first call creates `listDash[0].DOFade(0, flickerTime=1.0s)`, `SetLoops(-1, Yoyo)`; with no typed characters and not confirming it Restarts that tween. Length>0 (or confirming) sets first dash color Color(0,1,1,1) cyan alpha1 immediately and Pauses the fade; other dashes stay white. OnClickInputButton ignores input when needWait/length>=trueCount, appends int char, assigns passwordSprite[digit] to listPassword[length-1], SetActive(true), then CheckNowPassword(false). Delete ignores when needWait/length<1, removes last char, hides listPassword[newLength], calls CheckNowPassword(false); at zero length only restarts blink, so first dash RGB stays cyan. Confirm ignores only needWait (no length guard): plays enterSE, sets needWait, compares nowPassword string. Correct -> ChangePasswordColor(trueColor,trueAnswer=true,needSE=true,needTween=true), Invoke(PasswordIsCorrect, delayTime1.0s). Wrong -> optional localized LightMessageTips/dicErrorMsg by wrongCount, clears nowPassword string immediately but leaves digit images visible, CheckNowPassword(true), ChangePasswordColor(falseColor,false,true,true), Invoke(ResetUIPassword,1.0s). PasswordIsCorrect kills first-dash tweener, calls AVGController.AlreadyDestroyedInputBox and destroys prompt GameObject.
- ChangePasswordColor plays correct/error SE according to trueAnswer; iterates listPassword then listDash. needTween=false writes target via ExImage color directly. needTween=true invokes `DG.Tweening.ShortcutExtensions46.DOColor(color, numberFlickerTime*0.5f)` then `SetLoops(numberFlickerCount*2=6, LoopType.Yoyo)`, `SetAutoKill`; no explicit ease so DOTween default OutQuad. Thus six alternating 125ms loops total750ms: white digits/other dashes and cyan first dash oscillate toward green/red and back to their starting colors, ending on start before the1s reset/destruction.
- Implemented pure `src/story/inputBoxController.ts`: raw colors/timing plus `outQuad`, `sampleInputBoxDashOpacity`, `sampleInputBoxNumberColor`, display-space RGB `inputBoxTintMatrix`. NativeInputBox.vue renders dice/dash ExImage tints through two SVG feColorMatrix filters (`color-interpolation-filters=sRGB`) multiplying only RGB and preserving alpha; rAF drives recovered easing; first dash uses lead tint/opacity. Sticky `leadArmed` keeps first dash cyan after deleting to zero; wrong reset disarms to white. Confirm keeps digits visible, error/hint text, and locks input/delete/confirm until reset or destruction; correct waits1s then emits solved and advances to `Click. The door opens.`. Incomplete/empty Confirm now accepted as wrong like native (old early length guard removed). Space during pending result skips remaining wait to reset/advance; master reduce-motion uses instant result/reset and static cursor/tints without flicker.
- Reading note: raw numberFlickerTime is .25 and code multiplies .5, so 125ms is not a guessed CSS duration. Native default OutQuad is the DOTween library default; binary call sites do not override ease. Native engine frame captures were unavailable; verification is binary-derived model against reader frame data.

### Round 39 tests and live frame evidence
- Tests `test/inputbox-controller.test.ts` 5 + `inputbox-button-tint.test.ts` 3 + `native-input-box.test.ts` 5 =13 pass. Targeted ESLint exit0. `vue-tsc --noEmit -p tsconfig.app.json --composite false` passed before unrelated concurrent edits to nativeCommonFx.ts/RawEmitter and native-old-ed.test.ts broke workspace-wide type-check; those files were not edited in this round. No commit/push.
- Live headless Edge CDP at1280x720 on `-58-s1-2.txt`, 723 rAF frames; exact click event timestamps captured by capture listener. Initial idle: first dash opacity range .00004624.. .989428 across117 frames, other three dashes exactly1; sample fit max abs error4.9e-7 for116 frames. Typed1234: all four digits visible, digits and other dashes identity white, first dash lead matrix diag(0,1,1,1) cyan opacity1. Screenshot pixel regions: dash0 peak (0,205,137) cyan; dash1-3 peaks (249,205,137) original orange; digit0 top region peaks (247,203,140)/(249,205,137) orange, proving only target channels multiplied.
- Wrong1234 confirm: 78 pending frames; product matrix vs recovered color model max abs error3.8e-10 (6-decimal CSS attrs). Observed body G residual down to.002007 and lead R up to.997993 near red at369.4ms; body R stayed1, lead G stayed1. Four digits remained visible through lockout; DOM clicks digit5/Delete/Confirm at~443..490ms left count4 and error unchanged. Last full-digits frame at fitted start+999.7ms, first empty at+1005.7ms (next rAF); reset frame white identity both filters, opacity1. Error localized shown. After reset typed9: lead cyan solid. Delete9: digits disappear, body identity, lead stays diag(0,1,1,1) cyan while opacity blinks;129 frames fit max abs error4.9e-7, start-click.1ms, opacity range.00005776..1. Wrong confirm resets cyan to white.
- Third wrong: attempts3 displays hint while digits still flash. Space at marker+111.4ms (while needWait) finalized wrong; first empty frame8.9ms later at120.3ms after confirm (vs normal1s), hint/error retained, colors restored white. This is product skip support, not native behavior.
- Correct0000: 71 pending frames; tint error7.5e-10. Body residual R/B and lead B minimum.000655 near green at628.2ms; body G/lead G stayed1. Digits four zeros remained visible; locked clicks7/Delete left four zeros. Last visible rAF1003.9ms after fitted start, first root-absent rAF1010.0ms; dialog advanced to `Click. The door opens.`. UI tint state and timers verified; actual native-game frame pixel parity remains uncaptured.

### Remaining InputBox gaps
- Input/Backspace/Enter/Correct/Error sound events are wired in round 49 to extracted native clips.
- Wrong-answer native `CommonController.LightMessageTips` / dicErrorMsg and static Text_Tips/hint presentation are approximated by product error/hint layers; exact native toast layout/timing not recovered. Cue-specific truePassword/dicErrorMsg/maxErrorCount runtime Init values were not fully decoded in this round.
- Other non-pointer button selection states / disabled tint never exercised; native-frame pixel comparisons and exact audio remain open.


## Goal round 40 (2026-12-27) - Spark prologue embers: native 3D projection, width, material and ordering
- User clarified the target is `<??>` Spark visible in prologue, not CJ_fire. Installed build is Unity 2018.4.36f1. Native prefab GO19327 / ParticleSystem87597 / PSR87881 / RectTransform151047; material248 huohualizi; shader48; texture2045 extracted to public/cg-fx/spark-particle.png.
- Effective orthographic projection calibrated from tracked embers in the saved native prologue reference clip: local axes from RectTransform quaternion (-.7050038,.3550229,-.2484079,.5614464), effective 100 stage px per local unit (tracked screen velocities 1270-1590 stage px/s at angles -42..-60 deg), origin x=-344 empirically from leftmost birth extrapolation, y=(540+800)*2048/1920=1429.333. Unity 2018.4 ConeVolume type8 emits radially at fixed 17.18 deg polar angle with the SAME azimuth as the cone spawn position; positions fill radius 2.56*(z/4.16)*sqrt(rng) across length 4.16. This correlation was previously missing and left the left side empty.
- Fatness: Main Start Size random .5-.7 local x100 = width 50-70 stage px across velocity; PSR87881 Stretch lengthScale1.5 gives length 75-105 stage px along velocity. Texture128x128 alpha peak171/255, core RGB(255,220,38), alpha>=40 core58x27 px. Start Rotation random0..2pi is roll around velocity in Stretch mode and does not change 2D thickness. SparkParticle exposes width,length,rotation and native texture/material constants.
- Native material numbers: huohualizi shader48 additive rtBlend0 SrcAlpha=5 One=1 colMask14 RGB only; no bloom parameter in shader/material. Floats _InvFade1,_UVXMoveSpeed0,_UVYMoveSpeed0,_XLength1,_YLength1,_ZTest0,_ZWrite0; _TintColor(.5,.5,.5,.5) neutral under legacy 2x factor. Global PostProcessingBehaviour is added by PostProcessingSceneSet Awake and loads per-scene PostProcessing/<scene>.asset; profile not in readable resources/assets bundles, so native global bloom power/rule was not recovered. After user feedback all procedural Spark bloom/gradients/fallback stand-ins were deleted; component draws only extracted native texture pixels at globalAlpha=particle.alpha with additive canvas compositing. Procedural haze is not part of the render path.
- Ordering: serialized values are PSR87881 UI sortingOrder45 and NewAVG root Canvas146364 UI order60 overrideSorting=true (DialogueBox GO18942/RT154467 is its direct child). However live-game inspection of the Oct 12 2025 build confirms Spark AND Scratch marks actually display ABOVE the dialogue box. The reader therefore follows observed current-build compositing rather than the older serialized sort keys: CgEffectsLayer.vue renders Scratch as a separate .story root at z-index5 (above dialogue4) and Spark at z-index6 (above dialogue4 and options5), keeping external toolbar/timeline overlays above. Pan duplicate remains in the background-tier root; grunge frame remains z3.
- Live verification at http://127.0.0.1:5173: isolated Spark canvas native-only 1280x720 sample alpha>8 count4266 avgA37 maxA249 peakRGB255/255/64 bounds x182..952,y55..597; over time earlier full cycle spans stage x323..2472 and y0..1152. Resolution/aspect sweep union coverage: 1280x720 x88..1278;1920x1080 x154..1918;1024x768 x0..1022;1400x900 x22..1398;2560x1080 x270..2438;720x1280 x0..718. Uniform stageScale=max(w/2048,h/1152) used for position,length,width at all viewports.
- Generic 3D simulator: workspace refresh introduced src/story/nativeParticleSim.ts (quaternion/TRS all-emitter simulation). CJ_fire validated there: hy01 bottom line x+-1168 top-down y.9661; hy02 -90X box sheet x+-1250 yTopDown.8281..1.0017 rising; hx edge x+-1200 below stage rising. Removed obsolete orphan nativeFireFx.ts; native-fire-emission tests now target sampleNativeSpawn and overlay. Checks: cg-effects22 + native-fire-emission5 =27 pass; targeted eslint on cgEffects.ts,CgEffectsLayer.vue,nativeCommonFx.ts,tests exit0; pnpm type-check exit0; git diff --check clean. Preexisting lint errors remain in concurrently rewritten nativeParticleSim.ts/NativeCommonFxOverlay.vue not edited here. Dev server background job pwsh-ae77082964f6429d running at http://127.0.0.1:5173 (HTTP200). No commit/push.


## Goal round 46 (2026-12-30) — stage-only M4OGAScutin mid-chapter PV (Shattered Connexion)

- **Native source:** Shattered Connexion's `All-Devouring Sea of Flowers - Combat`
  mission pair 10337 / 10362 (campaign -33, map OPS21_Y) references
  `battle_action_config.hjson` id 9999. Its fields: `effect_order`
  `3(M4A1_OGAS;OGAS SYSTEM;OGAS SYSTEM;M4A1_OGAS),10(M4OGAScutin)`,
  `effect_delay` `0,25`, `effect_duration` `1,150`, `sound_order`
  `cutin_m4shot_19summer` delay 25, `avg_order` `-33-44-1First` delay 27,
  `bgm_order` `m_19summer_song` delay 28. The story stage before it is mission
  10335 (`-33-42-1first.txt`, All-Devouring Sea of Flowers); the gameplay-only
  tutorial/combat script `battleavg/-33-44-1first.txt` has no catalog node.
- **Movie:** installed `M4OGAScutin.usm.bytes` = 3,770,080 B, CRI USM /
  MPEG-1 1280x720 24/1 fps, 140 frames = 5.8333 s, no audio stream. Exact-frame
  transcode to `public/pv/M4OGAScutin.mp4` (H.264 High yuv420p 1280x720 24/1,
  2,047,928 B); ffprobe count_frames reports 140 and decode is clean.
- **Runtime:** `src/data/pv-cues.json` gains the `M4OGAScutin` definition
  (provenance in `stageTrigger`) and an `afterStory` cutscene cue on
  `-33-42-1first.txt` line 314 / raw 90 / text 314. Line-anchored cues keep
  emitting `video:` directives; the after-story cue is deliberately not a
  line directive. `injectCgEffectTags` filters `afterStory`, and StoryTeller
  starts the shared overlay after the story's final line, blocks until it ends
  or Skip (>5 s), then shows the node completion/navigation. No new UI toggles;
  the existing master animation/video behavior is unchanged (native movie real
  time).
- **Other stage-only videos audit:** `battle_action_config` `effect_order`
  references 31 installed USM codes across 110 actions. Only `M4OGAScutin`
  (action 9999) is paired with an `avg_order`/story transition; the other 30
  are boss-ultimate cut-ins keyed by battle skills (Nyto_white/black,
  AgentTest, JusticeTest, GanraoTest, M16A1_Boss, Destroyer_Christmas,
  Dreamer_Halloween, etc.) with no AVG story cue. The 57 `avg_order` battleavg
  entries contain no `<common_effect>`/video tags; other non-AVG video callers
  are UI/feature players (OPS video-first promo trails -68..-78, returner PV,
  dorm/furniture, capture, Division loading), not mid-chapter story beats.
- **Stage audio (superseded by rounds 49/58):** `m_19summer_song` remains
  provenance only in `stageTrigger.bgmOrder` and is not played; the dedicated
  `cutin_m4shot_19summer` cue has two timed waveforms (`ui` at +1100 ms, `shot`
  at +4000 ms) mirrored separately and scheduled by `StoryTeller`.
- **Checks:** targeted Vitest `pv-cues`, `pv-runtime`, `event-media-overlap`,
  `common-effect-coverage` = 4 files / 51 tests pass; changed-file ESLint
  clean. Full-chapter native-frame certification remains open.


## Goal round 49 (2026-12-31) — Night material restored; M4OGAScutin dedicated SE

- Restored the AVG `<Night>` background filter in `StoryScene.vue` after a
  temporary removal. Native `AVGNight` (material 17, `#58a0ff` on
  `UI/DefaultClip`) is applied to `.night.story-background .background-image`
  using luminance-preserving `mix-blend-mode: color` (instead of multiply) so
  the night-blue hue appears without darkening the whole scene or making
  portrait/textbox transparency look dark. Live CDP at line 122
  (`The Epiphylla are burgeoning...`) had measured multiply crop mean
  `R=.0796 G=.1110 B=.1869` versus untinted `R=.2308 G=.1770 B=.1869`;
  sprite/textbox pixels were unchanged (white text max `.961`, sprite max
  `.996`). Cover-card night-stage styling remains separate UI.
- Extracted `cutin_m4shot_19summer` cue from installed
  `StreamingAssets/Res/Pc/Battle.acb.bytes`: cue 215 -> sequence 216 -> track
  240 has two timed notes: +1100 ms synth 240 -> waveform 228 (MemoryAwbId
  378, vgmstream subsong 379, 127,890 samples/2.900 s) to
  `public/audio/se/cutin_m4shot_19summer_ui.m4a`; +4000 ms synth 241 ->
  waveform 229 (MemoryAwbId 377, vgmstream subsong 378, 133,799
  samples/3.034 s) to `public/audio/se/cutin_m4shot_19summer_shot.m4a`.
  `StoryTeller.vue` stops lingering story audio and schedules the UI/shot
  files at 1100/4000 ms from the post-story `M4OGAScutin` start; unrelated
  `m_19summer_song` BGM remains provenance only.
- Implemented native InputBox SE playback: extracted AVG.acb streams 224-228
  (`AVG_2023Slow_Keyboard_Backspace/Correct/Enter/Error/Input`) to
  `public/audio/se/`. `NativeInputBox.vue` emits `input` on accepted digit,
  `backspace` on accepted delete, `enter` on confirm, and `correct`/`error`
  when the result flicker starts; `StoryTeller.vue` routes those through the
  shared `playAudio` voice map using `inputBoxSoundUrl()`. Audio event names
  and files are pinned by `test/inputbox-controller.test.ts`.
- Regression test `test/mask-night-sharing.test.ts` updated (Night background
  tint present in StoryScene; timed UI/shot SE paths wired; cue metadata/file
  presence).
  Targeted top-level Vitest: `mask-night-sharing` 3, `pv-cues` 13,
  `pv-runtime` 19, `common-effect-coverage` 11, InputBox suites 17 pass.
  ESLint on changed StoryTeller/InputBox/controller/test files clean;
  StoryScene has only pre-existing unrelated lint errors. `pnpm type-check`
  exit 0. No commit/push.

## Goal round 51 (2026-12-31) — raw tag corpus audit

- Scanned all 3,713 raw US AVTXT scripts: 96 distinct `<...>` tag names. All
  high/mid-frequency visual tags have runtime data/implementations (Speaker,
  BIN, SE1/2/3/SE, Position, color, BGM, 黑屏1/2, 通讯框, 黑点1/2, 边框,
  CGDelay, 同时置暗, Scale, 分支, Night, 震屏3, Shake, size, 震屏,
  controll_shake, 关闭蒙版, narrator, 白屏1/2, 回忆, common_effect, 睁眼,
  闪屏, duration, bg_move, GradientShow/Hide, 火花, 关闭火花, 灰, rate,
  delay, 名单2, 同时点亮, hide_dialogue,
  快跑, 火焰销毁, 刮花, tips, BIN_SlowIn, 名单, 开火, 白屏闪光, 拉伸,
  立绘振动/震动, 平移, 打海猫2, ShootPanel, InputBox, CloseOldEffect).
- Native DecodeLine exact-string checks leave these rare tags inert or
  absent from the corpus: `<Dealy>` 1 (skin 3505), `<night>` lowercase 1
  (-32-6-1), `<眨眼>` 1 (skin 3503), `<睁眼2>` 1 (-71-a-28), `<立绘延迟>` 1
  (skin 3005), `<震屏1>` 1 (memoir 114_1), `<黑屏>` bare 1 (memoir 6_2),
  `<立绘震动>` 2, `<立绘振动>` 3, `<下雪>` 19 (-43 chapter; native has no
  `<下雪>` parser string; snow imagery comes from backgrounds/weather effects),
  `<火花关闭>` 2 (alias handled in `cgEffects.ts`). `<CloseOldEffect>` occurs
  twice in `-77-a-44.txt` without any `<OldEffect>` open in the corpus; it
  only arms the native old-film close flag, and ShootPanel uses separate
  post-processing. `<同时置亮>` is handled as an alias of `<同时点亮>`.
- This is a corpus tag-inventory audit, not native-frame certification.

## Goal round 55 (2026-12-31) — malformed nested SE tag normalization

- Raw `-24-7-2.txt` line 10 contains malformed `<SE2><SE2>Gunfight</SE2></SE2>`;
  the compiled mirror and preload list carried `/audio/se/<SE2>Gunfight.m4a`,
  even though playback strips tags at the call site. `normalizeAudioPath()` now
  strips `<...>` remnants before case/accent repair, so preload and playback
  keys agree on `/audio/se/Gunfight.m4a` (existing valid asset). Added assertion
  in `test/media-availability.test.ts`; targeted audio/SFX/media suites 19 pass.
- Remaining known audio gap: `public/audio/se/AVG_2023Slow_Heart_telescreen3.m4a`
  is a 688-byte HTML stub and that stream is absent from installed
  `AVG.acb.bytes`; it cannot be extracted from local installed data.

## Goal round 57 (2026-12-31) — remaining common-effect and audio gaps ledger

- Confirmed all 89 common-effect codes route to a renderer; item showcases
  (`Medal_item`, 7 `Saga_*_item`, 11 occurrences) are owned by `nativeCommonFx`
  manual `NATIVE_ITEM_FX` (Saga scale tween 0.304→1/0.5s; Medal particles +
  OutSine 0→1/0.5s and `Saga_Yugiri_item`→`Saga_Yuugiri_item` alias).
- Remaining non-native/proxy common-effect families, with exact mapped cues:
  - `AVG_hui` (2 occ): `-58-1-b5.txt:360`, `-58-3-f20.txt:228`; round 58
    restored its two native particle emitters (kxz_yan/wsj_dlz textures,
    geometry/rates/atlas); only the custom BlendDissolve erosion shader remains
    unreproduced.
  - `AVG_niuqubw` (13 occ / 6 stories): heat-haze particle material with
    `JZS_shui_bw02` 512 + `dapai_kpsctx_rj` 1024, 3 one-shot 3s systems; reader
    still uses CSS/SVG turbulence proxy (`memoir/162_1.txt:106/168/256/404`
    among cues).
  - `CJX_yanhua_bf` (1 occ): `-48-4-13.txt:200`; round 59 restored all 35
    native particle emitters and round 65 wired all 14 SubModule Birth links;
    raw module audit showed no enabled Trail/Collision/Trigger/Lights modules.
  - `202412_Jet_a` (1 occ): `-74-a-8.txt:632`; round 60 restored its three
    native ExImage layers with serialized transforms/rotation (extracted clips
    carry no curves); script-only animation remains unverified.
- Remaining audio gap: `-64-5-2.txt:62` requests
  `AVG_2023Slow_Heart_telescreen3`; `public/audio/se/...m4a` is a 688-byte HTML
  stub and the stream name is absent from installed `AVG.acb.bytes` (345
  streams scanned), so it cannot be extracted from local installed audio.
- Full tracked Vitest baseline is green: 152 files / 5,537 tests.

## Goal round 58 (2026-12-31) — native AVG_hui ash emitters restored

- Regenerated AVG_hui's two native particle emitters from installed prefab data
  (`.scratch/pv-research/gen_hui_emitters.py`, derived from `prefabs_full.json`)
  and merged them into `src/data/native-common-fx-emitters.json`: `AVG_hui`
  (`kxz_yan.png`, 150 particles, 5s prewarmed, 3x4 atlas, shape cone r11.66)
  and `AVG_hui_lz` (`wsj_dlz.png`, 100 particles, additive embers).
  Added `wsj_dlz.png` to the additive material list in `nativeCommonFx.ts`.
  `AVG_hui` now routes to the native overlay instead of the procedural ash
  square proxy; the custom `Particles/BlendDissolve` shader erosion is still not
  reproduced (texture/emitter geometry/timing only).
- Native overlay + common-effect coverage suites 22 pass.

## Goal round 59 (2026-12-31) — native CJX_yanhua_bf fireworks emitters restored

- Generated all 35 native CJX_yanhua_bf particle emitters from installed prefab
  data (`.scratch/pv-research/gen_fireworks_emitters.py`): launch/burst/trail
  systems use `qms_lz.png`, glow flashes use `sgd_bzgq.png`, with native
  anchors/scales/colours/bursts/rates/alpha and size curves. Merged into
  `native-common-fx-emitters.json` and added `sgd_bzgq.png` as additive.
  The code-drawn fireworks proxy remains only as load-failure fallback. Round
  65 added the 14 native SubModule Birth links; raw module audit found no
  enabled TrailModule/Collision/Trigger/Lights modules across all current
  emitter codes (Noise modules were already extracted).
- Native overlay + common-effect coverage suites 22 pass.

## Goal round 60 (2026-12-31) — native 202412_Jet_a three-layer cut-in geometry

- Replaced the single full-screen `202412_jet_a.png` static fallback with all
  three native ExImage children (`202412_Jet_a_anim_1/2/3`): shared 512x512
  `202412_jet_a.png`, preserve-aspect square 1149.9143 (2048 + sizeDelta.x
  -898.0857), native anchored positions (-1773,-855), (-2254,-779),
  (-2142,-1294), and static +29.718 deg rotation. Added optional
  `FxLayerSpec.rotationZ` and overlay `totalRotationZ`; layers preload through
  the native descriptor path. Extracted Animator clips have no float/pptr
  curves, so this restores the serialized layered geometry; any runtime-only
  script motion remains unverified.
- Native overlay (12) + common-effect coverage (11) = 23 pass.

## Goal round 61 (2026-12-31) — chapter 43 legacy tag audit (no extra snow)

- Audited the 19 chapter-43 `<下雪>` and 12 `<火焰销毁>` raw tags. Native
  `GameAssembly.dll` and `global-metadata.dat` contain no UTF-8/UTF-16
  `下雪` or `<下雪>` string, confirming the round-51 finding that these tags are
  inert/native-unparsed; chapter snow imagery comes from the snow backgrounds
  and real weather effects. Deliberately do NOT map these tags to
  `CJ_snow`/`CJ_rain`; added a regression test pinning that no common_fx weather
  directive is injected for `-43-0-1.txt` / `-43-1-1.txt`.
- Native overlay (12) + common-effect coverage (12) = 24 pass.

## Goal round 62 (2026-12-31) — 202412_Jet_a clip data re-check

- Re-read installed UnityPy AnimationClip typetrees for `202412_Jet_a_anim_2`:
  `m_RotationCurves`, `m_CompressedRotationCurves`, `m_EulerCurves`,
  `m_PositionCurves`, `m_ScaleCurves`, `m_FloatCurves` and `m_PPtrCurves` are
  all empty (count 0), confirming the three ExImage layers are static in the
  installed prefab and the round-60 serialized geometry is complete for them.

## Goal round 63 (2026-12-31) — full suite green after all recent parity edits

- Full tracked Vitest suite (151 files / 5536 tests) passed with exit 0 after
  the M4 audio cue data-driven runtime, AVG_hui/CJX_yanhua_bf native emitters,
  ​202412_Jet_a native three-layer geometry, and chapter-43 inert-tag audit.
  Types were checked with `pnpm type-check`; no commit/push.

## Goal round 64 (2026-12-31) — native emitter family regression pins

- Pinned the restored AVG_hui (2 emitters; additive wsj_dlz) and CJX_yanhua_bf
  (35 emitters; 28 qms_lz + 7 sgd_bzgq) descriptors in the native-overlay
  suite. Raw UnityPy `SubModule.subEmitters` is present in prefab typetrees
  (omitted from the compact dump), so event-spawned child emitters are the
  concrete next runtime gap for exact fireworks timing.

## Goal round 65 (2026-12-31) — native CJX_yanhua_bf birth sub-emitters wired

- Extracted all 14 enabled SubModule sub-emitters from raw prefab typetrees and
  merged them into `native-common-fx-emitters.json`: each of the 7 fireworks
  groups has `yanhua_fashe -> yanhua_fashe_tw` (index +1) and
  `yanhua_baozha -> yanhua_baozha_tw` (index +1), Unity type 0 (Birth),
  properties 0, probability 1.0.
- Added `FxSubEmitterSpec`, `RawEmitter.subEmitters`, optional spawn callback in
  `nativeParticleSim.advancePool`, and `SpawnOrigin` position override. The
  overlay now queues Birth events from parent pool emissions and spawns child
  particles at the parent birth position into the target pool (respecting max
  particles and probability). Death/collision/trigger sub-emitter types remain
  unsupported; current CJX only uses Birth/properties 0.
- Native overlay + coverage suites 25 pass; type-check pending this round.
- Sub-emitter round type-check exit 0; targeted native overlay/coverage 25 pass.

## Goal round 66 (2026-12-31) — Jet_a Y-down rotation sign + audio stub audit

- Fixed the CSS rotation direction for `202412_Jet_a`: native Unity Euler-Z
  `+29.718 deg` is CCW with Y-up, while the overlay is Y-down CSS, so
  `rotationZ` now stores `-29.718` and renders `rotateZ(-29.718deg)`. Test
  updated; native overlay/coverage 25 pass.
- Audited the 13 tiny `public/audio` HTML stubs: pause/stop control tokens are
  already handled; `GF_Daily` only backs one raw skin cue and ambiguous
  installed `GF_Daily_01_loop`/`GF_Daily02_loop` assets were not substituted;
  `AVG_2023Slow_Heart_telescreen3` remains absent from all installed ACBs.

## Goal round 67 (2026-12-31) — raw module support audit

- Audited raw ParticleSystem module flags across all 21 native emitter codes:
  only enabled modules outside the existing extracted fields are SubModule (14
  CJX links, round-65 implemented) and NoiseModule (already extracted for all
  applicable codes). No enabled Trail, Collision, Trigger, Lights, CustomData,
  ExternalForces, InheritVelocity, RotationBySpeed, ColorBySpeed or
  SizeBySpeed modules exist in the current emitter set; removed the stale CJX
  trail caveat.

## Goal round 68 (2026-12-31) — sub-emitter callback regression + SFX context audit

- Added a sim-level assertion that CJX_yanhua_bf parent yanhua_fashe emits through
  the new `advancePool` spawn callback (in addition to the 14 birth-link
  descriptor pins). Native overlay/coverage 25 pass.
- Confirmed `-64-5-2.txt` raw line 62 uses `AVG_2023Slow_Heart_telescreen3` for
  a single `Beep...` beat; installed `Monitor1/2/3` assets are distinct and no
  equivalent cue exists in installed `AVG.acb`, so it remains an honest missing
  audio asset rather than an alias.

## Goal round 69 (2026-12-31) — sub-emitter test assertions + current gap summary

- Full suite after round-65 sub-emitter work exposed two stale source-text
  assertions in `native-fire-emission.test.ts` and `native-weather-fx.test.ts`
  that expected the pre-subemitter `advancePool(pool, step);` line. Updated both
  to the callback form (`const next = advancePool(pool, step, (particle) => {`
  and `rt.pools[index] = next;`); targeted 38 tests pass.
- Refreshed the top `Recovered / still missing` summary to reflect current
  covered families and honest remaining gaps (shader/particle shader fidelity,
  old-effect behavior, missing telescreen3 audio, full traversal certification).

## Goal round 70 (2026-12-31) — full suite green post-subemitter

- Full tracked Vitest suite after all recent work: 151 files / 5537 tests passed,
  exit 0, 333.95 s wall (`job_76e03599`). Native emitter material audit also
  confirmed legacy additive/alpha-blended `_TintColor` values are the expected
  neutral 0.5 (2x = 1) or explicit 1.0, with AVG_hui BlendDissolve and custom
  screen-distortion shaders remaining the documented shader-fidelity gaps.

## Goal round 71 (2026-12-31) — GF_Daily legacy BGM alias

- `skin/801.txt` requests `/audio/bgm/GF_Daily.m4a`, whose mirrored file is a
  688-byte HTML stub. Every other daily-dorm story requests installed
  `GF_Daily_01_loop.m4a` (with `GF_Daily02_loop.m4a` used as the explicit
  second variant). Added a compatibility normalization alias
  `GF_Daily.m4a -> GF_Daily_01_loop.m4a` in `normalizeAudioPath`, so preload
  and playback resolve to the real loop instead of silence; added preservation
  assertions for both loop variants. Media availability 4 + global SFX coverage
  10 + node assets 4 = 18 pass.

## Goal round 72 (2026-12-31) — GF_Daily alias full-suite confirmation

- Full tracked Vitest suite after the GF_Daily -> GF_Daily_01_loop
  normalization and preload manifest assertions: 151 files / 5537 tests pass,
  exit 0, 203.13 s wall (`job_a5cf31ad`). Corrected the current-summary note
  that CGframe/Scratch textures are recovered native assets.

## Goal round 73 (2026-12-31) — strip inert chapter-43 Chinese tags from dialogue

- `injectCgEffectTags` now removes the native-inert `<下雪>`, `</下雪>`,
  `<火焰销毁>` and `</火焰销毁>` tags from chapter-43 mirrored lines so the
  reader never shows literal Chinese tags in dialogue, while preserving line
  counts and still injecting no weather common_fx directive (the earlier
  native-binary audit confirmed these tags are unparsed).
- Updated the regression test to assert both the absence of common_fx injection
  and removal of all four tag forms with unchanged line count. Prologue effects
  12 + native overlay 13 + common-effect coverage 12 = 37 pass.

## Goal round 74 (2026-12-31) — repaired malformed comm tag in -38-4-1first

- Raw `-38-4-1first.txt` line 95 is
  `Triela(1)<Speaker>Commander</Speaker><通讯框><Speaker>Commander</Speaker>...`;
  the mirrored EN/CN scripts had leaked the raw tag into the narrator field
  (`:narrator[Commander</Speaker><通讯框><Speaker>Commander]`) and omitted the
  comm-box flag from the sprite token. Repaired both mirrors to
  `:sprites[Triela/1/通讯框] ... :narrator[Commander]` / `:narrator[指挥官]`
  while keeping the same line count and dialogue text. Added reader regression
  test. Reader regressions 15 + media availability 4 = 19 pass.

## Goal round 75 (2026-12-31) — sanitize leaked Speaker tags in compiled narrators

- Audited all mirrored EN/CN scripts: 15 narrator fields each still contain
  upstream-transpiler duplicate Speaker fragments (`Ange</Speaker>Ange`,
  `???</Speaker>UMP45`, `Alma</Speaker><Speaker>`, `</Speaker>`, etc.) across
  `-11-4-2first`, `-17-1-1`, `-17-5-2first`, `-18-1-2first`, `-32-7-2first`,
  `-33-17-1first`, plus the repaired `-38-4-1first` case.
- Added `sanitizeNarratorName()` in `storyTextLines.ts` (last non-empty
  Speaker-delimited, tag-stripped segment) and applied it in
  `StoryTeller.updateLine` so displayed name, speaker focus, history and
  snapshots use the clean name. Regression tests cover all patterns plus the
  StoryTeller wiring; reader regressions 16 + reading progress weight 8 = 24
  pass.

## Goal round 76 (2026-12-31) — narrator sanitization also covers story compiler

- Applied `sanitizeNarratorName()` in `compiler.parseLine` as well as
  `StoryTeller.updateLine`, so simulator/imported markdown stories no longer
  expose the 15 upstream malformed narrator fields (EN/CN) to speaker logic or
  display. Full mirrored-script scan confirmed those 15 are the only lines with
  leaked Speaker tags or tags in directive prefixes.
- Reader regression test now pins both StoryTeller and compiler wiring; reader
  regressions 16 + reading progress weight 8 = 24 pass.

## Goal round 77 (2026-12-31) — native gray color span repair in -72-a-18

- Full mirrored-story tag scan found one remaining non-HTML tag pair:
  EN `-72-a-18.txt` line 498 had `<gray>Stop... stop...</gray>`, while raw line
  156 is `<color=#A9A9A9>` and the CN mirror already renders
  `<span style="color: #A9A9A9">`. Replaced the EN raw tag pair with the native
  color span (text unchanged). Reader regression test added; 17 pass.

## Goal round 78 (2026-12-31) — clean malformed SE2 path from -24-7-2 mirrors

- Repaired both EN/CN `-24-7-2.txt` line 3 preload list and line 36 SE line:
  removed the malformed nested `/audio/se/<SE2>Gunfight.m4a` path to
  `/audio/se/Gunfight.m4a` (runtime normalizeAudioPath already handled it, but
  mirrors now match the real audio path). Media availability 4 + global SFX
  coverage 10 + node assets 4 = 18 pass.

## Goal round 79 (2026-12-31) — clean malformed Speaker fields from EN/CN mirrors

- Cleaned the 6 remaining EN and 6 CN mirror files (`-11-4-2first`,
  `-17-1-1`, `-17-5-2first`, `-18-1-2first`, `-32-7-2first`,
  `-33-17-1first`) by rewriting malformed `:narrator[...]` fields with the
  native intended names; scan now reports zero `Speaker`/`</Speaker>` tags in
  both mirror trees. Runtime `sanitizeNarratorName()` remains for regenerated
  data. Added mirror assertions for `-17-1-1`; reader regressions 17 + reading
  progress weight 8 = 25 pass.

## Goal round 80 (2026-12-31) — full-suite confirmation after mirror cleanups

- Full tracked Vitest suite after the chapter-43 inert-tag strip, EN/CN
  malformed narrator repair, gray span fix, Gunfight SE2 mirror cleanup, and
  runtime narrator sanitization: 151 files / 5540 tests pass, exit 0, 201.08 s
  wall (`job_a170568a`).

## Goal round 81 (2026-12-31) — Night CSS blend direction repair

- Fixed `.night.story-background .background-image > img`: `mix-blend-mode:
  color` was reversed (it took image hue/saturation with blue backdrop
  luminosity, producing a near-black plate) and is now `luminosity` with
  `isolation: isolate` on the background layer, preserving image luminance and
  applying the native #58a0ff hue/saturation to the background only. Portraits,
  textbox and UI are not targeted by the night selector. Regression test pins
  the blend mode/isolation and absence of sprite/dialog night selectors;
  reader-behavior-regressions 18 pass.

## Goal round 82 (2026-12-31) — live volume slider applies to all voices incl. M4 cut-in

- User reported the volume slider did not govern every sound including the
  M4A1 cut-in. StoryTeller's settings.volume watcher only updated
  `backgroundMusic`; active `playingEffects` voices (all SE, including the
  timed `cutin_m4shot_19summer_ui/shot` clips scheduled via playAudio) and
  separate old-ED audio kept their old volume. Watcher now clamps once and
  updates backgroundMusic, separate oldEdSongElement and every playingEffects
  media element live. New `playAudio` voices already read settings.volume.
- NativeShootPanel `playSe` now sets `audio.volume = settings.volume` and watches
  slider changes across all active shoot-panel sounds. MediaItem audio preview
  likewise reads and watches settings.volume. StoryVideoLayer already applies
  volume to native video and embedded player setVolume/mute.
- Fixed the new bgm-node-carry source assertion by placing
  stopPendingCarriedBgm() immediately before options/updateLine (kept the
  existing reset ordering; bgm-node-carry 2 + resume-effects 4 + media 4 = 10
  pass). `pnpm type-check` exit 0.

## Goal round 83 (2026-12-31) — Night regression test sync after luminosity repair

- Updated `mask-night-sharing.test.ts` from the old `mix-blend-mode: color`
  expectation to the fixed `isolation: isolate` + `mix-blend-mode: luminosity`
  Night background rule. Targeted mask-night 3 + reader regressions 18 +
  resume-effects 4 + bgm-node-carry 2 = 27 pass; the prior full run passed
  151 files / 5543 tests with only that stale assertion failing.

## Goal round 84 (2026-12-31) — Night follows native AVGNight material multiply

- Corrected Night after user reported the luminosity attempt was too blue and
  not dark enough: the game's `AVGNight` material (PID 17) has serialized
  `_Color = (0.345098, 0.627451, 1.0)` = `#58a0ff` and is applied to the
  background Image, so the background is multiplied by that color
  (R×0.345098, G×0.627451, B×1.0), not luminosity-blended. CSS now uses
  `background-color: #58a0ff; isolation: isolate` on the background layer and
  `mix-blend-mode: multiply` on its image. This darkens/cools the background
  like native while still targeting only the background Image.
- Updated `mask-night-sharing` and reader regression assertions; 3 + 18 = 21
  pass.

## Goal round 85 (2026-12-31) — menu title/Master label + separate BGM/SFX/PV sliders

- Drawer title changed from "Story Selection" to "Menu"; existing master volume
  label is now "Master" and remains the global multiplier. Added separate menu
  sliders for BGM, SFX and PV (`settings.bgmVolume`, `sfxVolume`, `pvVolume`,
  defaults 1.0, persisted/normalized 0..1). Effective playback volumes are
  master × bus (`effectiveBgmVolume`, `effectiveSfxVolume`,
  `effectivePvVolume`). StoryTeller applies BGM bus to BGM/old ED and SFX bus to
  all playAudio voices (including M4 cut-in); shoot panel/media previews use SFX
  bus; StoryVideoLayer uses PV bus for native video and embedded player volume;
  the video overlay's own slider now edits PV bus.
- Menu sliders share the same geometry: range rows use a fixed 9.5em label
  column and fixed 3.4em value column, with range input flex 1 1 0 / width 0, so
  every slider track has identical width.
- Tests settings 5 + reduced-motion 8 + resume-effects 4 + bgm-carry 2 +
  animation-wiring 15 = 34 pass.
- BGM/SFX/PV slider round: pnpm type-check exit 0; targeted 34 tests pass.

## Goal round 86 (2026-12-31) — native portrait leave fade/slide restored; slide consistency

- User reported a two-portrait swap felt too abrupt. `SpriteImage.vue` had
  `.sprite.sprite-leave-active:not(.comm-box) { display: none !important; }`,
  which killed the native DoFadePosition leave fade/slide (±79 logical units,
  233.333 ms). Removed that global hide; `.sprite-leave-to` opacity 0 + slide
  now runs normally when one portrait leaves and another enters middle.
  Node-swap veil still hides leaving sprites via StoryScene's
  `.node-swap-reveal-pending .sprite-leave-active` rule.
- Synchronized `reminiscence-mask.test.ts` with the current
  `url(#portrait-glow-cleanup) url(#remin-portrait-*)` filter chain (previous
  full run's only failure). Tests reminiscence 8 + portrait-dimming 3 +
  reduced-motion 8 = 19 pass.

## Goal round 87 (2026-12-31) — full-suite confirmation after user-reported fixes

- Full tracked Vitest suite after the Night AVGNight multiply repair, master +
  BGM/SFX/PV menu sliders/labels/sizing, live volume watcher, and native
  portrait leave fade/slide restoration: 153 files / 5547 tests pass, exit 0,
  167.38 s wall (`job_8a9ccff1`).

## Goal round 88 (2026-12-31) — portrait slot relocation transition

- User reported a portrait moving to the middle still snapped abruptly. The
  `left` inline style changes on slot relocation but was missing from the
  `.sprite` transition lists; only opacity/transform/filter animated. Added
  `left var(--reader-portrait-move-duration, 233.333ms) linear` to all three
  sprite transition declarations (root, `.sprite:not(.stealth)`, speaker-dimmed)
  so middle relocation tweens linearly over native 233.333 ms alongside focus
  dimming. Test pins the left transition; portrait-motion 6 + portrait-dimming
  3 + reduced-motion 8 + animation-wiring 15 = 32 pass.

## Goal round 89 (2026-12-31) — portrait middle relocation via transform

- User reported left->middle relocation still snapped despite `left` transition.
  Replaced layout `left` positioning with transform positioning:
  `--sprite-center-x` is set from the slot center, `.sprite` uses `left: 0;
  transform: translateX(calc(var(--sprite-center-x, 0px) - 50%))`, and
  enter/leave/node-reveal transforms include the center variable. Slot
  relocation now uses the same compositor transform transition already proven
  for portrait fade/slide (233.333 ms linear), so left->middle moves smoothly.
  Updated portrait-motion assertions; motion/dimming/reduced-motion/wiring 32
  pass.


## Goal round 90 (2026-12-31) — portrait side→middle relocation survives advance skip

- User reported the side→middle relocation still snapped when the second
  portrait disappeared. Root cause: `SpriteImage.skipPortraitMotion()` set a
  blanket `sprite-skip-motion` class for 120 ms on every advance (called from
  `StoryScene.skipPresentationAnimation()` at the start of `requestNextLine`),
  forcing `transition-duration: 0.0001ms`. When the line advanced inside that
  window (rapid click during the 333 ms box hide, fast-advance, or textbox
  motion disabled) the remaining portrait's new `--sprite-center-x` relocation
  snapped instead of tweening.
- Removed the timed class/timer entirely. Advance skip now calls
  `finishPortraitCssTransitions()` which enumerates `root.getAnimations()` on
  the `.sprite` root and `finish()`es only CSS transitions already running at
  that instant, so future slot relocations retain the native 233.333 ms linear
  transform transition. Gradient/shake JS skips unchanged; comm cards still
  never advance-skipped.
- Tests updated: portrait-motion 7 + animation-wiring 15 + advance-hold 17 =
  39 pass; `pnpm type-check` exit 0. Full tracked suite `job_cc6aaf17`
  started after the change. No commit/push.


## Goal round 91 (2026-12-31) — outgoing portrait/textbox hidden during native reveal gates

- User reported an outgoing portrait/textbox sometimes lingered over the new
  scene after a transition (example: the Prologue's final BlackPoint scene
  change from `startavg/start11.txt` line 32 M4A1/snowfield to line 34/36
  `antirain.png`). Live CDP probe confirmed: after the 333 ms box hide,
  `BlackPoint1` gates the next raw line; when the background/classes commit for
  `BlackPoint2`, the previous line's `.sprite` stayed visible at opacity 1 over
  the new background while the 866 ms `pendingFxDisplayGateMs` awaited the
  following line, and the new `.fade-in` class even re-animated `.sprites` from
  opacity 0→1. The outgoing dialog's root also faded in via the class fade
  (children were WAAPI-hidden, but the whole box must be gone).
- `StoryTeller.vue`: added reactive `fxDisplayGateActive` while awaiting
  `pendingFxDisplayGateMs` (BlackPoint2 / eye-open / narrator lead), exposed as
  `transition-content-pending` on `StoryScene`. Moved
  `nextCompiledFadeSuppression(...)` before the gate wait so a native mask turn
  applies `native-mask-transition` (CSS fade/transition suppression) during the
  gate rather than after it. Reset the gate flag in `resetCgEffects`.
- `StoryScene.vue`: `.transition-content-pending` hides `.sprites` and
  `.dialog` with `visibility: hidden !important` until the new line commits;
  `.native-mask-transition .sprites .sprite-leave-active:not(.comm-box)` uses
  `display: none !important` so an outgoing ordinary portrait cannot fade over
  the incoming background during a native mask reveal (comm-box lifecycle
  untouched).
- Live re-probe of `startavg/start11.txt` line 32→36: old `.sprite` is hidden
  during the reveal gate and `display:none` when it leaves; new line textbox
  reveals only after the gate. `test/black-point-transition.test.ts` pins the
  gate/class/suppression ordering. Targeted Vitest 6 files / 53 tests pass
  (black-point-transition, reader-behavior-regressions, portrait-motion,
  animation-wiring, narrator-mode, portrait-dimming-retains); `pnpm type-check`
  exit 0. Full tracked suite `job_5f71bd67` started. No commit/push.


## Goal round 92 (2026-12-31) — battle boss cut-in inventory (not AVG story cues)

- Audited all 4,354 rows of `.scratch/poincare-assets/raw/battle_action_config.hjson`
  against every installed `*.usm.bytes`. 30 distinct `10(<video>)` movie codes
  exist in `effect_order`: **29 boss/battle-skill cut-ins** plus the already
  implemented `M4OGAScutin` stage cut-in (row 9999 has `avg_order:
  -33-44-1First` and `bgm_order: m_19summer_song`). The 29 boss codes appear
  across 109 rows; none has `avg_order`/`bgm_order`. `Nyto_mecha2` appears only
  in `3(...)` portrait metadata (row 8671) despite an installed USM file; no
  `10(Nyto_mecha2)` video play row.
- Extracted three preview frames (12%/50%/85%) per code into
  `.scratch/boss-cutins/` (`inventory.json`, `meta.json`, `sheet-1..4.png`,
  `build_sheets.py`). All are 24 fps; all except `ExcutionerTest` (960x544) are
  1280x720; durations range 66 frames (GagerTest) to 231 frames (Nyto_sana).
  Boss/action families: Agent (DLR, 20 rows), Alchemist, Architect Summer,
  Architect, Cerberus, Narciss, Destroyer Christmas, Destroyer, Dreamer
  Halloween, Dreamer, Executioner Halloween, Executioner, Gager Summer, Gager,
  Ganrao/Hunter/Intruder (21 rows), Hunter WhiteDay, Hunter, Intruder Halloween,
  Justice (20 rows), M16A1/Beluga, Mrsgray, Nyto black, Nyto sana/mecha2,
  Nyto tareus, Nyto white, Alina summer, Sangvis Scarecrow, Scarecrow Spring,
  Weaver.
- Recommendation: do **not** inject these 29 into chapter playback. They are
  battle-skill action triggers (`action_order` skill/bossskill/sp values) with
  `stop_cutin`/boss SE orders and have no AVG story-line cue, `avg_order`, or
  story script reference; raw/battleavg corpus scan shows no `<video>` tags
  beyond the 34 mapped story movies. They are gameplay-only boss ultimates.
  If desired later, a separate media-gallery surface (not chapter traversal)
  is the honest way to showcase them.
- Related PV audit: `202412Activity_ED` (Convolutional Kernel, `-74-a-38.txt`)
  cue was removed at prior user request and its local MP4 is absent;
  `202509Activity_ED1` (Quantum Fluctuation) cue exists at `-77-a-46.txt:296`
  but local `public/pv/202509Activity_ED1.mp4` is absent (hosted Event ED route
  is separate). `public/pv/M4OGAScutin.mp4` exists on disk but is untracked in
  git (needs explicit add if publishing).


## Goal round 93 (2026-12-31) — native shader recovery for AVG_hui / AVG_niuqubw

- Recovered compiled D3D11 SM4.0 DXBC from installed `assetparticlesother.ab`
  / `*assetshader.ab` (`.scratch/pv-research/r61_*` evidence):
  - `AVG_hui` material uses local shader `Particles/BlendDissolve`: main
    `kxz_yan`, `_DissolveTex` `dapai_kpsctx_rj`, `_Value=0.28`,
    `_DissolveWidth=0.337`, `_TintColor=(.5220588,.5220588,.5220588,1)`,
    `_DissolveColor=(1,.2689655,0,1)`, SrcAlpha/OneMinusSrcAlpha, RGB-only
    colMask, Transparent queue; MaterialTweenPlay is a static 0 s no-op.
    Fragment: `v=d.r*d.a`, discard `v<0.27`, `t=saturate((v-0.18)/0.337)`,
    `s=smoothstep(t)`, RGB = `main*Tint*(s+2*Dcol.rgb*(1-s))`, A =
    `main.a*(s+2*Dcol.a*(1-s))`.
  - `AVG_niuqubw` material uses `LD/daoguang_rongjie` (GrabPass + Overlay):
    `_Diffuse=JZS_shui_bw02`, `_Noise=dapai_kpsctx_rj`, `_0_=-1`, `_1_=0`,
    `_2_diffuse=0`, `_3_color=(.8,.3,.1,1)`, `_4_=0.291`. Visible effect is a
    pure GrabPass distortion: `grabUV = screenUV + diff.rg * diff.a *
    vertexAlpha * 0.0291`, plus rare black mask where noise==0; no scrolling,
    no `_Time`. Three billboard systems, size curve 0→1 over 3 s, random
    rotation ±60°/s, alpha 0→1 at 13.82%→0, bursts at 0 / 0.3 (prob 0) / 0.6 s:
    total visible span 3.6 s (reader proxy currently assumes 3 s). Exact
    reproduction needs a scene-framebuffer GrabPass; Canvas2D/DOM cannot read
    the backdrop, so the current proxy remains an approximation.
- Docs/tests unchanged in this research round; report artifacts live in
  `.scratch/pv-research/r61_*`.

## Goal round 94 (2026-12-31) — exact AVG_hui BlendDissolve in Canvas2D

- Added `AVG_HUI_BLEND_DISSOLVE` + `avgHuiBlendDissolvePixel()` in
  `nativeCommonFx.ts` implementing the recovered native fragment math.
- `NativeCommonFxOverlay.vue` now identifies the AVG_hui main emitter
  (`kxz_yan.png`, 3×4 atlas), preloads `dapai_kpsctx_rj.png` via a descriptor
  `extraFiles` manifest (also handled by `nodeAssets.ts` and fallback), and
  bakes each native 3×4 atlas cell once through `avgHuiCellSprite()` with the
  exact dissolve/erosion/orange-rim formula. The baked cell is drawn with the
  native particle alpha/rotation/scale; `AVG_hui_lz` remains the additive
  `wsj_dlz` emitter. Missing dissolve texture triggers the existing
  `native-fallback` routing.
- `test/native-common-fx-overlay.test.ts` pins the extra texture, discard
  threshold, edge-rim math, solid tint and alpha clamping. Targeted Vitest
  overlay/coverage/node-assets 30 pass; `pnpm type-check` exit 0. No
  commit/push.


## Goal round 96 (2026-12-31) — subfolder sprite Position/Scale overrides restored

- Root cause: the original `.scratch/build_position_overrides.py` and
  `build_scale_overrides.py` used non-recursive `os.listdir('public/stories')`,
  so all subfolder stories (`skin/`, `memoir/`, `anniversary/`, `fetter/`,
  `letters/`, `theater/`, `returnplayer/`, `startavg/`, `tutorials/`, `va11/`)
  had no `sprite-position-overrides.json` / `sprite-scale-overrides.json`
  entries. Tokens like `IWS2000/4/position` never received `=0:150`, and
  transpiler-dropped `IWS2000/0/` positions (skin/3004 early lines) had no
  effect at all.
- Rebuilt both override tables recursively from raw US AVTXT (`raw_occ` vs
  compiled `local_occ` alignment; `.scratch/build_overrides_all.py`): matched
  228,326 sprite occurrences, 19,552 position lines / 20,346 portrait values
  and 2,759 scale lines; top-level 531/121 story entries were byte-identical
  (0 changed), adding 177 position stories and 18 scale stories (position files
  531 -> 708; scale 121 -> 139). `skin/3004.txt` now maps early
  `IWS2000/0/` occurrences and all `/position` tokens to `[0,150]`.
- Regenerated `src/data/cn-sprite-overrides.json` with the existing structural
  alignment generator: 712 stories, 707 mapped, 19,751 override occurrences,
  19,666 mapped (was 16,098 / 16,016 on 533/529), unmapped 85 (divergent 82,
  char mismatch 1, missing CN 2); token kinds exact 19,608 / variant 19 /
  effects 39.
- Tests updated: `test/cn-sprite-overrides.test.ts` counts and a new
  skin/3004 EN+CN position assertion; cn-sprite / sprite-transforms /
  portrait-artwork-normalization 19 pass. No commit/push.


## Goal round 95 (2026-12-31) — installed-audio gap audit and AVG_niuqubw timing

- Scanned all 6,893 installed files / 11.37 GB (352 ACB cue sheets, 5,963
  asset bundles, `resources.assets`/`globalgamemanagers`; no Unity AudioClips).
  The in-game audio config table confirms the five missing BGM stubs are not
  extractable from installed data: `bossbattle_loop` (string literal only),
  `GF_xBH2_Menu` (active config points to a missing ACB), `BGM_SpecialOPS`
  (only commented legacy aliases to GUN_CineTense_loop / m_19christmas_theme
  / m_halloween19_host), `SpecialActivity` (only commented legacy aliases to
  GF_EV4/GF_EV5_Intermission), `m_va_spirit_potion` (no occurrence anywhere).
  No active alias is invented; the five HTML stubs remain honest missing-asset
  placeholders. Audit scripts/results are in `.scratch/bgm-gap-audit/`.
- `AVG_niuqubw` proxy upgraded to native timing/geometry: 3600 ms window and
  two live billboard quads (delays 0 / 0.6 s; emitter 02 has serialized burst
  probability 0) with size 0->2000 stage units, rotation +/-60 deg/s random
  offset, alpha 0->1@13.82%->0; the proxy uses the SVG turbulence displacement
  map inside each rotating/growing quad. The exact GrabPass screen-distortion
  shader remains the documented fidelity gap because the reader scene is
  DOM/CSS, not a WebGL framebuffer. Reduction-motion/common-effect tests 20
  pass. No commit/push.


## Goal round 98 (2026-12-31) — Steel Rain restored-effect backfill, raw tag audit, suite repair

- **Raw-tag audit across all 3,713 US AVG scripts (141 tag names):** every
  parsed visual/effect tag now routes to a runtime handler or an explicit
  inert/missing-asset ledger entry. The remaining unrecognised raw literals
  (`睁眼2`, `立绘延迟`, `立绘震动`, `震屏1`, `眨眼`, `Dealy`, bare `黑屏`)
  do not exist in the installed native metadata tag strings and are inert
  authoring typos, not missing native effects. Exact native strings still
  without raw occurrences (`白屏3/4`, `OldEffect`, `TimeLimit`, `销毁`,
  `textbox`, `text_align`, `BIN_material`, `镜头移动`, `显示信息`,
  `SpeakSpeed`, `SkipSketch/EndSketch`, `common_effect_clear`) stay
  implemented/ledgered for completeness.
- **Steel Rain Salute - Prelude restored mirror (`-79-1-0/-79-1-1`) was never
  added to the older cue maps.** Backfilled from exact StoryTranspiler maps,
  preserving all existing entries (including split `*-postcredits` stories
  that a blind full rebuild would drop):
  - visual: `-79-1-1.txt` raw 20 `<白屏2>` -> compiled line 100 white-out
    (891 -> 892 cues, 21 -> 20 unmapped, 317 -> 318 stories).
  - global masks: 13 `-79-1-1.txt` cues (5 BlackMask1, 5 BlackMask2,
    2 BlackPoint1, 1 BlackPoint2) at compiled lines 6..214; total mapped
    23,183 -> 23,196; mapped stories 2,998 -> 2,999.
  - new-shake: 3 `-79-1-1.txt` cues (raw 2/9/25 -> compiled 12/50/120;
    1,401 -> 1,404, 18 -> 15 no-mirror anomalies).
  - controller-shake: raw 18 -> compiled 90 (`type_id=2`, duration 3, delay 0,
    range 4); mapped 715 -> 716, unmapped 1 -> 0.
  - CGDelay: `-79-1-0.txt` raw 1 15s (compiled 6/8) and `-79-1-1.txt` raw 25
    0.5s (compiled 120/124); mapped 2,915 -> 2,917, unmapped 20 -> 18.
- **Narrator mode missed named-speaker `<narrator>`:** raw `-74-a-4.txt` lines
  88/89 carry `<narrator>` with `<Speaker>Laplace</Speaker>` and split into
  six compiled pages (290, 292, 294, 296, 298, 300), but the cue builder only
  accepted empty `:narrator[]`. Added those six pages (252 -> 253 stories,
  566 -> 568 raw lines, 987 -> 993 compiled lines).
- **CN effect relocation regenerated:** `cn-effect-cues.json` now carries the
  new cues where a CN mirror exists and reports 16 additional
  no-cn-counterpart occurrences for the absent `-79-1-*` CN scripts
  (`cueOccurrences` 44,569; mapped 44,300; unmapped 269; narrator 993/985/8).
- **Working-tree suite repair:** updated stale source-text/count assertions
  exposed by the concurrent UI/data changes (`advance-hold` `props.inactive`
  key guard, `bgm-node-carry` `switchingNode || props.continuousBgm`,
  `reader-behavior-regressions` history-modal/boss-cutin comment shape and
  `instantNodeChanges`, `reduced-motion-fx` Audio slider label is `Video`, and
  `medal-item-particles` stale `hz_zz.png` source-over expectation (native
  material path is additive, matching `native-common-fx-overlay`).
- **Checks:** full tracked Vitest suite finished green: 155 files / 5,565 tests
  passed (187.95s, `--exclude ".scratch/**"`), `pnpm type-check` exit 0, and
  ESLint on every edited test file exit 0. One first-run failure was a stale
  `hz_zz.png` blend expectation in the older medal test; the native additive
  material path is restored and both Medal_item suites pass.
- **Still open (found, not changed this round):** `闪屏` alternate CG/portrait
  swaps (17 cues, e.g. `-25-10-1.txt`, `-33-17-1first.txt`) are still timed
  opacity only; CN divergent stories keep 269 unmapped occurrences and CN
  new-shake 13 unmapped; native mid-chapter cutscene films play inline but are
  not timeline/stage-chart media nodes (`getStoryPvCues()` remains unused);
  `202509Activity_ED1.mp4` is still absent because the user chose the hosted
  event-ED route; full native-frame certification remains open.


## Goal round 99 (2026-12-31) — 闪屏 alternate CG background swaps

- Native `AVGBackgroundController.<Flash>d__30$$MoveNext` (0x181A4EA10) was
  decoded: each cycle flashes white for `duration` frames, applies the
  optional `dicPicInfo[cycle]` portrait layout, stays transparent for `rate`
  frames, then calls `ChangeBackgroundImage(listEffectInfo[cycle])` and
  repeats max(CG count, Pic count, 1) cycles. Every raw `<闪屏>` CG list in the
  corpus uses 41 background ids; all map to existing mirrored
  `/images/background/*.png` assets.
- Added `FLASH_BACKGROUND_PATHS` / `flashBackgroundPath()` and pure
  `flashBackgroundSwapSchedule()` in `globalVisualEffects.ts`; extended the
  compact flicker directive with optional `:cg=<id,id,...>` and parser
  `cgFrames`. `GlobalVisualEffectOverlay` emits `background-swap` at the
  native 30 Hz cycle-gap boundaries (scaled by animation controls; skipped
  with reduced motion/off), and `StoryTeller` applies the path to the live
  background. All 17 alternate-CG `<闪屏>` cues now swap backgrounds during
  playback.
- `cn-effect-cues.json` was regenerated so relocated CN flicker directives
  carry the same `cg=` payload; counts remain 44,569 occurrences / 44,300
  mapped / 269 unmapped / 993 narrator cues.
- **Remaining `<闪屏>` gap:** 3 cues also carry `<Pic>` portrait layout lists
  (`-25-10-1.txt`, `-58-3-f8.txt`, `memoir/262_4.txt`); native
  `JudgePicPos(dicPicInfo[cycle])` portrait repositioning is not yet applied.
- **Checks:** full tracked Vitest suite 155 files / 5,565 tests passed
  (196.07s, `--exclude ".scratch/**"`); `pnpm type-check` exit 0
  (re-run after the final lint-only edit); `global-visual-effects` +
  `cn-effect-injection` 2 files / 21 tests pass; edited-file ESLint clean
  (`StoryTeller.vue` keeps its pre-existing `options` shadow error).


## Goal round 100 (2026-12-31) — mid-chapter PV playback stays inline

- Native mid-chapter cutscene cues (DoomsdayClock01–07, AllSeeingEye01–04,
  202412Activity_Video1–4, 202509Activity_ED2, M4OGAScutin, etc.) play inline
  from their script lines. They do not get timeline or stage-selector nodes;
  only event start PVs, in-chapter Credits and event EDs have media nodes.


## Goal round 101 (2026-12-31) — 闪屏 <Pic> portrait cast swaps

- Native `AVGController.JudgePicPos` (0x181A47D70) destroys all active
  `AVGPicController` objects, then instantiates each `PicInfo` in the cycle's
  list and calls `FastUpdatePic`. Raw `<Pic>[A(0)&B(0)],[C(0)]</Pic>` groups
  therefore are per-cycle casts with `&` separating simultaneous portraits.
- Fixed `global-visual-effect-cues.json` for `-25-10-1.txt` from one malformed
  outer group to six cycle groups, and fixed `.scratch/build_visual_cues.py`
  to split each bracket group by `&` for future builds.
- Extended flicker directives with `:pic=<group>|<group>` (`&` inside a
  group; empty `<Pic></Pic>` serializes as `:pic=` -> `[[]]`).
  `flashPortraitSwapSchedule` schedules each cast swap at
  `delay + cycle * (duration + rate) + duration` frames (after the white
  flash, before the gap). `GlobalVisualEffectOverlay` emits `portrait-swap`;
  `StoryTeller` resolves `character(expression)` tokens through
  `story.getImage()` and replaces the live sprite cast. This covers
  `-25-10-1.txt`, `-58-3-f8.txt` (clears the cast) and `memoir/262_4.txt`.
- Regenerated `cn-effect-cues.json`; updated CN counts to 44,568 occurrences /
  44,299 mapped / 269 unmapped and narrator 993/985/8.
- **Checks:** full tracked Vitest suite 156 files / 5,568 tests passed
  (183.22s, `--exclude ".scratch/**"`); `pnpm type-check` exit 0;
  `global-visual-effects` + `cn-effect-injection` 2 files / 21 tests pass;
  edited-file ESLint clean (`pvCues.ts` keeps its pre-existing
  no-use-before-define error).


## Goal round 102 (2026-12-31) — M4OGAScutin stays after-story inline

- Shattered Connexion's stage-only `M4OGAScutin` plays automatically when
  `-33-42-1first.txt` finishes; it has no timeline or stage-selector node.


## Goal round 103 (2026-12-31) — CN divergent relocation recovery

- The CN effect relocation generator rejected 16 stories wholesale when
  dialogue counts/correlation diverged. The group-aware structural aligner is
  reliable for moderate splits/merges, and every mapped pair still passes the
  per-line kind/payload/score checks. Relaxed the story-level guard to reject
  only incompatible counterparts (`cn/en` dialogue ratio outside 0.5..2, or
  correlation < 0.55 when >=20 dialogue pairs): 12 previously rejected stories
  now relocate structural cues; the four extreme counterparts
  (`-38-5-1end`, `-38-6-1first`, `-44-t2-2-ex`, `-99-1-1`) remain untouched.
- Regenerated `cn-effect-cues.json`: 44,495 / 44,569 occurrences mapped
  (was 44,299), 74 unmapped (was 269), 35,384 mapped cue lines (was 35,224).
  Remaining reasons: 46 extreme-divergent, 17 no-CN-story, 7 no-corresponding,
  3 low-confidence, 1 payload mismatch. Black masks recover to 10,294/10,316
  and 7,618/7,636, CGDelay 2,924/2,928, white-in 319/320, narrator 992/993.
- Applied the same relaxed guard to CN new-shake and CN controller-shake
  generators: new-shake mapped 1,399 / 1,404 (was 1,388; 5 unmapped),
  controller-shake mapped 714 / 716 (was 708; 2 unmapped incl. CN-absent
  `-79-1-1`). Count assertions updated.
- **Checks:** full tracked Vitest suite 156 files / 5,568 tests passed
  (185.59s); `pnpm type-check` exit 0; 5 affected test files / 43 tests pass;
  CN generator re-run is hash-identical (`cn-effect-cues.json` same SHA-256);
  chart cache check `upToDate: true`.


## Goal round 104 (2026-12-31) — hosted Activity ED1 inline playback

- `202509Activity_ED1` is intentionally absent locally (user chose the
  YouTube-hosted Event ED), so the inline `-77-a-46.txt:296` video cue used to
  hit a 404 and silently finish. `StoryTeller` now special-cases that cue:
  it starts the configured hosted Event ED through the shared
  `StoryVideoRuntime.startEmbeddedMedia` overlay (`wait: true`), holds the
  script at the ending boundary, and continues to
  `-77-a-46-postcredits.txt` when the ED ends or Skip is clicked.
- `EmbeddedStoryMedia` gained optional `wait`; `blocksNextLine` honors it only
  for this inline substitution, leaving normal event-media PV/ED routes
  non-blocking. The YouTube iframe path, volume sync, Skip button and finish
  event are shared with the existing Event ED route.
- Added a Quantum media-flow test asserting hosted inline ED1 starts embedded
  wait media and clears the gate on finish. Targeted quantum-media-flow +
  event-media-overlap + pv-runtime = 3 files / 33 tests pass. **Checks:** full
  tracked Vitest suite 156 files / 5,569 tests passed (164.74s); `pnpm
  type-check` exit 0; edited-file ESLint clean (pvCues declaration order fixed).


## Goal round 105 (2026-12-31) — CN sprite override divergence recovery

- Applied the same relaxed moderate-divergence guard (dialogue ratio 0.5..2,
  correlation >= 0.55) to `test/build-cn-sprite-overrides.ts` while keeping
  per-token character/variant matching checks. This restores CN portrait
  scale/position overrides in previously rejected stories, including 6 in
  `-38-5-1first.txt` and 73 in `-69-a-4.txt`.
- Regenerated `cn-sprite-overrides.json`: mapped 19,748 / 19,751 occurrences
  (was 19,666), mapped stories 710 / 712 (was 707), unmapped 3 (only 1
  character mismatch and 2 no-CN-counterpart stories). Token kinds: exact
  19,690, same-character different variant 19, same-cleaned different effects
  39.
- Updated `test/cn-sprite-overrides.test.ts`; targeted cn-sprite-overrides +
  sprite-transforms + portrait-artwork-normalization = 3 files / 19 tests pass.
- **Checks:** full tracked Vitest suite 156 files / 5,569 tests passed
  (191.84s); `pnpm type-check` exit 0; ESLint on edited files exit 0; CN sprite
  generator re-run is hash-identical (`cn-sprite-overrides.json` same SHA-256).


## Goal round 106 (2026-12-31) — user-reported flashback filter fixes

- Applied the warm AVGMask flashback multiply (#DB9169, recovered material
  `_Color.rgb` 0.860294 / 0.569138 / 0.411170) to the background layer via
  `remin-background-tint`; previously only the dialogue box and portraits
  were filtered.
- Swapped the reader-visible reminiscence portrait palette mapping: idle
  portraits now use the darker focused matrix (#C5A17A), active speakers use
  the lighter unfocused matrix (#FFE5C9). Gradient-show portraits keep the
  #FFE5C9 target independent of speaker focus.
- Updated `reminiscence-mask.test.ts` to assert the background filter, exact
  background matrix, and swapped focused/unfocused CSS wiring.
- Targeted reminiscence + portrait-dimming + portrait-effects: 3 files / 24
  tests pass; full tracked Vitest suite 156 files / 5,569 tests passed
  (166.36s); `pnpm type-check` exit 0; ESLint on edited files exit 0.

## Goal round 107 (2026-12-31) — remaining CN portrait shake delays

- Relaxed the same moderate-divergence guard in
  `.scratch/picfx-research/build_cn_shake_delays.mts` and regenerated
  `cn-portrait-shake-delays.json`: all 634 cues now map across 227 stories
  (`unmappedCues: 0`), including the two `-52-5-1.txt` cues at CN lines 42/264
  (EN 38/250).
- Updated `test/portrait-effects.test.ts` counts and direct relocation
  assertions; targeted 13 tests pass, ESLint clean. Full suite was run before
  this two-cue data-only update; no other test reads this JSON.


## Goal round 108 (2026-12-31) — CN shake alignment edge cases

- New-shake CN relocation: mapped 1,401 / 1,404 cues across 432 stories; the
  low-confidence EN/CN same-line cue (`-38-6-1end.txt:32`) is accepted when the
  physical line is unchanged, and `-49-2-1.txt` EN 216 manually relocates to
  CN 218 (BGM payload differs, same structural audio beat). Only 3 cues in the
  missing CN story `-79-1-1.txt` remain unmapped.
- Controller-shake CN relocation: mapped 715 / 716 cues; `-49-5-1.txt` EN 766
  manually relocates to CN 768 (SE payload differs, same structural beat).
  Only 1 cue in missing CN story `-79-1-1.txt` remains unmapped.
- Updated `new-shake.test.ts` and `controller-shake.test.ts`; targeted 2 files
  / 19 tests pass; ESLint clean.


## Goal round 109 (2026-12-31) — CN effect same-line cues + ledger audit

- Accepted low-confidence CN effect pairs when the physical line is unchanged
  (`pair.en.physical === pair.cn.physical`); this maps the remaining
  `anniversary/104.txt:16` (2 tokens) and `letters/20.txt:18` (1 token). CN
  effect relocation is now 44,497 / 44,568 occurrences (was 44,495 / 44,569),
  unmapped 71 (low-confidence gone), CN cue stories with lines 3,031, and
  BlackMask1 10,295 / box-gone-last 13,586 mapped.
- Updated `cn-effect-injection.test.ts` counts; targeted 7 tests pass, ESLint
  clean (pre-existing generator console warning only).
- Current ledger summary corrected: InputBox/ShootPanel implemented, stage
  reminiscence tint implemented across textbox/portraits/background, type24
  vibrate has no shipped line.


## Goal round 110 (2026-12-31) — AVG_niuqubw native diffuse displacement

- Replaced the `feTurbulence` procedural displacement in the `AVG_niuqubw`
  heat-haze proxy with the recovered native `JZS_shui_bw02.png` diffuse texture
  (`feImage` + `feDisplacementMap`, scale 18.624 at 640 px = native 0.0291 UV
  offset). Native `LD/daoguang_rongjie` has no `_Time` scroll; motion comes from
  the existing quad growth/rotation/alpha timing. The full-scene GrabPass
  remains a documented limitation of DOM backdrop-filter.
- Updated the `CommonEffectsLayer.vue` comments and `reduced-motion-fx.test.ts`;
  targeted reduced-motion + native-common-fx tests 2 files / 23 tests pass;
  ESLint clean.


## Goal round 111 (2026-12-31) — manual anchors in extreme-divergent CN effects

- Added manually context-verified anchors in `build-cn-effect-cues.ts` for
  `-38-6-1first.txt` (EN 6→CN 6, 10→10, 286→114, 290→118, 454→276) and
  `-38-5-1end.txt` (6→6, 10→10, 102→206), each matching surrounding
  background/audio/dialogue beats. Mapped 44,506 / 44,568 occurrences; unmapped
  62 (divergent 37, no-CN 17, no-corresponding 7, payload 1); mapped lines
  35,392; CN cue stories 3,033.
- Updated `cn-effect-injection.test.ts`; targeted 7 tests pass.


## Goal round 112 (2026-12-31) — held-skim slow-in completion

- The round-110 full suite exposed one regression in the workspace's current
  `StoryTeller.vue`: `requestFastAdvance()` did not call
  `finishBackgroundSlowIn()`, so held-Space/skim could leave the wall-clock
  BIN slow-in overlay unfinished (test/bin-slow-in.test.ts). Restored the call
  immediately before `flushBoxGoneClipsAtAdvance()` (preserving the existing
  adjacency assertion in advance-hold.test.ts); targeted bin-slow-in (4),
  advance-hold (17), and box-gone-node-timing (2) tests pass; ESLint clean.
  Full suite re-run in `.scratch/vitest-r112.log`.


## Goal round 113 (2026-12-31) — auto-recover unresolved full-stage black masks

- User reported chapter-1 transitions leaving the screen fully black until
  several Space presses. Cause: native BlackMask wipes deliberately keep
  running while dialogue advances, so a BlackMask1 fade without a following
  reveal could stay opaque under subsequent plain dialogue turns.
- Added `StoryScene.hasUnresolvedBlackMask()` (opaque/active/queued
  BlackMask/BlackPoint state) and a StoryTeller fail-safe before each visible
  dialogue turn: if the current line carries no mask/visual cue
  (`nativeMaskCueOnTurn`, `currentLineMaskReveal`, `lineQueuedMaskClip`) and
  a black mask remains unresolved, `clearActiveMaskOverlay()` clears it
  automatically before the dialogue appears.
- Added regression assertion in `overlay-stuck-guards.test.ts`; targeted
  overlay-stuck-guards + bin-slow-in + advance-hold = 3 files / 26 tests pass;
  `pnpm type-check` exit 0; ESLint clean. Full suite 156/5569 (170.71s) passed
  before this final guard; `.scratch/vitest-r113.log` re-runs after it.


## Goal round 114 (2026-12-31) — chapter 1 dotted transition recovery + counterpart falls

- User traced the remaining chapter-1 blackout to `1-1-1.txt` raw line 8:
  `BlackPoint1` (dotted wipe) starts on compiled line 32 (`classes[blank]`),
  and the next dialogue lines 34/36 keep `blank` (background hidden) until
  `BlackPoint2` on compiled line 38. The previous fail-safe cancelled the
  overlay but left `classes[blank]` hiding the background, so the stage stayed
  black until the scripted `!blank` on line 40.
- `unresolvedMaskCounterpart()` now reports the native counterpart reveal
  (`BlackPoint1→BlackPoint2`, `BlackMask1→BlackMask2`, or `running` when a
  reveal is already active). `resolveStuckCoverFallback()` plays that
  counterpart clip instead of popping the cover off; a lingering `white-in`
  also resolves through its `white-out` counterpart.
- When the fallback fires under a scripted `blank` class, `blank` is lifted and
  suppressed for the rest of that transition until the script explicitly sends
  `!blank`, so the counterpart reveal actually exposes the background.
- Added the `1-1-1.txt` BlackPoint1 (compiled 32) / BlackPoint2 (compiled 38)
  cue anchor test. Targeted overlay-stuck-guards (6), white-mask, slow-in, and
  advance-hold tests pass (34 total before the new assertion);
  `pnpm type-check` exit 0; ESLint clean. Full suite in
  `.scratch/vitest-r114.log`.


## Goal round 115 (2026-12-31) — transition-core subagent fix

- Root causes of the chapter-1/blackout regression:
  - `fxBlackPoint` stayed non-null after `BlackPoint2` completed offscreen at
    x=-5751, so every later dialogue line looked like an unresolved cover and
    replayed the fallback.
  - The previous `blankSuppressedByFallback` lifted scripted `classes[blank]`
    early and could leak past the transition, corrupting settled background
    state.
  - Completed BlackPoint/BlackMask/WhiteMask covers sat above the dialogue and
    portrait layers, making scripted `[blank]` pages look fully black.
  - Repeated fallback queues re-armed display gates, requiring extra Space
    presses.
- Fixes:
  - `StoryScene`: track `fxMaskSettled` / `fxBlackPointSettled`; clear
    `fxBlackPoint` when BlackPoint2 finishes offscreen; distinguish active,
    settled and running states in `unresolvedMaskCounterpart()`; lower settled
    covers behind dialogue/portraits.
  - `StoryTeller`: removed blank suppression and applies scripted classes
    exactly; added `queuedMaskReveal` and `hasScriptedRevealAhead()` so fallback
    runs only when no counterpart exists ahead in the script; fallback queues
    native counterpart reveal without clearing authored blank state.
  - `GlobalVisualEffectOverlay`: settled WhiteMask1 cover sits below the UI.
- Phase-1 anchors retained: `1-1-1.txt` BlackPoint1 compiled 32, BlackPoint2
  compiled 38; the intervening lines keep their authored `classes[blank]` while
  dialogue/portraits remain readable above the settled cover.
- Targeted: 6 transition/core test files / 41 tests pass; child also ran 12
  transition files / 85 pass, type-check exit 0. Full tracked Vitest suite
  155 files / 5,572 tests passed (185.99s); ESLint clean on changed transition logic.
- Remaining risk noted by child: `box-gone-last-lines.json` records line 34
  for `1-1-1.txt` raw line 8's three compiled pages; current staging flush
  starts BlackPoint1 at line 32 matching the blank interval.


## Goal round 116 (2026-12-31) — held-skim also finishes background moves

- `requestFastAdvance()` now calls `finishBackgroundMove()` before
  `finishBackgroundSlowIn()`, so holding Space/advancing also completes an
  in-flight six-second `bg_move` rather than leaving the slow pan unresolved.
- Targeted advance-hold + overlay-stuck-guards + bin-slow-in = 3 files / 28
  tests pass.


## Goal round 117 (2026-12-31) — box-gone BlackPoint timing matches scripted pages

- User correction for 1-1-1: "And I'll help you dig out this talent" and
  "Now, please switch to your tactical map" should keep the previous
  background with no transition; the blackout + dotted BlackPoint1 should
  start after "switch to your tactical map", then recover via BlackPoint2 on
  the new white/tactical background.
- Fixed `box-gone-last-lines.json` generation to count empty `+` paragraphs as
  compiled pages (1-1-1 raw8 pages c32/c34/c36 → last c36, previously c34);
  regenerated 2,999 stories / 13,489 cue anchors (empty-page-aware).
- `StoryTeller.updateClasses()` now defers compiled `blank` classes on raw-node
  pages carrying a pending box-gone blackout (`BlackPoint1`/`BlackMask1`/
  `RunFast`), and `flushBoxGoneClips()` applies the deferred `blank` exactly when
  the box-gone clip fires. Internal empty pages no longer flush pending clips;
  only the marked `box-gone-last` final page (or staging-only end) flushes.
- Result for 1-1-1: lines 34/36 keep the prior background; advancing after
  line 36 applies blank + BlackPoint1; line 38 switches to white and queues
  BlackPoint2; line 40 `fade-in !blank` and the reveal gate restore the white
  tactical scene with the dotted reveal.
- Updated `box-gone-node-timing`, `global-avg-motion-cues`,
  `opening-mask-regression`, `overlay-stuck-guards`, `black-point-transition`;
  targeted 5 files / 28 tests pass. Full suite in `.scratch/vitest-r117.log`.


## Goal round 118 (2026-12-31) — CN effect anchor count sync

- Sync `cn-effect-injection.test.ts` with the round-111/117 CN effect
  regeneration: mapped 44,507 / 44,568, unmapped 61, BlackMask2 mapped 7,621,
  mapped lines 35,393, divergent reason 36; `-38-5-1end` now maps line 12
  BlackMask2 and leaves only EN 100/108 unmapped. Targeted 7 tests pass.
- The round-117 full suite failed only these 3 stale count assertions in
  `cn-effect-injection.test.ts`; the other 154 files / 5,569 tests passed. Full
  suite re-run: 155 files / 5,572 tests passed (160.98s); type-check exit 0;
  ESLint clean on changed transition tests.


## Goal round 119 (2026-12-31) — last CN sprite override mismatch

- In `-64-3-4.txt`, EN line 72 (`...What?`) pairs structurally to CN line
  70 (`HK433。`), but the CN translation merges it into CN line 72 which carries
  the matching `NPC-HK433/3/position` token. Added a context-verified manual
  relocation (EN occurrence 23 → CN line 72) in `build-cn-sprite-overrides.ts`.
- Regenerated `cn-sprite-overrides.json`: 19,749 / 19,751 occurrences mapped
  (was 19,748), unmapped 2 (only the two absent-CN-story entries); exact token
  matches 19,691. Updated `cn-sprite-overrides.test.ts`; targeted 10 tests pass.


## Goal round 120 (2026-12-31) — CN effect anchors + boxgone marker inventory

- Added context-verified anchors in `-38-6-1first.txt`: EN 162→CN 82
  (`box-gone-last`) and EN 164→CN 84 (`BlackMask2`) across the garden→wild
  battle transition; mapped occurrences 44,509 / 44,575.
- Regenerating after the round-117 box-gone-last empty-page correction raised
  the cue inventory by 7 box-gone-last markers (`cueOccurrences` 44,568→44,575),
  so unmapped is 66: divergent 34, no-CN 24, no-corresponding 7, payload 1.
  Mapped lines 35,395; CN cue stories 3,033; BlackMask2 7,622.
- Updated `cn-effect-injection.test.ts`; targeted 7 tests pass.


## Goal round 121 (2026-12-31) — full suite after CN anchors

- Full tracked Vitest suite after the CN effect/sprite anchor and inventory
  updates: 155 files / 5,572 tests passed (178.50s), exit 0; `pnpm type-check`
  exit 0; ESLint clean on changed tests. CN effect mapped 44,509 / 44,575,
  unmapped 66; CN sprite mapped 19,749 / 19,751 (2 absent-CN only).


## Goal round 122 (2026-12-31) — context-verified CN residual anchors

- `effect-audit` triaged the residual 66 unmapped CN cues and identified six
  context-verified anchors added to `MANUAL_EXTREME_RELOCATIONS`:
  `-38-5-1end.txt:108→214`, `-38-5-1first.txt:166→204`,
  `-38-6-1end.txt:98→96`, `-38-6-1first.txt:288→116`,
  `-72-a-28.txt:122→114`, `skin/3801.txt:260→260`.
- Regenerated `cn-effect-cues.json`: mapped 44,518 / 44,575 (was 44,509),
  unmapped 57 (divergent 31, absent CN 24, no corresponding line 2;
  directive-payload-mismatch now 0), mapped lines 35,401. Updated
  `cn-effect-injection.test.ts`; targeted 7 tests pass.


## Goal rounds 123–124 (2026-12-31) — native XDZY_TY2 muzzle FX restored

- Replaced the 4-sprite ShootPanel muzzle approximation with all 23 native
  XDZY_TY2 ParticleSystems and 10 restored textures (missing `qi_7_2.png`
  copied from the extracted native asset set; all 10 hash-verified).
  `shootPanelFx.ts` now carries the native descriptor data and deterministic
  seeded emitters/curves/UV flipbooks; `NativeShootPanel.vue` renders them
  with cached base textures, frame slicing, tint/alpha, blend/sorting order,
  preserving `reduceMotion` and the 3800 ms `isInEffect` lifecycle.
- `pv-audit` read-only review found and `transition-core` fixed: async Pixi
  zero-size UV frame caching, ignored `ClampVelocityModule` damping/clamp,
  TweenPlay cross-order row deletion and premature future-delay application,
  `reduceMotion` leaving shootEffect/tweens/RAF active, and ignored UV
  `randomRow`. Added focused deterministic tests for each.
- Updated `test/resume-effects.test.ts` static assertion to the ESLint-safe
  indexed audio volume loop and removed unnecessary escapes.
- Full tracked Vitest suite: 155 files / 5,576 tests passed (170.34s);
  `pnpm type-check` exit 0; changed-file ESLint clean.
- Remaining FX fidelity gaps: Unity Stretch/Mesh geometry is approximated by
  sprites; soft-particle depth fade (`Priority Additive (Soft)`) and plane
  dissolve shader (`LD/daoguang_rongjie`) remain alpha-fade approximations.


## Goal round 127 (2026-12-31) — repository checks green

- Completed mechanical ESLint cleanup across the remaining 16 source/test
  files and ignored the vendored `public/vendor/**` runtime in `.eslintrc.cjs`.
  Hoisted the box-gone deferral declarations in `StoryTeller.vue` above
  `updateClasses`. Final checks: `pnpm lint:check` exit 0 (0 errors, 2
  pre-existing no-console warnings; 281.98s), `pnpm type-check` exit 0,
  full Vitest suite exit 0 (155 files / 5,576 tests in the preceding run),
  and `build-chart-cache --check` up to date (297 chapters, 3,878 nodes,
  3,649 edges). No commit/push.


## Goal round 129 (2026-12-31) — `niuqu_yuanhuan` plane flash restored

- Restored the last native XDZY_TY2 child (the `plane_1` 2.5x2.5 quad with
  `quan_7_11.png`, shader `LD/daoguang_rongjie`): recovered both
  `NcCurveAnimation` curves (ApplyType 3 scale valueScale 2; ApplyType 6
  mesh color/alpha 1->0; Hermite 0->1 outSlope 2 over 0.6 s, auto-destruct).
  `sampleShootPanelFxPlaneFlash()` drives a cached-texture PixiJS sprite with
  proper cleanup and `reduceMotion` handling; shader dissolve stays an
  alpha-fade approximation.
- Targeted native-shoot-panel + resume-effects tests: 21 passed;
  `pnpm type-check` exit 0; changed-file ESLint clean. Full suite rerunning.

## Goal round 130 (2026-12-29) — weather wiring restoration + motion gate fixes

- Fresh quantitative recapture (`.scratch/parity-metrics/results/summary.md`)
  exposed a runtime regression: round-41 weather tuning existed in
  `weatherFx.ts` / `nativeSnowFx.ts` and `test/weather-fx.test.ts`, but its
  runtime wiring had been lost.
  - `StoryTeller.vue`: `DEFAULT_NATIVE_FX_FALLBACKS = ['CJ_rain']` (also on
    reset) keeps the calibrated multi-scale procedural rain table on-screen
    instead of the bare 200-particle native emitter now that
    `default_particle.png` is present. Live rain temporal std 4.0403 vs
    3.9133 ref (1.032×; was 0.386×), active>1 0.878 vs 0.914, mean luma
    +0.65 gray.
  - `NativeCommonFxOverlay.vue` + `nativeSnowFx.ts`: wired
    `tuneNativeSnowSpec`, `nativeSnowSpeed` and snow sway into the native
    particle sim; snow tuning scales particle `size` and normalized speed
    rather than `renderScale` (which would scatter the ShapeModule footprint
    off-screen). Live snow temporal std 1.138 vs 1.2702 ref (0.896×; was
    0.197×), active>1 0.329 vs 0.422, mean luma -1.66 gray.
  - `capture.mjs` updated to `.cg-effects-layer__*` selectors so Spark canvas
    timings are logged again; snow's two `.native-fx-canvas` elements mean
    snowfall is on the second (abovePortraits) canvas.
- Motion-control reviewer found and parent fixed two verified mid-toggle bugs:
  - `StoryScene.vue`: disabling textbox during an outgoing dialogue hide now
    calls `skipDialogTransition()` so the pending line advance runs instead
    of being dropped by `cancelRunningDialog()`. `StoryCreditsLayer.vue`
    watches `creditsStatic` to cancel an active roll rAF and call `markHeld()`
    when the master toggle is flipped mid-credits so Space/click can dismiss it.

## Goal round 131 (2026-12-29) — comm card native timing + particle continuity

- Native `AVGCommunicationBoxController.Loop` (RVA 0x1A388C0, deltaTime 0.03,
  lerpSpeed 10) expands sizeDelta 273→825 in four 16.667 ms steps = **66.667 ms
  plateau**, while `AVGPicController.DoFadePosition` slides ±79 over 233.333 ms.
  `CommBoxArt.vue` now uses 14-step 60 Hz `comm-show` keyframes with a
  `--comm-height-duration: 66.667ms` (slide/fade stays 233.333 ms), and removes
  the 233.333 ms undim delay (`delay: 0`, native show path never colorLerps).
- The same native chain (`PicEffectFinish("Communication")` → `DialogueEffectStart`
  → 333.333 ms `DialogueBoxIn` → `InitDialogueContent`) explains the reference's
  533.4 ms card-plateau→cyan-text delay, but **per user preference this delay is
  intentionally not implemented**: comm text starts immediately like normal
  dialogue. The measured cyan-text ordering gap remains by choice, not omission.
- CN residual audit (round 131): of 57 unmapped effect tokens, recovered 1
  context-verified anchor (`-38-5-1end.txt` EN 100 → CN 204,
  `BlackMask1,1,0` + `box-gone-last`; now 44520/44575 mapped, 55 unmapped).
  The remaining 55 are unrecoverable without fabrication: 23 absent-CN
  stories, 20 EN-only epilogue lines cut from CN, 5 unrelated dev-test CN
  script, 4 already-claimed CN beats, 2 EN-only disclaimer / dedup tokens,
  1 collapsed CN tail. Raw-tag inventory across 3,713 US scripts confirms no
  native-recognized tag lacks an implementation. Corpus-wide audit confirmed
  89/89 common-effect codes routed, 63/63 textured codes asset-backed, 54
  local MP4s and all referenced fonts/sprites/audio present, and all
  PV/cut-in/credits/old-ED cues mapped. The single remaining shader-fidelity
  gap is `AVG_niuqubw` (13 occurrences / 6 stories): the DOM `backdrop-filter`
  proxy uses `_Diffuse=JZS_shui_bw02` and billboard timing but cannot sample
  the full-scene GrabPass with `_Noise=dapai_kpsctx_rj` and `diff.a *
  vertexAlpha * 0.0291` without a full-scene FBO compositor.
- Comm card static-image parity: yellow corner square scaled from the wrong
  dot-tile factor (51.1875→39 cu) and un-dimmed teal backdrop exposed by the
  shader's transparent bands (`.comm-dimmed .comm-backdrop` brightness 0.66).
- Particle continuity (user request; native `InvokeSpark` returns when
  `goParticleSpark != null`): repeated `spark-start` / `pan-start` / `common_fx`
  cues while already active no longer respawn; `storyHasActiveSparkStart()` in
  `cgEffects.ts` lets `loadStory` carry a live Spark emitter across node files
  when the incoming script re-declares `<火花>` before any `<关闭火花>`.
- Also in this round: weather wiring restoration (rain 1.032× / snow 0.896×
  temporal std vs reference), mid-toggle dialogue-advance / display-gate /
  mid-credits-rAF fixes, stale selector fix in `capture.mjs`, and docs refresh.

  - `StoryTeller.vue`: added `clearDisplayGates()` and call it from the
    `reduceMotion`, `masks.enabled`, and `textbox.enabled` watchers so
    disabling animations never leaves `transition-content-pending` hiding
    the stage until an old gate timer expires.
- Read-only PV audit against current `src/` and installed native metadata:
  34/34 raw `<common_effect>` video prefabs, 16/16 `<名单2>`, 5/5 `<名单>`,
  and 30/30 battle `10(...)` USMs are accounted for (48 pv-cues / 41 stories,
  29 boss cut-ins, 5 credits rolls + 3 native-old-ed endings); zero
  actionable unmapped native video cues. Replayable mid-chapter PV nodes stay
  intentionally removed while inline cutscene playback remains active.
- Native prologue audit: raw `startavg/start0.txt:2` carries only `<睁眼>`,
  `<火花>1.7</火花>`, `<SE1>`, `<BIN>11</BIN>`; no unimplemented burning-CG
  emitter. Residual temporal-std gap is capture cadence plus Spark shader
  compositing fidelity, not a missing layer.

## Goal round 132 (2026-12-29) — AVG_niuqubw alpha-weighted displacement + media/coverage guards

- `.scratch/parity-metrics/measure_niuqubw_proxy.py` measured the old SVG
  `feDisplacementMap(scale=18.624)` proxy against recovered native
  `LD/daoguang_rongjie` math `grabUV = screenUV + diff.rg * diff.a *
  vertexAlpha * 0.0291`: mean displacement error 7.411–8.383 px at 640 px.
- `CommonEffectsLayer.vue` now multiplies diffuse RG by diffuse alpha and
  re-centres at 0.5 (`feColorMatrix` + `feComposite arithmetic k1=1 k4=0.5`),
  yielding exact native displacement at full quad vertexAlpha (0.000 px error)
  and <=1.211 px mean over the alpha ramp. Residual: 0.094% `_Noise`
  black-mask pixels and the lack of a full-scene FBO GrabPass. Native alpha
  keys are linear 0@0 -> 1@0.1382 -> 0@1 over 3 s (`prefabs_full.json`);
  dynamic per-quad vertexAlpha filter scaling is deferred pending live
  Chromium backdrop-filter verification.
- Added media-reference completeness test (113 local PV/cut-in/credits/old-ED
  paths with real bytes), prologue burning-stage capture/compare harness,
  and full-clip metrics for all 6 archived native reference clips.
- Verification: `pnpm type-check` 0, targeted ESLint clean, full Vitest 156
  files / 5583 tests passed, `pnpm build-only` exit 0, `git diff --check` clean.
  Live recaptures paused while the dev server is down.
