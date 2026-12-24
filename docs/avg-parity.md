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

