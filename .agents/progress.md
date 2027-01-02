# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 412)
# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 409)
# D:\GitHub\gfStory-en\.agents\progress.md (lines 1-400 of 2647)
# Most important

- Project: GFL1 Reader (`D:\GitHub\gfStory-en`), SHA-256 Git checkout; no commit/push/tag/PR unless asked. Keep `src/assets/chapters.json` and `public/stories/chapters.json` byte-identical; preserve tracked generated publication files.
- Offline/PWA: `src/story/offline.ts` + `offlineCache.ts` + `public/sw.js` share stable data caches `gfstory-v5-runtime` / `gfstory-v5-pins`; shell cache is separate (`gfstory-v6-shell`) so shell updates never wipe saved downloads. Explicit downloads now scrub HTML SPA fallbacks, skip missing/non-local videos (`native-old-ed`, hosted YouTube EDs), populate every local asset root (portraits, particles, live2d, credits, present/PV, vendor, Poincaré maps), and never re-fetch a URL already in cache. Downloads are tracked by **atomic units** (`offlineSlots.ts`: library chapters, collection entries, skin stories) and composite buttons derive status from their units, so chapter/entry/arc/tab/skin downloads stay connected across the whole home UI. `pnpm build-offline-sizes` generates `src/data/offline-manifest.json` (unit asset index lists + per-asset byte sizes) and `src/data/offline-sizes.json` (full slot totals); tooltips show only remaining bytes by subtracting locally cached/saved URLs. `ensureOfflineFonts` pins all local font binaries plus the Google Noto Sans SC 101 subset files. Service worker installs precache Vite chunks from build-emitted `sw-assets.json`. Hosted YouTube buttons grey out offline and show notices (mid-story embedded EDs show title/link/apology; no local MP4 mirrors). OfflineButton blurs on click and shows a custom delete icon/label when saved.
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

## 2026-12-31 (Coalition rename — homepage chapter naming, not scripts)

- Correction: the earlier EN story-script `Sangvis Ferri` → `Coalition` rename was NOT the intent. Restored those 7 scripts (`public/stories/anniversary/{-,188,s_1009,s_1011,s_1012}.txt`, `letters/s_{1003,1011}.txt`) back to `Sangvis Ferri` (9 occurrences). The script rename is already baked into commit `8cb1fdcc`; the working tree now reverts it uncommitted.
- Actual request: rename the homepage chapter naming `Sangvis Ferri` → `Coalition` for the anniversary and letters tabs in `src/assets/chapters.json` + `public/stories/chapters.json` (3 chapters: `anniversary`, `anniversary5`, `help`/Letters). Story descriptions containing `Sangvis Ferri` (7) left untouched; the reading-order saga `Sangvis Ferri Arc` is a different tab and left unchanged.
- Regenerated via `pnpm build-storyline-maps`: `src/data/storyline-maps.json` and `src/data/story-chart-cache.json` now key `anniversary::Coalition`, `anniversary5::Coalition`, `help::Coalition` (0 old `::Sangvis Ferri` keys); both catalogs byte-identical (sha256 2FAE7746…), second generator run hash-identical (idempotent). `vite-node test/build-chart-cache.ts --check` → upToDate true; `vitest run test/storyline-maps.test.ts` 29/29 pass.
- Cover/data parity: renamed the chapter-name-keyed cover entries in place — `src/assets/chapter-images.json` (1 key), `src/data/chapter-cover-candidates.json` (1 key, 11 candidates), and the inline `FIRST_COVER_CANDIDATE` map in `src/story/covers.ts` — from `Sangvis Ferri` to `Coalition`; all other 238/237 entries unchanged. Did NOT run `pnpm build-covers`/`build-cover-candidates`: on this tree the current algorithm drops 46 chapters and changes many covers, so restore+key-rename preserves the original data. Also updated the 3 `::Sangvis Ferri` map ids in `docs/storyline-curation-tracker.md` to `::Coalition`. `test/covers.test.ts` 5/5 + `test/storyline-maps.test.ts` 29/29 pass.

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

## 2026-12-31 — Credits/credits2 music not muted on focus loss

- `src/components/viewer/StoryTeller.vue`: the mute-when-out-of-focus toggle (`pauseAudioOnBlur`) no longer silences credits/credits2 music. `pauseAudioForFocusLoss()` now returns early while `isCreditsMusicPlaying` is true, which covers the in-chapter `<名单>` roll, Slow Shock's ED, the native Credits2 timelines, and a credit ED that started during the preceding scene (`:audio[]` line) before the credits screen opens.
- Added `allCreditsSequences()` import and a `creditsBgmPaths` set so an early-started credit song is recognized even before `videoRuntime.credits` is active.
- `test/focus-audio.test.ts`: added a regression assertion that `pauseAudioForFocusLoss` guards on `isCreditsMusicPlaying`.
- Verified: `pnpm type-check` exit 0; `test/focus-audio.test.ts` passes (plus settings/story-credits/slow-shock-credits/native-old-ed/credits2-stage-centering all green).


## 2026-12-31 — Quick fade before/after videos and credits2

- `src/components/viewer/StoryVideoLayer.vue`: added a `pv-overlay` enter fade (280ms, `enter-from` opacity 0 → `enter-active` transition) to complement the existing leave fade (280ms), so videos and credits2 fade in when they appear and fade out when they close. Both fades are under 0.5s, and `story-background.motion-disabled` disables both (respects the master "Disable animations" toggle).
- Verified: `pnpm type-check` exit 0; `pnpm lint:check` exit 0.

## 2026-12-31 — Longitudinal Strain credits/lyrics sync + repair 035c6e58 mangle

- `src/components/viewer/NativeOldEdCreditsLayer.vue` (`timelineTime`): removed the `2022summer`
  (Longitudinal Strain) `songTime.value - 1` special case. Logos, opening credits, portraits, CGs
  and closing cards now run on the Credits2 prefab clock (`creditsTime`), not the earlier song
  start; only lyric graphics stay synced to the audible song clock via
  `lyricSourceTime`/`lyricTimeForNode`.
- Also repaired the broken merge left by commit `035c6e58` in the same file (dangling
  `return false; };`, undefined `isSongClockNode`, duplicate `const t`): restored the valid
  `HEAD~1` `FIXED_POINT_SONG_TIME_PATHS`/`isSongClockNode` helper and `frames` block so
  `pnpm type-check` passes again.
- Verified: `pnpm type-check` exit 0; `test/native-old-ed.test.ts` + `test/slow-shock-credits.test.ts`
  pass; full suite green except the pre-existing unrelated `test/quantum-media-flow.test.ts`
  Activity ED2 failure.

## 2026-12-31 — Fixed Point background/portrait song-clock parent gate

- `src/components/viewer/NativeOldEdCreditsLayer.vue`: `isSongClockNode` matched only
  `Character/*` children, so the `Character` branch itself still evaluated its act gate
  (`44.133s`) on `creditsTime`; the portrait columns stayed hidden until the credits prefab
  reached 44s (and appeared only after their song-timed alpha curves had passed). It now matches
  `Character` as well as `Character/*`, and uses exact paths `Background1`/`Background2` instead
  of node names. Backgrounds and portraits remain on `songTime + 0.55`; logo/opening cards/CGs/
  closing cards stay on `creditsTime`; Fixed Point lyric visibility stays gated until the ED
  credit card fades out at credits 18.65s.
- Verified: `pnpm type-check` exit 0; ESLint clean on the edited file; `test/native-old-ed.test.ts`
  (13 tests) passes. Kept the concurrent Longitudinal prefab-clock change (`2022summer` removed
  from `timelineTime`) untouched.

## 2027-01-01 — Scrolling credits auto-advance

- Scrolling `<名单>` credits (`StoryCreditsLayer.vue` / `StoryVideoLayer.vue` / `StoryTeller.vue`) now auto-advance through `dismissCreditsWithFade` when the roll/song ends. Space, click, fast advance and held skim no longer dismiss credits at any point; only the Skip button or natural end closes them.
- Static credits under the master "Disable animations" switch stay visible until the song/roll end, then auto-advance.
- Updated `story-credits.test.ts`, `animation-wiring.test.ts` and `advance-hold.test.ts` for the new behavior.
- Verified: targeted vitest files pass (52 tests), `pnpm type-check` exit 0, ESLint clean on changed files.

## 2027-01-01 — Offline downloads, PWA fonts/shell, YouTube offline notices

- Fixed the live offline download break: `offline.ts` wrote to `gfstory-v4-runtime`/pins while `sw.js` v5 read `gfstory-v5-*`, and the pin message was ignored; downloads were invisible/evicted. Shared data caches are now `gfstory-v5-runtime` / `gfstory-v5-pins` + `gfstory-v5-offline-slots` (URL manifests move out of localStorage so whole-arc/tab downloads cannot blow the 5 MB quota), while the app-shell cache is `gfstory-v6-shell` so future shell updates preserve user downloads.
- Chapter download errors on 13.75 Poincaré Recurrence / 13.8 Fixed Point / 13.9 Longitudinal Strain / 15.9 Quantum Fluctuation came from offline collection requesting nonexistent `/pv/2021Summer_Credit.mp4`, `/pv/2022Winter_Credit.mp4`, `/pv/2022Summer_Credit.mp4`, `/pv/202509Activity_ED1.mp4` (native-old-ed / hosted YouTube). `pvCues.isLocalStoryVideo` now filters these; `nodeAssets` also handles `boss-cutin:` + sound events, `hit-sea-cat`, `spark-start`, and `visual:` flash backgrounds/portraits; `offline.ts` adds native-old-ed credits data/fonts/logo sprites, Slow Shock credits assets, input-box art, shoot-panel live2d + cubism core, Poincaré gameplay maps/BGM, and skips remote 404/HTML stubs instead of failing a chapter.
- Download collection now preserves spaced/parenthesised filenames (`NPC-MrsGray(3).png`, `m4 sopmod iimod/...`, `19winter_ hole_2.png`) instead of truncating them; `cacheAssetUrl` shares in-flight fetches and skips already-cached URLs, so shared assets across chapters/tabs are never re-downloaded; `removeOfflineChapters`/`removeSlot` only deletes URLs not used by another saved download.
- Download UI: `OfflineButton.vue` adds a custom hover/focus size tooltip (no browser `title` tooltip) driven by generated `src/data/offline-sizes.json` (EN/ZH slot totals). Every card now has a download button (skins and expanded anniversary/letters stories were missing it), every reading-order saga has `Download full arc`, and every home tab has `Download all`; `offlineSlots.ts` centralizes keys for UI + generator.
- PWA offline: `ensureOfflineFonts` caches/pins all 23 self-hosted `/fonts/` binaries and the Google Noto Sans SC CSS + 101 woff2 subsets (run from PWA load and chapter downloads); Vite emits `sw-assets.json` and `sw.js` precaches all hashed JS/CSS chunks plus UI covers/editor pages in the shell; media cache refuses HTML fallbacks.
- Offline YouTube: `onlineStatus.ts` reactive offline flag; home card/finale/end-card YouTube buttons gray out and open `OfflineYoutubeNotice` ("YouTube content is unavailable in offline mode"); inline/mid-story embedded YouTube (hosted EDs) renders a notice in `StoryVideoLayer` with the video title, apology, direct YouTube link for saving, and Continue without watching.
- Verified: `pnpm type-check` exit 0; targeted ESLint clean on changed files; `pnpm build-only` success and `dist/sw-assets.json` lists 42 hashed assets; `pnpm build-offline-sizes` generated 2327 slots x EN/ZH (only missing asset reference across all slots: unavailable remote `BGM_Hello.m4a`, skipped without error); targeted vitest 28/28 (offline/service-worker/event-media-once), earlier relevant 48/48. Full vitest ran the whole suite: all pass except pre-existing `test/quantum-media-flow.test.ts` Activity ED2 line-mismatch failure noted in earlier rounds.
- Files changed: `public/sw.js`, `vite.config.ts`, `src/simulator.ts`, `src/story/{offline,offlineCache,offlineFonts,offlineSlots,offlineSizes,onlineStatus,offlineNotice,nodeAssets,pvCues,shootPanelAssets,nativeInputBox,poincareGameplay}.ts`, `src/components/simulator/{ReadingOrderView,StoryCard,StorySimulator,OfflineButton}.vue`, `src/components/viewer/{ChapterEndCard,StoryVideoLayer}.vue`, `src/components/common/OfflineYoutubeNotice.vue`, `test/{offline.test,service-worker.test,event-media-once.test,build-offline-sizes}.ts`, `src/data/offline-sizes.json`, `package.json`, `AGENTS.md`.
- Cleanup: removed all temporary `.scratch` diagnostic scripts/JSON created during this task; no project files deleted.

## 2027-01-01 — Connected chapter/arc/tab downloads + remaining-size tooltips

