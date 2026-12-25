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
- src/data/event-media.json
- src/story/progress.ts
- src/story/readingOrder.ts
- test/build-storyline-maps.ts
- test/storyline-maps.test.ts
- src/data/storyline-maps.json (regenerated)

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

## 2026-12-25 (zero-PV chapter start, fade-in/textbox flash, continue-ring spin)

- **Zero-PV chapter start**: `ResolvedReadingEntry.keys` is catalog order, and
  for Continuum Turbulence (`main::EP. 10.75 Continuum Turbulence`, no start PV)
  the catalog lists `-24-2-1.txt` first while the stage graph's canonical flow
  starts at `-24-1-1.txt`. Home/menu card opens fell back to `keys[0]`, skipping
  the first node (and `firstKeyOfReadingEntry`/next-unread used the same catalog
  order). Added `Navigation.chapterStartKey()` and
  `Navigation.readingEntryFlowKeys()`; card opens, menu reading-order jumps,
  next-unread and unfinished-chapter targets now use canonical flow order.
- **Fade-in flash / textbox**: there were two independent causes. (1) Scripts
  with both `blank` and `fade-in` active (30 visible lines in -14/-15/event
  stories, 12 with non-black backgrounds) animated the background from opacity
  0→1 over 1s while `.blank` hid it at animation end, creating a brief
  background flash. The fade-in selector now excludes `.blank` for
  `.background-image`, while sprites and `.dialog` still fade. (2) `.dialog`
  was missing from the fade-in selector entirely, so the textbox popped in
  immediately; it now animates with the scene and is also suppressed under
  native mask transitions, held skim, and the master "Disable animations"
  switch (`motion-disabled`). (3) Leaving the reader (home/back/media) kept the
  previous compiled `chunk`; a remounted Reader could render the old chapter
  while the new chunk was fetching/compiling. Added `clearCompiledStory()` on
  all home/media exits.
- **Continue-reading circle**: `.dialog .corner .loaded-circle:not(.gamepad-advance-glyph) svg`
  now uses a 4s linear infinite `continue-spin` preserving the existing
  `scale(1.583333)` transform; the gamepad `kbd` A prompt (not an svg) does not
  spin. Master animations-off disables the spin too.
- **Tests**: updated event-media-once/reader-behavior regression assertions and
  added 3 tests (real CT start order, fade-in/spin CSS contract, stale-chunk
  clearing). Target run: 7 files / 79 tests passed; `pnpm type-check` exit 0;
  ESLint clean on all changed files. Full suite still has pre-existing failures
  from missing/mismatched `-58-1-*` scripts in this working tree (19 failures in
  15 files, unrelated to these changes).
- **Live check** (Vite on 127.0.0.1:5173, headless Edge, `.scratch/diagnose/probe-fixes-v2.mjs`):
  fresh profile opened Prologue, returned home via history, clicked Continuum
  Turbulence: hash `#/story/-24-1-1.txt`, first line "…An hour before…", 173
  samples with 0 stale Prologue frames; with native suppression removed,
  computed animation names were `fade-in` for background/sprites/dialog and
  `none` for background with `blank` (opacity 0); continue-ring svg computed
  `continue-spin 4s infinite`, gamepad wrapper/kbd `none`; master motion-disabled
  produced `none` for background/dialog/spin. No commit/push.

## 2026-12-25 (textbox pre-reveal + two-speed continue rings)

- **Textbox visible before reveal**: `StoryScene` mounted with an empty
  `.dialog` in its default visible rest pose; the first `lineRevision` watcher
  later started WAAPI `DialogueBoxIn`, which reset the box to collapsed/alpha 0
  and animated it back in. Live probe caught 33 empty-dialog visible samples
  (~223 ms) before the reveal. Added `dialogPreReveal` (starts `true`), a
  `.dialog-pre-reveal .dialog { visibility: hidden }` state, and clear the
  flag in the same tick immediately before the first WAAPI keyframes start (or
  when motion is disabled / for the empty-script "End of story" placeholder).
  Live probe now shows 0 empty-visible / 0 rest-visible-before-animation
  samples; the first visible frame is the animation at background alpha 0.
- **Continue circle split**: replaced the single combined ring SVG in the
  continue button with two layered SVGs from `src/assets/circle-outer.svg`
  and `src/assets/circle-inner.svg`; outer spins 6s linear infinite and inner
  spins 2s linear infinite. Both keep the `scale(1.583333)` transform; gamepad
  kbd prompt and master `motion-disabled` remain unanimated. Live probe:
  2 svgs, outer `continue-spin` 6s, inner `continue-spin` 2s, gamepad
  wrapper/kbd `none`, motion-disabled `none` for both rings.
- Checks: targeted tests 4 files / 61 passed; ESLint clean on StoryScene/test;
  `pnpm type-check` exit 0. No commit/push.
- **Inner-ring geometry correction**: the first split of `circle-inner.svg`
  mistyped the final return arc's sweep flag (`0 1 0` instead of the original
  `0 1 1`), producing a broken giant arc. Restored the exact original sweep;
  pixel-compared original `circle.svg` against the layered split in headless
  Edge at 360×360: `diff: 0`, `maxDiff: 0`, identical lit-pixel count 42009,
  inner bbox 1.852..7.673. Added a regression test asserting both split paths
  are exact substrings of the original path and the inner sweep is `1`.

## 2026-12-25 (Space/Enter reading reliability + hold-skim rework)

- **Space/Enter swallowed**: StoryTeller's physical keydown handler called
  `preventDefault()` on Space/Enter so the browser's following `keypress` was
  suppressed; StoryScene's only advance listener was `keypress`, so single
  presses never advanced after the hold-to-skim feature landed (hold ticks
  worked only because they dispatched synthetic keypresses). Physical keys are
  now driven directly from keydown (`scene.advanceFromKey()`), with keypress
  kept only for untrusted synthetic gamepad events. Toolbar/timeline focus is
  blurred for both Space and Enter in capture phase, and root click capture
  blurs mouse-clicked reader buttons even when their click handler stops
  propagation. Live CDP key probes: single Space and Enter each advance; Enter
  after clicking Auto advances without toggling Auto; Log open/close leaves
  keys working.
- **Hold-skim rework**: removed the global `holdSkimming` animation-disabling
  mode across StoryTeller/StoryScene/SpriteImage/CommBoxArt/
  GlobalVisualEffectOverlay (no `is-skimming`/`skim-motion` props or
  `setHoldSkimming`, no node-swap 500ms hold pause). New `advanceFast()` +
  `requestFastAdvance()` complete active text/dialog motion and advance one
  turn per held tick while leaving animations enabled for new lines. During
  skimming `setSkimReading(true)` cancels only the dialogue box collapse/reveal
  (and keeps `.dialog` visible via `.skim-reading .dialog`, suppressing the CSS
  fade on the box) so text stays visible and updates in place.
- **Hold cadence / setting**: `ADVANCE_HOLD_INITIAL_DELAY_MS = 550` (must hold
  more than 0.5s before skimming starts), `ADVANCE_HOLD_INTERVAL_MS = 70`
  (user-requested after trying 24/100/140ms). Added persisted
  `settings.holdToSkim` (default true) with drawer toggle
  "Hold Space/Enter to skim" under Reading; when off, a held key only performs
  the normal single advance and gamepad hold events are ignored; turning it
  off mid-hold stops the loop.
- **Live check** (fresh Edge CDP): Prologue hold Space line changes first at
  ~434ms (initial normal advance through 333ms hide), repeats start ~650ms
  (550ms threshold + scheduling) every ~75ms; 85 samples during hold all had
  dialog visibility visible/opacity1/rest transform with zero running box
  animations. Drawer toggle persisted `holdToSkim:false`; after closing drawer
  single Space/Enter still advanced. Targeted tests 10 files / 116 passed;
  eslint clean on our changed files (concurrent local edits in
  StorySimulator dual-randomness code have unrelated lint errors).

## 2026-12-25 (night cover filter strength restored)

- Moving isolation to .card-inner had made the night cover image multiply against the whole card's dark backdrop too, darkening the filter. Reverted the blend scope exactly to .card-cover.night-stage { background-color: #00f8; isolation: isolate; } + .card-cover.night-stage .card-image { mix-blend-mode: multiply; }, and moved .card-footer out of .card-cover to be a sibling inside .card-inner (absolute bottom/left/right relative card-inner unchanged). Footer controls stay above .card-hit and remain clickable; top strip z-index 4 still keeps CH.8 night's blue line visible. Live Playwright check: Eagle cover filter original, strip blue, read click toggles, hit targets are svg/path inside footer buttons. Tests/build updated. No commit/push.

## 2026-12-25 (goal round 2: native item showcases, resolved cues, Chaos/staging clip fix, simple motion toggles + hold skim)

- **User-directed motion UI redesign (AGENTS.md updated):** plain per-effect checkbox toggles only — Textbox motion, Text reveal, Portrait motion, Comm motion, CG effects, Camera & background motion, Screen masks, Ambient particles. Master labeled exactly "Disable animations" and turns all off (stored choices restore). Removed master animation speed config and all per-effect speed controls/descriptions from settings/UI/backups (animationSpeed field removed; enabled motion fixed native 100%). Removed video/PV and credits-roll rows (video always real-time; credits fixed base timing, only master disables). Removed Input category and moved Enable gamepad into Reading. Wired toggles through StoryTeller/StoryScene/AnimatedText/GlobalVisualEffectOverlay/CgDirtyEffect/CommBoxArt/SpriteImage/StoryCreditsLayer/GamepadControls.
- **Hold Space skim (`src/story/advanceHold.ts` + StoryScene/StoryTeller/GamepadControls):** holding Space repeats at controlled cadence (250ms initial, 100ms ticks), bypasses/skips normal animations while held, pauses exactly 500ms on every .txt/node swap and auto-resumes while held; release/blur/unmount stops; OS key-repeat ignored; gamepad held A shares loop. **CG pan is never skipped/fast-forwarded by advance or held skim** (per user), continues 6s normally. Tests in advance-hold.test.ts + animation-wiring.test.ts.
- **Native item showcases** (`nativeCommonFx.ts`, `NativeCommonFxOverlay.vue`, tests): 8 item codes now in NATIVE_FX using prefab icon boxes (Ai/Lily/Sakura/Tae 2048, Junko 1600, Saki 1800, Yuugiri 1024, Medal 1248x1460@.75), enabled TweenPlay scale (Saga .304->1/.5s ease0=OutQuad; disabled -274->0 move inert; Medal 0->1/.5s ease3=OutSine), embedded CJ_avg_hb mesh 840x472.704 under Saga icons. Live item-live.mjs verified transforms/boxes at 1280x720 and 1400x900. Remaining: Medal child particles (HZ_zz custom mask shader + HZ_zz_dh animator, HZ_zz_xx additive burst) and 202412_Jet_a 3-layer animator (clip data missing).
- **Recovered cue coverage:** added 32 EN eye-open cues from structure audit (eye-open-cues.json: 174/160 -> 206 mapped/187 stories). Added 15 EN white/flicker cues (global-visual-effect-cues.json: 876/308 -> 891 mapped/317 stories, ignored 36->21 all no-EN). Audit corrections: effect-segment Shake/Delay/GradientShow are native-inert (PicInfo prefix loop only); CN 35 'silently absent' explained by duplicate same-line visual directives after EN misanchoring; CloseOldEffect no-op (no OldEffect raw). Still open: 39 misanchored dialogue-bearing EN visual cues (e.g. skin/2408 x8, -69-a-8 x12, -70-a-16 x11) + 263 blank fallback review, CN retokenization/gaps, hide_dialogue/tips/InputBox/ShootPanel/BIN_SlowIn, non-prologue Scratch/pan/打海猫2, shader/particle identity, full native-frame certification. Report .scratch/round2-audit/alignment-audit.md.
- **Chaos' Abyss III regression + corpus fix:** enabling BlackMask1 exposed box-gone cues on staging-only raw lines (empty raw text) queued then fired on a later line's advance. In -44-b4-4-2 raw1 empty <黑屏1>0,10> then raw2 galatea BlackMask2 reveal, stale pending left permanent black after first line. Fix in StoryTeller: (1) when a staging-only blank paragraph (no visible dialogue text) is skipped, flushBoxGoneClips() fires its queued box-gone cues immediately at that raw node (lineStart-like with gate); (2) any stale pendingBoxGoneClips cleared when next raw line's avg_anim arrives. Audit found 4,692 BlackMask1 + 1,601 BlackPoint1 + 4 RunFast cues on empty-text raw lines, now routed through staging flush. Live: Chaos mask opacity stays 0 on galatea through advances; -25-12-2first BOOM then staging raw8 mask .0747@400ms->.4869@800->.9112@1250, raw9 narration on black then raw10 BlackMask2 reveal. Regression test added to global-avg-motion-cues.test.ts.
- **Panel/diagnostic:** user briefly reported broken reader during concurrent edits; fresh CDP home + story routes load with zero errors after changes. (Transient mid-HMR.)
- **Verification:** targeted 26 files / 296 tests passed (`targeted exit=0`); final full tracked suite **74 files / 5147 tests passed, exit 0** (log .scratch/round2-final-vitest.log); `pnpm type-check` exit 0; eslint on all changed files exit 0; `pnpm build-only` exit 0 (49.42s); live home/story routes zero errors.
- No commit/push.

