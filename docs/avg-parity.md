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
  normalization (`src/data/portrait-artwork-normalization.json`) corrects
  AR15_T's repacked 1024 canvas to pic_AR15's painted-figure size and centre
  (same native 1.5 prefab scale, ~12.4% larger painted figure before correction);
  all other assets keep native scale/placement. Portrait enter/exit slides
  ±79 logical units while fading over 233.333ms linear (`portraitMotion.ts`).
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
  `animationSpeed` 25–300%. Cross-fade timing verified live; the typewriter still
  starts at reveal rather than the native later content start.
- Top toolbar: smaller squares with fixed translucent fill, frost blur, no
  gradients, lighter condensed lower labels; timeline chamfer button retained.
  Home/reading-order cards and library rows restyled; next-chapter arrow is a
  solid color (no gradient).
- Communication boxes (`communicationBox.ts`, `CommBoxArt.vue`): fixed 587-unit
  9-slice vector frame/tile SVG (no runtime native PNG), mask-clipped portrait
  sized from native prefab scales, centered grow 273→825 on 30Hz samples,
  slide -79 units over233ms, collapse/fade hide; WebGL portrait scan stripe and
  RGB/line glitch burst on appearance with CSS fallback. Live verified centered
  geometry, show/hide animation and settled reference-size art. Shader math is a
  property-faithful reconstruction, not pixel-certified; type24 vibrate and
  reminiscence tint modes remain unimplemented.
- Prologue CG effects: exact script cue tags injected onto mirrored physical
  lines (`PROLOGUE_EFFECT_CUES`) drive Spark start (line20, 1.7s delay), stop
  (40), Scratch + grunge frame + pan on storycg5 (42), frame/Scratch stop and
  new Spark (54), Spark stop (66). `CgDirtyEffect.vue` renders procedural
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

## Recovered / still missing

- Native `AVGCommunicationBox` full shader bytecode effects, type24 vibrate and
  reminiscence color mode, and exact vectorized frame/pattern pixel identity.
- Exact native byte-identical CGframe/Scratch textures and Spark shader output
  (current versions are statistical/vector procedural recreations).
- Prologue post-exclamation zoom-in ("running imitation"), next-background
  recoil, Shake pulses, missing SE2 clips and first-person eyelid opening are
  now wired to recovered native clips/cues. Global open-eye occurrences outside
  the prologue and other chapters' 88 common_effect codes, PicShake, flashes,
  masks and remaining particle systems are still missing.
- Typewriter content-start offset, Space hold-to-bypass every transition,
  exact bitmap font/material parity, and full-chapter screenshot certification.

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
- `CgDirtyEffect.vue` now draws the extracted native `CGframe` texture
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
- Reader ordering and controls: LOG is modal and cannot advance or close via Space/click/auto; Chapter 0 and Reading Order cards jump directly to node 0 without the Storyline Connections modal or resume prompt; expression swaps recompute portrait geometry so smaller variant assets keep the native frame size (live ST AR-15 2048->1024 assets stayed 1050x1050); eye-open reveals the background first and holds the tagged dialogue/portrait until the eyelids finish. Independent agents' automatic sequential rollover, navigationPending input lock, single-cursor timeline progress and Continuum Turbulence dead-end correction are retained.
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
- Restored compiled cast-wide dim/bright markers (2,502 compiled lines with 同时置暗), native-evidenced reminiscence palette mask (#C5A17A/#FFE5C9 portraits, #EA6B05 dialogue; background shader identity), and GradientShow/Hide portrait brightness tweens (EN 124 tokens/74 stories, CN 125/75). Blink remains inert due absent native evidence.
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
- `injectCgEffectTags` merges `scratch-start`/`scratch-stop`/`pan-start` directives onto those compiled lines; existing `CgDirtyEffect`/`StoryTeller` renderers now drive them outside the prologue (pan remains non-skippable by advance/hold). Note `-32-5-2first` raw117 stop at c422 is the same-URL `black.png` background reassignment; c426 next-different-URL is the documented alternative. `打海猫2` remains missing because its native prefab visuals have no decoded cue/asset metadata.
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
- Corrected earlier interpretation: raw MB260288 is `AVGInputBoxController`, 408 bytes. Its five `AVG_2023Slow_Keyboard_{Input,Backspace,Enter,Correct,Error}` strings are fields `inputSEName`(0xB0), `backspaceSEName`(0xB8), `enterSEName`(0xC0), `correctSEName`(0xC8), `errorSEName`(0xD0), passed to `CommonAudioController.PlayAVGSE`: they are sound-event names, not animation clips. Audio playback remains unimplemented.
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
- Input/Backspace/Enter/Correct/Error sound events are decoded names but not played; search whether existing native audio engine can route them.
- Wrong-answer native `CommonController.LightMessageTips` / dicErrorMsg and static Text_Tips/hint presentation are approximated by product error/hint layers; exact native toast layout/timing not recovered. Cue-specific truePassword/dicErrorMsg/maxErrorCount runtime Init values were not fully decoded in this round.
- Other non-pointer button selection states / disabled tint never exercised; native-frame pixel comparisons and exact audio remain open.