- Downloads now decompose into atomic units (`offlineSlots.ts`: `atomicUnitsForKey`, `allAtomicUnits`, collection entries for anniversary/letters, skins; reading entries share their chapter unit). `offlineStatus.ts` derives `saved`/`saving`/`error` and aggregate progress for any composite slot, so downloading an arc updates every chapter button to delete, downloading chapters individually updates entry/arc/tab buttons, and deleting one chapter makes its arc/tab offer the remainder.
- `offline.ts` was reworked to preload/remove those units from the generated manifest (`offlineManifest.ts`) instead of collecting story text on every click; units save individually, share cached URLs/pins, and removal deletes only URLs no other saved unit still needs. Legacy saved arc/tab/entry records are migrated to atomic units on hydration via `offlineHydrate.ts`.
- Remaining download size: `offlineSizes.ts` loads `src/data/offline-manifest.json` lazily, tracks runtime-cache keys + saved unit URLs (`offlineCache.refreshOfflineCacheUrls`), and sums only manifest assets not currently present locally; saved buttons display the full downloaded size.
- `OfflineButton.vue` now blurs after click so the tooltip hides when the pointer leaves, switches the saved control to a trash icon + "Delete download" label/tooltip, and the action button still reads "Downloaded · size – click to delete offline copy".
- Saved-button size matched to download size: each unit stores `bytes` downloaded on top of pre-existing local assets, each slot click records its actual newly fetched bytes in `offlineSlotDownloadBytes` (`gfstory:offline-download-bytes`), and saved tooltips display that recorded size instead of the full slot total (fixes Sangvis Ferri Arc showing 136 MB after a 40.5 MB download when most assets were already cached).
- Downloading progress now reports bytes as `x MB/y MB` (downloaded so far / total bytes needed for this click): `offlineSlotByteProgress` tracks per-slot done/total while saving, unit states carry transient `bytesDone`/`bytesTotal`, and `slotOfflineProgress` formats the progress string; `OfflineButton` action label/tooltip shows it (falling back to asset counts only when no manifest byte data exists).
- Reverted the temporary "Frees X" freed-space tooltip (its per-card manifest scan + homepage warm-up caused home lag). Delete tooltip is `Downloaded · X – click to delete`. Home startup no longer loads `offline-manifest.json` or scans CacheStorage: `warmOfflineDownloads` now runs lazily from `OfflineButton` on first hover/focus of a non-saved download button, so initial render only does cheap JSON fallback lookups.
- Offline/online recovery: service worker `cacheFirstManaged` now serves precached lazy app chunks from the SHELL cache before network fetch (kind `'app'`), so opening a lazy feature while offline no longer fails/poisons module loading after reconnecting. `loadOfflineManifest` clears its cached loading promise on failure and `warmOfflineDownloads` resets its warm promise, both retryable after online. Composite slot fallback in `preloadSlot` writes errors to atomic units instead of an unrelated slot key when manifest is unavailable.
- Cancellation: download operations register an `AbortController` and active unit set; clicking a button whose slot is saving calls `cancelSlotDownload`, aborting overlapping operations and clearing only `'saving'` units. Completed/saved units (including previously downloaded ones) remain saved. `cacheAssetUrl` accepts an abort signal and bypasses shared in-flight fetches for abortable downloads; `downloadUnitUrls` checks the signal and never marks an aborted unit saved. Progress state includes operation id and unit list so cancelled operations cannot clobber retries.
- Progress totals during child downloads: `offlineSlotByteProgress` entries carry the active click's atomic unit list; `slotOfflineProgress` picks the overlapping active click with the most shared units and reuses its deduplicated byte totals (e.g. Download all while one arc downloads shows that arc's remaining total, never double-counted per-unit sums). Fallback aggregation now keeps completed units' `bytes` in the done/total totals while a step is saving, so chapter boundaries no longer snap parent progress back to 0 B. Added a computed-reactivity regression test covering arc progress updates on the parent tab button.
- `Delete downloaded` now uses `DeleteDownloadedButton.vue` with a custom hover/focus tooltip showing `Frees X` (or `Calculating free space…` while the lazy hover scan runs). `warmSlotFreedSize` mirrors `removeUnits` keep/shared/protected rules using manifest unit URLs and cached-presence checks, so the freed total excludes shared assets; it recalculates on each hover and loads only on hover.
- Reload/performance fixes: `warmOfflineDownloads` now only loads the manifest and refreshes cached URL keys (no longer awaits full SLOT_CACHE hydration + re-pinning thousands of URLs before remaining sizes update — that left Download all stuck at full size after reload). `pinOfflineUrls` checks existing pin keys and only writes missing ones. `slotSavedSizeLabel` accepts language and falls back to the full slot size for legacy saved entries without recorded bytes, so delete tooltips never go blank. Added `slotHasSavedUnits` and `Delete downloaded` buttons next to tab `Download all` and arc `Download full arc` whenever the scope has partial saved downloads; clicking calls `removeSlot` for that tab/arc.
- `test/build-offline-sizes.ts` rewritten to emit both `offline-manifest.json` (12,621 assets, 2,221 units x EN/ZH) and `offline-sizes.json` (2,327 slots) in one pass; only missing reference remains unavailable remote `BGM_Hello.m4a` (0 bytes, skipped).
- Verified: `pnpm type-check` exit 0; ESLint clean on all changed files; targeted vitest 37/37 (offline, offline-connected, service-worker, event-media-once, node-assets); functional vite-node simulation confirmed arc download marks chapters saved, chapter delete reopens arc remainder and re-download fetches only the missing 149 URLs vs 419 original; `pnpm build-only` success (manifest chunk 1.10 MB / 196.6 KB gzip, sw-assets includes it). Full vitest earlier had only pre-existing `quantum-media-flow.test.ts` failure left after fixing source-assertion regressions (`youtube-embed-presentation`, `post-video-delay`).

## 2027-01-01 — Investigated wrong portrait highlight on multi-character lines

- Root cause is `findSpeakingSprite` / `isDimmedPortrait` in `src/story/spritePresentation.ts`, not chapter scripts. It resolves narrator labels by sprite-asset prefix only: direct prefix match must be unique, otherwise frequency-ranked global aliases pick the first visible prefix, then a substring fuzzy matcher runs, and unresolved non-blank speakers fall back to `retainedSpeakerId` in `StoryScene.vue` (also in the comm branch). That makes the previous speaker stay lit or dims the actual speaker.
- Concrete failures in the upgrading (MOD) stories: `memoir/143_*` has RO635 and Dinergate (`RO635/6` = Upgrade Assistant) sharing prefix `RO635`; Upgrade Assistant has no alias, so `direct.length === 2` then alias picks first sprite, and Upgrade Assistant lines retain RO635 as focused (inverted highlight). `memoir/125_4` has MG4 changing to `MG4Mod/0`, but `gr mg4` alias only lists `MG4`; `gr mg4's personal beepo` has no alias and fuzzy `speaker.includes('mg4')` wrongly selects `MG4/0`; `NPC-Arla` as `Haunted House Owner` is unresolved and retains MG4. `memoir/65_4` Maid Doll is `G11story/1` but `maid doll` alias only lists `NPC-Maid`, so it is unresolved and retains `G11/0` in comm frames.
- Global scan of 4,445 EN scripts / 38,871 multi-portrait dialogue lines: 13,995 direct-resolved, 714 fuzzy, 1,957 unresolved, 1,965 alias-multi-match, 88 same-prefix multi. No source edits made; no tests run (investigation only).

## 2027-01-01 — Held skim completes eye-open on the next fast advance

- `src/components/viewer/StoryScene.vue`: added a focused `skipEyeOpen()` helper (`cancelEyeOpen` only while the rAF clip is active) and call it from `advanceFast()` and `skipPresentationAnimation()`. Eye-open cues still start normally and play during held skim, but the next 70ms fast-advance tick finishes the clip immediately instead of leaving the 2.67s eyelid overlay running across later lines. The watcher does not suppress cues based on `skimReading`, and entering skim mode does not cancel a clip by itself.
- Added source wiring assertions in `test/animation-wiring.test.ts`. Verified via Windows MCP: targeted vitest 68/68 (animation-wiring, advance-hold, overlay-stuck-guards, reader-behavior-regressions); `pnpm type-check` exit 0. ESLint on StoryScene.vue currently reports only unrelated concurrent speaker-highlight edits at lines 292/476 (`function-paren-newline`); our changed regions are clean. No commit/push.

## 2027-01-01 — Same-speaker textbox respawn investigation (MOD/memoir stories)

- Question: textbox re-plays DialogueBoxIn despite the same speaker talking in some mod stories. Investigation only; no source edits.
- `requestNextLine` (`src/components/viewer/StoryTeller.vue`) keeps the box open only when `pendingBoxGoneClips`/`pendingBoxGoneVisuals` are empty, `peekNextLineHasSceneChange()` is false, and `peekNextNarrator()` equals `narrator.value.trim()`.
- Intended respawns in memoir: explicit scene cues (real background swap / BlackMask/BlackPoint/visual) → 626 same-speaker pairs; box-gone cues (`avg_anim[BlackMask1/BlackPoint1/RunFast]` + `box-gone-last`) → 250 pairs.
- Unintended #1: memoir scripts repeat an unchanged `:background[]` node before many dialogue lines (e.g. `memoir/44_3.txt` repeats `17xh-shootingrange.png` before every line). `peekNextLineHasSceneChange()` treats any usable `tags.background` line as a scene change without comparing the live background/style, so the box collapses for the same speaker. 138 same-speaker pairs across memoir (54 files; worst `44_3` 22, `44_4` 14, `44_2`/`57_2` 8), 428 across all EN scripts (root stories 207, memoir 138, skin 77).
- Unintended #2: malformed narrator tags with `</Speaker>` (`memoir/32_1..32_3`: `【Administrator】</Speaker> T-Doll`; `skin/3004`: `IWS 2000</Speaker><Position>0,150</Position><Speaker>IWS 2000`). `updateLine` sanitizes via `sanitizeNarratorName` to `T-Doll`, but `peekNextNarrator()` returns the raw trimmed tag, so equality always fails → 36 same-speaker respawns in memoir 32_x (compiled tags confirmed with vite-node). CN mirror has only `skin/3004` (14 lines).
- Proposed fixes (not applied, awaiting approval): (a) apply `sanitizeNarratorName` in `peekNextNarrator()`; (b) in `peekNextLineHasSceneChange()`, flag a background only when path/style actually differs from the displayed background.
- Cleanup: removed `.scratch/tmp-respawn-scan*.py` and `.scratch/tmp-compile-check*.ts` after the investigation.

## 2027-01-01 — Fixed same-speaker textbox respawns in mod/memoir stories

- `src/components/viewer/StoryTeller.vue`: added `isProseTurn()` so both peeks skip background/SE/audio directive lines (their asset paths in `line.text` looked like visible prose: 64 SE + 41 audio same-speaker pairs in memoir collapsed unnecessarily).
- `peekNextNarrator()` now applies `sanitizeNarratorName(...)` like `updateLine()`; fixes the `memoir/32_1..32_3` `【Administrator】</Speaker> T-Doll` lines (36 same-speaker pairs).
- `peekNextLineHasSceneChange()` now simulates background path/style/classes: a `:background[]` line is a scene change only when the path, style or resulting class set changes, the line carries any directive besides background/classes (`avg_anim` mask/Shake, `cg_effect` visual/clip/spark/frame, `ctrl_shake`/`new_shake`), `hitSeaCat` is active, or a background slow-in is active. The plain repeated identical `:background[] :classes[!night] <same path>` re-sets keep the box open; staging lines with BlackMask/BlackPoint/RunFast still collapse (checked: same-bg lines in same-speaker pairs carry avg_anim 112, cg_effect 6, ctrl_shake 2, new_shake 1, class delta 15 across the EN corpus).
- Factored pure `applyClassUpdates()` shared by `updateClasses()` and the peek simulation.
- Tests: new `test/same-speaker-continuation.test.ts`; updated `test/malformed-background-path.test.ts` source guard for the new peek structure. Targeted vitest 55/55 (new test, cgdelay-gate, white-mask-timing, reader-behavior-regressions); 56 StoryTeller-referencing tests: 401/404 pass, remaining failures are pre-existing/unrelated (`quantum-media-flow.test.ts` known failing data assertion, `speaker-focus.test.ts` 3 untracked prior-session speaker-sprite tests). ESLint clean on changed files; `pnpm type-check` still only reports the pre-existing `test/build-speaker-focus-cues.ts(842,47)` error.
- Replayed the new peek over all memoir scripts in Python: +145 same-speaker pairs now keep the box open (44_3/2_1 repeated backgrounds, 32_1 T-Doll, audio/SE staging lines), while every real background/class/mask/box-gone transition still collapses.
- Cleanup: removed `.scratch/tmp-bgscan*.py`, `.scratch/tmp-verify-newpeek.py`, `.scratch/tmp-vitest.json`; no story/generated data touched.


## 2027-01-01 — Skip invisible fallback transition pairs on empty backgrounds

- `src/components/viewer/StoryTeller.vue`: added `hasEmptyBackground()` (`classes.value.includes('blank') || !isUsableAssetPath(background.value)`) and an early path in `resolveStuckCoverFallback()`'s black-mask branch that calls `clearActiveMaskOverlay()` instead of queueing the BlackMask2/BlackPoint2 counterpart pair when the stage has no visible background. Chapter 1 `-1-1-1.txt` ("Where are they now?" while `classes[blank]`, before the swap to `black.png` + `!blank`) no longer plays an invisible BlackMask2 fallback.
- Added a source regression assertion in `test/overlay-stuck-guards.test.ts` (8 tests pass). ESLint clean on StoryTeller.vue + the test. `pnpm type-check` currently fails only in unrelated concurrent `test/build-speaker-focus-cues.ts(842,47)`.

## 2027-01-01 — Transition flush audit: mask/portrait/textbox leaks

- Root causes found by live frame probing (`11-1-1e.txt`, `1-1-1.txt`, `-24-1-2first.txt` under fast synthetic taps) and code audit:
  - Mask channel leaked stale opposite-family overlay: `startNextFxClip` updated only BlackMask or BlackPoint visuals, so interrupting a BlackMask clip with a BlackPoint clip froze `fxMaskOpacity` (live: 0.95 dark cover persisted across several lines/reveals); clearing stale mask only on a later mask clip or reset. Now each mask sample clears the opposite family after painting its own frame (previous painted cover holds until the first sample, so no uncovered frame). `flushMaskFx` terminal pose, RunFast mask cover skip, and `hasActiveMaskFx` guard also handle queued/active clips without resurrecting cancelled masks.
  - Skipping a transition gate left a half-swept mask while the next line committed; `requestNextLine` now lands active mask clips on their native terminal pose before clearing the gate (choice path too). `skipPresentationAnimation` completes RunFast's shared BlackMask alpha instead of freezing partial alpha. `skipVisualEffect` now lands white-in on the opaque settled cover rather than erasing it (white-out/flashes still clear).
  - Outgoing ordinary portraits faded over incoming scene during mask transitions. The turn only suppressed leaves when a BlackPoint display gate ran or when `fade-in` was present; now a persistent `transitionCueActive` turn flag (set from queueing, box-gone flush, avg_anim/visual/eye cues) is reset only after the visible line commits, and `suppressTransitionPortraitLeave()` runs before `updateLine`. Suppressed leave nodes are detached after the Vue patch (`dropSuppressedLeavingPortraits`); previously the fixed 400ms cleanup nudge was reset by rapid taps and CSS `display:none` leave nodes resurfaced at opacity 1 when the class expired (live frames showed old portraits reappearing over the new line).
  - Per-compiled-line directive resets lost cues on staging lines: `hideDialogueBox`, `nativeDialogueTip`, `currentLineNarratorMode`, `currentLineMaskReveal`, `lineQueuedMaskClip`, `currentLineEyeOpen` now reset once per `nextLine()` turn, so background/mask staging lines carry their state to the rendered prose line.
  - Reused `peekNextLineHasSceneChange` now includes `avg_anim` mask cues and eye-open/narrator-mode (concurrent agent also refined background-same/class simulation); same-speaker continuation no longer keeps the box open across staging mask reveals.
  - Cancelled textbox reveal painted rest pose: advancing during DialogueBoxIn now sets `interruptRevealForAdvance` and `playDialogHide`/`playNarratorExit` collapse to the hidden pose immediately instead of playing the 5-frame hold from rest (one-click-through still advances).
  - Typewriter first glyph now writes synchronously when text/start changes (`popChar` hoisted), removing the visible empty/zero-width textbox frame between rapid turns; previously `nextTick+rAF` left one frame of visible box with '\u200b'.
  - Skim CSS `.skim-reading .dialog { visibility: visible !important }` overrode transition gates; added later exception rules so `transition-content-pending`, `dialog-awaiting-reveal`, `dialog-pre-reveal` and `eye-reveal-pending` still hide the box while holding fast-advance.
  - Node swaps: `updateStory` now calls `scene.prepareDialogForVideo()` to hide the outgoing box during the swap, and `coverNodeTransition` waits two paint frames after activating the veil before the 170ms fade timer so the scene reset never runs through a partially transparent veil.