## 2026-12-25 (arc kicker labels removed)

- Confirmed the reader night recipe is the same strength as StoryCard after restoring cover-only isolation: reader .night.story-background .background-image is a z-index:0 positioned stacking context with ackground-color:#00f8 and child img { mix-blend-mode:multiply }; card .card-cover.night-stage uses the identical #00f8 + multiply isolated cover group (card's ordinary shade gradient still affects perceived brightness).
- Removed the <span class="saga-kicker">Arc {{ saga.index + 1 }}</span> line from regular arc headers in ReadingOrderView; only the bonus section keeps its Bonus kicker. Added source regression test. No commit/push.

## 2026-12-25 (goal round 3: correct 39 misanchored EN white/flicker visual cues)

- Fixed all 39 `outside-node` rows from .scratch/round2-audit/visual-anchor-audit.json in src/data/global-visual-effect-cues.json: catalog compiledLine replaced with trueFirstCompiledLine (structure-verified raw node line) for 26 stories. Clusters: skin/2408 8 flickers moved from 148 to 170/186/204/214/222/232/238/250; -70-a-16 raw132 474->500, raw200 618->768; -32-4-2first raw37 16->168; -24-13-2first raw6 18->22; va11/va11_8 101->296,163->468. Totals unchanged 891 cues/317 stories/21 ignored.
- Added regression assertions in test/global-visual-effects.test.ts. Dependent suites 5 files/73 tests passed; pnpm type-check exit 0; eslint changed test exit 0. CN generator rerun pending to propagate corrected EN anchors; remaining gaps unchanged (263 blank fallback anchors, CN token gaps, native UI tags, non-prologue Scratch/pan, item particles/Jet, pixel certification).
- No commit/push.

## 2026-12-25 (goal round 4: native hide_dialogue and tips cues)

- Added src/data/native-ui-cues.json from .scratch/round2-audit/alignment-candidates.json: 13 hide_dialogue cues/11 stories (all high-confidence identical-block) + 8 tips occurrences carrying identical native guide text. Injected via cgEffects (hide-dialogue + URI-encoded tips:<text>) and wired StoryTeller line-only refs -> StoryScene hideDialogue prop hiding only .dialog; static .native-tips strip for guide text. Interactive InputBox/ShootPanel still unsupported; BIN_SlowIn params unknown.
- Added test/native-ui-cues.test.ts (3 tests): data counts/tips text, injection on each mirrored line incl merge with existing directives, wiring. Targeted 3 suites 31 tests passed; pnpm type-check exit0; eslint changed files exit0. No commit/push.

## 2026-12-25 (goal round 5: non-prologue Scratch and pan cues)

- Added src/data/native-cg-cues.json (7 non-prologue 刮花 across 5 stories with start/stop lines, plus 7-4-2 raw35 pan at compiled 130) from round2 alignment audit candidates. Injected scratch-start/scratch-stop/pan-start via cgEffects; existing CgDirtyEffect renderers now use them outside prologue. -71-a-22 persists to EOF/reset (no invented stop). -32-5-2first raw117 stop chosen at c422 black.png reassignment (c426 next-different-URL noted alternative). 打海猫2 still lacks native prefab visuals.
- Added test/native-cg-cues.test.ts (3 tests). Adjusted global-effects eye-anchor test to skip concurrently pruned mirror files. Targeted 4 files/34 tests passed; pnpm type-check exit0; eslint changed files exit0. No commit/push.

## 2026-12-25 (goal round 6: rebuild CN relocated effect cues)

- Ran test/build-cn-effect-cues.ts; src/data/cn-effect-cues.json now mappedOccurrences 29360/29526 (was29304/29470), unmapped166. CN inherits corrected white/flicker anchors (white-out424, flicker126), eye-open206 mapped, Credits2 cutscene21, hide_dialogue13, tips8, sfx_drop570, scratch-start9/stop8/pan3, secondary SE7. Concurrent catalog pruning changed EN story counts (4417->4431 common sources; cue stories2998->2994).
- Updated brittle CN count assertions in test/cn-effect-injection.test.ts. CN suites 14 tests passed; pnpm type-check exit0; eslint changed test exit0. CN-only 618 scripts still lack cue source. No commit/push.

## 2026-12-25 (goal round 7: cumulative verification)

- Ran full tracked suite after all cumulative edits: 77 files / 5162 tests passed, exit 0 (.scratch/round7-vitest.log). No new runtime changes. Remaining gaps unchanged: 166 CN unmapped/divergent, 618 CN-only scripts w/o cue source, 263 blank visual anchor review, 打海猫2/Medal child particles/Jet animator, shader/particle pixel identity, native-frame certification. No commit/push.

## 2026-12-25 (coordinated grid edge routing: compact lanes, side-only ports, speed)

