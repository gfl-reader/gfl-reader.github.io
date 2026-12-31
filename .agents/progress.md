# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 412)
# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 409)
# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 2647)
# Most important

- Project: GFL1 Reader (`D:\GitHub\gfStory-en`), SHA-256 Git checkout; no commit/push/tag/PR unless asked. Keep `src/assets/chapters.json` and `public/stories/chapters.json` byte-identical; preserve tracked generated publication files.
- Docs are frequently stale — verify against current `src/` + installed native metadata before acting. Current known truth (round 132): zero unimplemented native effects / missing local media across 297 chapters; CN effects 44520/44575 mapped (55 proven unrecoverable); rain 1.032x std, snow 1.083x std / active>1 0.4038 vs 0.4219, comm dimmed +2.84 luma vs archived 30 fps references; `AVG_niuqubw` native GrabPass formula Chromium-verified and live-wired; full suite 158 files / 5593 tests green, lint/type-check/build-only green; 297 chapters + 9,029 EN/CN scripts structurally traversed with 0 JS errors.
- Deliberate user decisions that must not be undone: no replayable mid-chapter PV timeline nodes (inline cutscene PV playback remains active); comm cyan text starts immediately like normal dialogue (no native 533 ms lead); `202509Activity_ED1` and `202412Activity_ED` use hosted YouTube ED by user decision (no local MP4); credits static under master "Disable animations"; motion UI stays plain per-effect toggles with master "Disable animations" (no speed settings or video/PV/credits toggles).
- Traps: `.scratch/` contains copied tests — always pass `--exclude .scratch/**` to vitest. Dev server bound to `::1` (`PARITY_BASE_URL=http://localhost:5173/index.html`); restored via `pnpm dev` and running. Do not visually confirm parity; use quantitative tools or ask the user.
- Remaining exact-fidelity gaps: prologue Spark coherent-motion deficit (0.224x std on aligned burning-stage YouTube clip, 0.311x on prologue-a; native ember constants kept), snow p95 1.455x / absdiff/s excess (static background vs slow-camera drift), unaligned Slow Shock snow-alt reference clip, `AVG_niuqubw` shared-vs-per-quad alpha envelope (1.613 px mean / 8.618 px max), exhaustive chapter-by-chapter native-frame pixel certification.

Working on GFL1 Reader story-map/restore requests:

COMPLETED:
1. Move Singularity to end of Sangvis Ferri arc (readingOrder.ts: Singularity now after ST AR-15 MOD at 10.5 in BEGINNING section; removed from start of KCCO arc SINGULARITY section)
2. Remove "No Goodbyes" (-44-t2-2-ex.txt) from Mirror Stage chapter (test/build-storyline-maps.ts MIRROR_TITLES + EXTRA_PLACEMENTS removed; storyline-maps.test.ts references removed)
3. Regenerated storyline-maps.json via pnpm build-storyline-maps (No Goodbyes removed from Mirror Stage map; Mirror Stage groups now [['-44-a0-1.txt', '-44-b0-1.txt', '-44-n-0-a.txt']])
4. Add Singularity credits PV to event-media.json (YouTube: https://www.youtube.com/watch?v=-CVCsShmt-M, label "Credits PV")
5. PV/ED play-once behavior:
   - progress.ts: added playedMedia[] to ProgressState, markMediaPlayed()/isMediaPlayed() functions, persisted in storage/export/import
   - StorySimulator.vue: readingEntryStartKey skips media already played (isMediaPlayed check); watch on value skips played media and returns home
   - EventMediaView.vue: markMediaPlayed() called when media ends/skips
   - Verified: 38/38 tests pass (storyline-maps, event-media, progress)

BLOCKED (need user input):
6. Audio Files #002 and #015 missing from deep dive: searched ALL source data (EN stories, CN stories, .scratch/gfl-en-raw, .scratch/gfl-interpreter chapterDatabase.json) â€” content not found anywhere. Per AGENTS.md ("do not add stub nodes or fabricate missing scripts"), cannot restore without source content.
7. Mirror Stage Chaos' Abyss credits PV as in-chapter node: no local .mp4 files exist for credits PVs (public/pv/ only has ink/DoomsdayClock/AllSeeingEye/NoiseVideo). pv-cues.json only supports local /pv/<video>.mp4. Mirror Stage already has PV1+PV2 in event-media.json. Need either local video files or a confirmed YouTube URL for the Chaos' Abyss credits PV.

TEST RESULTS:
- pnpm type-check: clean (only pre-existing _debug_chunk.test.ts errors)
- pnpm lint:check: clean (2 pre-existing warnings)
- pnpm build-only: SUCCESS
- Relevant vitest: 38/38 passed

FILES CHANGED (mine):
- src/components/simulator/StorySimulator.vue
- src/components/viewer/EventMediaView.vue
- src/components/viewer/NativeOldEdCreditsLayer.vue
- src/components/viewer/StoryTeller.vue
- src/components/viewer/StoryVideoLayer.vue
- src/data/event-media.json
- src/story/cgEffects.ts
- src/story/progress.ts
- src/story/readingOrder.ts
- src/story/storyVideoRuntime.ts
- test/build-storyline-maps.ts
- test/storyline-maps.test.ts
- test/particle-continuity.test.ts
- src/data/storyline-maps.json (regenerated)

- Spark carry into Fixed Point credits: embers carried from story into credits without respawning when active beforehand. `storyHasNoSparkCues` broadening REVERTED — carry now respects explicit `<关闭火花>` spark-stop via `storyHasActiveSparkStart()` only. `NativeOldEdMedia` gains `sparkCarried`; `startNativeOldEd` accepts it; credits layer uses `:spark-key` to avoid respawn when carried, spawns fresh when credits started without story.

## 2026-12-31 (Coalition rename in anniversary and letters tabs)

- Replaced the exact phrase `Sangvis Ferri` with `Coalition` in the EN story scripts shown on the anniversary and letters tabs: `public/stories/anniversary/-6.txt`, `188.txt`, `s_1009.txt`, `s_1011.txt`, `s_1012.txt` and `public/stories/letters/s_1003.txt`, `s_1011.txt` (9 occurrences total). Verified via `git diff`: 7 files, 9 insertions, 9 deletions, no other changes, LF line endings preserved.

## 2026-12-25 (round 60: YouTube subtitles + overlay control — SUPERSEDED by round 61)

 - Added `cc_load_policy=0` to the embed URL, assuming that switched captions off. **Live probing proved this insufficient**: YouTube still rendered captions with that parameter, and `controls=0` still left title/channel/pause/rewind/Copy link/Watch on YouTube chrome visible for the first ~4 s. The round-61 entry below replaces this approach; do not rely on embed parameters alone.

No commit/push.

## 2026-12-25 (night stages follow-up)

- Finished the night stage split: regenerated catalogs/maps are 296 chapters / 289 generated maps (285 baseline + 10 Night Stage chapters + EP. 8.5 Audio Files). `splitNightStages` is idempotent (skips chapters already named `Night Stage`; second generator run leaves hashes identical, src/public catalogs byte-identical).
- Reading order carries only Anonymous Rescue (Ch3), One-Week Teammates (Ch4) and The Battlefield without Her (Ch10) as blue optional branch entries; Singularity is opted out of `mangaBundleKeys`. `display.ts` distinguishes actual night stages from other optional blue entries (Audio Files), reads `CH.x NIGHT`, and maps the card titles Petite Courier / Eagle and the Jackdaw.
- Optional suggestions: ending any EP.1–10 parent chapter offers its night stage as a blue optional picker entry alongside the normal next chapter; all automatic "next unread"/"next chapter" paths skip `nightStage` entries and night chapters (`StorySimulator`, `ReadingOrderView.nextUnreadAfterLast`, `Navigation.findNextUnread`/`nextInOrder`).
- Covers: `cover-choices.json` pins each night chapter to its most frequent non-generic `:background[...]` image; `test/build-covers.ts` now counts backgrounds and uses the most frequent by default; regenerated `chapter-cover-candidates.json` (238 chapters) and `chapter-images.json` (238 covers).
- Night-stage covers now carry the in-story night filter (`background-color: #00f8` + `mix-blend-mode: multiply` on the cover image) on `StoryCard` (reading order + Main Story cards) and on the `CoverAudit` preview.
- Duplicated Kar98k in The Battlefield without Her III: the mirrored script itself has `:sprites[98k/0/|98k/0/|STG44Mod/0/通讯框]` (EN + CN both). `StoryTeller.updateLine` now dedupes repeated sprite tokens so the native keyed sprite renders once.
- Checks: eslint clean on every file touched by this pass (full-repo lint later only picked up concurrent in-progress edits in StoryScene/audio-files/story-credits tests); relevant vitest 59/59 (audio-files, reading-order, storyline-maps, chart-layout); full vitest excluding scratch 5002 passed with unrelated failures in mobile-layout string assertion and pre-existing test/_debug_chunk.test.ts; `pnpm build-only` succeeds; `pnpm type-check` errors only in pre-existing/concurrent test files (`test/_debug_chunk.test.ts`, `test/audio-files.test.ts`, `test/story-credits.test.ts`), no src errors.

## 2026-12-25 (white-in timing everywhere + BlackPoint reveal continuity)

- **White overlay (`白屏1`/WhiteMask1) native phase**: `AVGController.DecodeLine` writes `白屏1` with typeId=1 -> `BackgroundInfo.listEffect1`, dispatched from `AnimatorEventDialogueBoxDisappear` after the outgoing dialogue box finishes collapsing. `白屏2/3/4`, `闪屏`, `白屏闪光` are typeId=2 -> `listEffect2` invoked from `PlayOneLine` at line start. Root cause in Quiet Presence (`-33-1-1first.txt`, raw line 30 "M4 stumbles forward"): StoryTeller applied `visual:white-in` immediately in `applyCgEffectTag`, so an opaque white mask covered that line and stayed until the next line's `white-out`.
- `src/story/globalVisualEffects.ts`: added `visualEffectPhase(kind)` returning `'dialogueBoxDisappear'` for `white-in`, `'lineStart'` for all other visual kinds (covers all 320 mapped EN white-in cues and relocated CN cues via the same `visual:` directive).
- `src/components/viewer/StoryTeller.vue`: `visual:white-in` is queued in `pendingBoxGoneVisuals`; `flushBoxGoneClips()` (box-gone event) applies it and records `pendingBoxGoneVisualGateDeadline = now + visualCommandWallMs(...)`. `nextLine()` awaits the remaining wall-clock duration (native Effect1FinishHandle/CanPlayNextNode gate) before `story.next()`, so the background swap happens under the fully white mask and the next line's line-start `white-out` fades it out. `requestNextLine()` always collapses the box when a box-gone visual is pending (no same-speaker keep-open). Resets/select/end clear the queue and deadline. `reduceMotion`/speed-0 skip the gate (wallMs 0). Clicking during the gate hits the existing `fxGateResolve` skip path.
- **BlackPoint dotted wipe flash**: `StoryScene.vue` `startNextFxClip()` and the fresh-clips branch of the fxClips watcher called `resetFxVisuals()` before the incoming clip's first rAF sample, clearing BlackPoint1's final opaque cover and exposing the new background for a frame before BlackPoint2's cover/first frame. Removed those resets; previous painted frame now holds until the incoming clip's first sample overwrites all overlay state. `resetFxVisuals()` remains on empty clips, skipPresentationAnimation, reduced-motion stop, and the speed<=0 branch.
- Tests added: `test/white-mask-timing.test.ts` (phase mapping, Quiet Presence injected lines, all EN + CN cues routed, StoryTeller wiring/gate ordering) and `test/black-point-transition.test.ts` (BlackPoint1 end / BlackPoint2 start both 100% cover at x=-1920, no reset between clips). `pnpm exec vitest run test/white-mask-timing.test.ts test/black-point-transition.test.ts` -> 10/10 pass; related suites global-visual-effects/cgdelay-gate/reader-behavior-regressions/black-point-art pass. Full suite: 62/65 files pass (5002/5004 tests); failures are pre-existing unrelated `chart-layout.test.ts` (295 vs 285 chapters), `mobile-layout.test.ts` (old readerDialogVmin import expectation), and `test/_debug_chunk.test.ts` (committed debug test with type errors). `pnpm build-only` exit 0. Changed files lint clean; `pnpm type-check` only pre-existing `_debug_chunk.test.ts` errors. No commit/push.

## 2026-12-25 (Audio Files chapter + in-chapter credits + optional audio tier)

- **Audio Files collapse bug fixed**: `Audio File #016` had swallowed #017/#018
  because the generator's under-10-paragraph short-scene collapse ran over the
  new chapter. `normalizeAudioFilesChapter()` in
  `test/build-storyline-maps.ts` now rebuilds `EP. 8.5 Audio Files` as one
  standalone story per `-85-audio-NNN.txt` (18 nodes: 001–014, 016–019; #015
  has no source anywhere and is not stubbed) and re-homes it right after
  Deep Dive; the collapse pass exempts only this chapter. Map chain is now
  016 → 017 → 018 → 019 with 17 edges (no jump to 019).
- **Reading bar fixed for Audio Files**: `pnpm build-line-counts` regenerated
  `src/data/story-line-counts.json`, adding the 18 `-85-audio-*` EN weights
  (CN falls back to EN via storyLineCount). Before this, weighted progress
  had totalLines 0 for every clip so the card bar stayed 0%.
- **Optional tier / display**: `readingEntryIsAudioFiles()` added in
  `src/story/display.ts`; the reading-order entry stays `nightStage: true` so
  it keeps the blue branch card/connector and optional tier, but displays as
  kicker `Chapter 8.5` / title `Audio Files` (card banner `CH.8.5 Audio Files`)
  instead of `NIGHT`/`Minor Event`. `StorySimulator` optional suggestion and
  `StoryTeller` end-card now say Optional audio files / Audio Files. Main
  next-chapter/next-unread chains skip it exactly like night stages.
- **Default cover**: `cover-choices.json` / `cover-crops.json` use
  `/images/background/metro.png`, the most frequent non-generic Deep Dive
  background (13 uses).
- **In-chapter credits (not homescreen)**: AVG `<名单>` credits are an
  in-engine sequence, not video. Recovered `Language_AVG_US` blocks for
  mission 10087 (Singularity Endgame `-18-6-2first.txt`, line 58) and 10741
  (Mirror Stage Chaos' Abyss III `-44-b4-4-2.txt`, line 372) into
  `src/data/story-credits.json`; added `src/story/storyCredits.ts`
  (EN/CN injection, markup parser, timeline keys), `StoryCreditsLayer.vue`
  (scrolling credits, Skip/Continue, reduced-motion static) and StoryTeller
  blocking/credits gating; StorySimulator adds a clickable Credits timeline
  node after the containing story part. Removed the Singularity credits entry
  from `event-media.json` (no homescreen PV button).
- **Earlier requests retained**: Singularity moved to end of Sangvis Ferri
  arc; No Goodbyes removed from Mirror Stage catalog/map; PV/ED play-once via
  `playedMedia` in progress.ts; gameplay-only stages as before.
- **Tests**: added `test/audio-files.test.ts` and `test/story-credits.test.ts`;
  updated brittle exact-string wiring assertions in cgdelay/controller tests
  and the stale mobile-layout import assertion; removed committed debug file
  `test/_debug_chunk.test.ts`. Generator runs hash-identical and
  src/public catalogs byte-identical. Dev server for user testing:
  `http://localhost:5173/index.html` (background job).

## 2026-12-25 (credits follow-up: shared PV engine, native typography, song, Post-credits)

- Credits now run through the shared `StoryVideoRuntime`/`StoryVideoLayer`
  overlay instead of a separate overlay. `storyVideoRuntime.ts` gained
  `StoryCreditsMedia` (`credits` field), `startCredits(sequence)`,
  `isStoryCreditsMedia()`, and `blocksNextLine`/`media`/`isIdle`/`finish`
  handling for credits. `StoryVideoLayer.vue` renders `StoryCreditsLayer`
  inside `.pv-overlay` and uses the same `timeline-toggle video-skip` Skip
  button (label/aria "Skip credits"); clicking the credits overlay skips.
  StoryTeller removed its separate `activeCredits`/`waitForCredits`/custom
  overlay and simply calls `videoRuntime.startCredits(sequence)` from the
  `credits:<id>` directive (or timeline `playCredits`). The existing
  `videoRuntime.blocksNextLine` wait now gates the next line until credits end
  or are skipped; Space/Enter/auto also dismisses credits through the shared
  `requestNextLine` path.
- Typography: `StoryCreditsLayer.vue` is now content-only with native
  `AVGCreditsController` styling: black stage, centered serif
  (`Times New Roman, Times, Georgia, serif`), base `45` unit scale
  (`clamp(16px, 3.516vw, 120px)`), `line-height: 1.25`, preserved leading
  spaces (`white-space: pre`), and styled spans for `<color>`, `<size>`, `<b>`
  plus `//n` blank lines. Both recovered blocks were checked: only color/size/b
  markup, no images/videos; lyrics/colors render via spans.
- Song: verified the BGM is already active before the credits cue and is not
  touched by the credits overlay: Singularity `GF_Song.m4a` at line 56 before
  cue at line 58; Mirror Stage `GF_21winter_song.m4a` earlier and continues
  through cue at line 372 until `BGM_Empty.m4a` at line 376 (post-credits
  Griffin Base epilogue). Added regression test for both cue/song positions.
- Post-credits naming: Singularity's Endgame node holds credits at the end of
  `-18-6-2first.txt`; the following canonical map node
  (`battleavg/-18-day3-6b/c`) was also named `Endgame`. Added idempotent
  `applyCreditsPostStoryNames()` in `test/build-storyline-maps.ts` to rename
  that following node `Post-credits`; regenerated catalogs/maps. Singularity
  now has one `Endgame` and one `Post-credits`.
- Tests: extended `test/story-credits.test.ts` (9 tests) covering runtime
  credits start/block/finish, song positions, shared overlay/Skip wiring,
  centered serif CSS, and Post-credits catalog naming. Targeted run:
  story-credits + pv-runtime + event-media-overlap + audio-files = 36 passed;
  `pnpm type-check` exit 0.

## 2026-12-25 (credits timeline style/colour, BGM, restricted dismissal, skip advances)

- Added `bgm` to each `story-credits.json` sequence (`10087` =
  `/audio/bgm/GF_Song.m4a`, `10741` = `/audio/bgm/GF_21winter_song.m4a`),
  surfaced as `CreditsSequence.bgm`. `StoryTeller.ensureCreditsMusic()`
  leaves the already-playing script BGM uninterrupted in normal reading and
  starts the proper song when the Credits timeline node is opened directly
  (fix for silent credits when clicked as a node).
- Credits can no longer be skipped by clicking the credits stage: removed the
  `else if (credits.value) finish('skip')` branch from
  `StoryVideoLayer.onOverlayClick`; `.credits-stage` uses `cursor: default`;
  `StoryTeller.requestNextLine` now returns immediately while
  `videoRuntime.credits` is active (no skip via canvas click/Space/Enter/auto).
  The shared `.timeline-toggle.video-skip` Skip button remains the only
  dismissal besides the roll ending naturally.
- Skipping/ending credits advances reading: `StoryTeller.nextLine` captures
  `waitedCredits`, and after the wait consumes the credits-bearing chunk
  (`l = story.next(); continue`) instead of redrawing it. Singularity's
  Endgame chunk was the duplicated "To Be Continued" line; consuming it lets
  the node end and the normal same-chapter suggestion roll straight into
  `Post-credits`. Mirror Stage proceeds to the post-credits epilogue directly.
  Timeline Credits node clicks pass the next story node key to
  `playCredits(missionId, nextKey)`; `onStoryVideoFinish` (`@finish` on
  StoryVideoLayer) navigates there when the roll ends/skips. `pendingCreditsNextKey`
  is cleared on story change.
- Timeline Credits node keeps the ED-style media node base
  (`status: 'media'`) and **the same colour as ED** (coral `#ff8a65` dot /
  `#ffab91` label). PV nodes get their own non-gold blue colour
  (`.timeline-node.media.pv`: dot `#64b5f6`, label `#90caf9`) instead of the
  generic media gold `#fdb300`.
- Tests: `test/story-credits.test.ts` now 11 tests (added click-must-not-skip,
  BGM ensure, timeline skip-next, own node colour, `bgm` data). Targeted:
  story-credits + pv-runtime + event-media-overlap = 33 passed;
  `pnpm type-check` exit 0.

## 2026-12-25 (concurrent playlist overrides + Post-credits re-assert)

- A concurrent playlist-curation update added `PLAYLIST_STORY_OVERRIDES` /
  `PLAYLIST_NODE_RENAMES`, which re-titled `battleavg/-18-day3-6b.txt` to
  `Second Moon` during `buildChapter` (after `applyCreditsPostStoryNames`).
  The generator now also overrides `PLAYLIST_NODE_RENAMES` for that node to
  `Post-credits` after the playlist rename loop, so the generated catalogs
  (hash-identical src/public) contain one `Endgame` and the following
  `Post-credits` node, as requested.
- Own-files lint clean; `pnpm type-check` exit 0 after concurrent test fixes;
  `test/story-credits.test.ts` (12) + audio-files (5) + reading-order (18) =
  35 passed. Dev server still responds HTTP 200 at localhost:5173/index.html.

## 2026-12-25 (timeline node colours corrected per user)

- User clarified: PV should have its own colour (not gold), while credits
  should use the same colour as ED. Updated `StoryTeller.vue` timeline CSS:
  `.timeline-node.media.pv` dot `#64b5f6` / label `#90caf9` (replacing the
  generic gold for PV nodes); `.timeline-node.media.credits` now matches ED
  `.media.song` exactly with dot `#ff8a65` / label `#ffab91` (removed the
  previous violet `#b388ff`/`#d1b3ff`). `test/story-credits.test.ts` colour
  assertions and the audit/progress notes updated accordingly.

## 2026-12-25 (main-page stage counter uses visible nodes)

- **Root cause/fix**: Main-page `StoryCard` counters came from `statsFor(entry.keys)`/`statsFor(navigation.chapterKeys(chapter))`, which counted every `.txt` part (e.g. EP. 1 Awakening 0/23) even though the stage map and reader timeline show one node per catalog story (11 nodes). Added `chapterNodes(chapter)` in `src/story/navigation.ts` (one node per `chapter.stories` entry carrying all part files) and `nodeStatsFor(nodes)` in `src/story/progress.ts` (node counts as read only when every part is read, matching the reader timeline). `ReadingOrderView.vue` reading-order and library chapter cards now use `nodeStats(...)` for `read-count`/`total`; weighted-line percentage remains unchanged.
- **Tests**: new `test/main-page-node-counter.test.ts` covers real-catalog node vs file counts, stage-chart node parity, partial/completed multi-file node progress, and the card wiring. `pnpm exec vitest run test --exclude .scratch/**` -> 67 files / 5018 tests passed; `pnpm exec eslint` on changed files clean; `pnpm type-check` clean; `pnpm build-only` succeeded. No commit/push.

## 2026-12-25 (animation-control audit + per-effect registry module)

- Added pure `src/story/animationControls.ts` (not wired into the reader yet): registry of 10 individually controllable effects (textbox, typewriter, portraits, comm, cg-fx, camera-shake, masks, ambient-particles, video, credits) with legacy coarse-flag fallback (animateTextbox/animatePortraits/ambientEffects), master reduceMotion/animationSpeed<=0 override, per-effect `{enabled?, speed?}` overrides (speed 25-300, null inherits master), `normalizeAnimationEffects` (sparse, safe for old backups), `effectiveEffectDurationMs`, and `animationCssVariables` (drop-in parity with `applyAppearance` motion vars). Video is never speed-scaled (off or real-time).
- Added `test/animation-controls.test.ts` (22 tests). `vitest run test/animation-controls.test.ts test/settings.test.ts test/reduced-motion-fx.test.ts` passes; eslint clean; `pnpm type-check` exit 0 (no errors in new files). No changes to StoryTeller/StoryScene/settings or other agents' files.
- Audit highlights for wiring: Space is only `document keypress` + BODY focus (StoryScene.vue handleKeyPress/next); no hold state/keyup, hold works only via OS key repeat; gamepad advance is edge-only (gamepad.ts repeat only DIRECTIONAL). `skipPresentationAnimation` (StoryScene.vue:957) covers prologue fx clips/eye-open/controller shake only: advance cannot skip bg_move, PicDelay holds, PicShake/GradientShow/Hide, CG scratch/spark/pan (pan 6s native -> up to 24s at 25%), comm scan/glitch, global white/black masks or node veil (requestNextLine early-returns while nodeTransitionActive). Credits roll ignores animationSpeed>0 in durationSeconds (StoryCreditsLayer.vue:18-21); GlobalVisualEffectOverlay/visualCommandWallMs treat animationSpeed<=0 as 1% speed not off (unreachable via normalized settings min 25); CommBoxArt speed 0 still animates at 5% and gates scan/glitch only on reduceMotion (or OS media query), not animatePortraits/ambientEffects; typewriter ignores reduceMotion/animationSpeed. Levers that already work: box-clips (RunFast/BlackPoint1/BlackPoint2/eye-open/white-in gates) skip via `fxGateResolve`/`cgDelayGate`; ControllerShake skip; node veil remains unskippable by input.

## 2026-12-25 (chapter-start PVs play once; manual PV replay returns home)

- **Root causes**: `ReadingOrderView.openKeys()` started a chapter-start PV whenever the chapter was untouched/reset and ignored `isMediaPlayed()`, so a watched PV replayed on every home card click. `EventMediaView` always followed `props.next` after a PV ended/skipped, including when opened from a dedicated PV button, which sent the reader into the first story node.
- **Once-only autoplay**: `ReadingOrderView.openKeys()` and `nextUnreadAfterLast` now pick the first *unplayed* start PV (`eventStartLinks(...).find((link) => !isMediaPlayed(link.key))`); when all start PVs are played, opening the card goes straight to `navigation.storyStartKey(keys[0])` (first stage node). `StorySimulator.readingEntryStartKey()` and `currentMediaNavigation` use the same per-PV filter so next-chapter suggestions and multi-PV events (Mirror Stage PV1/PV2) skip only played PVs. `markMediaPlayed()` now persists immediately (revision + write, no 500 ms debounce) and `importProgress()` restores `playedMedia` from backups.
- **Manual replay**: ReadingOrderView emits a dedicated `open-media` event (homescreen StoryCard PV/ED buttons + finale buttons); `StorySimulator.openMediaFromMenu()` and `timelineSelect()` set `mediaAutoContinue=false` for PVs (EDs keep continuing), passed as `:auto-continue` to `EventMediaView`. When false, ending/skipping still marks the PV played but emits `home` instead of navigating into the chapter. Auto chapter-start PVs keep `autoContinue=true` and proceed to the first stage node. Playing a PV manually before reading also marks it played, so the subsequent chapter card opens directly at the first stage node.
- **Tests**: new `test/event-media-once.test.ts` (6 tests: progress mark/export/import round-trip, openKeys first-unplayed/first-stage wiring, next-chapter skip, manual open-media/home wiring, timeline replay, multi-PV skip). Also `pnpm type-check` exit 0; `pnpm build-only` succeeded. Feature/test files lint clean. Full suite currently has unrelated concurrent in-progress failures (pv-cues grew 34→44 cues, credits sequences 2→5, StorySimulator compileMarkdown call changed by another task); `test/event-media-once`, `progress`, `event-media`, `reader-behavior-regressions` all pass (55 assertions across 12 files incl. scratch copies). No commit/push.

## 2026-12-25 (round 61: YouTube subtitles and overlay chrome actually hidden — caption retry SUPERSEDED by round 62)

- **Root cause found by live probe** (CDP into the real youtube-nocookie iframe, fresh Edge profile): the embed ignores `cc_load_policy=0` and renders caption segments ("It's telling a story", "Together with pride") during playback. YouTube also lays out title "Shattered Connexion PV", channel "Girls-Frontline MICA-TEAM", Rewind 10 s, Pause video, Fast forward 10 s, Copy link, More videos and Watch on YouTube in fixed CSS pixels for the first ~4 s; API calls `hideControls`, `hideVideoInfo`, `setOverlayVisibility`, `setBlackout` had no effect on that chrome.
- **Captions fix** (`src/components/viewer/StoryVideoLayer.vue`): post the IFrame API command `unloadModule('captions')` via `postPlayerCommand`. ~~Commands sent before the caption module initialises are dropped, so retry on `onReady`/`initialDelivery`/`infoDelivery` messages and settle once `info.currentTime >= 1.5` (capped at 60 attempts; reset per iframe load/key).~~ **The retry flood caused playback resets and was removed in round 62 (now one command after playback reaches 1 s).** `syncVolume` now shares `postPlayerCommand`.
- **Chrome fix** (`src/components/viewer/StoryVideoLayer.vue`): wrap the iframe in `.event-media-stage` (16:9, `overflow: hidden`) and mount the iframe at `--event-player-scale: 128` times the stage size, then `transform: scale(calc(1 / var(--event-player-scale)))` with top-left origin and `pointer-events: none`. YouTube's chrome is fixed-pixel so it collapses to sub-pixel size (pause button 56/128 = 0.44 px); the percentage-sized video still fills the stage exactly. Overscan 1.0 keeps the full video frame uncropped. Scale 200 rendered black in headless software Edge; 128 rendered reliably.
- **Verified live on the running reader route** (`http://localhost:5173/index.html#/story/event-media%3AEP.%2011.75%20Shattered%20Connexion%3Apv%3A0`): 0 caption samples and 0 visible control samples over 20 s; internal video rect 163840x92160 projects to exactly 1280x720; screenshot non-black/normal picture; YouTube quality ramped 640x360 -> 1920x1080 (unscaled comparison only reached 1280x720 in the same window). Probe scripts/evidence in `.scratch/youtube-overlay/` (not committed).
- **Comment corrected** in `src/story/eventMedia.ts`: parameters documented as partial; captions + chrome driven by StoryVideoLayer. URL unchanged (still `cc_load_policy=0` etc.).
- **Regression test** `test/youtube-embed-presentation.test.ts` (3 tests) added; `test/event-media.test.ts` 9 tests pass. `pnpm type-check` exit 0; eslint clean on changed files; `pnpm build-viewer` and `pnpm build-only` succeeded; rebuilt `public/viewer.html` and restored identical `dist/viewer.html` copy. Full suite at last run: 5058/5065 passed; remaining failures in `test/story-credits.test.ts` (Post-credits label) and `test/storyline-maps.test.ts` (6 generator-title checks) are concurrent unrelated data changes, plus stale `.scratch/gfl-reader-pages` mirror expecting old pv file count.

No commit/push.

## 2026-12-25 (round 62: remove caption-unload command flood / playback resetter)

- **Reported symptom**: starting a PV played briefly then reset twice while the UI stayed hidden.
- **Root cause found by instrumenting the actual app route**: the round-61 caption retry posted `unloadModule ['captions']` on every `onReady`/`initialDelivery`/`infoDelivery` message until `currentTime >= 1.5`. Logged in the real app: 16 unload commands in the first 2.5 s (8 clustered at ~455-456 ms, more at 469, 557, 596, 697, 719, 855, 1125, 1401, 1652, 1939, 2197 ms). Repeated `unloadModule` is the resetter; the chrome scaling itself was not involved.
- **Fix** (`src/components/viewer/StoryVideoLayer.vue`): removed `captionUnloadAttempts`/`MAX_CAPTION_UNLOAD_ATTEMPTS` retry logic. `captionsDisabled` guard + `disableCaptions()` now posts `unloadModule('captions')` **exactly once**, when an `infoDelivery` payload reports `info.currentTime >= CAPTION_UNLOAD_AT_SECONDS` (1 s). `resetEmbeddedPlayerState()` clears the flag only on a new iframe load/key. Comment in `eventMedia.ts` and regression test updated to the one-shot contract.
- **Verified in the instrumented real app** (`one-shot2` probe, 16 s): iframe command log = 6 total (1 listening, 2 setVolume+2 unMute, **1 unloadModule at relative 1798 ms**); video events after initial load = none (no pause/emptied/seeking/seeked/ended); 170 samples, **0 currentTime drops**, **0 caption samples**; video progressed to 15.24 s and ramped 640x360 -> 1920x1080.
- **Checks**: `vitest run test/youtube-embed-presentation.test.ts test/event-media.test.ts` -> 21 passed; eslint changed files clean. `pnpm type-check` currently has one unrelated error in concurrently edited `test/reading-order.test.ts(373,74)` (`afterMain` possibly undefined); no errors in changed files. `pnpm build-viewer` failed only because its parallel type-check saw that same test error, so ran `pnpm build-only:viewer` (Vite viewer bundler) successfully and copied the output to `public/viewer.html` + `dist/viewer.html`; `pnpm build-only` succeeded; built bundle inspected to contain the guarded single `unloadModule` call.

No commit/push.


## 2026-12-25 (playlist node names, restored scripts, branch trees)

- Added test/storyline-playlist-curation.ts, curated from the 66 *-nodes.txt descriptions and cross-checked against interpreter part names, Elmo Library, and IOP Wiki Story. The generator applies playlist names last, explicit real-node trees for branches/reorders, and exempts all 64 mapped chapter ids from the <10-paragraph collapse. Catalog remains 296 chapters.
- Restored split nodes: Fixed Point Pursuit II (-51-ext-1-1, 9 paragraphs) and Simulation I-IV from -51-slg-mission-1..4 (Simulation III -51-slg-mission-3, 8 paragraphs); VA-11 eight standalone Bar Story interludes between renamed chapters (8 -> 16); My Devil Frozen = -46-2-ws-1 + -46-2-ws-2, The One Who Knocks = -46-9-7/8 split from Girl in the Back Alley, Missing Heroine, etc.
- Renamed MTL/route-coded titles: Singularity official names (Stroke Dead-Center, Compression Initiates, Re-Ignition, Minor Pieces Draw; credits node stays Post-credits per concurrent request); Gunslinger shifted titles; Bounty Feast squad parts + main titles; Slow Shock/Longitudinal prefixes stripped; Lorenz side prefixes; Roche/Virtual ASCII numerals; Mirror Clothos/Way/Schroedinger; Doppelgänger.
- Trees: real-node branches for Eclipses & Saros, My Devil (Debt and Oath -> four side stories -> The Journey Home), Longitudinal Strain real-track forks/joins, Lorenz nine side leaves. Explicit video/interpreter linear orders for Angular Gyrus, Cartesian Theatre, Convolutional Kernel, Isolation Forest, Zero Charge, Summer Garden, Quantum Fluctuation, Dual Randomness, Bounty, Dream Theater; catalog order aligned, and event-media-overlap cue order updated for Convolutional Kernel. Label-only hubs not invented (see docs/storyline-map-audit.md).
- Checks: pnpm build-storyline-maps twice -> exit 0 both, storyline-maps.json + both catalogs hash-identical and byte-identical, 0 storiesRemoved/0 filesDeleted. Targeted vitest: storyline-maps/branch-timeline/chart-layout/reading-order 68 passed; playlist-curation 6 passed; event-media-overlap 8 passed. pnpm build-only exit 0. Targeted eslint on changed files exit 0. Full vitest 5081 passed / 3 failed in concurrently edited test/reading-order.test.ts (unrelated MOD/night-stage expectations); type-check and lint:check report only concurrent WIP outside playlist files.

No commit/push.

## 2026-12-25 (goal round 1: native common FX restoration, global masks, credits, Credits2 endings, comm parity)

- **Common-effect routing audit** (global-cues-audit subagent + lead tests): 89 codes / 343 mapped occurrences partition with no unhandled code: native overlay 49 codes/205 occurrences, static item+Jet images 9 codes/11, procedural weather 5/56, procedural proxies 4/26, video 17/34, destroy-only 5/11.
- **Restored missing native effects**: `202406_Hudie` native additive emitter (AVG_HUDIE 49x635 atlas, burst2 capped max1, renderScale .15, anchor y .4496, 10-row random UV; -69-a-24.txt, removed by destroy pair); `CJX_avg_hb` 246x251 texture alpha-blended over hierarchy-scaled 945x525 quad (2*_TintColor transfer; -48-2-4/-48-2-15; CJ_hbdh 0.4167s loop has no decoded scalar/transform curves so static mesh, vertex/UV motion unknown); `202412_LIVE` now draws original 1024x1024 202407_tv.png in native 2048x2880 preserveAspect ExImage layout instead of synthetic LIVE canvas ticker. Migrated 20 NPC_TV news plates + 202410_FrontSight to the same native static layout (fixes non-16:9 cover drift). Static item showcases (10 occ) still lack native scale tweens/embedded hb/Medal particles; 202412_Jet_a still static single sprite.
- **Live checks** (`.scratch/round1-audit/check-live*.mjs`, `live-mask.mjs`, `live-video.mjs`): Hudie canvas paints 3350 sampled pixels inside expected cell bbox x528-738/y304-434 at 1280x720; hb DOM image natural 246x251 fit fill box [345,196,591,328] (=945x525 stage at .625); LIVE original sprite boxes [0,-540,1280,1800], [-100,-675,1600,2250], [-171,-576,1365,1920] at 1280x720/1400x900/1024x768; reduced-motion clears.
- **Global clips**: `BlackMask1` (黑屏1) no longer filtered in applyAvgAnimTag; 10,218 mapped cues run at native dialogueBoxDisappear with 1.0s fade and listEffect1 finish gate. Live `-17-17-2first.txt` `...Bang!`: opacity .0208@387ms -> .2572@629 -> .6027@973 -> 1.0000@1394ms; next line text commits only at opaque frame, then BlackMask2 fades 1->0 over ~1s. Fixed pre-existing `pendingFxGateMs = 0` wipe right after `story.next(option)` that discarded gates armed by box-gone clips. `pendingBoxGoneClips` now carries delaySeconds and queueFxClip adds delayMs to RunFast/BlackMask1/BlackPoint1/BlackPoint2 gates; 3 delayed BlackPoint1 cues (-19-2-2first:568 d4; -19-3-1:58/80 d3) fixed.
- **Specialized stories**: cgEffects injects 12 previously missing BlackMask2 cues in 8-1-2e.txt (compiled 34,42,66,80,92,98,104,108,116,120,124,142) and final 0-4-1.txt line102; tests compare against getGlobalAvgCues.
- **Native text credits**: added 3 missing `<名单>` sequences from Language_AVG_US: 10252 Isomer (-31-3c62-1.txt:60, GF_EV6_ED), 10473 Polarized Light (-36-5-6end.txt:56 + cnLine58, m_20winter_end1), 10579 Dual Randomness (-41-6-2.txt:540, GF_EV9_ED). Now all 5 raw occurrences covered. storyCredits cue supports optional cnLine and injectStoryCreditsTags(markdown,key,language); StorySimulator passes usedLanguage. Updated brittle cgdelay/controller compileMarkdown source assertions.
- **PV audit + integration**: `<名单2>` Credits2 found/covered: 10 cues in 9 stories, 7 new transcoded H.264/AAC MP4s in public/pv (187,231,141 bytes, exact native frame counts 291/320/325/361/5300/5781/509). pv-cues counts: 44 cues/36 stories/24 videos (21 cutscene/7 transition/16 overlay, credits2 10). Five legacy *_Credit cues recorded unresolved (no exact USM, never injected); -99-1-1 excluded test leftover. StoryVideoLayer unmutes native videos only when definition.embeddedAudio is present (ink transitions, Credits2 EDs/Video2/3); silent movies keep prefab AudioTriggers. StoryTeller tracks storyVideoEndBackground(request.video) on native-start and applies 9->black / 183->fullwhite on every close path (closeStoryVideo + overlay finish; cleared on reset). Live: -44-a2-1 ink2 plays unmuted over fullwhite then Space-skip restores black; -74-s-1/-s-3 play Video2/Video1 and close to dialogue.
- **SFX ledger**: 8 same-line dropped BGM tags now injected as `sfx_drop:bgm:<encoded>` and applied after primary :audio[] update (pendingDroppedBgmPaths flushed in tags.audio branch, updateAudio so later native BGM wins). 8-1-2e raw5 SE2 m4a1_013a attached to text chunk compiled line30 in PROLOGUE_SECONDARY_SE_CUES.
- **Comm parity** (comm-parity subagent): isCommDimmedPortrait/isCommFocusSpeakerId dims every non-active stage portrait under comm box incl framed comm portrait while live stage speaks; lone remote fallback only when speaker unresolved. Removed invented COMM_GLITCH_PRESENTATION_SCALE .8 and step native PlayEffect one .032s frame per drawn rAF frame. Type24 vibrate/reminiscence material tint unimplemented (no type24 producer in corpus; no native proof of non-null tint material). Live traces: Kalina dims brightness(.4) on Thompson comm line; M1928A1 card dims .4 while Kalina brightens after 233ms; matches reference CSV ordering.
- **Animation controls**: controls-audit added pure src/story/animationControls.ts registry/resolver (10 ids, legacy fallback, master off, per-effect enable/speed 25-300, video real-time) + test/animation-controls.test.ts 22 tests. NOT wired into settings/UI/renderers; audit found no real hold-to-skip (only OS key repeat), Space skip gaps for bg_move/PicDelay/PicShake/Gradient/CG pan/comm/global masks/node veil, typewriter ignores reduceMotion/animationSpeed, credits ignores speed.
- **Remaining gaps recorded** in docs/avg-parity.md Goal round 1 section and .scratch/round1-audit/global-cues-audit.md: CN effect alignment incompleteness, 32 EN eye-open +15 white/flicker alignment failures, effect-segment Shake/Delay/GradientShow, non-prologue Scratch/pan/打海猫2, native hide_dialogue/ShootPanel/CloseOldEffect/BIN_SlowIn/tips/InputBox, item showcase tweens, Jet animator, particle/shader pixel identity, full native-frame certification.
- **Verification**: targeted regression batch 26 files / 266 tests passed (`targeted exit=0`); final full tracked suite **71 files / 5089 tests passed, exit 0** (`test --exclude ".scratch/**"`, log .scratch/round1-final-vitest2.log); `pnpm type-check` exit 0; `pnpm build-only` exit 0 (35.68s); eslint on all round-changed files exit 0.
- No commit/push.

## 2026-12-25 (reading order arcs + GFL2 bonus tier)

- Reorganized src/story/readingOrder.ts into five arcs (Sangvis Ferri, KCCO, Berlin, Avernus, Frankfurt) plus Pre-GFL2 Bonus Content. Restored every standalone MOD card, the original night stages (Night 3 Anonymous Rescue after Chapter 3, One-Week Teammates after Chapter 4, The Battlefield without Her after Chapter 10), Deep Dive Audio Files after Deep Dive, and Maze Guess / Lost in Thoughts in Avernus. Fixed exact-name-first chapter matching so G36 MOD resolves to G36 instead of G3.
- ReadingOrderView renders the bonus saga after the GFL2 "story continues" footer. Removed the earlier card subtitles/Mods annotation lines; MOD stories are standalone cards again.
- Optional semantics:
eadingEntryIsOptional() covers
ightStage and onus; mandatoryReadingKeys() feeds the header reading percent and excludes every optional entry. Navigation/next suggestions skip bonus content too. isFinalPart (GFL2 prompt in reader) still keys off the final main-arc chapter, not bonus content.
- GFL2 bonus material: returning GFL2 character MOD stories not already in the arcs (DP-12, KSVK, G36, AS Val, IDW, Lee-Enfield, Mosin-Nagant, MP5, Nagant Revolver, PPSh-41, SPAS-12, Stechkin, Suomi, SV-98, Tokarev, Type 56-1, Type 97 Shotgun, Welrod MkII) and unlisted night stages whose casts include GFL2 returners (Night 1 Petite Courier, Night 5 Peculiar Vendor, Night 8 Eagle and the Jackdaw, Night 9 The Way Back is Paved with Light). Already-listed arc MODs and night stages are not duplicated. Basis: IOP GFL2 Doll Index / List of Characters returning GFL2 playable cast plus featured story returners (M4A1/M16A1 etc.).
- Tests/docs: rewrote 	est/reading-order.test.ts (29 tests incl. real catalog resolution, optional percent keys, bonus membership); updated docs/storyline-map-audit.md. Checks: targeted related tests 128 passed (excluding stale .scratch copies), full pnpm exec vitest run test --exclude .scratch/** 71 files / 5089 tests passed, pnpm type-check exit 0, changed-files eslint exit 0, pnpm build-only exit 0. No commit/push.

## 2026-12-25 (final arc sequence, GFL2 bonus release order, night banner)

- Reordered arcs exactly as requested: Sangvis has Prologue → 0–5 → 5.5 → 6 → Night 4 (One-Week Teammates) → 7 → 7.5 → 7.75 → 8 → 9 → 8.5 (+ optional Audio Files) → 10 → 10.5 → ST AR-15 → M4A1; KCCO starts 10.75 → UMP45 → M4 SOPMOD II → 11 → UMP9 → HK416 → 11.5; Avernus ends at 14; Lost in Thoughts moved before 15.1 in Frankfurt Arc (name restored to simply Frankfurt Arc).
- Pre-GFL2 bonus now contains only GFL2 playable returnees not already in the arcs, interleaved in GFL1 release order: Night 1 & Night 3 (2016-09-22), Night 5 (2017-02-23), Mosin-Nagant/Nagant Revolver MODs (batch 2 Apr 2018), Night 8 (2018-05-24), G36 MOD (batch 4 Nov 2018), MP5 MOD (batch 6 Aug 2019), Night 10 (2019-11-07), Stechkin MOD (batch 7 Dec 2019), KSVK MOD (batch 8 Apr 2020), Type 97 Shotgun MOD (batch 9 Aug 2020), Welrod MkII MOD (batch 11 Feb 2021), PPSh-41 MOD (batch 14 Jan 2022), Suomi MOD (batch 15), DP-12 MOD (batch 17), SPAS-12 MOD (after numbered batches). Removed AS Val, IDW, Lee-Enfield, SV-98, Tokarev, Type 56-1 and Night 9: those are only IOP GFL2 Teased Dolls side-event/profile/chat mentions, not playable GFL2 returnees.
- Optional handling separated from night styling: new optional flag;
eadingEntryIsOptional() checks optional/bonus. Night 4 keeps
ightStage: true (blue card + CH.4 NIGHT kicker/title) but is mandatory: counted in mandatoryReadingKeys(), offered by next-chapter/nav. Audio Files stays optional. Navigation end-card optional night fallback only for unlisted night chapters, avoids offering curated Night 4/bonus entries.
- StoryCard night banner: CH. + large chapter number + small NIGHT label + title. NIGHT has margin-left -0.18em and margin-right 0.18em, pulling it closer to the number while keeping the title's distance from the number unchanged. Added source regression test.
- Checks: reading-order + related tests 53 passed (30 in reading-order), changed-files eslint exit 0. pnpm type-check currently fails only in pre-existing concurrent src/components/viewer/AnimatedText.vue(155,30) (not touched here). No commit/push.


## 2026-12-25 (Singularity branches actually published)
- User reported Singularity branches missing. Root cause: curation had applied titles to Singularity but left its old hand-authored EP_10_5 map in edges.ts, so video fork/join tree was never published.
- Fix: removed EP_10_5/EP_10_5_GROUPS and HAND_EDGES/HAND_GROUPS entries from src/components/simulator/edges.ts, removed Singularity from generator HAND_AUTHORED and test list, added PLAYLIST_TREES['main::EP. 10.5 Singularity'] (46 edges) in test/storyline-playlist-curation.ts. Regenerated: storyline-maps.json now has generated interpreter map with groups [[-16-2-1.txt]].
- Tree: Splinter Point -> Stroke I-IV -> Messenger and Compression Initiates I-III; Compression Initiates III -> Compression Initiates IV -> Messenger and -> Re-Ignition I-IV -> Messenger. Messenger -> Post-credits (video Second Moon slot) -> Splinter Point. Second Splinter Point -> Queen's Gambit I-III (-> QG IV -> Survivor or Castling I-IV -> Survivor) and Promotion I-III (-> Promotion IV -> Survivor or Minor Pieces Draw I-IV -> Survivor). Survivor -> Last Resort I-V -> Endgame -> Goodbye, Dragon Palace -> Hornet's Nest.
- Checks: pnpm build-storyline-maps twice -> exit 0, map + both catalogs hash-identical. Targeted vitest storyline-maps/playlist-curation/branch-timeline/chart-layout/event-media-overlap -> 64 passed. eslint on edges.ts + changed test/generator files -> exit 0. pnpm build-only -> exit 0. pnpm type-check reports only concurrently edited src/components/viewer/AnimatedText.vue(155) unrelated error.
- No commit/push (changes live in working tree of branch main).

## 2026-12-25 (credits hold at thank-you + fade dismissal + music-play gating)

- **Music must play before credits**: `updateAudio` now returns the
  `HTMLAudioElement.play()` promise as `Promise<boolean>` and records
  `lastAudioPlay = { src, promise }`. `ensureCreditsMusic` is async: when the
  script BGM is already the desired song it awaits that play promise instead
  of restarting; otherwise it starts the song via `updateAudio` and awaits
  actual playback, retrying while briefly blocked. `playCredits` stores
  `pendingCreditsStart` and awaits `ensureCreditsMusic` before
  `videoRuntime.startCredits`. `nextLine` awaits `pendingCreditsStart` before
  checking the credits gate, and `requestNextLine` ignores input while it is
  pending, so the credits screen never appears before the song starts.
- **Roll stops on thank-you section (no auto progress)**:
  `StoryCreditsLayer.vue` scrolls via `requestAnimationFrame` to a measured
  stop distance, centring the line matching
  `thank you for playing|your time` (`data-credits-thanks`) in the viewport.
  It emits `hold` there and does not emit finish/close; the song keeps
  playing so the player can listen. Static/reduced-motion view emits `hold`
  immediately. Concurrent `animationControls` credits speed is preserved for
  the rAF duration.
- **Runtime hold state**: `StoryVideoRuntime` gained `creditsAtEnd` and
  `markCreditsAtEnd()` (reset on start/finish). `StoryVideoLayer` maps
  credits `@hold` to `runtime.markCreditsAtEnd()`. Clicking credits while
  rolling does nothing; clicking once held emits `credits-dismiss`. The
  shared Skip button (`onSkipClick`) always emits `credits-dismiss` for
  credits.
- **Fade back to story**: `StoryTeller.dismissCreditsWithFade()` uses the
  existing `node-transition-veil` (`nodeTransitionActive=true`, waits fade
  duration), then `videoRuntime.finish()`. Same-node post-credits lines
  (Mirror Stage epilogue) reveal after fading the veil back out; when
  `nextLine` starts a next-node swap (Singularity Endgame → `Post-credits`),
  `updateStory` keeps the already-opaque veil until the new node paints.
  `coverNodeTransition` skips its clear flash when the veil is already active.
  Timeline credits node clicks capture `pendingCreditsNextKey` and navigate
  under the opaque veil. Template wires
  `@credits-dismiss="dismissCreditsWithFade"`; Space/click at held state and
  Skip button both route through this fade dismissal.
- Tests: `test/story-credits.test.ts` now 14 tests (runtime `creditsAtEnd`,
  hold/thank-you measurement/no auto finish, rolling click/Space gating,
  Skip fade-dismiss, music-play-before-start order assertions).
  `pnpm type-check` exit 0; credits tests pass; dev server HTTP 200 at
  http://localhost:5173/index.html. Lint has unrelated pre-existing/concurrent
  errors in other agents' StoryTeller edits (prefer-destructuring etc.).

## 2026-12-25 (gray lyric block fix + full-song natural scroll)

- Root cause of only the first lyric line being gray: `parseCreditsLines` split
  on `//n` first and parsed each line independently, resetting `<color>` state
  at every line break. Mirror Stage opens `<color=#ACACACFF>` once before the
  whole lyric block and closes it after the last line, so only line 1 received
  the color. Rewrote `parseCreditsLines` to scan the whole raw string and keep
  color/size/bold state across `//n` breaks. Added regression test asserting
  all lyric lines inherit `#ACACACFF`/size 36.
- Removed thank-you centering/stop logic from `StoryCreditsLayer.vue`. Added
  `bgmDurationSeconds` to all five `story-credits.json` sequences from actual
  m4a `mvhd` metadata (Singularity 288s, Isomer 307s, Polarized Light
  518.883s, Dual Randomness 309.855s, Mirror Stage 242.858s), exposed on
  `CreditsSequence`. The rAF roll runs from 0 to
  `stage.clientHeight + roll.offsetHeight` over the full song duration and
  scrolls completely off the top; at natural end it emits `hold` (no auto
  close) so Space/click fades back as before. Static view when master
  animations are disabled; concurrent animationControls removed the separate
  credits toggle, so the layer no longer references a credits effect entry.
- Remaining-time refinement: `StoryVideoRuntime.startCredits(sequence,
  durationSeconds?)` / `StoryCreditsMedia.durationSeconds` carry the roll
  duration; `StoryTeller.creditsRemainingSeconds()` returns
  `backgroundMusic.duration - currentTime` when the credit song is already
  playing (falling back to `bgmDurationSeconds`), so a song that started
  before the credits cue (Mirror Stage) finishes with the roll. StoryVideoLayer
  passes `:duration-seconds` to StoryCreditsLayer, which prefers that value.

## 2026-12-25 (stage selection credits icon/color)

- Stage selection (`StoryNode.vue`) was drawing all media nodes with the old
  unused `map-circ` crescent glyph and credits with the earlier violet
  `#b388ff`/`#d1b3ff` colours. Replaced media icons with Material icons:
  credits → `ArticleFilled` (text lines/credits), PV → `PlayCircleFilled`,
  ED → `MusicNoteFilled`; story nodes keep square/star. `.story-node.media-credits`
  now matches ED coral border `#ff8a65aa` / label `#ffab91`. Lint clean on
  StoryNode.vue; stage-chart-media test covers media kind wiring.
- `test/story-credits.test.ts` now 15 tests; `test/animation-controls.test.ts`
  20 tests; both pass (35 total), `pnpm type-check` exit 0, lint clean on
  StoryCreditsLayer/storyCredits/test.

## 2026-12-26 (credits auto-advance)

- In-chapter scrolling credits (`<??>` roll, StoryCreditsLayer) now auto-advance when the scroll reaches its natural end instead of waiting for user input. Added an `end` emit on natural scroll completion (not in static/reduced-motion mode, which still requires click/Space to dismiss the scrollable list); StoryVideoLayer forwards `@end` to `credits-dismiss`, which runs `dismissCreditsWithFade()` and advances to `pendingCreditsNextKey` / the next line.
- `pnpm type-check` exit 0; `test/story-credits.test.ts` + `test/advance-hold.test.ts` pass (35 total); `pnpm exec eslint` clean on both edited files.
- Pre-existing unrelated lint error in StoryTeller.vue (creditsActive computed formatting) not touched; pre-existing story-script 'Coalition rename' and progress.md entries in the working tree are not mine.

## 2026-12-25 (homescreen resumes unfinished chapters)

- **Root cause**: `ReadingOrderView.openKeys()` always emitted the chapter's first node for card opens, and `StorySimulator.openStoryFromMenu()` forced `allowResume=false`; the sequential checkpoint then cleared the saved cursor from the target onward. Saved mid-chapter progress was therefore unreachable from the homescreen cards and overwritten.
- **Fix**: `readingCheckpoint.ts` now exports `isResumableReadingRecord()` (status `reading`, non-empty `save`, snapshot present and not ended) and `unfinishedReadingTarget()` (latest-updated resumable node in chapter order; if only completed nodes exist, the first unread node; untouched/fully read chapters return `undefined`). `ReadingOrderView.openKeys()` uses it before the fresh/completed start path (first unplayed PV or first stage node). `StorySimulator.openStoryFromMenu()` detects a resumable selected record, preserves progress by bypassing the sequential checkpoint, and enables `autoResume` so `StoryTeller` restores the saved interpreter state/snapshot immediately with no prompt. `StoryList.vue` reading-order menu targets use the same unfinished-chapter selection.
- **Tests**: `test/reading-checkpoint.test.ts` expanded to 10 tests covering latest resumable node, node-boundary continuation, damaged records, untouched/completed chapters and record validation; `test/reader-behavior-regressions.test.ts` homescreen test updated to the new contract. `pnpm exec vitest run test --exclude ".scratch/**"` -> 74 files / 5144 tests passed. Targeted eslint on all changed files clean; `pnpm type-check` exit 0; `pnpm build-only` exit 0 (rerun after a concurrent build finished writing `dist`).
- **Live verification** (existing dev server on localhost:5173, headless Edge CDP; scratch probes `.scratch/reading-resume-probe/probe-resume.mjs` and `probe-multinode.mjs`): fresh Prologue card opened line 1 with no overlay; after advancing to line 4 the persisted record had `status: reading`, saved cursor and snapshot; returning home showed Continue reading / Last read, clicking Prologue reopened the exact line 4 with no prompt and next advance showed the new following line. Finishing Prologue node `startavg/start0.txt`, reading into `startavg/start1.txt`, returning home and clicking Prologue reopened `startavg/start1.txt` at its exact saved mid-node line with no overlay.

## 2026-12-25 (night card click/strip fixes + GFL2 appearance ordering)

- Root causes: .card-cover.night-stage { isolation: isolate } created a stacking context around the footer, trapping the read/download buttons (z-index 3 inside footer z-index 2) below the full-card .card-hit overlay (z-index 1); hit-test returned card-hit on night cards. Fix: move the night-stage class/isolation to .card-inner, scope blue multiply selectors under .card-inner.night-stage, and keep .card-hit sibling below footer z-index. Live headless check: clicking Eagle's .mark-button now toggles
ead.
- CH.8 night missing blue line: its cover crop has 	ransform: scale(1.246), and transformed .card-image spilled above .card-cover over the card top strip. Added position: relative; z-index: 4 to .card-inner::before so the blue strip always paints above cover art. Live pixel check shows Eagle strip blue again.
- Bonus order changed from pure GFL1 release order to GFL2 character first-appearance order (IOP CN release dates): 2023-12 launch (Night 3, Mosin-Nagant MOD, Nagant Revolver MOD, Stechkin MOD, SPAS-12 MOD), 2024-01 G36 MOD, 2024-04 Night 1 + Night 10 (Makiatto/WA2000; tie by GFL1 release 2016 before 2019), 2024-07 KSVK MOD, 2024-08 PPSh-41 MOD, Suomi MOD moved after PPSh-41 by the dependency exception (story uses PPSh41MOD + M1891Mod), 2024-12 MP5 MOD, 2025-01 Night 5 + Type 97 Shotgun MOD (GFL1 2017 before 2020), 2025-09 DP-12 MOD (Stechkin MOD dependency already earlier), 2026-05 Night 8 + Welrod MkII MOD (GFL1 2018 before 2021). MOD sprite scan found dependencies: Suomi->{PPSh-41,Mosin-Nagant}, DP-12->{Stechkin}, Type 97 Shotgun->{Type 64 (not in bonus list)}.
- Tests: reading-order 31 tests + related 54 passed, changed-files eslint exit 0; rebuilt docs audit. No commit/push.
## 2026-12-31 — Disable optional state on EP. 8.5 Audio Files reading order entry

- Removed `optional: true` from the "Audio Files" reading-order entry (`EP. 8.5 Audio Files`, right after `EP. 8.5 Deep Dive`, 8.5) in `src/story/readingOrder.ts`. It remains `nightStage: true` (blue side branch, not in manga bundle), but is now **mandatory**: counted by `mandatoryReadingKeys()`, offered as next chapter (`-85-audio-001.txt` follows `8.5-1.txt`), and excluded from optional lists.
- `test/reading-order.test.ts` updated accordingly: Audio Files removed from optional titles, `readingEntryIsOptional(audio)` asserts `false`, `audio.optional` asserts `undefined`, `-85-audio-001.txt` asserted in mandatory reading keys. `test/audio-files.test.ts` already asserts `audio.optional === undefined`.
- Verified via Windows MCP on `D:\GitHub\gfStory-en`: `test/reading-order.test.ts` 33/33 pass, `test/audio-files.test.ts` 5/5 pass, `test/storyline-maps.test.ts` 29/29 pass. `docs/storyline-map-audit.md` already describes Audio Files as a mandatory blue side entry — no doc change needed.
- Uncommitted companion hunk (Tokarev MOD placement in FRANKFUT arc) left untouched — pre-existing concurrent work, unrelated to this request. No commit/push per working agreement.

## 2026-12-31 — Fixed cross-node fade-to-black transitions lost at node boundaries
- Root cause: `flushBoxGoneClips()` (called during the advance out of a node's final paragraph) queues `BlackMask1`/`BlackPoint1` into `fxClips` and sets `pendingFxGateMs`, but `nextLine()` only checked `pendingFxGateMs` inside its `while (l)` loop. When `story.next()` returned `null` at a node boundary, the while loop was skipped, the gate was never waited, and `resetCgEffects()` on the next story load cleared `pendingFxGateMs` and `fxClips` — so the fade-to-black never played.
- Fix: added a `pendingFxGateMs` check immediately after the `while` loop in `nextLine()` (`src/components/viewer/StoryTeller.vue`), before post-story PV/boss-cutin handling and `ended.value = true`. The gate is now waited before `resetCgEffects` clears it on the next story load, matching native `Effect1FinishHandle` behavior where `CanPlayNextNode` waits for the mask to complete.
- `pnpm type-check` exit 0; targeted tests (box-gone-node-timing, black-point-transition, reader-ui-polish, advance-hold, cgdelay-gate): 5 files / 55 tests pass.
- Dev server running at `http://localhost:5173/` with the fix. No commit/push.


- **Follow-up correction (Fixed Point clock selectivity):** Fixed Point now syncs only lyrics, background change, and the portrait roll to the music (song clock `songTime + 0.55`), while the logo, CGs, opening cards, and thank-you card keep playing the authored credits sequence on the prefab clock (`creditsTime`). Per-node clock selection in `NativeOldEdCreditsLayer.frames`: `Lyrics/*`, `Character/*` gun portraits, and `Background1`/`Background2` use song-time; all other nodes use credits-time. This restores the original working Fixed Point sequence — backgrounds/portraits appear from credits start and line up with the song, lyrics appear as soon as the overlay opens if the song is already past their entry (verified live: song at 51s → lyrics + portraits + backgrounds render immediately; song at 1.8s → lyrics correctly hidden until song 48s). Longitudinal stays on `songTime - 1` for all nodes (HEAD behavior; its visual fade/lighting bugs were fixed separately via shader + flipX). Verified `pnpm type-check`, ESLint, and 59 targeted tests pass; live harness confirmed correct rendering at song-at-50 and song-at-0. No commit/push.

## 2026-12-26 (credits auto-advance — done)
- In-chapter scrolling credits (`<??>` roll) now auto-advance when the roll reaches its natural end instead of waiting for user input. `StoryCreditsLayer.vue` emits `end` on natural scroll completion (not in static/reduced-motion mode); `StoryVideoLayer.vue` forwards `@end` to `credits-dismiss`, which runs `dismissCreditsWithFade()` and advances to `pendingCreditsNextKey` / the next line.
- Verified: `pnpm type-check` exit 0; `test/story-credits.test.ts` + `test/advance-hold.test.ts` pass (35); ESLint clean on both edited files; full vitest suite 168 passed / 1 failed — the single failure (`test/quantum-media-flow.test.ts`, Activity ED2 video cue) is pre-existing and unrelated to credits.
- All changes committed (8cb1fdc) and pushed to origin/main.

### 2026-12-31 — story scripts hosting check
- `public/stories` (EN): 4446 tracked files; `public/stories-cn` (CN): 4596 tracked files. Both match `.gitignore` line 37 (`public/stories`) but remain tracked — tracked files stay tracked; do not un-ignore or remove them (matches AGENTS.md generated-data policy).
- Working tree clean (`git diff` empty), single `main` branch, no stash, `HEAD == origin/main == dff27ec0` → all story-script changes in this checkout are already committed and pushed (hosted on github.com/gfl-reader/gfl-reader.github.io).
- Untracked artifact `NUL` (contains an ssh-ed25519 GitHub key line) left alone; not a story script, not committed.
- Nothing to commit or push right now. If the user has further story-script edits outside this checkout, bring them into this tree first, then `git push origin main`.


## 2026-12-31 — Skip button uses the timeline button's font

- The Skip button (`src/components/viewer/StoryVideoLayer.vue`, `.timeline-toggle video-skip`)
  overrode `letter-spacing: 0.055em` while the chapter timeline toggle
  (`src/components/viewer/StoryTeller.vue`, `.timeline-toggle`) uses `0.025em`; both otherwise share
  `font-family: 'Barlow', sans-serif`, `font-stretch: condensed`, `font-weight: 500`,
  `font-size: calc(33px * var(--timeline-scale))`, `line-height: 1`, `text-transform: uppercase`.
- Changed `.timeline-toggle.video-skip` to `letter-spacing: 0.025em` so the Skip button uses the
  same font and font parameters as the timeline toggle.
- Verified: `pnpm type-check` exit 0; `pnpm lint:check` exit 0;
  `test/video-skip-button-only.test.ts` + `test/reader-ui-polish.test.ts` 6/6 pass; full vitest
  suite (`test --exclude .scratch/**`) run in progress.

## 2026-12-26 (credits auto-advance — final)

- In-chapter scrolling credits (`<??>` roll, StoryCreditsLayer) now auto-advance when the scroll
  reaches its natural end, in every mode including Disable animations. An `end` emit fires on
  natural scroll completion; StoryVideoLayer forwards `@end` to `credits-dismiss`, which runs
  `dismissCreditsWithFade()` and advances to `pendingCreditsNextKey` / the next line.
- Click/Space never dismiss credits: `onOverlayClick` no longer dismisses them, and StoryTeller
  returns early for `videoRuntime.credits` so input never advances them.
- Skip still dismisses credits (`onSkipClick` still emits `credits-dismiss`); Skip button stays
  visible during credits.
- Verified: `pnpm type-check` exit 0; ESLint clean on edited files; `test/story-credits.test.ts`
  18 pass, `test/advance-hold.test.ts` 17 pass, `test/video-skip-button-only.test.ts` 1 pass.