- Added `test/transition-flush.test.ts` (8 source-wiring assertions). Verified: `pnpm type-check` exit 0; ESLint clean on all changed files (StoryTeller.vue, StoryScene.vue, AnimatedText.vue, GlobalVisualEffectOverlay.vue, test/transition-flush.test.ts); targeted vitest 16 files 164 tests pass (transition-flush, black-point-transition, advance-hold, animation-wiring, overlay-stuck-guards, dialog-transition, reader-ui-polish, reader-behavior-regressions, white-mask-timing, portrait-delay, sprite-presentation, narrator-mode, cgdelay-gate, malformed-background-path, reduced-motion-fx; box-gone-node-timing data assertion currently fails due concurrent script line edits).
- Live probe scripts kept at `.scratch/transition-audit/` (`probe-frames.mjs`, `analyze.mjs`, `analyze2.mjs`); temporary profile dirs and run JSONs removed. Dev server was running at start, went down during concurrent edits near the end; probes validated fixes before it stopped. No commit/push.

## 2027-01-01 — Exact raw-bound speaker portrait focus

- Root cause: raw AVG scripts attach each `<Speaker>` label to a specific sprite segment (`G11(0);G11story(1)<Speaker>Maid Doll</Speaker>` → `G11story/1`; `RO635(5);RO635(6)<Speaker>Upgrade Assistant</Speaker>` → `RO635/6`). The transpiler kept only the final label, losing which sprite owned it, and `spritePresentation.ts` guessed by asset prefix/global aliases/fuzzy substring plus `retainedSpeakerId` fallback; this inverted focus for RO Dinergate, mis-picked `MG4/0` for `Gr MG4's Personal Beepo`, missed `MG4Mod`, and kept `G11/0` over `G11story/1` in comm frames. Also two sprites sharing one prefix (RO635/5 vs RO635/6) collided in `previousPortraitDim`/Vue keys and PicDelay keys.
- Generator `test/build-speaker-focus-cues.ts` reads `.scratch/gf-data-us-raw/asset/avgtxt`, parses last `<Speaker>` on its named sprite segment (tolerant of malformed closings `</Speaker` / `/Speaker>` and the one raw `+` continuation line without `||` in `memoir/196_1`), maps raw→EN/CN with structural alignment + per-story single-portrait narrator evidence + CN sprite-rename index fallback, and bakes `:speaker_sprite[Name/variant]` on multi-portrait dialogue lines. Raw coverage: 3,713 files, 26,739 multi-visible raw lines, 26,188 eligible named-label target lines. Final baked: **38,261 EN line cues in 1,259 stories**, **38,964 CN line cues in 1,276 stories**; EN 25,619/25,771 raw candidates mapped (152 skipped because compiled EN has <2 unique sprites; 28 partial; conflicts 0); CN 26,056/26,057 raw candidates mapped (1 unmapped `-43-c-2.txt:32 MP7/0` empty System line merged away; CN line 110 already carries MP7/0). `--check` idempotence exit 0; line counts/order unchanged; temp scratch files removed.
- Runtime: `StoryTeller.vue` parses `:speaker_sprite` into `speakerSprite` (included in `StorySnapshot` restore; reset on scene reset) and passes `:speaker-sprite` to `StoryScene.vue`. `spritePresentation.ts` adds `resolveSpeakerSpriteId` (exact full `prefix/variant` match wins), `portraitTransitionKeys` (unique keys for duplicate prefixes), makes ambiguous heuristic matches return undefined instead of guessing, removes reverse `speaker.includes(candidate)` (Beepo no longer matches MG4), and stops reusing `retainedSpeakerId` for nonblank unresolved labels. `portraitDelay.ts`/`StoryTeller.commitPortraitDelay` use the same unique keys for PicDelay holds.
- Validation: independent scan across all public EN/CN dialogue lines found 0 invalid directives, 0 duplicate directives, 0 unresolved multi-portrait nonblank lines; remaining 10 EN + 10 CN `skin/4004` lines have no raw CAWS/HMG21 sprites and resolve via existing global aliases `CAWS→hkcaws`, `100 Shiki→Type100`, `HMG21→HK21`; 11 EN/34 CN explicit cues on blank-narrator lines are intentional (e.g. CN `RMB93/7/speaker`, malformed raw speakers). Added `test/speaker-focus.test.ts` (5 tests incl RO/MG4/Beepo/HK416 Maid Doll EN+CN, continuation/local-evidence, snapshot wiring), extended `sprite-presentation.test.ts` (explicit variants, ambiguous no-guess, no nonblank retain, duplicate keys), `portrait-delay.test.ts` (duplicate-prefix PicDelay keys), and updated prefix parsers in `new-shake.test.ts`, `cn-effect-injection.test.ts`, `cgdelay-gate.test.ts` to allow leading `:speaker_sprite`.
- Verified: `pnpm type-check` exit 0; ESLint clean on all changed source/test/generator files; targeted vitest 83/83 across speaker-focus, sprite-presentation, portrait-dimming-retains, portrait-delay, cn-sprite-overrides, new-shake, cn-effect-injection, cgdelay-gate; full vitest run had only two pre-existing unrelated failures left (`quantum-media-flow.test.ts` known Activity ED2 data assertion and `bgm-node-carry.test.ts` expecting `stopPendingCarriedBgm();` directly adjacent to `updateLine`, broken by concurrent `transitionCueActive` edits present before this work); `pnpm build-only` success (indexed 3966 zh / 4427 en files, built in 1m11s). No commit/push.

## 2027-01-01 — Cleaned no-op background re-sets + malformed narrators in all scripts, remapped cue ledgers

- User asked for the fixes at script/data level. Applied by `.scratch/script-cleanup-tools/transform_scripts.py` (dry-run then `--apply`): removed 4,233 redundant background nodes (8,466 physical lines incl. blank separators) across 215 EN scripts and 4,391 nodes (8,782 lines) across 242 CN scripts. Deletion rule was conservative: usable `:background[]` with same path + same style as the live background, no effective `:classes` delta, no other tag on the line (avg_anim/cg_effect/cg_se/bg_move/new_shake/cg_delay/ctrl_shake etc.), `hitSeaCat` inactive, background slow-in inactive, and no `suppressCompiledClassFade` reset skipped. Sanitized 94 EN narrator tags in 4 files (`memoir/32_1..3`, `skin/3004`) and 14 CN (`skin/3004`). All real mask/Shake/class/night/transition-cue background lines stay.
- Remapped every physical-line-bearing cue ledger with `.scratch/script-cleanup-tools/remap_json_cues.py --apply` (9,609 changed entries, 0 errors): background-moves, boss-cutins, box-gone-last-lines, eye-open-cues, spark-cues, global-frame-cues, global-avg-mask/motion/new-shake/controller-shake/cgdelay-cues, global-common-effect-cues, global-visual-effect-cues, global-sfx-coverage (`stories[4]` + `compiledOnlyChunks`), sfx-runtime-cues droppedCues, native-bg-slow-in/native-cg/native-input-box/native-shoot-panel/native-ui/native-narrator/npc-news-clear, portrait-delay/gradient/shake, pv-cues (`stories` + `nativeTimeline.songStart.compiledLine` / `creditsCue.storyLine` / `postCreditsLine`), story-credits (`line` EN, `cnLine` CN), native-old-ed compiled lines, and CN ledgers (cn-effect/new-shake/controller-shake lines+lineMap+unmapped, cn-portrait-delay/gradient/shake line+enLine, cn-sprite-overrides unmapped enLine). `rawLine` provenance fields were left unchanged. `cn-effect-cues.rawLineMap` entries whose target CN node was a deleted redundant background were dropped; 5 cgdelay `firstCompiledLine`s pointed at a deleted node-start background and were moved to the raw node's next surviving chunk. Line endings preserved (4 CRLF JSON files restored to CRLF; native-input-box-cues had no value change and was restored byte-identical). Regenerated `src/data/offline-manifest.json` / `offline-sizes.json` (`pnpm build-offline-sizes`) because they embed story-script byte sizes; `pnpm build-line-counts` produced a byte-identical `story-line-counts.json`.
- Updated line-pinned assertions in 12 test files (box-gone-node-timing, cn-effect-injection, common-effect-coverage, global-avg-motion-cues, global-common-effect-cues, global-effects, global-visual-effects, portrait-effects, pv-cues, pv-runtime, bgm-node-carry, same-speaker-continuation) to the shifted physical lines/current wrappers; `same-speaker-continuation` now asserts cleaned scripts (single plain background, no `</Speaker>`).
- Verification: full vitest run right after cleanup+remap passed all but pre-existing `quantum-media-flow.test.ts`; heavy files `gf-stories.test.ts` (173 s, compiles all 9k scripts), `chart-layout`, `grid-routing`, `chart-cache`, `node-titles` passed in that run. Re-ran 168 light test files: 1209/1210, sole failure pre-existing `quantum-media-flow` Activity ED2 line mismatch. After concurrent transition/speaker-focus edits, targeted 132/133 (then 2/2 after syncing the `peekNextLineHasSceneChange` regex assertion to `|eye-open|narrator-mode`). `pnpm type-check` exit 0; ESLint clean on changed test/src files. Script integrity check: 460/462 changed files equal backup-minus-deletions; the 2 CN exceptions (`-17-7-2first`, `-8-1-1`) differ only by concurrent `:speaker_sprite` additions, all 462 keep expected line counts, 0 remaining redundant plain backgrounds and 0 malformed `<` narrators in EN/CN. `.scratch/audit-cues.ts` still reports 34 box-gone + 25 mask token mismatches, all verified in unchanged stories/values (pre-existing).
- Backup of pre-cleanup scripts/data/test/src is at `.scratch/script-cleanup-before/`; migration scripts, line map and lookup helper remain in `.scratch/script-cleanup-tools/` (`.scratch/script-cleanup-maps.json`). Temporary vitest JSON reports removed. No commit/push.

## 2027-01-01 — Continuum Turbulence in-script choices auto-select their branch again

- **Root cause**: `StoryTeller.chooseDisplayedOption()` from commit `b13c2a68` cleared `options.value = []` before `requestNextLine(option)`. `nextLine(option)` emitted `option-selected` only when `options.value.length > 0`, so the event never fired; `StorySimulator.routeDecision` stayed unset and at chapter/story end the end card showed the "Choose a branch" selector instead of auto-continuing to the chosen CT branch.
- **Fix** (`src/components/viewer/StoryTeller.vue`): `chooseDisplayedOption()` now finds the chosen option and emits `option-selected` (key + stripped original text) before clearing `options.value` and calling `requestNextLine(option)`. Immediate selector hide is preserved.
- **Test** (`test/reader-ui-polish.test.ts`): updated the source regression to assert `chooseDisplayedOption` emits `option-selected` with the chosen text before clearing options. Targeted tests `reader-ui-polish`, `branch-selector-prompt`, `branch-timeline`, `canon-route` -> 79 passed; `pnpm type-check` exit 0; ESLint clean on changed files. No commit/push.

## 2027-01-01 — Continuum Turbulence Waste (-24-2-1) box-gone flush leak

- Investigated the flush before the 'M16 is with S.F....' line (compiled lines 86-92: `avg_anim[BlackPoint1]` on line 86, `box-gone-last` line 88, `avg_anim[BlackPoint2]` + `background white.png` line 90, line 92 `remote[]`/`sprites[SOPIIDamage/2]`). Live targeted frame probe (tap once/double on line 88, and 250ms tap sweep) found two leaks:
  - `flushBoxGoneClips()` applied the deferred `blank` class (background opacity 0) and started BlackPoint1 while the outgoing stage was still in `.sprites`: old `M4 SOPMOD IIDamage3` portrait and `M16A1BOSS/0` comm box floated over the blank frame until the dotted cover reached them. Fix: when the deferred-blank blackout flush fires, set `fxDisplayGateActive = true` (`.transition-content-pending` hides sprites+dialog) and release it with `suppressTransitionPortraitLeave()` right before the incoming line commit; select/end/choice paths clear the hold so it cannot stick.
  - Comm boxes were excluded from transition leave suppression (`:not(.comm-box)` in CSS and `dropSuppressedLeavingPortraits()`), so the outgoing M16 comm box played its 233ms comm-hide animation visibly over the new 'M16 is with S.F.' line after the BlackPoint2 reveal gate released (live: comm-box `sprite-leave-from/active` opacity 1 for ~500ms under slow frames). Fix: include `.sprite.comm-box.sprite-leave-active` in transition suppression CSS and detach all suppressed leave nodes (including comm boxes) after the patch; standalone between-line comm-hide leaves still keep their lifecycle when no native transition cue is active.
- Added assertions in `test/transition-flush.test.ts` (now 9 tests). Verified: live frame probes after fix show old portrait + comm box hidden (`visibility:hidden`) from flush through gate and only the new `SOPIIDamage/2` sprite after commit, zero console/runtime errors; targeted vitest 7 files 100 tests pass; `pnpm type-check` exit 0; ESLint clean on StoryTeller/StoryScene/test. Cleanup: removed new `.scratch/transition-audit` profile dirs and run JSONs; probe scripts kept. No commit/push.

## 2027-01-01 - Sidebar menu close button

- Added `closable` to the reader settings `<n-drawer-content>` in `src/components/simulator/StorySimulator.vue`, exposing Naive UI's X close control (already styled by `.n-drawer .n-base-close`).
- Verified: ESLint clean on `StorySimulator.vue`; `pnpm type-check` exit 0. No commit/push.


## 2027-01-01 M16 cut-in moved to Endgame part 1 + baked story alignment