- Replaced per-edge `gridEdgePath` line building in StoryChart with whole-chapter routing (`src/components/simulator/gridRouting.ts`, `routeGridEdges`; `StoryChart.vue` computes paths once per chapter). Shared metrics extracted to `src/components/simulator/gridMetrics.ts`; `chartLayout.gridEdgePath` now delegates to `routeSingleGridEdge`.
- Routing rules: clean straight rails/local S-curves stay direct; blocked/conflicting edges negotiate half-lanes, row lanes, or limited outer lanes with smooth cubic bends, scored for compactness (no oversized arches). Previously placed routes are collision-checked through a spatial segment index; shared source/target fans may converge at their port. Deep fan-ins (>=6 incoming, e.g. Longitudinal Strain's Vintage Gramophone/World Time Zone Clocks/Vox Lux) are routed as one consistent tributary bundle.
- Port invariant: every visible path leaves only through the source's right border horizontally and enters only through the target's left border horizontally; `directGridPath` and `corridorRoute` keep the centre-to-border stub hidden under the box, then bend. Verified across all mapped chapters.
- Performance: lazy per-lane candidate streams + coarse clearance pruning + dense verification only for candidates actually checked; results memoized per graph signature (bounded LRU-style cache). Full catalog first-pass routing ~1.2 s total in vite-node; representative chapters: Singularity ~30 ms, Continuum Turbulence ~18 ms, Isomer ~60 ms, My Devil ~23 ms, Longitudinal Strain ~250 ms; repeated opens hit cache. (Earlier unoptimised prototype took seconds per chapter and caused stage-selection lag.)
- Tests: added `test/grid-routing.test.ts` (Singularity Queen's Gambit IV -> Survivor over the Castling row and into Survivor's left port; compact CT/My Devil detours; all 296 mapped chapters, every edge clean of unrelated boxes and side-only right->left ports). Checks run: targeted vitest grid-routing/chart-layout/edge-routing/main-page-node-counter 70 passed; `pnpm type-check` exit 0; eslint changed source/test files exit 0; `pnpm build-only` exit 0. No commit/push.

## 2026-12-25 (goal round 8: CN tips family normalization)
- Added tips prefix family mapping in test/build-cn-effect-cues.ts; regenerated cn-effect-cues.json. Current counts cueOccurrences29601/mapped29435/unmapped166; tips8/8 stable key; hide-dialogue13/13; eye-open207; flicker126; white-out424; sfx_drop572; cutscene21; scratch/pan intact. Updated test/cn-effect-injection.test.ts assertions. CN suites14 passed; pnpm type-check exit0; eslint changed test exit0. No commit/push.

## 2026-12-25 (goal round 9: comm appearance glitch fix)

- User reported comm screen entrance glitch gone/broken or too fast. Root causes introduced by controls wiring: CommBoxArt replaced wall-clock startedAt with per-rAF frame counter (faster on high-refresh displays); SpriteImage advance skip called commRef.skipMotion() every advance adding comm-skip-motion class collapsing CSS lifecycle. Restored wall-clock envelope timing based on burst.frames *0.032 (0.416-0.608s) and removed skipMotion/fastForward/comm-skip-motion + SpriteImage call. Held-skim still suspends comm via skimMotion prop. Updated comm-box-art/animation-wiring tests to wall-clock contract; fixed advance-hold stale exact-string expecting dialogPreReveal line. Targeted comm/control suites 8 files/87 tests passed; typecheck & eslint exit0; live Chromium WebGL probe showed active canvas diffs through ~0.65s after comm mount. No commit/push.

## 2026-12-25 (goal round 10: Singularity fade timing + blank speaker dimming + portrait exit flash)
- Generated src/data/box-gone-last-lines.json (13500 cues/2992 stories) and box-gone-last marker injection; StoryTeller holds pending box-gone batch across internal '+' paragraphs and flushes only marked final paragraph (flushBoxGoneClipsAtAdvance); new test/box-gone-node-timing.test.ts. Live -16-2-1 mask stayed0 during raw2 pages then faded after final page.
- Fixed remote Set{''} dimming: filter empty ids StoryTeller + commFocusSpeakerId; pass retainedSpeakerId through comm branch. Live -44-a4-1a blank narrator keeps AN94 lit/RPK16 dimmed. test/portrait-dimming-retains.test.ts.
- Sprite leave-active display:none to stop removed portraits flashing over incoming backgrounds. Targeted 6 files/46 tests passed, eslint changed files clean. External concurrent advance-hold/black-point/chart failures remain outside touched files. No commit/push.


## 2026-12-25 (goal round 11: verification + CGDelay assertion sync)
- Full suite run after round10: 71 files passed/9 failed (14 tests failed). Most failures are from concurrent external workspace refactors in chart/grid routing/dual-randomness and StorySimulator/StoryScene scratch/frame asset wiring (files still changing). Fixed our stale cgdelay-gate source assertions to expect flushBoxGoneClipsAtAdvance instead of direct flushBoxGoneClips. cgdelay runtime tests now pass (26/27; remaining fail external StorySimulator refactor). advance-hold and black-point now pass after external edits. Round10 mask/dimming targeted 46 tests green, eslint changed files clean. No commit/push.


## 2026-12-25 (goal round 12: regression coverage for portrait exit + concurrent-state check)
- Added SpriteImage leave-active display:none assertions to portrait-dimming-retains.test.ts. Mask/dimming/communication/box-gone tests: 4 files/31 tests passed, eslint clean. Workspace still actively changing externally (chartLayout/gridRouting 14:21); full targeted batch 97 passed/13 failed in chart/media/navigation and StorySimulator; pnpm type-check exit2 from external sprite typing refactor in progress, not round10 files. No commit/push.


## 2026-12-25 (goal round 13: concurrent-refactor wait check)
- Workspace still actively edited externally (chartLayout/dualRandomnessChart/StorySimulator/StoryChart 14:22). Targeted failing batch hung >180s during that refactor and was cancelled; no source changes this round. Round10/12 fixes remain covered by passing targeted suites (31 tests) and clean eslint. No commit/push.


## 2026-12-25 (goal round 14: Departure Time I opening black mask)
- User reported Departure Time I (-41-1-1first) stuck black. Live trace init mask1 over first narration from raw1 staging-only <黑屏1>0,10 queued by staging flush; raw2 has no BlackMask2. Added hasDisplayedDialogue flag: staging empty paragraph before first visible turn clears pendingBoxGoneClips before flush (still flushes visuals/mid-scene transitions). Live retest init+first advances mask0 narration visible, later raw4 reveal works. Targeted 4 files/28 tests passed; eslint clean. No commit/push.


## 2026-12-25 (round 2: smooth standard curves, straight same-row rails, stage-open performance)

- Curve style: fan-outs get evenly spaced exit points on the source right border; `exitCurves` uses one classic horizontal-tangent cubic when it stays inside the box to the right border, otherwise a tangent-continuous two-piece bend that leaves at the right border corner and sweeps smoothly to the lane. No horizontal stub + sharp hook. Corridor arrivals reverted to standard horizontal-tangent S-curves (`arrivalCurveFor`), symmetric with branch departures.
- Fan-ins: every target with >=2 incoming edges routes its incoming set consistently. All incoming lines share one arrival start X per target (`arrivalStartByTarget`) so same-side curves are strictly nested and only converge at the left port. Target-row straight rails are skipped for bundled cross-row arrivals; same-row clear edges (e.g. Symphony No. 3 -> Vintage Gramophone, Cavalleria -> World Time Zone Clocks, Tristesse -> Vox Lux) stay one straight horizontal line even into a fan-in. Fan-out exits are assigned per source so Lorenz/Ending branches leave as distinct smooth curves. Multi-departure lane pools allow later departure positions when the nearest one would cross a sibling. Messenger now shows Stroke straight above, Compression and Re-Ignition as matching smooth S-curves from above/below into the left port.
- Stage-open lag: live CDP CPU profile showed the real hotspot was concurrent `chartLayout.optimizeForkRows` simulated annealing being called once per column (up to ~13 s first open). Moved it outside the column loop (single pass), replaced forEach/map closures in `energy()` with tight loops, added bounded `LAYOUT_CACHE` in `layoutStoryChart`, and removed StoryChart's 10x/1s `setInterval(updateNodeInternals)` (single nextTick update). Live headless Edge: first open dropped from ~13.1 s to ~0.43-0.50 s with one main-thread task, cached reopen ~0.25-0.27 s. Routing itself ~18-35 ms typical chapters in Node; whole mapped catalog ~0.5-0.6 s cold, cached thereafter.
- Audit of all mapped routes: 0 unrelated-box intrusions, 0 shared rails; remaining proximity flags are sub-2px fan-out neighbours near a shared source or the topological Stroke III->IV / Compression III->IV crossing caused by interleaved rows. Port invariant test passes with right-only exits and left-only arrivals.
- Checks: `test/grid-routing.test.ts` 3 passed (includes straight-rail invariant); edge-routing/main-page-node-counter pass; `test/chart-layout.test.ts` 10/11, the failing synthetic fan-in row expectation (`join.row` expected 1, gets 0) also fails with the concurrent optimizer call restored to its original placement and is in concurrently edited layout tests, not routing. `pnpm build-only` exit 0; eslint changed routing/chart/test files exit 0. `pnpm type-check` reports only concurrent unrelated `test/node-assets.test.ts` sprite type error. No commit/push.

## 2026-12-25 (node-scoped in-memory asset preloading and RAM reduction)

- Added `src/story/nodeAssets.ts`: compiles a complete per-node manifest from annotated Markdown (referenced sprites only, scene resources, all `cg_effect` audio/se/sfx_drop/common_fx/video/credits/scratch/frame/BlackPoint assets, native FX textures and prefab AudioTriggers). `compileMarkdown` embeds it via `extern.defineNodeAssets`; `StoryInterpreter.reload` awaits it before exposing sprite images or the first line, with a compatibility fallback for old compiled chunks.
- Added `src/story/assetCache.ts`: node-scoped image/audio/video cache. Loads all missing node assets together before playback; retains assets shared with the next node; releases only old-node assets immediately when the next manifest is known; `StoryInterpreter.dispose()` clears everything on unmount. Images/effects query the same cache instead of creating per-node persistent maps: CgDirtyEffect no longer eagerly loads six textures on every mount and uses cached scratch plates/CGframe when the node uses them; NativeCommonFxOverlay reads cached textures and routes missing textures to fallback; StoryVideoLayer plays the preloaded MP4 Blob URL.
- Audio: replaced fire-and-forget 4-worker / 160-entry global LRU with fully awaited node loading. Each audio file is fetched entirely into a Blob (AbortController for release), loaded from its object URL to readyState 4 with full-duration buffered coverage, reused for non-overlapping SE playback and released (`pause`, remove src, load, revoke URL) only when unused by the next node. This removes in-node range requests and stale-element RAM; normalized RunStep/Gray Hand casing and embedded `<SE2>` tag remnants in both collector and cache keys.
- Verified: `.scratch/audit-injected-assets.ts` all 4435 EN stories: 0 missing resources/sprites; only 3 pre-existing absent mirror audio files (`-68-a-16/Fountain_Start.m4a`, `skin/2407+4006/BGM_Hello.m4a`). Tests `test/node-assets.test.ts` 4 passed; interpreter/branch/gf-stories 4453 passed; updated Cg texture source assertions + node-assets 21 passed. Full suite: 5163 passed, 10 failed (8 remaining external concurrent chart/simulator failures: chart-layout, stage-chart-media x2, storyline-maps, excerpt-branches x2, cgdelay/controller wiring; our 2 stale CG source assertions updated and passed). `pnpm type-check` exit 0; eslint touched files exit 0; `pnpm build-only` exit 0. Live headless Edge CDP probes on `startavg/start0.txt`, `-74-s-1.txt` (video), `-48-2-4.txt` (native common FX): 0 network requests during playback; start0 audio 13/13 Blob-backed full-buffer readyState 4; shared preloaded elements reused. No commit/push.

## 2026-12-25 (reader UI size slider + speaker typography)

- Added persisted `uiSize` setting (default 100%, clamped 50-150%) with `--reader-ui-scale`, plus a "UI size" slider in the Reading drawer and reset handling. `typographyRevision` includes `uiSize` so fit/outline refresh immediately.
- Speaker name uses `--reader-font` and scales with `--reader-text-scale` at base 3.75vmin (dialogue is 3.646vmin, so speaker is ~3% larger visually) and does NOT shrink with UI size. Kept original inline top/baseline anchor and fixed `margin-left: calc(4.3 * var(--dialog-vmin))`; long-name fit bounds by scaled tab bevel `(45.08 * uiScale - 4.3 - 2.8) * vmin`. Live: speaker relative position stayed x36.08 / top 10.68-10.69px from dialog-bg at UI 60 and 100.
- UI size now scales the raised name-tab clip bevel, orange narrator-corner accent, narrator-box hitbox height/width, SVG dialog outline bevel, and G.F.System logo (85x15px * scale, offsets scaled). Live at UI60: orange clip y 17.5536..25.656px vs 29.256..42.76px, outline y18.40 vs30.10, logo 51x9 vs85x15.
- Smaller UI size reclaims header space for dialogue text: `defaultReaderTextHeight(..., uiScale)` adds `READER_HEADER_VMIN (3.657+4.45) * (1-uiScale)` to the text viewport; CSS `.text` top margin uses `--dialog-ui-vmin`, fallback height mirrors the reclaim. StoryTeller passes `settings.uiSize / 100`. Live UI60: text starts at y40.59 relative dialog-bg vs66.53 at UI100 (25.94px higher), text height 169.25 vs143.3, outer box height unchanged 211.52. UI150 shrinks text height to110.88 and starts lower.
- Text size minimum raised to 60% (`normalizeSettings` clamp 60..180 and slider min=60). Live setting slider to 30 coerced to 60.
- Tests: new `test/typography-ui-size.test.ts` (7 tests) + updated settings/mobile-layout/reader-behavior/reduced-motion assertions. `pnpm exec vitest run test/typography-ui-size.test.ts test/settings.test.ts test/mobile-layout.test.ts test/reader-behavior-regressions.test.ts test/reduced-motion-fx.test.ts --exclude ".scratch/**"` -> 5 files / 47 tests passed. Targeted eslint clean. `pnpm type-check` passed after our edits; later full run reported only unrelated concurrent `test/dual-randomness.test.ts(56,24)` error. Shared dev server became unresponsive; live checks used temporary Vite instance (stopped after verification) via `.scratch/ui-probe/live-logo.mjs` / `live-measure4.mjs`.
- No commit/push.


## 2026-12-25 (storyline curation: Dual Randomness, Longitudinal POVs, branch layout, Quantum order)

- Added src/story/dualRandomness.ts + src/components/simulator/dualRandomnessChart.ts and wired StoryChart/StorySimulator/StoryTeller/navigation: Dual Randomness is a linear spine of Part I-IV + Ending POV selector hubs (Commander above Angelia), both lanes converge on the next hub; Part V has no selector and is linear after Part IV; Ending lanes converge on shared Credits then Event ED. Native branch-menu style overlay titled Part X POV selector shows both POVs regardless progress, favors first unread POV; lane-end prompt offers Read <other>'s POV if unread else Continue to next Part. Bridge credits gated until Foreshadowed read; timeline follows current POV with same short story names, selector nodes, PV only at first branch, Credits/ED only after both endings. Fresh/between-POV entries land on the relevant selector. Tests: test/dual-randomness.test.ts 7 passed.
- Longitudinal Strain: added src/story/longitudinalStrain.ts naming 12 character lanes at Bar Counter/Toilet (Lyudmila/Maggie/Erma) and Hanging Screen (Villanelle/Wealthy Woman/Nikolai/Catherine/Rugosa/Pavel). branches.ts/navigation accept named branch labels; stage chart paints small lane labels; pre-branch nodes themselves open the same POV selector (no new nodes). test/longitudinal-strain.test.ts 3 passed.
- Chart layout: replaced per-node fork annealer with straight lane families (chains never bend mid-lane; fork offsets minimal centered unless extra spacing needed; sibling subtrees cannot cross; collisions forbidden). Odd forks may keep middle on parent row, even split off. Restored Nikolai straight; fixed Singularity Promotion IV/Castling swap (Promotion now below Castling, Stroke IV stays top lane). Media-augmented layouts validated across Singularity/Isomer/Polarized/Longitudinal with zero chain bends/collisions.
- Quantum Fluctuation: fixed PLAYLIST_TREES order that wrongly put -77-a-6/-10/-12/-18 after Re;. Restored official numeric/video order 2,4,6,...48; quotes kept on official titles. Verified inline BAD ENDING/TRUE ENDING are literal script content (not added nodes); -78-8-0..3 are separate map-8 auxiliary quotes merged into Re;. Regenerated maps twice: exits 0/0, hashes identical, byte-identical src/public catalogs, 0 files/stories removed.
- Added docs/storyline-curation-tracker.md generated by .scratch/build-curation-tracker.ts: 296 chapters; 65 curated naming /231 fallback; 18 playlist trees +1 Dual special +6 hand-authored +135 interpreter-lane fallback +48 catalog-flow fallback +88 single-node. Updated docs/storyline-map-audit.md with superseding final notes.
- Checks: targeted vitest 5 files/60 passed plus Dual+Longitudinal 10 passed; targeted eslint exit0; type-check rerun pending (one transient concurrent test/node-assets error earlier cleared to0 before latest edits). No commit/push.

## 2026-12-25 (reader resume prompt + single last-read position)

- Reading progress now keeps the interpreter state/snapshot/history at only the last-read node. `recordStoryState`, `setLastStory`, `setStoriesRead`/`markStoryFinished`/`clearStoryProgress` and load/import normalization strip saved positions from every other record via `src/story/progress.ts`; older multi-node backups are normalized on load. Branch restore points for explicit "Back to the choice" are retained in the separate `ProgressState.checkpoints` map (moved there when a split stops being the last-read node) so branch re-entry is not lost.
- `StoryTeller.vue` now shows the Resume / Start over prompt for a resumable last-read node instead of auto-restoring; the node opens at its same story key on line 1 behind the prompt, the saved preview comes from the last-read snapshot. The prompt is modal to click/Space/held-skim/auto/history progression, blocks save overwrites while open, focuses Resume, and is emitted/asked once per open. Resume restores the exact saved interpreter/snapshot and continues saving forward. Start over calls `clearSavedPosition` immediately (in-memory + storage), removes the checkpoint restore point too, keeps the node at line 1, and starts no save until a new line is read, so revisiting does not prompt again.
- `StorySimulator.vue`: home Resume, chapter cards/menu/hub opens use `openStoryKeyDirect` with `autoResumeNext=false`, preserve the resumable record, and allow the prompt; deep-link/hash reload also allows the prompt on the last-read node. Explicit `openAtChoice` back-to-choice still restores its checkpoint directly. Stage-map credits preview runs with `trackProgress=false` so previewing a roll does not rewrite the saved reading position.
- Tests: added 4 progress tests for single-position stripping, start-over clearing, setLastStory stripping and legacy multi-node import normalization; updated reader/advance-hold source regressions for the new prompt guards. Targeted vitest (`progress`, `reading-checkpoint`, `reader-behavior-regressions`, `excerpt-branches`, `advance-hold`) 5 files / 52 tests passed; targeted eslint on changed resume files exit0. `pnpm type-check` reports only concurrently edited unrelated `test/dual-randomness.test.ts(56,24)`. Full suite at time of run: 80 passed /3 failed of 83 files (one was our stale advance-hold source assertion now fixed and passing; remaining failures are external concurrent Simulator wiring assertions in cgdelay-gate/controller-shake). Live headless Edge probes `.scratch/reading-resume-probe/probe-prompt.mjs` and `probe-position.mjs` passed: prompt lands on same node, Space does not advance or overwrite, Resume restores exact line + next line, second prompt after new line, Start over returns to line 1 with save/snapshot/history/checkpoint removed and no prompt on revisit; switching nodes keeps only the new node's position while older node retains status only. No commit/push.

## 2026-12-25 (home-startup RAM reduction before any chapter)

- Diagnosed fresh home page: 74 cards mounted 102 images, 25 full 2048x2048 MOD-doll sprites (plus covers/skin art loaded eagerly/lazily) and ~412 MB decoded-pixel footprint before opening a chapter; production also loaded 7.7 MB JS (4 MB compiler + 2.17 MB home + covers/helper) and parsed reader/injection pipeline. Client-side original hosted URLs stay untouched (no local thumbnail generation).
- `StoryCard.vue`: one IntersectionObserver per card rooted at `.reading-home` with 400px vertical rootMargin toggles `nearViewport`; `card-image`, `card-art`, `card-doll` are only mounted (`v-if="nearViewport && ..."`) while near viewport and use `loading="lazy" decoding="async"`. Offscreen elements unmount so decoded bitmaps/GPU resources are released; cover observer/ref rebinds on re-entry. Live headless Edge probe `.scratch/probe-card-scroll.mjs`: initial 5 mounted images (0 dolls), first-doll scroll 12 mounted (2 dolls both visible/loaded), bottom 10 mounted (4 dolls), back-top 5 mounted; every visible image loaded; mounts bounded over full scroll.
- `StorySimulator.vue`: async components (`defineAsyncComponent` + dynamic imports) for `StoryTeller`, `EventMediaView`, `StoryList`, `StoryChart`; all-heavy story compilation/injection modules imported dynamically inside `switchStory` (calls preserved). Home initial production JS chunks are now 351 KB home + 802 KB covers + 687 KB helper + 424 KB routeChoices = ~2.3 MB (vs 7.7 MB with 4 MB compiler loaded); chapter loads still work (live dev probe startavg/start0: 30 advances, 0 in-play asset requests).
- Memory evidence (fresh Edge profile, same probe `.scratch/probe-home-memory.mjs`): production old -> new: JSHeapUsed 37.5 -> 11.2 MB (CDP), performance.memory.usedJSHeapSize 48.1 -> 14.2 MB, home renderer WS 239.4 -> 141.3 MB (private 197.5 -> 74.8 MB), initial decoded image pixels 411.8 -> 22.1 MB, images102 ->8. Dev old -> new: JSHeapUsed 59.1 ->29.1 MB, renderer WS306.3 ->190.8 MB. GPU/browser baseline dominated by headless Edge's many background processes; remaining GPU process ~223 MB vs blank baseline~134 MB.
- Tests: added `test/startup-memory.test.ts` 2 source guards; updated `test/mobile-layout.test.ts` StoryChart async assertion. Targeted `startup-memory/reading-order/mobile-layout/advance-hold/animation-wiring/reader-behavior-regressions/reduced-motion-fx/event-media-once`: 8 files/109 tests passed; eslint touched files exit0; `pnpm type-check` exit0; `pnpm build-only` exit0 (2m20s). No commit/push.

- Final verification: pnpm type-check exit0; eslint on changed source/tests exit0; pnpm build-only exit0; broad regression 15 files/180 tests had 179 pass and 1 unrelated story-credits.test.ts:211 failure (Mirror Stage BGM after roll missing in mirrored script, no files deleted by generator). Tracker regenerated 2026-12-25: 296 chapters, 65 curated names/231 fallback; 18 playlist trees +1 Dual special +6 hand-authored +135 interpreter-lane +48 catalog-flow +88 single-node. No commit/push.

## 2026-12-25 (Neural Upgrade portraits restored over the top blue strip)

- **Root cause**: the uncommitted night-stage strip fix raised `.card-inner::before` to `z-index: 4`, above `.card-doll` (z-index 1 inside the non-stacking `.card-cover`). Live probe on the homepage Neural upgrade tab showed every 10px strip row pure `rgb(111,179,224)` even where AK-12's 800x800 portrait box (top y225) crossed the strip y218-228; AS Val/Beretta/Bren eyes/head strokes likewise clipped at the strip edge.
- **Fix** (`src/components/simulator/StoryCard.vue`): strip stays `position: relative` but `z-index: 1`. Cover image remains `z-index: auto` inside `.card-cover`, so zoomed crops still paint below the strip (including CH.8 night `scale(1.24573)` with `isolation: isolate` stacking context). `.card-doll` stays z-index 1 later in `.card-inner` paint order, so MOD character portraits again cross over the top strip. `test/reading-order.test.ts` source regression now pins the layering contract; `docs/storyline-map-audit.md` updated.
- **Live verification** (existing Vite dev server `http://localhost:5173`, headless Edge CDP scripts in `.scratch/homepage-neural-probe/`): before/after clipped screenshots of first neural cards show changed pixels only in portrait-over-strip rows (first card y110-119, x744-835; 68-92 non-blue pixels per strip row after fix vs 0 before, max channel diff 122). All six night-stage cards have solid blue strip rows; CH.8 Eagle and the Jackdaw had computed `scale(1.24573)` and 0 non-blue pixels in rows 1-9. Normal zoomed covers Singularity (`scale(1.05)`) and Dual Randomness (`scale(1.1)`) have clean orange gradients (row-to-row variation <=1 from gradient dithering). No screenshot/model image input used; pixel assertions via Pillow.
- **Checks**: `pnpm exec vitest run test/reading-order.test.ts --exclude .scratch/**` -> 32/32 passed including the updated card layering regression; `test/main-page-node-counter.test.ts` 3/3 passed. `test/reader-behavior-regressions.test.ts` was 13/13 in an earlier run but 12/13 in a rerun because concurrent `StorySimulator.vue` edits changed `clearCompiledStory` (unrelated to cards). Eslint clean on changed `StoryCard.vue`/`reading-order.test.ts`. Full suite run at 16:30 during concurrent workspace edits: 5185 passed / 14 failed (failures in cgdelay-gate, controller-shake, global-avg-motion-cues, global-frame-cues, global-sfx-coverage, new-shake, portrait-effects, reading-progress-weight, startup-memory, story-credits; none touch StoryCard or reading-order). `pnpm type-check` reports only concurrent unrelated `test/dual-randomness.test.ts(56,24)`. First `pnpm build-only` transformed 14128 modules but hit transient `EPERM dist/images`; immediate retry succeeded (exit 0, built in 2m13s).

## 2026-12-25 (PV/ED YouTube restarts + Next chapter unplayed PV)

- **Diagnosed YouTube PV/ED restarts (live CDP on 5173):** playback reset `currentTime` and recreated `#event-media-player` (loads/readys increment) exactly when Vite HMR processed concurrent source edits (e.g. settings.ts/StoryTeller.vue/StorySimulator.vue/chartLayout.ts); blocking the Vite WS kept one iframe load and continuous playback to 45.1s with zero resets. Not a YouTube API-command issue (unloadModule captions, setVolume, unMute, rapid repeats all tested clean). Fix: dev-only plugin in vite.config.ts injects a WS guard before @vite/client; StoryVideoLayer sets `window.gflVideoPlaying` while a hosted YouTube overlay is active, WebSocket `update`/`prune`/`full-reload` messages are queued (stopImmediatePropagation) and flushed after the last PV/ED/overlay closes (macrotask, stays queued across auto-chained PVs). Live controlled edit while PV playing: same iframe, no reset, queued 1->2; skipping PV1 to PV2 kept queued/playing; closing final PV cleared playing, queue 0 and continued into story. No production runtime effect.
- **Next chapter now plays unplayed chapter-start PV:** `readingEntryStartKey` in StorySimulator returned unplayed PV only when no story in entry was read (`start && !hasRead`), so a partially read next chapter skipped its never-played PV. Now returns earliest unplayed PV unconditionally, only played PVs are skipped. Live: completed Lost in Thoughts with next chapter story -68-a-2 read and PV unplayed -> end panel Next chapter went to `event-media:EP. 15.1 The Summer Garden of Forking Paths:pv:0` and opened YouTube iframe (playedMedia still empty until end/skip); with PV marked played, Next unread chapter went straight to -68-a-4.txt with no iframe. Updated test/event-media-once.test.ts contract.
- **Checks:** targeted video/event tests 6 files / 57 passed; `pnpm type-check` passed (also fixed unrelated TS narrowing in untracked test/dual-randomness.test.ts); eslint on changed source/tests passed; `pnpm build-only` passed. Full suite: 74 files passed / 10 failed (14 tests) all unrelated concurrent data/cue/startup-memory drift (cgdelay/controller-shake/new-shake/portrait/global cues/reading weights/startup-memory/story-credits), no video/next-chapter failures. Added regression assertions in test/youtube-embed-presentation.test.ts. No commit/push.

## 2026-12-25 (resume prompt verification update)

- Final targeted checks after concurrent edits: 	est/progress.test.ts 6 passed, 	est/reading-checkpoint.test.ts 10 passed, 	est/advance-hold.test.ts 17 passed; pnpm type-check exit0; eslint on all resume-changed files (progress.ts, StoryTeller.vue, StorySimulator.vue, progress.test.ts,
eader-behavior-regressions.test.ts, dvance-hold.test.ts) exit0. 	est/reader-behavior-regressions.test.ts resume test passed in the full file earlier; latest concurrent StorySimulator refactor broke an unrelated clearCompiledStory() source assertion in that file. Final full tracked suite run: 74 passed /10 failed of 84 files (14 failed tests), all failures outside the resume/progress files (concurrent Simulator injection/lazy-load assertions, corpus/mirror inventory counts, generated map counts). Live prompt/position probes passed on the latest dev-server state. No commit/push.
## 2026-12-25 (reader open fix + remove View script button)

- **Reader appeared not to open / rendered offscreen**: root cause reproduced live. StoryTeller/StoryScene are now loaded through defineAsyncComponent, so StoryScene's `.story-background, .story { height: 100% }` style is injected after StorySimulator's `#app, .story-background { height: 100vh }` and wins the equal-specificity cascade; meanwhile the `<n-config-provider>` wrapper had auto height 0, so `.story-background` resolved to 0px and `.dialog` sat at y=-237 above the viewport. Fix in StorySimulator global CSS: `#app { height: 100vh; }` plus `#app > .n-config-provider { height: 100%; }`; removed `.story-background` from the global rule so StoryScene's 100% root fills an explicitly sized wrapper independent of async style order. Live fresh Vite probe: n-config-provider height 800px, `.story-background` 1280x800, dialog at y562.86 with "Agent / I have brought Death to your doorstep." and no runtime exceptions.
- **Removed View script**: deleted the drawer button, `showText` modal, `html` ref/reset/micromark conversion, unused `micromark`/`micromark-extension-directive` imports, `.plain-text` and `.script-button` CSS, and updated stale clearCompiledStory source assertion. Stage selection modal and all reader controls remain. Live drawer check: drawer opens with Text size/UI size/etc labels and hasViewScript=false, hasPlainText=false.
- Added `test/reader-layout-root.test.ts` (2 tests) covering root wrapper sizing and complete script-viewer removal. Targeted: `pnpm exec vitest run test/reader-layout-root.test.ts test/typography-ui-size.test.ts test/settings.test.ts test/mobile-layout.test.ts test/reader-behavior-regressions.test.ts test/reduced-motion-fx.test.ts --exclude ".scratch/**"` -> 6 files / 49 tests passed. `pnpm type-check` exit 0. `pnpm build-only` exit 0 (built in 1m10s). StorySimulator.vue restored to LF line endings after a PowerShell edit briefly converted them. Full-file eslint on StorySimulator now reports only an unrelated concurrently edited nested-ternary at the time; our touched lines/tests lint clean. No commit/push.

## 2026-12-25 (shared layered spinner)

- Big asset loader in `src/components/viewer/StoryScene.vue` now uses the textbox continue-ring SVG pair (`circle-outer.svg` + `circle-inner.svg`) layered in one container, with outer 6s and inner 2s linear rotations matching the continue-reading spinner. Removed the old combined `circle.svg` import and 4s `loading-spin` keyframes; kept loader size, centered rotation, reduced-motion stop, and SVG file intact. Tests not run per user request.

- Concurrent follow-up: another agent split post-credits epilogues into -41-6-2-postcredits.txt and -44-b4-4-2-postcredits.txt (catalog Dual now 49 nodes/48 raw edges, Mirror 95 nodes). Integrated Dual Post-credits after shared Credits on the special stage chart/timeline, navigation route, completion and credits next-key; updated chart-layout/excerpt/stage-media/playlist expectations. Dual+Longitudinal 10 tests pass, type-check exit0.

- Longitudinal Strain correction: removed all POV-hub click/entry interception in StorySimulator/StoryTeller so Bar Counter, Toilet and Hanging Screen play their full original scripts again. POV selector is only the existing branchChoices panel shown after story completion, now labelled Read <Character>'s POV. Updated longitudinal test to guard against reintroducing hub interception (4 tests pass), regenerated tracker/audit wording.

## 2026-12-25 (round 3: smooth branch starts; Red Zone kink fix)

- User screenshot: Red Zone -> Final Order left the right border and hooked down sharply into its lane, while its arrival into Final Order was a clean S-curve. Cause: fan-out exits were spread over the whole right border regardless of branch direction, and the first feasible lane departure near the border was picked even when the symmetric S-curve needed a slightly longer run-up to exit inside the right border.
- Fix (`src/components/simulator/gridRouting.ts`): side-aware fan-out exit assignment (upward branches on top half, downward on bottom half; never assigned against target direction); `exitCurves` returns the classic one-cubic symmetric horizontal-tangent S-curve whenever that stays inside the source box to the right border; corner-guided tangent-continuous fallback only for genuinely steep branches; `corridorExitY` rejects opposite-side assigned exits; minimum visible departure run 32px; longer run-up departure candidates are now scored so a standard S-curve beats a tight corner hook (`CORNER_DEPARTURE_PENALTY`). Red Zone -> Final Order now `M 6832 -43 C 6922.5 -43 6922.5 -72 7013 -72 L 7486 -72 C ... -43 L ...`, one clean S-curve out, straight lane, clean S-curve into Final Order. Verified same path in live browser on 5173 for CT; stage map first open ~343ms with 49 nodes/53 edges, no runtime errors. Tangent audit across routed catalog still max join deviation 0.034 degrees (rounding only).
- Tests: added regression in `test/grid-routing.test.ts` checking Red Zone departure is a single symmetric cubic, followed by `L` lane, exiting within the right border. grid-routing suite 4/4 passed (includes all mapped chapters box/port checks and straight same-row rail check). eslint routing + test exit 0. No commit/push.


## 2026-12-25 (restored Post-credits nodes + Singularity order + branch prompt text)

- **Mirror Stage / Dual Randomness scripts split back out (EN and CN).** The post-roll epilogues had been merged into the credits-bearing scripts. `public/stories[-cn]/-44-b4-4-2.txt` now ends at its line-372 credits cue (`Chaos' Abyss III`); the 130-line Griffin Base/training-room epilogue is `-44-b4-4-2-postcredits.txt`. `-41-6-2.txt` now ends at its line-540 cue (`Bridge of Eternity`); the 56-line K/AN94 epilogue is `-41-6-2-postcredits.txt`. Both new files keep the original 5-line header and script text. Backups of the pre-split scripts and cue data are in `.scratch/postcredits-restore-before/`.
- **Cue data migrated with the lines.** `box-gone-last-lines`, `cn-effect-cues`, `cn-new-shake-cues`, `cn-portrait-shake-delays`, `global-avg-mask-cues`, `global-avg-new-shake-cues`, `global-frame-cues`, `global-sfx-coverage`, `portrait-shake-delays` now key post-roll cues to the new `-postcredits.txt` scripts with shifted line numbers; `story-credits.json` cues stay on the parent scripts. Counts in those datasets and `src/data/story-line-counts.json` were regenerated (EN 4437 / CN 4590 stories; Mirror Post-credits 48 prose, Dual Post-credits 22). Tests with pinned counts (global-avg-motion, global-frame-cues, global-sfx-coverage, new-shake, portrait-effects) updated to the migrated totals.
- **Catalog/map nodes.** `test/build-storyline-maps.ts` adds `Post-credits` immediately after Chaos' Abyss III and Bridge of Eternity (`CREDITS_POST_STORY_FILES` / `applyCreditsPostStoryNodes`), and the Mirror Stage playlist tree/overrides run Chaos' Abyss III -> Post-credits -> AM 10:00. Catalog results: Mirror Stage 95 stories (index 80 Post-credits), Dual Randomness 49 stories (index 48 Post-credits).
- **Dual Randomness reader support.** `src/story/dualRandomness.ts` defines `DUAL_RANDOMNESS_POSTCREDITS_KEY`, appends it to reading order and next-unread. `dualRandomnessChart.ts` inserts the story node between shared Credits and ED. `StorySimulator.vue` advances credits (timeline skip/finish and the end-of-Bridge suggestion) to Post-credits, includes it in the POV timeline and treats it as the event end; `navigation.ts` gives it a terminal single-step route so completion/next-chapter/ED suggestions work after the epilogue. Tests updated in `test/dual-randomness.test.ts`, `test/stage-chart-media.test.ts`.
- **Singularity Post-credits restored after credits.** Root cause: the curated playlist tree put the train episode `battleavg/-18-day3-6b/c` between Messenger and Splinter Point, while the old hand map had it after Endgame, so finishing Endgame credits went straight to Goodbye, Dragon Palace. Fixed `PLAYLIST_TREES['main::EP. 10.5 Singularity']` to Messenger -> Splinter Point and Endgame -> Post-credits (train) -> Goodbye, Dragon Palace -> Hornet's Nest (46 edges); generator `applyCreditsPostStoryNames` now also moves the existing Post-credits story directly after Endgame in catalog order, idempotently. Catalog: Endgame [ -18-6-1, -18-6-2first ], Post-credits [battleavg b, c], Goodbye, Hornet's Nest. Stage chart therefore runs Endgame -> Credits -> Post-credits -> Goodbye -> Hornet; timeline credits next-key and normal reading suggestion both advance to `battleavg/-18-day3-6b.txt`. Regression assertions added in `test/story-credits.test.ts`, `test/stage-chart-media.test.ts`, `test/playlist-curation.test.ts`. `docs/storyline-map-audit.md` updated for Singularity, Mirror Stage, Dual Randomness and restored nodes.
- **Branch selector prompt removed.** Deleted the visible "Which branch do you want to read?" description from both branch selector UIs: the StoryTeller end-card branch choices and the StorySimulator POV menu (Dual Randomness / POV selector). Choice labels/buttons remain. Added `test/branch-selector-prompt.test.ts` scanning `src` for the prompt and checking branch choices still render.
- **Verification (final state of touched work):** `pnpm build-storyline-maps` twice after Singularity fix exit 0, catalogs byte-identical (383187 bytes, SHA256 F55592991DB94C47FC0C5E1D97C5E3FCE552B345A3913972D3FC10C40FC75006) and maps hash-identical (A3E2D31D5D403903C03A0AD15F61C7E89DCE83520434CB7FE23C81B95A8145FE). `pnpm type-check` exit 0. `pnpm build-only` exit 0 (built in 1m11s). Targeted eslint on all 19 touched source/test files exit 0. Dev server `http://localhost:5173/index.html` HTTP 200.
- **Tests:** focused post-credits suites (story-credits, dual-randomness, playlist-curation, stage-chart-media, global cue counts, branch-selector-prompt) passed; full `pnpm exec vitest run test --exclude ".scratch/**"`: 85 files / 5204 tests passed, 1 unrelated failure in `test/chart-layout.test.ts` "long skip edges route through a clear corridor between rows" (pure synthetic gridEdgePath geometry, changed by concurrent `gridRouting.ts`/`chartLayout.ts` work at 16:51-17:08; our touched graph/media tests pass). Also updated stale wiring assertions in cgdelay-gate/controller-shake/new-shake tests for the concurrent Simulator lazy dynamic imports; cgdelay-gate re-run 27/27 passed.

## 2026-12-25 (baked stage chart layouts and routes)

- User asked to bake lines instead of client reprocessing each open, while keeping layouts adjustable. Profiling showed client/server layout optimiser (Isomer ~2.36s, Singularity ~1.59s, Polarized ~1.39s in vite-node under concurrent layout refactor) plus routing (Isomer 0.49s, Glistening Bloom 0.33s) were repeated per open. Baked the complete per-chapter stage chart result: GridNode positions/bounds + routed path for every graph edge.
- New `src/components/simulator/chartBake.ts`: typed cache reader, FNV-1a graph signature (node ids/labels/widths/positions, edge order, canonical route, cache version), lookup returning undefined on version/coverage/signature mismatch, bakedRouteMap. New generated `src/data/story-chart-cache.json` (296 chapters, 3870 nodes, 3652 paths, ~618KB) from new `test/build-chart-cache.ts` (`pnpm build-chart-cache`; `--check` byte-compares against live pipeline). `build-storyline-maps` now chains chart-cache generation.
- `StoryChart.vue` checks baked entry after building live graph; matching signature uses baked nodes/bounds/paths directly (skips layoutStoryChart + routeGridEdges), editable charts bypass cache and any adjusted graph/canonical route mismatches signature and falls back to live layout/routing. Baked JSON remains hand-editable for path tweaks; regenerate for graph/layout changes.
- Verified: generator check `upToDate:true chapters296 nodes3870 edges3652`; `test/chart-cache.test.ts` 3 passed (coverage, all baked layouts/routes deep-equal live pipeline, adjusted graph fallback/editable bypass). Live browser stage map rendered baked routes (CT Red Zone path matched, 49 nodes/53 edges), no runtime errors; sampled first-open main-thread tasks ~163-233ms. `pnpm type-check` exit0; eslint changed files exit0; `pnpm build-only` exit0. `test/grid-routing.test.ts` 4 passed. Concurrent unrelated failures remain in `test/chart-layout.test.ts` synthetic corridor expectation and `test/stage-chart-media.test.ts` Isomer media/collinear fork expectations while other work remodels Isomer. No commit/push.

## 2026-12-25 (goal round 15: post-refactor verification)
- External refactor settled (latest files 17:30). build-chart-cache --check upToDate true (296 chapters/3860 nodes/3640 edges); pnpm type-check exit0. Full tracked suite: 5198 passed / 10 failed across branch-timeline(2), chart-layout(1 long skip edge route), gf-graph(1 missing graph node ids), stage-chart-media(2 Isomer PV/chart wiring), storyline-maps(5 hand-authored/generated Isomer flows). No failures in round1-14 modules (comm, masks, dimming, cues, animations); those suites green. Remaining failures are external catalog/chart curation tests, not touched this round. No commit/push.


## 2026-12-25 (goal round 16: post-refactor live verification)
- Detailed remaining failures: genuines external Isomer preset/graph/catalog work (gf-graph isomer-hub:part-2 missing preset; branch-timeline nested Isomer split/frontier ordering; chart/media/storyline maps). Left untouched. Live smoke on settled build: home/story route loads with zero errors; Departure Time I init/advances mask0; blank-speaker -44-a4-1a retains AN94 lit/RPK16 dim; Singularity -16-2-1 mask0 first pages then fade .1473 after final page; comm canvas probe second run active WebGL diffs at t408/t638ms then idle baseline (first probe raced before first draw). No source changes. No commit/push.


## 2026-12-25 (goal round 17: opening-mask regression coverage)
- Added test/opening-mask-regression.test.ts pinning Departure Time I markers [10,20] and Chaos markers [10,302,364,370], hasDisplayedDialogue pre-dialogue clip clearing, visible-turn assignment, and per-load reset. Tests green + eslint clean. No runtime changes; remaining suite failures unchanged external Isomer catalog/chart tests. No commit/push.


## 2026-12-25 (goal round 18: pre-dialogue visual masks also cleared)
- Generalized hasDisplayedDialogue staging cleanup to clear pendingBoxGoneVisuals as well as pendingBoxGoneClips before first visible turn, so no queued full-screen white-in overlay can precede opening narration without a reveal. Updated opening-mask-regression test. Targeted 5 files/29 tests passed; eslint clean; live Departure init/advance mask0 narration visible. No commit/push.


## 2026-12-25 (goal round 19: post-cleanup live Chaos check)
- Live -44-b4-4-2 after generalized pre-dialogue visual/mask clearing: initial+4 advances mask0 on galatea background, text advances, zero errors. Comm timing/dimming/opening regression suites 4 files/18 tests passed. No source changes; external Isomer catalog/chart failures unchanged. No commit/push.


## 2026-12-25 (goal round 20: remaining external failures narrowed)
- Re-ran remaining external catalog/chart suites: 4 files failed / 1 passed, 6 failed / 53 passed tests (down from 10 failures earlier after latest external edits). Failures remain gf-graph presets, branch-timeline nested Isomer split/frontier, chart/stage-media long skip/Isomer PV/style wiring, storyline-maps flows. Reader parity modules untouched/green. No source changes this round; no commit/push.


## 2026-12-25 (goal round 21: quantitative ledger + failure detail)
- Confirmed remaining six failures are external feature gaps not stale assertions: isomer-hub:part-2 preset missing, nested Isomer split/frontier ordering, long-skip edge corridor check, stage media Isomer PV/credits & chart wiring (expects data.media assignment), storyline-maps flows. Added rounds9-19 live quantitative traces (comm glitch wall-clock 408/638ms active then idle; Departure/Chaos/Singularity masks; blank-speaker dim states) to docs/quantitative-parity.md. No runtime changes; no commit/push.


## 2026-12-25 (goal round 22: stale StoryChart wiring assertion fixed)
- test/stage-chart-media wiring assertion expected obsolete 2-arg buildStageChartGraph(chapterEntry, chapterEdges); current StoryChart passes CHAPTER_VIRTUAL_NODES[props.epName] ?? [] as third arg (refactored virtual nodes). Updated stale assertion. stage-chart-media now 6 passed/1 failed; only real remaining failure is Isomer PV-before-root/credits-on-branch graph data gap. No runtime changes. No commit/push.


## 2026-12-25 (goal round 23: Isomer stage-media failure diagnosis)
- Raw data already has Isomer PV (event-media.json) and credits cue on -31-3c62-1.txt mission10252 (story-credits.json). buildStageChartGraph produces both media nodes and PV->-31-0-1, credits->-31-4-1, but credits incoming edge is sourced from grouped story id -31-3c6-1.txt (story contains files -31-3c6-1,-31-3c61-1,-31-3c62-1) instead of cue.file -31-3c62-1.txt expected by test; direct grouped edge also bypasses credits. Requires external multi-file/credits graph redesign (virtual per-file nodes/suppression); not patched in round23. No source changes. No commit/push.


## 2026-12-25 (goal round 24: core parity regression recheck)
- Core reader parity suites (comm timing, dimming/exits, opening masks, box-gone node timing, global visual/avg/eye effects, cg effects, white masks, animation controls/wiring, hold advance) 13 files / 137 tests passed. pnpm type-check exit2 only from external test/playlist-curation.test.ts undefined map at lines477-478; no errors in round1-24 source. External Isomer catalog/chart failures unchanged. No source changes. No commit/push.


## 2026-12-25 (goal round 25: type-check blocker fixed)
- External test/playlist-curation.test.ts referenced undefined map.groups/map.virtualNodes in Isomer test; corrected to maps[id].groups/maps[id].virtualNodes. pnpm type-check now exit0. playlist test 10 passed/1 real external failure remains (CHAPTER_EDGES[id] expected undefined for curated tree). Lint file clean. No runtime changes. No commit/push.


## 2026-12-25 (goal round 26: full gate after fixes)
- Workspace type-check exit0. Full tracked suite: 88 files total, 83 passed/5 failed; 5209 tests, 5202 passed/7 failed. All 7 are external Isomer graph/catalog curation: branch-timeline (2 frontier/labels), chart-layout (1 long skip corridor), gf-graph (1 isomer-hub:part-2 preset), playlist-curation (1 CHAPTER_EDGES ownership), stage-chart-media (1 Isomer credits source edge -31-3c62). Core parity suites green. No source changes this round; no commit/push.


## 2026-12-25 (goal round 27: production build verification)
- pnpm build-only completed successfully (exit0) on cumulative round1-26 workspace; only Vite chunk-size advisory. Type-check exit0, core parity green; full suite 5202/5209 with 7 external Isomer catalog/graph failures unchanged. No source changes; no commit/push.


## 2026-12-25 (goal round 28: scope portrait exit hide away from comm boxes)
- Found round10 global .sprite.sprite-leave-active display:none also hid comm-box exit lifecycle/glitch. Scoped ordinary portrait hide to .sprite.sprite-leave-active:not(.comm-box); comm boxes retain native comm-hide animation and leave glitch. Updated portrait-dimming test. 4 suites passed (portrait/comm/opening); eslint clean. No commit/push.


## 2026-12-25 (goal round 29: live comm leave visibility verification)
- Live anniversary/388: after advancing clear of comm line, comm-box entered classes sprite-leave-from/sprite-leave-active with computed display:block (not hidden), confirming scoped portrait exit rule preserves comm-box leave lifecycle. Portrait/comm/opening targeted suites 4 files/15 tests remain green from round28. No source changes; external seven Isomer catalog/graph failures unchanged. No commit/push.


## 2026-12-25 (goal round 30: quantitative comm exit trace recheck)
- Re-ran portrait/comm/opening targeted 4 files/15 tests green. Added comm leave lifecycle computed display trace to docs/quantitative-parity.md. External 7 Isomer catalog/graph failures unchanged; no source changes; no commit/push.


## 2026-12-25 (goal round 31: Isomer graph ownership diagnosis)
- gf-graph and playlist failures share cause: src/components/simulator/edges.ts generatedEdges includes every generated map including virtual-node Isomer, so CHAPTER_EDGES[id] carries raw Isomer edges referencing isomer-hub:part-2/3 (not catalog presets), while playlist expects CHAPTER_EDGES[id] undefined curated ownership. Skipping virtual-node maps there alone would make navigation.edgesForChapter Isomer empty and break stage graph; requires external curated route integration in edges/navigation. Not patched partially. No source changes; no commit/push.


## 2026-12-25 (goal round 32: comm-hide CSS regression guard)
- Extended portrait-dimming-retains.test.ts to assert CommBoxArt retains .sprite.comm-box.sprite-leave-active .comm-card animation comm-hide alongside scoped ordinary portrait display:none. Focused dimming/comm/opening/box-gone suites 4 files/15 tests passed; eslint clean. No runtime changes; external Isomer catalog/graph failures unchanged. No commit/push.


## 2026-12-25 (goal round 33: diff hygiene + status)
- git diff --check clean on tracked modified files. No runtime changes; round1-32 parity fixes remain covered by green targeted suites; workspace type-check exit0 and build-only exit0 (round27). Full suite unchanged: 5202/5209, 7 external Isomer catalog/graph failures. Full parity still open. No commit/push.


## 2026-12-25 (goal round 34: external catalog work progress; three failures left)
- External workspace edited charts/playlist/branches/StorySimulator at17:53; Isomer credits grouping now separate stories so stage-chart-media likely resolved. Re-ran six catalog/chart suites: 3 files passed/3 failed, 67 passed/3 failed tests (down from7). Remaining failures branch/chart/playlist? see log .scratch/round34-ext.log; actively changing external, no session source edits. Core parity untouched. No commit/push.


## 2026-12-25 (goal round 35: own-task native BIN_SlowIn disassembly progressed)
- Refocused from external bookkeeping to reader parity. Decoded .scratch/avg-reverse/work/bg_1a31da0.txt BackgroundSlowIn exact call order: Instantiate(prefabBackgroundTemp [this+0x68]) -> GetComponent<TweenFade> -> parent clone under background controller -> TweenFade.Play() -> ChangeBackgroundImage(new BIN, [info+0x10]) -> MyMonoBehaviour.Invoke(OnBackgroundSlowInFinish,1.0s const 0x183d0f1dc). So presentation = outgoing background clone fades via prefab TweenFade while incoming BIN is installed underneath, finish callback at1.0s. Exact prefab TweenFade serialized duration/delay/ease still to extract before coding (avoid guessed timing). Seven source occurrences remain -20-3-2end raw86-91,94. External workspace residual failures not session scope. No commit/push.


## 2026-12-25 (goal round 36: BIN_SlowIn native prefab field extraction attempt)
- Tried extracting prefabBackgroundTemp TweenFade serialized values from native resources.assets with research UnityPy venv (.scratch/round36-extract-fade.py). No GameObject named prefabBackgroundTemp directly in resources.assets object dump; likely referenced via AVGBackgroundController prefab field/pathid or separate asset bundle. Exact duration/delay/ease still not recovered; UnityPy type trees for native components often truncated per inspect_newavg output. Did not guess values or ship approximate transition. Next: follow prefabBackgroundTemp pointer from AVGBackgroundController component or dump AVG root prefab bundle. No runtime changes; no commit/push.


## 2026-12-25 (storyline curation: Bloom audit, Isomer POV/EX, Eclipses linear, Polarized EX, CT layout)

- **The Glistening Bloom:** reconciled 38 bundled/placeholder stories into 102 standalone nodes against live mission/Elmo/video evidence: intro, 13 activity-choice phases (57 real location scenes converging into shared Day/Night stories), 10 terminal endings, and 7 optional three-story affinity lanes as separate roots. Fixed official activity titles retained (including intentional repeats); exact Day/Night en-dash titles. Generated maps/cache twice: exits 0/0, hashes identical, src/public catalogs byte-identical, storiesRemoved 0, filesDeleted 0.
- **Isomer:** moved from hand-authored edges.ts to curated generated tree. Kept all 50 local scripts separate: 10 former Branch scripts named EX chapters (Illusory Peace I EX, II EX; Cat and Mouse III EX; Faith of Blood I EX I/II, II EX; Wolf and Owl I EX; Above the Hubbub II EX; Above the Hubbub VI EX I/II) and read linearly between numbered stages. Parts I-III use Dual-style team POV selector flow: Commander at end of Souvenir opens Part I choices (no separate Part I hub); virtual hubs Part II/III POV selector mark later convergence/split points; lane-end prompts other unread team POVs before next Part. Labels: Commander, Task Force DEFY, Angelia; Part IV single unlabelled finale. Runtime src/story/isomer.ts mirrors dualRandomness.ts; navigation/StorySimulator/StoryTeller/StoryChart wired. Timeline follows active team lane, defaults Commander on Souvenir, always includes PV and Credits after Above the Hubbub VI EX II → Reign of Chaos. Lives in src/story/isomer.ts + test curation imports it as single source.
- **Eclipses & Saros:** removed false dead-end canon/split-off treatment; paired Ingress/Egress, Antumbra/Umbra, Mare Crisium/Mare Tranquillitatis, Outer/Inner Lagrange Point are consecutive interpreter parts/paired cuts of one storyline, now one 19-node linear chain (18 edges).
- **Polarized Light:** flattened EX forks: Foam Stabilization I → Foam Stabilization EX → Molding; Escape Acceleration I → Escape Acceleration EX-II → Through the Event Horizon. Official odd I/II/EX titles confirmed from live mission/story tables; all 50 local scripts referenced, no missing local scripts to restore.
- **Continuum Turbulence:** Final Order now row −2 (one lane above Vengeance at −1 and above Red Zone) via dead-end side-fork even-fan symmetry; A New Hope remains canonical row 0. ChartLayout no longer has optional leaf/excursion special case.
- Audit updated in docs/storyline-map-audit.md; tracker regenerated: 296 chapters, naming 66 curated/230 fallback; trees 20 playlist-curated +1 Dual special +5 hand-authored +134 interpreter fallback +48 catalog fallback +88 single. No commit/push/tag/PR.

## 2026-12-25 (goal round 37: AVGBackgroundController pointer search)
- Scanned all 297,508 resources.assets objects for MonoBehaviour typetrees containing prefabBackgroundTemp field: none. AVGBackgroundController/prefabBackgroundTemp root lives in another native bundle (AVG root prefab bundles / StreamingAssets), not resources.assets top-level. Exact TweenFade serialized duration/delay/ease still unresolved; no guessing. Need locate containing .ab via bundle scan or reuse avg-unpacker extracted metadata. Core parity untouched/green. No runtime changes; no commit/push.


## 2026-12-25 (goal round follow-up: Love Bakery)

- Reconciled `event::Love Bakery` as a real choice hub instead of interpreter-linear fallback. Four lead-in stories (Terrible Guest → Secret Worker → Chocolate Workshop → White Celebration). White Celebration forks to ten recipient branches, each Giving Chocolates vignette followed by its paired official side story in interpreter order (`-50-3-2` Lewis → `-50-2-1` Innovative Items, through T77 `-50-3-11` → `-50-2-10` Knew You My Heart More), plus hidden Persica (`-50-3-12`). Wrong-chocolate `-50-3-1` stays in the hub bundle. Branches are terminal in static tree because gameplay returns to hub; no false linear chain or convergence. Encoded via PLAYLIST_STORY_OVERRIDES + PLAYLIST_TREES; recipient nodes keyed by Giving Chocolates primary file and holding vignette → paired side; 15 nodes, 14 edges. Elmo chapter list/IOP + Chinese/English guides confirm recipient-dependent stories/Persica secret. Generator filesDeleted 0.

## 2026-12-25 (home Next chapter targets next unfinished chapter + Resume alongside)

- **Cause:** `ReadingOrderView.nextUnreadAfterLast` started its scan at the last-read chapter's reading-order index, so unfinished earlier chapters were skipped. Its resume banner also used `v-if Resume / v-else-if Next chapter`, hiding Next chapter whenever the last-read node was resumable; home Resume emitted with `autoResumeNext=false`, so StoryTeller showed the extra Resume/Start over prompt.
- **Fix:** `readingOrder.ts` adds `nextUnfinishedReadingEntry(entries, isRead, exclude)`, which scans mandatory entries from the start of reading order and skips optional/bonus entries. ReadingOrderView's `nextUnfinishedChapter` uses it, excluding the chapter already offered as Resume so both buttons are meaningful. `resumeTarget` uses `unfinishedReadingTarget` on the last-read chapter's flow keys; the banner now renders Resume and Next chapter together (Resume primary, Next chapter secondary when both exist). `resumeStoryFromHome` sets `autoResumeNext=true`, so home Resume restores the saved interpreter line directly with no prompt; card/menu opens still prompt once.
- **Verified:** targeted vitest 4 files / 64 passed (reading-order, reading-checkpoint, reader-behavior-regressions, event-media-once); `pnpm type-check` exit0; eslint on changed files exit0; `pnpm build-only` exit0. Live headless Edge probe `.scratch/reading-resume-probe/probe-next-unfinished.mjs`: finished last-read Ch3 + unfinished Ch2 -> banner `Last read` / `Next chapter` scrolls to Ch2 card; unfinished Prologue last-read -> banner `Continue reading` with `Resume` + `Next chapter`, Next scrolls to Ch1, Resume opens exact saved Prologue node/line with empty overlay and advances to a new line. Full suite 5208 passed / 4 failed (all pre-existing chart/graph catalog failures: chart-cache Love Bakery, chart-layout corridor + Lorenz, gf-graph Isomer hub). Fonts left untouched per user. No commit/push.

## 2026-12-25 (goal round: Love Bakery doll POV, Permitted linear, Quantum ED split, canon restriction)

- **Love Bakery:** replaced bundled recipient nodes with 25 separate nodes and a doll-named POV selector at end of White Celebration. Giving Chocolates nodes are named directly for the doll (Lewis, Falcon, Type 79, Type 97, Hunter, LWMMG, K5, M1 Garand, P22, T77), followed by official separate side-story nodes; Persica is hidden final lane offered after all ten dolls. Lane completion prompts every unread doll POV. No map lane-label overlay. Timeline follows lead-ins + active doll lane. Runtime src/story/loveBakery.ts mirrors Isomer POV flow; navigation/StorySimulator wired. 25 nodes, 24 edges.
- **Permitted! Reloading...:** curated explicit ten-chapter linear Elmo/IOP chain (9 edges); three one-line Campaign 62 combat tutorials excluded as non-narrative. Now counted curated names/tree.
- **Quantum Fluctuation ED:** backed up and split -77-a-46.txt at ED2 boundary (1-based line350) into original Perfect World ending at line348 and new -77-a-46-postcredits.txt (EN+CN) phone-call epilogue. Event ED media node inserted between Perfect World and Post-credits; Re; follows Post-credits. Timeline mirrors midpoint; terminal ED append suppressed. ED2 inline cue removed from pv-cues metadata (remaining ED1 inline); pv counts updated total43/cutscene20/distinct23. Generator restores Post-credits node from CREDITS_POST_STORY_FILES.
- **Canonical styling:** chapterHasDeadEnds now only returns true for CT. Lorenz Butterfly no longer gets canonical-line/split-off layout; Bloom/Love terminal lanes are ordinary branches. Eclipses/Lorenz tests updated.
- **Quantum placement audit (not yet changed):** IOP Story stages E1-E21, Elmo chapter list, interpreter, live DB and mission/story tables all interleave the four questioned stages in numeric campaign order: E3 Past The Infinite Darkness (-6), E5-6 Real Folk Blues I/II (-10/-12), E9 My Very Best Friend (-18). Saved Shoul video playlist moves all four after Re; under Bad Ending headings. Local scripts confirm each is a failed-timeline bad-ending terminal/what-if (-6 ends BAD ENDING01; -12 ends BAD ENDING02 then what-if; -18 ends BAD ENDING03 then what-if). IOP Summary describes failed timelines observed by Dandelion, not mainline chronology; placement decision pending.
- Tracker regenerated: names 68 curated/228 fallback; trees 22 playlist-curated +1 special +5 hand +133 interpreter fallback +47 catalog fallback +88 single. Build maps twice exit0/0 hashes identical, filesDeleted0/storiesRemoved0. No commit/push.

## 2026-12-25 (goal round 38: native BIN_SlowIn background fade restored EN+CN)
- Recovered exact native TweenFade 229053 on BackGroundTemp GO 13354 (resources.assets): from=0,to=1,usefrom=1,toOriginal=1,duration=1.5s,delay=0,easeType=0(Ease.Unset->default OutQuad u*(2-u)),switchMode=1. AVGBackgroundController.BackgroundSlowIn clones BackGroundTemp, parents under controller, TweenFade.Play() (adds CanvasGroup alpha1, sets alpha0, DOFade to OriginalAlpha 1), ChangeBackgroundImage(cloneImage,new BIN); invoke constant at VA0x183D0F1DC bytes 0000c03f = 1.5f (round35 1.0s note was misread). At 1.5s OnBackgroundSlowInFinish calls PlayEffect2 (installs new BIN on base Image) then destroys clone. Net: incoming BIN fades over old background alpha0->1 OutQuad 1500ms, seamless handoff.
- Added src/story/binSlowIn.ts pure constants/sampler, src/data/native-bg-slow-in-cues.json (7/7 EN raw86-91,94 -> compiled bg lines408/414/418/424/428/434/460 exact URLs), injectCgEffectTags bin-slow-in, StoryTeller wall-clock overlay/rAF + seamless promote, StoryScene incoming overlay img above old base, camera-shake/reduceMotion control, finish on advance/hold skim and disable, cancel on reset/snapshot/unmount.
- Regenerated cn-effect-cues.json with current generator: bin-slow-in 7/7 mapped to CN lines414/420/424/430/434/440/466; also synced box-gone-last tokens etc -> totals 43070/42826/244; updated test/cn-effect-injection.test.ts. New test/bin-slow-in.test.ts 4 tests.
- Checks: related 17-file batch 143/143 passed; new+adjacent 5 files50 tests passed; ESLint agent-edited files exit0; build-only exit0 (33.68s) on our final runtime edits; a later rebuild was blocked by concurrent external src/story/covers.ts mid-edit missing COLLECTION_PORTRAIT_CROP export, and type-check reports only that same external covers.ts(292) dollX CoverCrop error; it remains (StorySimulator narrowing/annotation errors fixed in passing; unused imports removed). Full tracked suite 5208/5219, 11 failures all external catalog/cue-inventory generator drift (cgdelay-gate, chart-layoutx2, common-effect-coverage, gf-graph, global-avg-motion-cues, global-sfx-coverage, pv-cues, pv-runtime, reading-progress-weight, storyline-maps). SlowIn not in failures.
- Docs updated docs/avg-parity.md Goal round38 + docs/quantitative-parity.md binary-derived timing table. Still open for this effect: live DOM trace + archived native-frame pixel certification not captured (dev server not running). No commit/push.

## 2026-12-25 (POV lane-end prompt offers every unfinished POV choice, stage top-to-bottom order)

- **Cause:** Isomer, Love Bakery, and Dual Randomness completion helpers already returned every unread other lane (`unreadOtherLanes`), but `StorySimulator.nextSuggestion` rendered only `unreadOtherLanes[0]`, so ending a POV during a 3+ lane split offered one specific teammate/recipient instead of the selector's remaining choices.
- **Fix:** Added shared selector/lane-end choice builders `isomerPovChoice`, `loveBakeryPovChoice`, `dualRandomnessPovChoice` so labels and first-unread targets stay identical to the start-of-split selectors. At a lane end with more than one unfinished lane, `nextSuggestion` now renders all remaining selector choices as POV buttons (`alternativeBranches` plus optional `alternativeLabel: 'Choose a POV'` supported in `StoryTeller`); single remaining POV keeps the existing primary button, and completed parts still continue to the next Part/credits. Named POV splits also stop unread-first reordering and keep the stage selector's top-to-bottom lane order (Isomer Commander/DEFY/Angelia, Dual Commander/Angelia, Love Bakery Lewis..T77/Persica, Longitudinal hubs), removing finished lanes from end prompts; partially read unfinished lanes resume at their first unread node.
- **Verified:** `pnpm exec vitest run test/branch-timeline.test.ts test/dual-randomness.test.ts test/branch-selector-prompt.test.ts test/longitudinal-strain.test.ts --exclude ".scratch/**"` 4 files / 27 tests passed. `pnpm type-check` exit0; eslint on changed files exit0; `pnpm build-only` exit0. Live headless Edge probe `.scratch/pov-end-probe/probe-pov-choices.mjs`: Love Bakery Lewis end card title `Lewis POV complete`, heading `Choose a POV`, nine remaining doll buttons in stage top-to-bottom order (Lewis absent), clicking `Read Type 79's POV` opened `-50-3-4.txt`; Isomer Part II DEFY end card title `Task Force DEFY POV complete`, buttons `Read Commander's POV` + `Read Angelia's POV` top-to-bottom (DEFY absent); with Lewis+Falcon finished and Type 79 ending, end card showed exactly `Read Type 97's POV`, `Read Hunter's POV`, `Read LWMMG's POV`, `Read K5's POV`, `Read M1 Garand's POV`, `Read P22's POV`, `Read T77's POV` in stage order (Lewis/Falcon/Type 79 absent). Final after ordering change: same 4 files / 27 tests passed, `pnpm type-check` exit0, eslint on changed files exit0, `pnpm build-only` exit0. Full tracked suite run: 5214 passed / 9 failed, all unrelated generated catalog/cue-inventory drift (cgdelay-gate, chart-cache, chart-layout, common-effect-coverage, gf-graph, global-avg-motion-cues, global-sfx-coverage, node-titles, reading-progress-weight); no POV test failed. No commit/push.

## 2026-12-25 (chapter-free node titles in stage selector and timeline)

- **Cause:** Stage chart story nodes and timeline route steps used raw catalog `story.name`; `StoryEntry.title` also built a "Chapter - Story - Part" fallback used by no-route one-story/skin timelines. Ten chapters had literal chapter-name collisions in graph labels (including short G36/FAL names and possessives); generic timelines repeated chapter names on every skin entry.
- **Fix:** Added `storyNodeTitle(chapterName, story)` in `src/story/display.ts`: display-only removal of raw/short/display chapter phrases with token boundaries and possessives. Explicit aliases only where stripping leaves nothing/dangling fragment: Silent Sandtable -> Prologue; Battle Voice Extras -> Voice Fragments; Operation Rabbit Hunt final -> Finale; Type 92 -> Memoir 1-4; Type 56-1 -> A · Memoir 1-4; G36 -> 50 Days; G36C -> Burning-Eyed. Generic leftovers: Theater -> Briefing, FAL -> Summer, Ameli -> Receive. Wired buildStageChartGraph, navigation StoryEntry/route titles/custom POV routes, branches route/choices, StorySimulator timeline/header/browser titles, StoryList menu labels. Catalog story names untouched.
- **Love Bakery lint:** eslint --fix formatted `src/story/loveBakery.ts`; targeted eslint clean.
- **Verified:** `pnpm exec vitest run test/node-titles.test.ts --exclude '.scratch/**'` 4/4 pass (all stage graph nodes, every entry timeline/route/branch title checked against chapter identity; specific aliases + catalog unchanged). Focused 12 files: 151/152 passed; only failure is unrelated concurrent generator rename `anniversary/65.txt` 416 -> HK416 in test/storyline-maps.test.ts (generator CANONICAL_DOLL_NAMES modified concurrently; our display-only labels do not touch catalog identity). `pnpm type-check` exit0, targeted eslint exit0, `pnpm build-only` exit0 (2m32). `pnpm build-storyline-maps` twice exit0/0, all four artifact hashes identical, catalogs mirror-identical, storiesRemoved0/filesDeleted0, 3881 nodes/3656 edges. Baked chart `-77-1-1.txt` label is now Prologue. No commit/push.

## 2026-12-25 (Quantum midpoint ED continuation and Re; bonus finale offer)

- **Midpoint ED:** `currentMediaNavigation` now intercepts a non-start (`song`) media for `EP. 15.9 Quantum Fluctuation` before the generic reading-order fallback. Both `ended` and `skip` go through `EventMediaView` -> `next.key` -> `handleNavigate` -> `Post-credits` (`-77-a-46-postcredits.txt`), not the standalone `Finale PV` Bonus. Label `Continue to Post-credits`.
- **After Re;:** `chapterEndMedia` at QF event end now returns the first `finaleMediaLinks()` wrapped with title `Bonus: Finale PV`; it no longer returns `[]` or duplicates the midpoint Event ED. Same end-media button slot normal events use for ED; clicking navigates to `event-media:Finale PV:pv:0`.
- **Tests:** new `test/quantum-media-flow.test.ts` 3 tests; with event-media-once, stage-chart-media, event-media, node-titles => 5 files / 31 tests passed. Targeted eslint clean. `pnpm build-only` exit0 (1m52).
- **Concurrent-workspace notes:** `pnpm type-check` currently reports only external test errors (`test/collection-portraits.test.ts` type89 possibly undefined; `test/storyline-maps.test.ts` steel possibly undefined) added by other agents; no errors in our touched src/tests. Cache check upToDate true at 297 chapters/3882 nodes/3656 edges. Other agent replaced StoryList with homeCatalog drawer during this round; earlier menu-label wiring was overwritten, but required stage-selector graph and timeline titles retain storyNodeTitle. Docs corrected to no longer claim menu labels use it. No commit/push.

## 2026-12-25 (sidebar menu mirrors home tabs)

- **Root cause:** `StoryList.vue` built non-reading sections from the raw generated catalog (`chapterPresets`) with nested chapter -> story -> parts children and a synthetic Stage selection entry, while Reading order alone used the curated `navigation.readingOrder` tree. That exposed story parts and character-grouped skin chapters that home never renders as cards, and left Neural Upgrade in catalog order instead of home's alphabetical order.
- **Fix:** added `src/story/homeCatalog.ts` as the single source for `HOME_TABS`, home chapter lists (`homeLibraryChapters`, alphabetical for upgrading), individual skin cards (`HOME_SKIN_CARDS`), card label composition, and the drawer tree (`homeMenu`). `ReadingOrderView.vue` now consumes the same tabs/card lists. `StoryList.vue` renders `homeMenu(props.section)` directly: reading order = saga -> entries; library tabs = one leaf per home chapter card with matching label/progress; Skins = one leaf per individual skin card (160, matching home order). Sidebar chapter selection follows home card targets (resume unfinished / first unplayed PV / canonical start, reset finished); skin leaves open their exact story key. Selected-key lookup highlights the current chapter/skin card. Stage selection no longer appears in the drawer (the reader chart modal remains).
- **Verified:** new `test/home-sidebar-parity.test.ts` 7 tests; targeted 6 files / 56 tests passed (home-sidebar-parity, mobile-layout, reading-checkpoint, event-media-once, reader-behavior-regressions, main-page-node-counter). `pnpm type-check` exit0; eslint on all touched files exit0; `pnpm build-only` exit0. Live headless Edge probe `.scratch/sidebar-probe/probe.mjs`: drawer card counts equal home per tab (reading backend entries 74 with collapsed sagas, main 51, events 19, collabs 10, neural upgrade 82 alphabetical, bonding 4, anniversaries 2/2/3/3, Letters 3, Skins 160). `.scratch/sidebar-probe/interaction.mjs` + `selected.mjs`: clicking Main Story "Chapter 3 - Silence" opened `3-1-1.txt`, clicking a Skins leaf opened `skin/301.txt`, and current Main Story chapter showed `n-menu-item-content--selected`. Full suite: 88/95 files pass, 5244/5251 tests pass; 7 failures are pre-existing unrelated generated cue/catalog drift (cgdelay-gate, chart-layout, common-effect-coverage, gf-graph, global-avg-motion-cues, global-sfx-coverage, portrait-effects). `pnpm lint:check` has pre-existing unrelated errors in StoryTeller.vue/build-cn-effect-cues.ts/build-collection-portraits.ts/build-storyline-maps.ts/playlist-curation.test.ts. No commit/push.