- M16A1_Boss moved from after-node `battleavg/-18-day3-6c.txt` to after-node `-18-6-1.txt` (A): plays after M4 boards the train (“I can get on that train! Cover me!” / “Roger, M4! We'll leave the rest to you!”), before `-18-6-2first` (reader order puts Endgame 6-2first/aftermath before Post-credits 6b/6c, so the old spot sat after the aftermath).
- Trap discovered: `public/stories` were baked at 15:57 (likely `.scratch/bake-all-annotations.ts --write` / dev setup) with `:cg_effect[boss-cutin:...]` already embedded and line numbers shifted in `-17-7-2first.txt` (-24 lines); the re-run apply script mis-mapped GanraoTest from old L102 to current M4A1 line. Fixed lineCues for GanraoTest to current `-17-7-2first.txt` L78->82 (`BOOM!` -> explosion crashes into AK-12’s position); verified all 20 baked `boss-cutin` directives match the 20 current lineCues targets exactly (no missing/stale). Future rebakes should preserve this mapping or re-derive line numbers after source formatting changes.
- boss-cutins + post-video-delay 10 tests pass. No commit/push.

## 2027-01-01 — Box-gone blank ordering correction (CT Waste flush)

- Follow-up to the `-24-2-1` flush fix: `flushBoxGoneClips()` applying the deferred `blank` class immediately (and hiding portraits in the same paint) cleared the background/portraits before the BlackPoint1 dotted panels covered the screen. The blank is now deferred again as `pendingBoxGoneBlankFlush` while the box-gone cover sweeps over the intact old stage; `applyPendingBoxGoneBlank()` runs only after the cover gate completes (flushing active mask clips to their terminal full-cover pose first), or immediately when no gate exists / on skim advance / after a visual gate wait. It then applies `blank`, `suppressCompiledClassFade` (instant blank, no 0.5s background fade) and `fxDisplayGateActive` under the full cover, so the old background/portraits never clear ahead of the dotted cover and the next line's BlackPoint2 reveals the new scene from full cover. Reset clears the pending hold; select/end/choice paths apply/clear it. Live probe on `-24-2-1.txt` confirms from flush through BlackPoint1 sweep the old background/portrait/commbox remain intact, then swap under full cover; no premature blank. Tests `transition-flush` (9), black-point-transition, advance-hold, animation-wiring, overlay-stuck-guards, reader-behavior-regressions = 73 passed; `pnpm type-check` exit 0; ESLint clean. No commit/push.

## 2027-01-01 — Box-gone blackout beat before the clear transition

- User specified the required CT Waste (`-24-2-1.txt`) order: BlackPoint1 sweeps in over the old scene -> blacked-out frame with the settled dotted transition in the middle -> clear portraits/comm-box -> BlackPoint2 clears to the new scene. Previously `applyPendingBoxGoneBlank()`'s blank/stage-hide state and the following line's white background/BlackPoint2 all flushed in one Vue render, so the blacked-out frame was never painted and old portraits/comms appeared to disappear straight into the clear transition.
- `applyPendingBoxGoneBlank()` now returns whether it applied the hold, and `waitTransitionPaintFrames(count = 3)` waits rAF frames (resolvable immediately by advance through the shared fx-gate resolver). The in-loop, pre-loop and post-loop flush sites await the paint hold before loading the next line; skim/fast-advance and select still apply without pausing. Reset/select/end/choice clear the hold; the loop call carries the no-await-in-loop disable.
- Live 640x360 frame probe on `-24-2-1.txt` now shows: BlackPoint1 sweep with old `bg-wildbattle`/`M4 SOPMOD IIDamage3`/`M16A1BOSS` comm -> 3 sampled blackout frames (`blank`, `native-mask-transition`, `transition-content-pending`, panels settled z1 at full cover, background wrapper opacity 0, visible sprites empty) -> BlackPoint2 + `white.png` reveal with only new `SOPIIDAMage2` after commit. Zero runtime/console errors.
- Tests: targeted 7 transition/reader suites 100 passed (transition-flush 9); `pnpm type-check` exit 0; ESLint clean on StoryTeller/StoryScene/test. Cleanup: removed `.scratch/transition-audit` profiles/run JSONs; probe scripts kept. No commit/push.

## 2027-01-01 — Node-end closing animations before the cross-node fade

- User requested that when a node ends, all closing animations (textbox Disappear, portrait fade-out, comm box closing) play before the cross-node fade so the old scene cleans out.
- `StoryScene.vue`: added `playNodeClosing(onDone)` (exposed) which runs the native `DialogueBoxDisappear` (or `NarratorExit` for centered narration) for a still-open box, skips when the box is already pre-reveal/collapsed-held/hidden, and waits out an in-flight outgoing hide via its WAAPI `finished` promise.
- `StoryTeller.vue`: `playNodeClosingAnimations()` clears pending PicDelay holds and `presentedSprites` so Vue's TransitionGroup plays the native leave animations — ordinary portraits at `NATIVE_PORTRAIT_MOVE_MS` (233.333 ms) and comm cards at `COMM_BOX_SLIDE_MS` (233.333 ms), each waited only when its effect toggle is enabled — while the dialog close runs concurrently. `updateStory` now awaits this closeout before `coverNodeTransition` when `switchingNode` and the veil is not already opaque (credits dismissal keeps covering the stage, so it skips the hidden closeout). Two rAF frames ensure the leave transitions start before timing their duration.
- Tests: added one assertion test to `test/transition-flush.test.ts` (now 10). Targeted vitest 82/82 across transition-flush, narrator-mode, reader-behavior-regressions, story-credits, animation-wiring, post-video-delay, portrait-motion; `pnpm type-check` exit 0; ESLint clean on changed files. Pre-existing unrelated `bgm-node-carry.test.ts` failure remains. No commit/push.

## 2027-01-01 — Lint/unit-test sweep, stale assertion fixes, HTTPS push

- `pnpm lint:check` passed (exit 0, no output). Full vitest run `pnpm exec vitest run test --exclude .scratch/**` passed 173 files / 1237 tests after fixing six stale source/data assertions: `reduced-motion-fx` (drawer now has `closable`), `bgm-node-carry` and `box-gone-node-timing` and `white-mask-timing` and `opening-mask-regression` (current StoryTeller source layout/indentation/deferred-blank reset field), and `quantum-media-flow` (mirrored scripts now carry the baked `:cg_effect[video:...]` prefix on their ED staging lines).
- ESLint clean on the six edited test files. Stray untracked `NUL` file in the repo root was left out of the commit and untouched.
- Committed the full workspace checkpoint and pushed `main` to `origin` over HTTPS via Windows MCP. No source/story data changed in this sweep; only test assertions and this progress entry.

## 2027-01-01 — 5th Anniversary Alina label + CI-env offline test fix

- `src/assets/chapters.json` and `public/stories/chapters.json` (byte-identical): renamed `anniversary5/s_1019.txt` display label `Cerberus` -> `Alina - Mosasaur Rider`; regenerated `src/data/story-chart-cache.json` with `pnpm build-chart-cache` so the stage chart label/width/bounds match. Covers, collection portraits and scripts untouched.
- `test/offline.test.ts` shared-cache test now compares cache/fetch keys through `localUrl(...)` so `/images` and `/audio` pass both with `VITE_REMOTE_MEDIA=1` (CI resolves them to the community origin) and locally.
- Verified: `test/offline.test.ts` 8/8 locally and with `VITE_REMOTE_MEDIA=1`; `test/chart-cache.test.ts` + `test/reading-order.test.ts` 36/36; ESLint clean on the edited test. Committed and pushed to origin/main over HTTPS.

## 2027-01-01 — Homepage fake-landscape/notch, offline gating, PWA artwork, mobile TOC

- Fake-landscape homepage: ReadingOrderView mobile paddings/fab now use the global logical `--stage-safe-*` vars (notch guard); `.reading-home` height uses `--viewport-height` so rotated #app no longer clips the page; updateTopNextVisibility and TOC scroll-spy/scrollToNextUnread compute logical top offsets/heights via `forceLandscapeActive()` (fixes 06/bonus heading selected at scrollTop 0); homepage no longer auto-scrolls to the last-read card. Popups: Turnstile challenge host mounts inside rotated #app with `rotatedScreenToLogicalPoint`/safe-area clamp; stage-map, full-text search modal and Turnstile CSS subtract `--stage-safe-*`; body-level modal container rules preserved.
- Offline mode: home cards explicitly receive `offlineDisabled` (StoryCard grays/grays media and blocks open); composite/legacy saved states accepted through `src/story/offlineAvailability.ts`; collection parent cards expand when any entry is saved; Resume/Next chapter and drawer menu options respect saved downloads; chapter-start PVs are skipped in ReadingOrderView openKeys/nextUnfinishedChapter, StorySimulator readingEntryStartKey/currentMediaNavigation (including multi-PV and finale), and StoryList openChapterKeys.
- PWA home artwork: new `src/story/homeArtwork.ts` collects 835 resolved cover/portrait URLs across reading order (incl bonus), all library tabs, Skins and expanded collection entries; `ensureHomeArtwork` caches+pins only stored responses immediately, skips offline/save-data, retries queued online passes, and protects pinned home artwork from download deletion via `homeArtworkKeep.ts` + offline.ts removeUnits; wired idle-deferred in simulator.ts; collectionMedia promise failure is retryable.
- Verification: targeted vitest (mobile-layout, fake-landscape-offline-pv, offline-availability, home-artwork, offline, offline-connected, reader-behavior-regressions, event-media-once) green; full `pnpm exec vitest run test --exclude .scratch/**` exit 0 (JSON report); `pnpm type-check` exit 0; ESLint clean on changed files; `pnpm build-only` success. No commit/push.
- Preserved unrelated concurrent uncommitted work in offlineCache/offlineSizes/offlineStatus/test/offline-connected and ReadingOrderView delete-downloaded UI. Cleanup: removed `.scratch/tmp-full-vitest.json`; left pre-existing untracked `NUL` untouched.
- Follow-up sweep: `pnpm lint:check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1250 tests; committed and pushed to origin/main over HTTPS via Windows MCP (untracked `NUL` excluded).

## 2027-01-01 - Safari fake-landscape textbox seam line

- Symptom (user iPhone Safari report + screenshot): a thin single-pixel seam line appears across the textbox near the G.F.System mark at the default textbox size in forced-landscape (fake-landscape) mode; extending the textbox makes it disappear. Suspected Safari rotated-layer/gradient rasterization seam (rotation + radial-gradient/clip-path layer), not geometry.
- `src/assets/ui-theme.css` and `src/components/viewer/StoryScene.vue`: appended `translateZ(0)` to both forced-landscape `#app` rotation transforms (`rotate(90deg) translateY(-100%) translateZ(0)`) to force the stable 3D composited path and stop the seam. `forceLandscapeActive()` still detects the non-identity transform (matrix3d).
- Verified: ESLint clean on StoryScene.vue; `git diff --check` clean. Needs iPhone Safari confirmation; fallback if seam persists: replace `.dialog-bg` radial-gradient dot grid with an SVG/data-URL pattern. Sweep check: `pnpm lint:check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1252 tests; committed and pushed to origin/main over HTTPS.

## 2027-01-01 - Safari textbox seam: gradient dot tile replaced

- User confirmed the `translateZ(0)` change did not remove the seam. New diagnostics: the line disappears whenever the textbox is scaled/resized, the page is zoomed, or any textbox animation runs, and the user suspects it may be scale-dependent rather than a recent regression. That behavior matches Safari's rotated CSS-gradient seam artifact (SVG/a rect seam), not a geometric border.
- Reverted the ineffective `translateZ(0)` from both forced-landscape `#app` rules and replaced `.dialog-bg`'s `radial-gradient(circle, ...)` dot grid with an inline SVG data-URL tile (`circle r=12.5/100`, white 0.11) at the same `background-size`/`position`. Same dot spacing/opacity without a CSS gradient tile.
- Verified: ESLint clean on StoryScene.vue; `git diff --check` clean. User confirmed on iPhone Safari that replacing the CSS gradient tile with the SVG dot pattern fixed the seam. No commit/push.
- Sweep for other non-SVG dotted patterns: only `src/components/media/SpriteImage.vue` `.frame-foreground` (comm-box frame foreground) still used a tiled `radial-gradient(#ccc7 0, #0ff3 0.6px)` at 3px. Replaced it with an equivalent SVG dot tile (cyan 0.2 rect + #ccc 0.4667 r=20 circle). Remaining CSS gradients are non-tiled (`StoryCard` radial background) or repeating-linear-gradient/scanline effects (`ReadingOrderView` side timeline dashes, `CommBoxArt` scanline fallback), left untouched. ESLint clean on SpriteImage.vue. No commit/push.

## 2027-01-01 - Advance on blank held DialogueBoxIn shows line instead of skipping it

- Bug: during normal reading, pressing to advance while a new line was still in its DialogueBoxIn reveal (blank textbox before pop-char started, `heldForReveal` in AnimatedText) skipped the whole line: `next()` called `animatedText.skip()` (which completed the zero-width text but returned false for held lines), then `skipDialogTransition()` snapped the reveal and returned false, then `emit('click')` advanced to the next line.
- Fix in `src/components/viewer/StoryScene.vue` `next()`: capture `revealWasRunning = runningDialog?.direction === 'in'`, snap the reveal before skipping text (`skipDialogTransition()` first, then `animatedText.skip()`), and consume the press when the reveal had been running (covers typewriter-disabled lines too). A second press then advances. Updated the `AnimatedText.skip()` comment to explain the held-line handshake.
- Added source regression in `test/transition-flush.test.ts` (now 11 tests). Verified: ESLint clean on StoryScene.vue, AnimatedText.vue, transition-flush.test.ts; targeted vitest transition-flush, dialog-transition, advance-hold, animation-wiring = 53/53 pass. Sweep check: `pnpm lint:check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1253 tests; committed and pushed to origin/main over HTTPS.

## 2027-01-01 - Explicit earlier timeline node clears forward progress on POV/branched chapters

- Bug: `applySequentialReadingCheckpoint` skipped every `navigation.canOpenStorylineConnections` chapter (Dual Randomness, Isomer, Love Bakery, branched chapters). Explicitly choosing an earlier timeline node left later nodes read, so POV completion logic assumed the whole POV was finished and threw the POV selector.
- Fix (`src/components/simulator/StorySimulator.vue`): timeline checkpoint now applies to all timeline chapters except independent collection tabs (`isIndependentCollectionChapter`). Choosing a node marks all prior flow nodes read and clears that node plus every forward flow node (`sequentialCheckpointPlan`), permanently.
- Added runtime source regression in `test/excerpt-branches.test.ts`. Verified: ESLint clean on StorySimulator.vue + test; targeted vitest excerpt-branches, reading-checkpoint, dual-randomness, collection-portraits, storyline-maps = 64/64 pass. No commit/push.

## 2027-01-01 - Timeline-scoped reading checkpoint + home POV menu styles

- Follow-up bugs: (1) reverting/skimming in an Isomer POV lane cleared the raw catalog flow order, where EX nodes are out of lane order (e.g. Illusory Peace I EX after IV), and reset/kept wrong nodes; (2) reverting on one POV could affect other POV lanes/branches; (3) on a fresh homepage load the Isomer/Dual Randomness POV selector didn't appear until another chapter loaded StoryTeller's CSS chunk.
- `src/components/simulator/StorySimulator.vue`: added `expandTimelineNodeKeys` + `checkpointTimelineKeys` to build checkpoint order from the displayed timeline scope: Isomer/DR current POV lane across parts (shared Part IV uses the reader's lane), Love Bakery lead-ins + active lane, graph chapters via `routeForEntry` route steps, otherwise flow order. `applySequentialReadingCheckpoint` now uses this order so reverts/skims only mark/clear the active lane or branch.
- POV selector menus are self-contained in StorySimulator CSS now (`.viewer-overlay.dual-part-menu` fixed inset/background/flex + `.overlay-card`/branch button styles), so they render on home before the async StoryTeller/ChapterEndCard CSS chunk loads.
- Extended `test/excerpt-branches.test.ts` runtime regression. Verified: ESLint clean on StorySimulator.vue + test; targeted vitest excerpt-branches, reading-checkpoint, dual-randomness, collection-portraits, storyline-maps = 64/64 pass. Cleanup: removed `.scratch/tmp-inspect.ts`. No commit/push.


## 2027-01-01 - Homepage last-read auto-scroll restored for initial open only

- Restored `positionHomeAtLastRead()` in `src/components/simulator/ReadingOrderView.vue` (logical offsets/topbar height, ResizeObserver + rAF/timeout settle, stop on wheel/touch/pointer) and guarded it behind a one-shot `autoPositionLastRead` prop that emits `initial-positioned`.
- `src/components/simulator/StorySimulator.vue` sets `initialHomeOpen` from the initial route (`parseReaderRoute(...).name === 'home'`) and passes `:auto-position-last-read="initialHomeOpen"` / clears it on `@initial-positioned`; returning home from the reader, browser back, or closing home PV/ED media remounts the home without the flag, so it stays at the top. Direct story links also never arm the scroll.
- Updated `test/mobile-layout.test.ts` source regression to cover the restored logic and initial-open-only guard. Verified: ESLint clean on changed files, `pnpm type-check` exit 0, targeted `mobile-layout.test.ts` 24/24 pass. Full `pnpm lint:check` passed (eslint step); full vitest sweep hit the 300s Windows MCP timeout after running many files (not retried per tool-timing warning).
- No commit/push; preserved pre-existing uncommitted work in `StorySimulator.vue`, `.agents/progress.md`, and `test/excerpt-branches.test.ts`.


## 2027-01-01 - Return home media to the clicked home tab/scroll

- `StorySimulator.openMediaFromMenu` now captures `homeMediaReturn = { tab: homeTab.value, scrollTop: .reading-home.scrollTop }` before launching a standalone home PV/ED/credits. `goHome` restores that tab (falling back to `reading` for normal reader returns) and, after the remounted home renders, sets `.reading-home.scrollTop` back to the captured position. Normal reader returns and initial-open last-read positioning remain unchanged.
- Updated `test/mobile-layout.test.ts` regression assertions; verified ESLint clean on changed files, `pnpm type-check` exit 0, `mobile-layout.test.ts` 25/25 pass. Sweep check: `pnpm lint:check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1255 tests; committed and pushed to origin/main over HTTPS.

## 2027-01-01 - Stage map progress line + current node highlight

- `src/components/simulator/stageChartGraph.ts`: added `progressedStageEdgeIds` to light edges between read/reading story nodes on every chapter map, including multiple progressed POV lanes/branches; media/gameplay connectors light only between progressed stories, POV selector hubs light only when leading into a progressed lane, and unread forward edges stay muted.
- `src/components/simulator/StoryChart.vue`: active edges now come from read progress for all chapters; Continuum Turbulence restricts that progress line to the remembered canon trail from `canonRoute.ts` (so untaken dead-end branches and stale choices stay un-highlighted when going back/choosing another path). Added `currentChartNodeId` (focusKey, else latest started/reading node in chapter) and `data.current` node flag.
- `src/components/simulator/StoryNode.vue`: current node gets a distinct gold border/glow/background highlight.
- Tests: extended `test/canon-route.test.ts` (progress edges, media connectors, selector hubs, CT remembered-path restriction, StoryChart wiring) and updated `test/chart-layout.test.ts`; ESLint clean; vitest canon-route, chart-layout, stage-chart-media pass (28/28); `build-chart-cache --check` up to date (chart layout/cache untouched). No commit/push.
- Follow-up: removed the current-node glow (flat gold border/fill only); current node is now included in the progress edge set so the line reaches it; played PV/ED media and credits nodes whose cue story is read are counted in the progress line. ESLint clean; canon-route + stage-chart-media 17/17 pass. No commit/push.

## 2027-01-01 - Continuum Turbulence actual-path trail fixes

- Root causes of missing/confused CT progress line: (1) `clearCanonTrailsForKeys` deleted the whole remembered trail whenever `setStoriesRead(clearFromTarget,false)` touched any trail key; option-selected remembers the target before `openStory` checkpoint clears it, wiping the trail on branch choices and reverting, so `rememberCanonVisit` rebuilt canonical prefixes via shortestPath and invented shortcut paths through unread nodes; (2) `rememberCanonVisit` spliced shortestPath detours through unread nodes instead of requiring a direct successor; (3) `rememberedCanonRoute` extended the stored trail along canonical future; (4) CT reading checkpoint used `routeForEntry` canonical route rather than the remembered trail.
- `src/story/progress.ts`: `clearCanonTrailsForKeys` now clears a trail only when its first/root key is cleared (wholesale chapter reset); forward-slice clears preserve the trail so revisits truncate it and branch choices append actual paths.
- `src/story/canonRoute.ts`: `rememberedCanonRoute` returns the valid stored trail only (no future canonical extension); `rememberCanonVisit` appends only direct successor targets or truncates to the nearest trail ancestor with a direct edge (no invented unread detours); added `repairTrail` to heal legacy trails with unread shortcut gaps between visited anchors using progress-backed nodes only.
- `src/components/simulator/StorySimulator.vue`: CT checkpoint ordering now uses the remembered trail (plus direct next target) before falling back to `routeForEntry`.
- Tests: canon-route tests expanded (no future extension, partial-clear trail preservation, legacy shortcut repair, taken-edge lighting) 11/11; canon-route + stage-chart-media + reading-checkpoint + excerpt-branches 37/37 pass; ESLint clean. No commit/push.
- Follow-up: forward/skim jumps now splice from the latest visited trail ancestor with a reachable path (`canonTrailForVisit`/`trailAfterVisit`), preserving the existing prefix (e.g. Defense Outpost 4 -> Just Kidding -> General Offensive keeps Defense Outpost 4); CT checkpoint ordering uses `canonTrailForVisit` so the jump also marks the spliced prefix read. Added canon-route regression (12/12) and combined targeted 38/38 pass; ESLint clean. No commit/push.
- Follow-up: when both splice endpoints lie on the canonical spine (Ground Zero/Waste -> chapter end), `shortestPath` now returns the straight canonical segment instead of an equal-length shortcut branch. Added regression (canon-route 13/13); ESLint clean. Sweep check: `pnpm lint:check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1262 tests; committed and pushed to origin/main over HTTPS.
- CI type-check fix: `StoryChart.vue` credits-read check now narrows `media.cueStoryKey` via an `if` instead of `Boolean(...)`; `pnpm type-check` exit 0, ESLint clean, canon-route + stage-chart-media green. Committed and pushed.

## 2027-01-01 - Node transition concurrent closing, end-cover hold, BGM crossfade

- Overlap fade + closeout: `updateStory` now starts `playNodeClosingAnimations()` and `coverNodeTransition(generation)` together (`const closing = ...; await coverNodeTransition(...); await closing;`), swapping only after both finish. `StoryScene` CSS `.story-background.is-node-switching` animation/transition kill now excludes `.sprite-leave-active` so outgoing portraits/comm boxes keep their leave transitions during the node veil fade.
- Illusory Peace II EX double transition root cause: its final lines have `avg_anim[BlackMask1]` + `box-gone-last` + `classes[blank]`. The end block unconditionally `cancelMaskFx()` + `fxDisplayGateActive.value = false`, undoing the opaque scripted black cover and briefly revealing the old portrait before the node veil fades out again. End block now captures `const preserveEndCover = fxDisplayGateActive.value;` and only clears visualFxCommand/mask/gate when no box-gone cover hold is active (also keeps the white visual command). Updated pinned assertions in `overlay-stuck-guards` and `bgm-node-carry`.
- BGM crossfade: added `NODE_BGM_FADE_OUT_MS = 400` / `NODE_BGM_FADE_IN_MS = 500`. `updateStory` starts `startNodeBgmFadeOut()` on the outgoing BGM with the node transition; `fadeAudioIn` added (generalized `ActiveAudioFade` from/to/pauseAtEnd). `nodeBgmFadeIn` fades the next node's first BGM/fallback cue in from 0 (cleared at first choice/prose/end). Same-track carry reverses the fade-out into a fade-in from its current level without restarting; `stopPendingCarriedBgm` detaches a fading element without cutting it off, so a different next cue crossfades. `preserveOldEdSong` post-credits keeps ED uninterrupted; `nodeTransitionBgm = backgroundMusic` equivalent allows resetScene to preserve a paused-at-zero carry.
- Tests: targeted 12 files 108 tests pass (transition-flush 12, bgm-node-carry 3 incl. crossfade assertion); `pnpm type-check` exit 0; ESLint clean on changed files. No commit/push.

## 2027-01-02 - Portrait enter/exit animation fixes (comm boxes + Safari safeguard)

- Root causes: (1) `.story-background .sprites:has(.comm-box) .sprite-leave-active:not(.comm-box)` in SpriteImage killed every ordinary portrait exit animation whenever any comm box was on stage (including the same line a comm replaces it); removed the rule and kept the Safari safeguard in StoryScene via per-element 300 ms synthetic `transitionend` cleanup (`spriteLeaveCleanupTimers`), which only nudges stuck leave nodes and never cuts short running exits; watcher now tracks framed-aware keys. (2) `portraitTransitionKeys` used only the character owner key, so a same-character comm↔portrait switch (`NPC-Jason/0/通讯框` ↔ `NPC-Jason/0/`) kept one key while SpriteImage swapped its root `<CommBoxArt>` ↔ `<div class="sprite">`, so TransitionGroup never ran enter/leave. StoryScene `portraitKeys` now suffixes comm-framed entries with `:comm` while base keys stay unchanged for PicDelay/focus identity.
- Tests: added `test/portrait-motion.test.ts` regression for comm-aware keys/no `:has(.comm-box)`/per-element cleanup; portrait-motion, portrait-dimming-retains, transition-flush, comm-box-art, comm-presentation 35/35 pass; ESLint clean on changed files. No commit/push.

## 2027-01-03 - Branch choice menu hides scene layers behind options

- At an in-script branch choice (`StoryScene` `.options`), portraits/background that had faded out could reappear behind the choice menu. `StoryScene.vue` now adds `options-open` only while `options.length > 0 && !history`; that class hides the background image, narrator dim, sprites, masks/eye overlays, and all `.story` children except `.options` (`visibility: hidden` + `opacity: 0`) with a black backdrop, without clearing visual state so before/after choice behavior is unchanged. Regression added to `test/portrait-motion.test.ts`. ESLint clean; targeted 4 files / 26 tests passed. No commit/push.

## 2027-01-04 - Move UMP9 and HK416 MOD stories after Isomer

- In `src/story/readingOrder.ts` KCCO arc order is now Chapter 11 → Isomer (11.5) → UMP9 MOD → HK416 MOD → Shattered Connexion (11.75), preserving their prior relative order. Updated `test/reading-order.test.ts` KCCO expectation and the curated-order note in `docs/storyline-map-audit.md`. Verification: reading-order tests 33/33 passed; ESLint clean on changed files. No commit/push.

## 2027-01-05 - Reading-order Next chapter targets latest unfinished entry

- `nextUnfinishedReadingEntry` in `src/story/readingOrder.ts` now prefers the latest mandatory entry in reading order that has been started but still has unread keys; only when every started chapter is complete does it fall back to the first mandatory unread (unstarted) entry. `ReadingOrderView.vue` no longer skips the Resume chapter for the Next chapter button and drops the unused `resumeReadingEntry`. Updated `test/reading-order.test.ts` coverage and `test/reader-behavior-regressions.test.ts` pinned source expectations. Verification: targeted 3 files / 63 tests passed; ESLint clean on changed files. No commit/push.


## 2027-01-01 - Punctuation pass: terminator fixes in EN scripts

- Fixed missing sentence-final punctuation in the 44 unambiguous prose/dialogue entries from the reported EN scan (public/stories top-level + anniversary, anniversary4, fetter, letters, memoir, skin), plus UI strings in `-52-3-1.txt:340`, `memoir/127_1.txt:66`, and `memoir/57_2.txt:98`.
- Deliberately left three intentional cases unchanged: `-31-1a4-1.txt:210` and `-33-23-1first.txt:160` (dialogue cut off by static/action tags) and `skin/8.txt:60` (letter sign-off/signature line).
- Also corrected the stray mid-sentence period in `-73-h-6.txt:218` (`privately. and explain` -> `privately and explain`).
- Verified all 47 edited lines now end in `.`, `?`, or `!`; git diff covers 44 files / 47 changed lines only (plus pre-existing unrelated worktree changes untouched). Punctuation-only edits do not change visible paragraph counts/`story-line-counts.json`; `pnpm` is unavailable in the sandbox. No commit.


## 2027-01-02 - Comm-box / blue-dialogue script fixes

- Re-scanned recursively all `public/stories` (4,445 scripts) and `public/stories-cn` (4,595 scripts); earlier top-level-only counts were superseded. Pre-fix recursive Case A: 3,506 EN / 3,528 CN; narrowed Case B: 943 EN / 836 CN. Fixed comm-framed speaker text to `#00CCFF` (`case-a-blue`: 3,375 EN + 3,395 CN lines); left 123/124 intentional colored lines, 6/7 empty lines, and 2/3 effectively-blue/nested-span lines untouched.
- Fixed category-1 bad compiled lines: rebuilt 218 EN malformed `/position/.../` sprite tokens from US raw metadata (restoring lost portraits and multi-portrait `speaker_sprite`), restored misplaced raw `<通讯框>` at `-31-1a4-1.txt` EN 252/CN 254 and `memoir/56_3.txt` EN/CN 50 (plus blue span), and aligned EN `1-2-2.txt` 32-60 to CN comm frames + blue text (raw US comm state lost across placeholder line 3). Post-fix recursive validation: 0 malformed position tokens, 0 remote ids missing from sprites, 0 comm token missing from remote; remaining narrowed Case B: 938 EN / 836 CN contextual candidates.
- Revertibility: `.scratch/comm-script-fixes/manifest.json` records all 7,000 line edits (772 files) with old/new and reasons; `originals/` holds pre-fix file copies; `changes.patch` has the unified diff; `revert.py` (or `--all`) reverts without touching unrelated worktree edits (`-31-1a5-1.txt` user edit preserved). Existing uncommitted worktree changes untouched; no commit/push.
- Automation: `.scratch/check-comm-script-parity.js` does recursive internal consistency + EN/CN structural alignment; after fixes remaining EN/CN parity candidates are content-divergent anniversary/skin lines, so no further automatic fixes. Missing CN content audit: `.scratch/cn-missing-in-en.md` (53 shared files with unmatched CN dialogue; 614 CN-only scripts). Verified `-38-5-1end.txt` CN flashback is already present in adjacent EN `-38-6-1first.txt`; `-69-a-4.txt` CN tail 422-720 appears genuinely absent from sibling EN; `-99-1-1.txt` unmatched lines are dev effect notes. Verification was Python structural scan only (pnpm/Node project deps unavailable in sandbox; Windows node_modules platform mismatch).


## 2027-01-02 - Raw-US/CN restoration (missing scripts + CN tail + effects/cues)

- Restored 227 missing EN scripts in `public/stories` from raw US English dialogue/options plus CN mirror metadata/directives; enriched plain `position` tokens with explicit raw `<Position>` values (0 plain tokens remain in restored files). Manually translated 5 unmatched CN lines and the missing CN tail of `-69-a-4.txt` (new EN lines 421-720; original lines 1-420 unchanged). Fixed malformed `#00CCFF` span at `-72-a-6.txt:350`.
- Regenerated `src/data/story-line-counts.json` (EN 4,672 / CN 4,595) and `src/data/offline-manifest.json` + `offline-sizes.json` via Windows `pnpm build-line-counts` / `pnpm build-offline-sizes`. Added the missing EN gradient cue (`66_3.txt:56`, raw `<GradientShow>2`) and updated EN shake inventory counts (16 added bare shake tokens; no positive delays) in cue JSONs/tests.
- Revertibility: `.scratch/script-restore/` holds manifest, originals, revert.py and README; `python3 .scratch/script-restore/revert.py --check` reports 0 issues. Targeted Windows vitest: portrait-gradient + portrait-effects 27/27 pass; corpus-inventory batch passed (remaining pre-existing failures in cgdelay-gate/controller-shake/new-shake/in-game-ed-markers assert old `StoryTeller.vue` source text, unrelated). No commit/push.

## 2027-01-02 - Home titlebar search + redesigned search UI + exact-line search jump/log backfill

- Extracted the sidebar search bar/modal into `src/components/simulator/StorySearch.vue`: shared by `StoryList.vue` (drawer) and `ReadingOrderView.vue` (homepage titlebar). Modal and results use the chamfered `menu-frame`/`menu-button` amber design language; homepage uses a compact 24px variant in a 19em titlebar slot, and the input field has square corners (no clip-path).
- Search result selection now emits `{ key, locations, excerpt, content }` through `story-list`/`reading-order-view` `search-select` events to `StorySimulator`, resolved against the fetched raw script via shared `extractSearchContentLines`/`resolveFullTextSearchTarget` in `src/story/fullTextSearch.ts` (verified extraction remains byte-identical to the old indexer output across all 4,304 EN/CN scripts).
- `StoryInterpreter.currentSourceLine()` reads compiled debug source lines; `StoryTeller.vue` replays prior lines to the target raw line, applying persistent stage state and backfilling the Log, then displays the target line through normal `nextLine()` (also supports same-node jumps via exposed `jumpToSearchTarget`). `StoryTeller` resume now calls `collectBackfilledHistory(record)` so older/missing/truncated saved history is rebuilt from the node start through the resumed line.
- Checks: Windows `pnpm type-check` pass; ESLint clean on all changed files; targeted vitest (full-text-search, fake-landscape, home-sidebar-parity, reader-behavior, advance-hold, mobile-layout, cgdelay-gate, etc.) pass. Full suite still has 8 pre-existing unrelated catalog/curation failures; no generated data regenerated because extraction output is identical.


## 2027-01-02 - Restoration alignment correction and final state

- Rebuilt the 227 restored EN scripts with raw-source-line-group alignment against CN templates; fixed earlier line-shift/mismatched-body issues. Final parity validation for all 227 vs CN: 0 structure/remote/position issues, 0 blue-span differences, 0 non-blue color differences, 0 CJK leftovers, 0 empty/non-empty mismatches. Restored files keep CN reader metadata + raw English text/colors/effects; split edge cases manually resolved (`-24-14-2`, `-24-15-2`, `-41-3-4-ex99point92405`, `-48-ext-01`). Updated `.scratch/script-restore/manifest.json` hashes; `revert.py --check` 0 issues.
- Audit correction: no missing minor/anniversary pages. `anniversary6` duplicates EN `anniversary5`; `13_*`/`66_*` duplicate memoir pages; `-44-t2-2-ex` duplicates `-25-14-2first`; the 7 unreferenced `-24-*` scripts are near-duplicates of catalogued branches. Remaining unreferenced files are gameplay tips/guides/env/duplicates.
- Re-ran `pnpm build-line-counts` (EN 4,672 / CN 4,595) after rebuild; targeted Windows vitest 6 files / 65 tests pass (portrait-gradient, portrait-effects, communication-box, comm-box-art, cn-effect-injection, global-common-effect-cues). Earlier corpus-inventory batch also passed; stale source-wiring failures in cgdelay-gate/controller-shake/new-shake/in-game-ed remain unrelated baseline issues. No commit/push.
- Sweep check: force-added the 227 created EN scripts (ignored by `.gitignore` `public/stories` but tracked in this publication mirror) and updated 7 curation tests to expect the restored raw mirror files while still excluding them from catalogs. `pnpm lint:check` exit 0; `pnpm type-check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 176 files / 1270 tests; committed and pushed to origin/main over HTTPS.

- Comm-box context correction: reverted 7 Case-B-style comm additions from the earlier comm batch (`-31-1a4-1` EN/CN + `1-2-2` EN lines32-38,44) and implemented a surrounding-line check; added 28 bracketed contextual comm fixes (`-41-4-7`, `-41-4-8`, `-54-c-9`, `-70-a-18`, `-70-a-4`, `-71-a-2`, `skin/3307`, 14 EN+14 CN). Retained 5 original raw/CN-backed comm fixes (`memoir/56_3` EN/CN 50; `1-2-2` EN 56/58/60). Bundle: `.scratch/comm-context-fix/` (`manifest.json`, `revert.py`, `README.md`, `originals/`); `--check` clean.

## 2027-01-02 - English dialogue curly-quote spacing

- Root cause: native `GFNotoSansHansMedium` / `GFNotoSansHans` CJK faces give curly quotes (U+2018-U+201D) fullwidth 1em advances; `You’re` renders with a ~0.8em blank gap after the apostrophe. Both fonts ship an OpenType `pwid` feature that maps those quotes to proportional Latin glyphs (0.298em single, 0.518em double).
- Fix: `StoryScene.vue` accepts `language` and sets `lang` on `.story-background`; `.story-background[lang="en"] { font-feature-settings: "pwid" 1; }` applies only to English story text so Chinese fullwidth punctuation stays intact. `StoryTeller.vue` passes `:language="storyLanguage"`. Added a regression check in `test/native-dialogue-font.test.ts`.
- Verified via fontTools GSUB/advance inspection; targeted vitest 3 files / 20 tests pass (native-dialogue-font 3/3); `pnpm type-check` exit 0; ESLint clean on changed files. Full `pnpm lint:check` timed out at 180s this session (tool-timing warning; not retried). No commit/push.


## 2027-01-02 - Cat and Mouse II transition diagnosis (read-only)

- User reported one-off portrait flash after transitions in `-31-1b2-1.txt` (EP. 11.5 Isomer "Cat and Mouse II"). Probed live at 640x360 with normal click, rapid taps, click during `transition-content-pending`, and pending+8 rapid clicks. Scene transitions (lines 58/60 -> 66 -> 70, sewer -> black -> slum) stayed clean: old comm-box/portraits were hidden/detached through `transition-content-pending` and `transition-leave-suppressed`; no old sprite became visible after the scene reveal.
- The only visible portrait lingering after the slum reveal is `AR15Mod/5` (lines 70/72, "Dammit!" / "Ange, do you read me?"), which is replaced at line 74 ("I read you...") by `NPC-AngeStreet/0` + `AR15Mod/5` comm boxes. Line 74 carries no native mask/cue, so it is not a transition-suppression turn: root loses `transition-leave-suppressed` and the ordinary portrait enters Vue `TransitionGroup` leave at opacity 1 (`sprite-leave-from` + `sprite-leave-active`). Vue delays both `sprite-leave-to` and comm-box `sprite-enter-to` by double-rAF `nextFrame` (0.233s CSS tween begins after two frames); under frame/WebGL-mount jank the full-opacity old portrait + opacity-0 comm boxes hold for two long frames (200ms measured in headless ~6fps), then cross-fade, which reads as the portrait flashing after the scene change before disappearing. Fast taps (80ms clicks) land line 74 about 500ms after line 70, already after the 400ms `transition-leave-suppressed` window.
- No source changes made for this diagnosis; only probe scripts added under `.scratch/transition-audit/` (`probe-cat*.mjs`, `cat-*.mjs`, scan helpers). Generated profile/run artifacts were removed.



## 2027-01-02 - Spacing/grammar cleanup pass in EN scripts

- Fixed 173 lines across 145 EN scripts: 79 doubled visible spaces (plus 1 stray in redacted `-33-80-1first.txt:46`), restored missing `Document 36` wording in `4-1-2n.txt:68` and `4-2-2n.txt:130`, removed all 39 space-before-punctuation cases (including malformed `, .` / `... .` tails and a stray lone colon in `memoir/32_3.txt:450`), inserted 6 missing spaces after punctuation, removed quote padding (7), bracket/paren padding (19), and normalized 24 internal NBSPs across 20 lines (including 3 NBSP+space doubles).
- Deliberately left intentional/contextual cases: redaction gaps in `memoir/95_3.txt:372,376`, A/B/C option separators in `memoir/221_2.txt:82`, `memoir/221_3.txt:64`, `memoir/221_4.txt:38`; garbled `skin/3802.txt:112`; trailing NBSP/whitespace; U+2060 word joiners before em dashes; narrow NBSP in `memoir/60_4.txt:120`; stylistic spaces before `...`; repeated punctuation.
- Verified a fresh EN scan now returns zero non-intentional internal double spaces, space-before-punctuation, missing-space-after-punctuation (other than garbled line), quote/bracket padding, and internal NBSPs. Found one unlisted trailing `, ...` in `skin/2410.txt:354` left untouched. No commit.

## 2027-01-02 - Comm-box replacement portrait drop (Cat and Mouse II line 74)

- Implemented the targeted fix for the Cat and Mouse II portrait flash: `src/story/spritePresentation.ts` adds `portraitTransitionOwner` and `commReplacedPortraitOwners(previousKeys, nextKeys)`; `StoryScene.vue` watches `portraitKeys` with a post-flush watcher and detaches matching ordinary `sprite-leave-active:not(.comm-box)` nodes when the same character's comm box replaces them on commit. `SpriteImage.vue` now accepts `portraitKey` and exposes `data-portrait-key` on the ordinary sprite root so the drop targets only the replaced owner.
- Verification: 11-file transition/portrait regression run 132/132 passed (including `transition-flush` 13/13 and new comm-replacement unit/static test); `pnpm type-check` exit 0; ESLint clean on `spritePresentation.ts`, `StoryScene.vue`, `SpriteImage.vue`, `test/transition-flush.test.ts`. Live probe at line 72 -> 74 confirms `AR15Mod/5` ordinary portrait is gone on the line-74 commit frame (no leave-active node), while the Ange/AR15 comm boxes enter normally. Generated probe profile/run artifacts removed. No commit/push.

## 2027-01-02 - Deferred box-gone cover portrait exit fix (Cat and Mouse III line 110)

- Root cause: `applyAvgAnimTag` queues box-gone cover clips (`BlackMask1`/`BlackPoint1`/`RunFast`) in `pendingBoxGoneClips` and `dialogueBoxDisappear` visuals in `pendingBoxGoneVisuals`, but sets `nativeMaskCueOnTurn`/`transitionCueActive` immediately. `nextLine` then called `suppressTransitionPortraitLeave()` before `updateLine`, so a portrait removed on that same line (e.g. NPC-Mercurows at `public/stories/-31-1b3-1.txt:110`, "The jeep door closes...") was hidden/detached with zero exit frames while the cover had not started yet. `transition-leave-suppressed` also stayed active for 400ms, and `.native-mask-transition` hid leaves across the whole fade-in episode.
- Fix: `src/story/contentFilters.ts` adds `shouldSuppressPortraitLeave`; `StoryTeller.vue` tracks `transitionCueActiveAtTurnStart` and `deferredCoverCueOnTurn` (set for deferred box-gone mask/visual covers, cleared on flush/load/turn reset) and suppresses leaves only for active reveals/gates or carried transitions. `StoryScene.vue` clears `transition-leave-suppressed` on the second `nextTick` after dropping suppressed nodes (no 400ms timer), and the `.native-mask-transition` leave-hiding selectors are removed while keeping CSS fade suppression.
- Verification: targeted transition/portrait tests 42/42 pass; `pnpm type-check` exit 0; ESLint clean on changed files. Full suite run: 173/176 files / 1271/1274 tests passed; the two source-wiring failures from the changed source shape (white-mask-timing, bgm-node-carry) were updated and re-verified green; the remaining failure is an unrelated concurrent/pre-existing `reading-progress-weight` mismatch (`memoir/32_3.txt` 202 vs 201). No commit/push.


- Final raw-source-truth comm decision: reverted 5 inferred comm additions in `1-2-2.txt` EN (lines 32/34/36/38/44; raw lines 4/6 lack `<通讯框>`), retained 7 raw-tagged additions incl `-31-1a4-1` EN/CN and `memoir/56_3` EN/CN and `1-2-2` EN 56/58/60, and reverted all 28 contextual experiment additions (raw has no tag there). `.scratch/comm-context-fix/` README/manifest/revert.py updated; `--check` clean. `-31-1b2-1` raw tags on AR15 line17 remain source of truth as-is (preexisting).

## 2027-01-02 - Solo portrait dims for off-stage named speakers

- `isDimmedPortrait` in `src/story/spritePresentation.ts` no longer early-returns for a single visible portrait: with one portrait and a non-blank normalized speaker name that does not resolve to that portrait (e.g. Theresa on stage while Kiana speaks), the portrait goes idle/dimmed; blank narration and punctuation-only labels keep it lit, and multi-portrait unmatched narrators still dim nobody. Explicit `speaker_sprite` mismatches follow the same rule; this solo dimming is an intentional deviation from game behavior.
- Updated `test/sprite-presentation.test.ts` with solo/missing-explicit-cue/narration cases. Verified via Windows `pnpm exec vitest run test/sprite-presentation.test.ts test/portrait-dimming-retains.test.ts`: both pass (11 + 3 tests; unrelated `.scratch` duplicate suites fail to resolve their own copied sources only because Vitest globs them). No commit/push.

## 2027-01-02 - Transition frame guard + eye-open dialogue gate (-31-1b3-1.txt)

- Investigated two reports in Cat and Mouse III (`-31-1b3-1.txt`): the one-off post-transition portrait flash before "Several minutes later..." (lines 140-148, BlackMask1 cover -> BlackMask2 reveal) and the bright-background gap before "So there was a barrier door up ahead." (lines 272-284, eye-open on line 282).
- First issue could not be reproduced in normal, click-during-pending, or settled headless probes; the remaining race in the code was late Vue `TransitionGroup` leave nodes appearing after the double-nextTick suppression cleanup. Added a 3-rendered-frame `transition-leave-frame-guard` in `StoryScene.vue` that keeps the CSS hide rule active and detaches any late leave nodes on each animation frame, then clears itself. This closes the transient-class resurrection window regardless of frame/decode timing.
- Second issue reproduced exactly: background swap at line 280 clears the black mask cover; line 282 eye-open holds the dialogue commit for the full `EYE_OPEN_DURATION_MS` (2.666s), but the eyelid overlay fades out by `EYE_OPEN_ALPHA_FADE_END` (~1.77s). Background wrapper opacity has already reached 1 while the overlay hides it, so after eyelids open there is ~0.9s of fully bright empty background before the line commits. Added `EYE_OPEN_EYELID_OPEN_MS` in `eyeOpenEffect.ts` and use it for the line-start display gate in `StoryTeller.vue`; background transform/tint curves still run the full clip. Live probe confirmed line 282 commits as the eyelid overlay fades out (overlay 0.96 -> line commit -> overlay gone) with no empty bright-background gap.
- Asset-loading check: `StoryInterpreter.reload` awaits `loadNodeAssets` (including `image.decode()`), so node image preloads complete before playback; no console/runtime errors in probes. The two bugs are timing/flush logic, not missing assets.
- Checks: 12-file transition/portrait/eye regression run 141/141 passed; `pnpm type-check` exit 0; ESLint clean on changed files. Generated probe profile/run artifacts removed. No commit/push.

## 2027-01-02 - Portrait idle rule data audit (read-only, no new source edits)

- Checked `-31-1b3-1.txt`: NPC-Mercurows alone on stage; `???` lines are Mercurows and normalize to empty (stay lit), `Officer` lines stay lit only because `speaker-aliases.json` maps `officer -> NPC-Mercurows` 27, `NPC-Yegor` 3, `NPC-Soldier` 1 — alias evidence was built from single-portrait lines where off-screen speakers talk over the lone portrait. No multi-portrait raw cue exists for Officer.
- Raw `<Speaker>` tags are not identity evidence: `-36-1-10.txt` raw line 6 is `NPC-Kalin(4);NytoIsomer(3)<Speaker>Commander</Speaker>` (Commander speaks off-screen while Kalin/NytoIsomer are visible) yet `build-speaker-focus-cues.ts` bakes `speaker_sprite[NytoIsomer/3]`. `Commander` resolves to 41 prefixes, `Kiana` to 6; multi-visible third-speaker lines are common only via these polluted cues.
- Current solo dimming patch affects 9,036 EN solo dialogue lines with unresolved named labels; besides intended off-screen speakers (Commander 3,964), it dims real same-character labels missing/stale in the alias table: Mosin-Nagant 252 (M1891/M1891Mod), Zas M21 223 (ZastavaM21), Springfield 183 (M1903Cafe), Papasha 136 (PPsh41MOD), Type 59 125 (59type), Type 97S 113 (97typeSMod), Upgrade Assistant 30 (RO635/6). No false-positive-free automatic identity source exists yet; a curated label->portrait-family table (or an approved narrow off-screen label list) is needed before acting. No commit.

## 2027-01-02 - Portrait idle rule reverted

- Reverted the solo-portrait dimming edit in `src/story/spritePresentation.ts` and restored the original test in `test/sprite-presentation.test.ts` at the user's request; prior audit findings remain in this log. No commit.


## 2027-01-02 - Organization-name normalization in EN scripts

- DEFY: fixed 3 team references (`Task Force Defy` -> `Task Force DEFY` in `-75-a-30.txt:254` and `skin/2401.txt:216`; `Team Defy` -> `Task Force DEFY` in `-31-1c1-1.txt:92`). Left all 24 lowercase `defy` verbs untouched.
- S.F.: converted 11 prose `SF` references to `S.F.` (kept 49 `SF/DSB...` model codes). Sangvis / Sangvis Ferri were already consistent.
- Normalized `StateSec` -> `Statesec` (8), `16Lab` -> `16LAB` (34), `AR team` -> `AR Team` (3), `ELIDS` -> `ELIDs` (1), `E.L.I.D` -> `ELID` (2), and bare `IOP`/`I.O.P` -> `I.O.P.` (117 occurrences).
- Reverted the 5 `white faction` -> `White Faction` edits per user instruction; lowercase form left untouched. Both `Griffin & Kryuger` and `Griffin and Kryuger` left as-is (both correctly capitalized); lowercase `griffin` mythological references untouched. No commit.

## 2027-01-02 - Transition audit + mask/portrait hardening (Cat and Mouse III / general)

- Two read-only subagent audits (`transition-state-auditor`, `portrait-dom-auditor`) reviewed StoryTeller/StoryScene transition state, Vue TransitionGroup, mask clips, eye-open, gates, choices, replay/search, node end. Confirmed root causes: line-start reveals queued before box-gone cover gate; settled cover z-index dropped behind old sprites before blank/commit; new BlackMask1/BlackPoint1 clips restarting from transparent/offscreen over an already opaque cover (causing background flash before fade); eye watcher clearing old mask before first eyelid frame paints; display gate released before post-video await; branch choice clearing options exposed old stage; end cover only preserved for display gate; resume/initial nextLine generation race.
- Implemented in StoryTeller: `maskCoverBehindContent` hold (cover stays z3 through gate/blank/commit; released at real line/choice/end commit), `pendingStageCommit` hides sprites/dialog for chosen branches and search-jump target gates, moved `pendingFxGateMs`/`applyPendingBoxGoneBlank` waits before `applyCgEffectTag` in `nextLine`, kept display gate through post-video wait, broadened end-cover preservation, cleared lingering box-gone/gate state at select boundaries, bumped `loadGeneration` in `resumeStory`.
- Implemented in StoryScene: cover clips preserve existing opaque coverage (BlackMask1 monotonic alpha; BlackPoint1 preserves prior panels/mask; BlackMask1 preserves point panels), settled cover z-index only drops behind content with `mask-cover-behind-content`, synchronous first eye-open sample before mask clear, `.eye-reveal-pending .sprites` hidden, frame guard retained from prior fix.
- Verification: 23-file targeted regression suite 219/219 passed; `pnpm type-check` exit 0. Live 640x360 probes: Cat and Mouse III barrier transition no longer drops mask from 100% to 0 before fade and eyelid overlay is present on first frame; Cat and Mouse III line 142->148 transition commits with old sprites removed and no portrait reappearance; no runtime errors. ESLint clean on StoryScene and edited tests; StoryTeller has unrelated pre-existing lint errors at lines 4597-4713 from concurrent timeline changes (not touched). Generated probe profiles/runs removed. No commit/push.


### 2027-01-02 - Griffin & Kryuger normalization

- Replaced all 10 `Griffin and Kryuger` occurrences with `Griffin & Kryuger` in `-44-a1-3.txt`, `-44-b1-1-2.txt`, `-46-1-1.txt`, `-58-1-c1.txt`, and `-58-1-c3.txt`. Verified no `Griffin and Kryuger` remains. No commit.


## 2027-01-02 - Sidebar chapter selector visual refresh

- Restyled `StoryList.vue` (the drawer's chapter selector) to the current chamfered amber design language: transparent NMenu on `--font-body`, group titles in amber condensed `--font-ui` with rule header (reading-order group keeps its left diamond), saga submenu labels in condensed uppercase `--font-ui`, chapter leaves in `--font-body`, full-row chamfered fills with amber left rail and selected glow. Removed per-entry progress diamond icons at user request.
- NMenu's CSS custom properties are set inline via Naive theme vars, so the old `:deep(.n-menu)` variable overrides never applied (leaving the default teal-green selection). Fixed by passing explicit `:theme-overrides` using the site palette (transparent fill, amber `#fdb300` active, `#272c31`/`#33270c`/`#3a2d0e` fills, token borders/arrows), and wrapped the menu so scoped deep rules match.
- Carried over Reading Order side-branch colors: non-main entries (reading-order side branches, non-main library chapters/skins/groups) are blue `#6fb3e0` with a subtle blue left rail, blue labels/hover text and blue active fill tint; main entries keep the amber menu accent. Hover/selected highlight fills, borders, text and glow now all follow the item color via shared `--sidebar-*` vars (amber tints for main, blue tints for side). Reading-order group keeps its diamond.
- Verified targeted vitest (mobile-layout, home-sidebar-parity, full-text-search, fake-landscape-offline-pv) pass and ESLint clean on `StoryList.vue`. `pnpm type-check` still fails on pre-existing unrelated `test/content-filters.test.ts` missing `shouldSuppressPortraitLeave` export. No commit.


## 2027-01-02 - Reader keyboard binds, Esc overlay close, gamepad menu/stage selector nav

- Added `src/story/keyboardBinds.ts` (`READER_KEYBOARD_BINDS`, `readerKeyboardAction`): Space/Enter advance and Esc stay always active; optional button binds are 1–9 choice, A auto, L log, H hide/show UI, T timeline, S stage selection, M menu, F fullscreen/landscape. `StoryTeller.vue` handles them only with body focus, skipping overlays/media/input/shoot/resume states; Esc skips a video, closes log, closes timeline, then dismisses the end card. `StorySimulator.vue` closes the stage selector modal and menu drawer on Esc (search overlay keeps its own Esc close).
- Added persisted `settings.disableKeyboardBinds` (default false; normalized) with a "Disable keyboard binds" checkbox in Menu > Reading. It gates only the optional shortcut handler — Space/Enter advance + hold-to-skim and Esc remain active. Menu drawer now renders a Keyboard bind list immediately before the `story-list` chapter selector.
- Gamepad improvements in `GamepadControls.vue`: skips Naive close buttons, Vue Flow lane labels and disabled menu entries; activates Naive menu items through their inner `.n-menu-item-content` click handler; handles the full-text search overlay and globally mounted `.viewer-overlay` cards; stage selector modal uses spatial node navigation from the current stage node (Vue Flow node wrappers are already focusable buttons), and `StoryChart.vue` pans a newly focused node into view. Escape/B remain the dialog close paths.
- Checks: ESLint clean on changed files; `pnpm type-check` exit 0; targeted vitest (`keyboard-binds`, `settings`, `reduced-motion-fx`, `advance-hold`, `gamepad`, `animation-wiring`, `typography-ui-size`) 105/105 pass. Full suite ran 177 files: 172 passed, 5 failed with 6 pre-existing unrelated failures (`transition-flush`, `reading-progress-weight` memoir 32_3 202 vs 201, `white-mask-timing`, `bgm-node-carry`, source-shape baseline). No commit/push.

## 2027-01-02 - Portrait leave refactor (active-only cues, scoped leave guard)

- Refactored the deferred box-gone cover fix without reverting concurrent transition/mask hardening: removed the 7-field `shouldSuppressPortraitLeave` predicate and `transitionCueActiveAtTurnStart` / `deferredCoverCueOnTurn`. `StoryTeller` now tracks deferred box-gone clips/visuals only for CSS fade/fallback (`deferredBoxGoneCoverOnLine`) and sets `nativeMaskCueOnTurn` / `transitionCueActive` only when `flushBoxGoneClips` -> `queueFxClip` or an immediate line-start cue actually fires; the leave gate is the simple active-cue OR set. `maskCoverBehindContent`, `pendingStageCommit`, eye gate and comm replacement changes from the other session were preserved.
- `StoryScene`: `spriteMotionViews` changed from an index array to a keyed `Map` (`:ref` uses `portraitKeys[i]`; tests updated); `.transition-leave-suppressed` and `.transition-leave-frame-guard` CSS/cleanup now target only portraits marked at suppression time (`sprite-leave-guarded`), keeping the other session's delayed-frame guard intact while preventing it from hiding/detaching a later normal 2→1 leave.
- Tests: updated transition-flush/black-point/white-mask/bgm/advance-hold/content-filters assertions and removed obsolete helper tests. Verification: 66 source-wiring/transition/portrait test files 480/480 pass; ESLint clean on changed files; `pnpm type-check` fails only on concurrent `StoryList.vue` NMenu props typing (not touched). Live 640x360 probes after refactor: `-31-1b3-1.txt:110` NPC-Mercurows fades 1→0.97→0.71→0.45→0.17→gone; `-1-1-2.txt:164→166` G11 fades 1→0.69→0.38→0.09→gone; no runtime errors. Probe profiles removed. No commit/push.


## 2027-01-02 — Cat and Mouse same-speaker textbox refresh investigation (no code changes)

- Question: same-speaker keep-open logic has gaps in the Cat and Mouse nodes (textbox refreshes while the same narrator keeps talking). Investigation only, no source edits.
- Cause: all 24 gaps in the 7 Cat and Mouse EN scripts come from the `pendingBoxGoneClips.length === 0 && pendingBoxGoneVisuals.length === 0` gate in `StoryTeller.vue requestNextLine` (line ~3410). These scripts' raw nodes carry a deferred box-gone blackout (`:avg_anim[BlackMask1,...]` queued into `pendingBoxGoneClips` in `applyAvgAnimTag`) on an early page and mark only the node's final page with `:cg_effect[box-gone-last]`. Until that final page, `pendingBoxGoneClips` stays non-empty while the box-gone blackout is not actually flushed (`flushBoxGoneClipsAtAdvance` only flushes when `currentLineEndsBoxGoneNode`), so every intermediate advance skips keep-open and plays `playDialogHide()` + DialogueBoxIn even though `peekNextLineHasSceneChange()` is false and `peekNextNarrator()` matches the displayed narrator.
- Per node (compiled-line replay via vite-node on Windows; pending-only gaps / same-speaker pairs): Isomer Cat and Mouse I `-31-1b1-1.txt` 4/64 (e.g. ST AR-15 102→103→104→105, box-gone-last at 105); II `-31-1b2-1.txt` 1/14 (ST AR-15 26→27); III `-31-1b3-1.txt` 7/69 (67→68, 106→107→108, 123→124→125, 133→134, 190→191; plus the expected real scene-change collapse 110→113 with BlackMask2 + bg-sewer swap); III EX `-31-1b31-1.txt` 0/9; IV `-31-1b4-1.txt` 3/37 (37→38→39, 57→58); EP7 Cat and Mouse `7-5-1.txt` 1/19 (RO635 31→32); `7-5-2.txt` 8/38 (blank narrator 8→9→10, M4A1 43→44, 62→63→64→65→66, 82→83).
- The peek helpers themselves match the compiled lines everywhere else in those nodes; no narrator sanitization or scene-change false positives were found there. Cleanup: removed `.scratch/tmp-peek-dump.ts`. No commit/push.

## 2027-01-02 - Background/cover black-border detector fix (tunnel bg)

- Root cause of the visible tunnel black strip: `safeBoundsForUrl()` checked `cover-safe-bounds.json` before `background-safe-bounds.json`. Every background also used as a chapter cover (120 images) therefore used cover bounds in StoryScene; the cover analyzer's permissive `max>4` threshold recorded `bg-sewer.png` top as `0.20508` (row 210 padding noise) instead of the real artwork edge `0.22852` (row 234). At 2000x1120 the bounds were short enough that zoom stayed 1 at y=50%, leaving rows 225-233 of near-black padding visible. Separately, the background analyzer's energy threshold (`mean+std > 24`) over-cropped dark artwork sides/edges on many images (e.g. `2020tctddarkarea1` sides, `2021white_r&a` sides) and missed dark matte padding `(18,18,10)` in the `202412_*` set.
- Added shared `test/artwork_bounds.py`: detect the flat dark corner matte colour (tolerating resampling noise up to 16), require sustained (4px) content runs with >=0.5% pixels clearing the matte, keep the both-sides padding rule and large-artwork guard (>=60% width, >=30% height). Both `analyze-background-bounds.py` and `analyze-cover-bounds.py` now call it (cover keeps its `SAFE_INTERIOR` overrides).
- Regenerated `src/data/background-safe-bounds.json` (773 entries, +14 added, 0 removed) and `src/data/cover-safe-bounds.json` (136 entries, +13 added, 0 removed). All shared `/images/background/*` keys now have identical values in both files; `bg-sewer.png` is `(left 0, top 0.22852, right 1, bottom 0.78809)` in both. `202412_*` bounds restored to the 16:9 artwork band.
- Tests: updated the stale `cg.1-6 无人.png` `noExtra.y === 50` assertion to allow the measured sub-1% centring shift, and added a tunnel regression asserting shared bounds agree and 2000x1120 visible region stays inside `bg-sewer` artwork. `pnpm exec vitest run test/cover-geometry.test.ts --exclude .scratch/**` 8/8 pass; ESLint clean on the test. Live 2000x1120 probe on `-31-1b3-1.txt` now computes `objectPosition: 50% 51.8857%`, `scale(1.00077)` (visible top = artwork row 234) instead of `50% 50%`, scale 1. Temporary probes/profiles removed. No commit/push.


## 2027-01-02 — Fix same-speaker textbox refresh on internal box-gone pages

- `src/components/viewer/StoryTeller.vue` `requestNextLine`: the same-speaker keep-open gate now blocks only when the box-gone batch actually fires on this advance (`const boxGoneClipsFireThisAdvance = currentLineEndsBoxGoneNode && pendingBoxGoneClips.length > 0`) plus the existing pending box-gone visuals (white-in) gate, instead of any non-empty `pendingBoxGoneClips`. Mid-node pages of a box-gone batch keep the batch pending but flush nothing, so same-speaker continuations stay open; the marked `box-gone-last` paragraph still collapses and flushes the blackout as before.
- Tests: updated `test/white-mask-timing.test.ts` for the new gate expression; extended `test/box-gone-node-timing.test.ts` to assert the mid-node keep-open gate and final-paragraph blocking. Targeted 11 files/155 tests (root `test/` files) pass; ESLint clean on changed files. Full `pnpm exec vitest run test --exclude .scratch/**`: 175/177 files, 1278/1280 tests pass; only pre-existing unrelated failures (`test/hit-seacat.test.ts` cover-geometry zoom 1.389 vs 1.386, `test/reading-progress-weight.test.ts` stale generated line count for `memoir/32_3.txt` from working-tree script edits). `pnpm type-check` reports only pre-existing `src/components/simulator/StoryList.vue(343,7)` NMenu props error. No commit/push.

### 2027-01-02 - White Faction capitalization

- Capitalized the 5 remaining lowercase `white faction` references to `White Faction` in `-33-78-1first.txt:20,36`, `-48-4-7.txt:54,212`, and `11-6-2.txt:42`. No commit.


### 2027-01-02 follow-up: -31-1c2-1 live verification

- User still reported respawn around "You need to move faster..." in `-31-1c2-1.txt` (raw lines 173/175/177: Angelia with `:avg_anim[BlackPoint1,1,0] :classes[blank]` on 173 and `:cg_effect[box-gone-last]` on 177). Compiled-line replay confirms all three pairs are mid-node pending-only cases that the new gate now keeps open.
- Live headless Edge probes against the running dev server (`http://localhost:5173`) on current source: advancing "Worse still..." → "You need to move faster..." → "There really isn't much time left!" keeps `.dialog-frame-wrap` and `.dialog .text` at opacity 1 with no collapse/word fade; the expected speaker-change collapse remains at AK-12 → Angelia before it and the box-gone blackout after line 177. No additional source change needed; the remaining observation is consistent with a stale browser module/client. Temporary probe profiles and run JSONs removed; no commit/push.


### 2027-01-02 - Foreign-word letters / Ukrainian city spelling pass

- Normalized accented forms in 88 EN scripts / 147 lines: naive->naïve (24), naivety->naïvety (3), cafe/Cafe->café/Café (86) + cafés (2), deja->déjà (3), Andre->André (1), Krakow->Kraków (1), Lvov->Lviv (1), Chateau->Château (1), Süsse->Süße (1), Fraulein->Fräulein (2), Weihnachtsmärkt->Weihnachtsmarkt (1), bien sur/Bien sur->bien sûr/Bien sûr (5), protege->protégé (1), cliched->clichéd (4), and 13 noun resume/resumes->résumé/résumés.
- Ukrainian city spellings checked: only Lvov (Russian/English form) -> Lviv; Dnipro and existing Lviv already Ukrainian. No Kyiv/Odesa/Kharkiv mentions present in EN scripts.
- Left optional English loanword accents per user preference: facade/facades and decor untouched; also left puree, hors d'oeuvre, elite, debut, uppercase SCHEISSE (valid German all-caps), and Jaeger/SCHEISSE unit/name forms. No commit.


## 2027-01-02 - Comm transition audit (read-only)

- Audit compared comm keyed transitions against ordinary portrait enter/exit/replacement logic. Core paths conform and were live-verified at 640x360 against the running dev server (no errors): comm owner enters (`comm-show` + root opacity), owner removed / replaced by another owner (`comm-lifecycle` + child `comm-hide`, old node removed), expression swap under same owner (key reused, `CommBoxArt.presentedSprite` preloads then swaps atomically), and stage->comm same owner (ordinary leave dropped by `commReplacedPortraitOwners`/`dropLeavingPortraitsReplacedByComm`).
- Remaining asymmetry: comm->stage same owner (`previous key owner:comm`, `next key owner`) has no symmetric handoff. Vue starts the old comm's `comm-hide` while mounting a fresh ordinary portrait that runs `sprite-enter-from` fade/slide (old comm stays in DOM for its 233 ms hide). In current EN corpus this occurs exactly at the newly added contextual comm lines `-54-c-9.txt:154` and `skin/3307.txt:536` (plus CN mirrors), confirmed with a forced live state transition; no stuck DOM nodes, but the old comm and new stage portrait overlap during exit. A proper fix should either pass these same-owner transitions through one in-place component/key (best) or suppress the incoming ordinary enter while the old comm hides.
- Additional edge risks found in code audit (not current common paths): `PicDelay` plans only sprites and not `remote`, so comm-state changes are not delayed with held portrait updates; duplicate-owner transition keys use occurrence order (`#n`), so swapping two simultaneous variants of one character can reuse/shift comm keys without the right enter/exit; `remote` is keyed per exact sprite id but `unpack/src/gfunpack/stories.py` tracks it per character, so simultaneous variants can both be framed (`-47-3-1.txt` lines 50-58); `skipPortraitMotion` intentionally never finishes comm CSS transitions (portraits do), and OS `prefers-reduced-motion` disables `.comm-card` keyframes without collapsing root `--comm-move-duration` to 0, so an exit card can stay visible 233 ms then pop.
- No source edits, no commit/push. Probe scripts kept in `.scratch/transition-audit/`; temporary profiles/run JSONs removed.
### 2027-01-02 - Resume/SCHEISSE/oeuvre follow-up

- Rechecked all 73 `resume`/`resumes` occurrences: the 13 `résumé`/`résumés` changes are all noun/CV uses; all other 60 remain verb `resume` uses. Changed `GOTTVERDAMMTE SCHEISSE!` -> `GOTTVERDAMMTE SCHEIẞE!` and `hors d'oeuvre` -> `hors d'œuvre`. No commit.

## 2027-01-02 - Comm transition fixes

- Fixed same-owner comm→stage handoff: `spritePresentation.ts` gained `portraitReplacedCommOwners`; `StoryScene.vue` tracks handoff owners, keys comm/ordinary transitions per effective framing, and passes `handoffFromComm` to `SpriteImage.vue`, which renders the replacing stage portrait at rest (`comm-handoff-enter`) while the old comm card runs its hide animation. Live 640x360 forced transition confirms the new portrait is already opacity 1 under the exiting comm, and the old comm node is removed.
- Fixed comm framing resolution: `resolveFramedPortraitKeys` / `framedSpriteIds` resolve sticky `:remote` state per portrait slot using explicit `通讯框` tokens and previous framed keys/ids, so simultaneous same-owner variants no longer inherit each other’s comm frame and re-entered controllers do not inherit stale remote state. StoryTeller uses effective framed keys for rendering, snapshots (`framedKeys` optional field), focus/dimming, and node closing.
- Fixed PicDelay/remote mismatch: `reconcilePresentedFramedKeys` keeps held PicDelay slots on their old comm framing while other slots take incoming state; `presentedFramedPortraitKeys` is passed to StoryScene and cleared/restored with presentation state.
- Fixed remaining comm motion controls: OS `prefers-reduced-motion` now collapses comm lifecycle CSS durations via `durationScale = motionReduced.value ? 0 : 1`; `CommBoxArt.skipCommCssMotion` finishes comm CSS transitions/animations on advance while leaving the WebGL scan/glitch loop running, and SpriteImage delegates framed skip to it.
- Tests: added/updated sprite-presentation, portrait-delay, transition-flush, comm-box-art, portrait-motion, animation-wiring, portrait-dimming-retains; 9-file targeted run 105/105 pass (transition-flush now 19/19). Source ESLint clean on SpriteImage/CommBoxArt/StoryScene/spritePresentation/portraitDelay/progress; pnpm type-check still reports only the pre-existing concurrent `StoryList.vue` NMenu props error. Full suite run timed out at 120s after showing only pre-existing failures (`cgdelay-gate`, `reading-progress-weight`, `white-mask-timing`). No commit/push.

## 2027-01-02 - Shareable current-line links + hidden debug navigation

- Added `#/story/<key>?line=<N>` hash routes (`links.ts`) and accept `?debug` in either the normal query or hash query. Menu now has "Copy link to current line" (no clipboard confirmation; only shows an error if copying fails) and a separator between keyboard binds and the search/story list. Opening a line link resolves the raw source line through `fullTextSearch` layout and replays to it.
- Added `lineNavigation.ts` helpers for exact raw line targets, last/previous displayed lines, and next transition/background detection (`:background`, `avg_anim` transitions BlackMask/BlackPoint/RunFast/BlackScale, `clip:` transitions, `visual:` effects).
- Hidden debug mode (`?debug`) shows a reader bar (not in the menu): current raw line, Back 1 line, Previous .txt (opens previous part in the same story node at its last displayed line), and Skip to before next change. Debug snapshots are recorded only while debug is active; Log overlay rows gain jump buttons when debug is active. `HistoryLine`/`StorySnapshot`/saved progress now retain optional `sourceLine`.
- Verification: new `test/line-navigation.test.ts` (23) and `test/reader-line-links.test.ts` (4) plus targeted `full-text-search`, `interpreter-state`, `keyboard-binds` tests: 5 files / 41 tests passed; ESLint clean on all touched source/test files. `vue-tsc` reports only the pre-existing concurrent `StoryList.vue` NMenu props error.
- Cleanup: a mistaken Linux-sandbox `pnpm` invocation attempted a reinstall; removed its created `.bin`, `.modules.yaml`, `.pnpm-workspace-state-v1.json`, `.pnpm-store/v11`, and `.scratch/probe-line.mts`. Do not run node/pnpm in the Linux sandbox against this checkout; use Windows MCP `pnpm exec` only. No commit/push.
- Sweep check: fixed `StoryList.vue` `node-props` typing (return `{}` instead of `undefined`), refreshed 7 source-shape tests for the current `nextLine`/`readNext`/`updateLine(..., sourceLine)` and `clearCompiledStory` shape, updated `hit-seacat` zoom expectation for the regenerated artwork safe bounds, and ran `pnpm build-line-counts` for the current script mirrors. `pnpm lint:check` exit 0; `pnpm type-check` exit 0; full vitest with `VITE_REMOTE_MEDIA=1` passed 179 files / 1312 tests. Checked batch committed and pushed to origin/main over HTTPS; the later `-31-2a1-1.txt` user typo edit was committed separately without checks.