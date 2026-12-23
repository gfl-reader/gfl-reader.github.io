# Progress

## 2026-12-21 — Event curation (event-curator)

- Confirmed `Silent Sandtable` is the EP. 15.9 Quantum Fluctuation ranking-map
  side event: Elmo lists `-77-1-1`, `-77-a-50`, `-77-ext-01` (last is rules
  only and absent from the EN mirror); GFLData `story_util` entry 1444 ties
  `-77-1-1` to campaign `-77`. Kept as `event::Silent Sandtable`, one merged
  node for the two narrative files.
- Dissolved `event::Uncategorized` idempotently in `test/build-storyline-maps.ts`:
  removed 8 byte-identical root `13_*`/`66_*` copies of Neural Upgrade memoirs;
  moved `memoir/6_*` to new `upgrading::Tokarev` (official `TT33 · 1..4`);
  created event-type `Gray Zone Exploration`, `Returning Commander`, `Theater`,
  `Protocol Assimilation`, and `Battle Voice Extras` (eight Lunasia battle
  voice cues plus Cheerleader Fairy's `-suke-huanhu` line, detached from the
  wrong `66_4` host).
- Stripped `C.E. YYYY` from six event chapter names; renamed cover/crop keys
  and added valid covers for every event chapter plus Tokarev.
- Audit fixes: restored nine shifted Photo Studio Mystery titles; Waves
  Wrangler `Tidal Surge` -> `Tidal Bore`; rehomed Love Bakery's ten
  `Giving Chocolates` vignettes to their interpreter-paired stories and
  surfaced Persica (`-50-3-12`) as its own node.
- Final: 285 chapters, 3,690 stories / 4,414 files, 280 generated maps,
  3,050 generated edges, 404 roots. Generator hash-idempotent. Type-check,
  lint, full Vitest (4,470 tests) and `build-only` passed. Details:
  `docs/storyline-map-audit.md` final section.

## 2026-12-22 — Machine translation of remaining CN extras (mt-other)

- Translated 8 `battleavg/-lunasia-*.txt` Battle Voice Extras (27 `<p>` lines,
  5 narrator labels) and `tutorials/step3-01.txt` (12 `<p>` lines, 14
  Commander/Kalina labels; kept 4 literal `hhhhhhhhhhhhh` placeholder lines and
  all resource paths with Han filenames intact).
- Translated 27 Chinese narrator labels across 14 otherwise-English campaign
  files (`-17-1-1`, `-20-2-1`, `-49-2-1`, `-56-17-b`, `-64-3-0`, `-64-8-2`,
  `-68-a-8`, `-71-a-20`, `-72-a-14`, `-73-a-16`, `-73-a-24`, `-74-a-10`,
  `-74-a-12`, `-77-a-18`) to official English names. Left `<通讯框>` markup
  and legacy fullwidth punctuation untouched.
- Translated 36 VA-11 Hall-A choice lines across `va11/va11_1..8.txt`
  (`调制` -> `Mix`, `或` -> `or`). Bounty Feast `-43-*.txt` needed no edits:
  the only Han in `<p>` text is the preserved effect tags `<下雪></下雪>` and
  `<火焰销毁></火焰销毁>`, 31 tag occurrences; all 33 `-43-*` files stay
  byte-identical to the pre-translation baseline.
- Final: 31 files edited (106 changed lines: 75 `<p>` blocks + 46 narrator
  labels, with 15 lines carrying both), line counts and directive/HTML
  skeletons identical to baseline, 0 visible Han prose/labels remaining
  outside `letters/`, `anniversary3/`, `skin/`, `memoir/` (3,188 files
  scanned). Catalogs, maps and `public/stories-cn` untouched; no commit.

## 2026-12-22 — Machine translation of skin story scripts (mt-skin)

- Translated all visible Chinese prose in `public/stories/skin/2801.txt` through
  `2807.txt` into English (1,203 `<p>` blocks total: 105, 214, 138, 196, 145,
  202, 203 respectively). Used official English names (`Px4 Storm`, `P90`,
  `ART556`, `FP-6`, `Five-seven`, `Gr G36`, `TMP`, `Super-Shorty`, `Type 56R`,
  `Gepard M1`, etc.); kept `Kalina` and `Commander`.
- Localized 153 Chinese narrator-label occurrences across five files (2, 15,
  4, 65, 67 for 2801, 2802, 2803, 2804, 2806) to official English names; 0
  Chinese narrator labels remain in these seven files.
- Verified against `.scratch/mt-skin/*.orig`: line counts, blank lines,
  directives, resource URLs, sprite forms (`通讯框`), HTML tags/styles/spans,
  51 non-CJK `<p>` blocks and all non-prose bytes match baseline apart from the
  narrator-label values. Visible CJK left in `<p>`: 0 in every file. Residual
  Han characters exist only in preserved asset filenames and sprite-form tokens.
  `public/stories-cn`, catalogs and maps untouched; no commit.

## 2026-12-22 — Machine translation of help archive and anniversary3 letters (mt-letters)

- Audited EN mirror only: `public/stories/letters/**` (398 files) and
  `public/stories/anniversary3/**` (343 files). Machine-translated all visible
  Chinese prose into English with MTL, keeping each speaker's tone.
- Edited 420 files and 2,022 `<p>` paragraphs: `letters/` 373 prose files
  (1,852 paragraphs) plus 5 narrator-label-only files (255, 258, 279, 283,
  305); `anniversary3/` 42 files (170 paragraphs). Also localized 658 Chinese
  narrator-label occurrences (577 in letters, 81 in anniversary3) over 117
  distinct labels to the catalog/official English names (`Kalina`, `Helian`,
  `Kryuger`, `Angelia`, `Persica`, `Marlohe`, `Nele`, `INSAS`, `Grizzly`,
  `Vector`, `Spitfire`, `Model 99`, `Mosin-Nagant`, `General Liu`,
  `Mondragon M1908`, `Scout`, `Lee Enfield`, `Bren Ten`, etc.; prose nicknames
  `Ai-chan`, `Multi`, `Mishka`, `Dowel`, `Pett`, `Rin`, `Val`, `Aliana`,
  `Amaris` follow official English scripts).
- Left untouched: 20 letters files and 301 anniversary3 files already in
  English; 8+14 of these contain Han only in asset paths/sprite-form tokens
  (`版娘.png`, `作战室avg.png`, `通讯框`, etc.), and official
  `anniversary3/194.txt` keeps its original `【ATK】`. Also preserved unchanged
  25 punctuation/symbol-only ellipsis paragraphs and the already-Russian
  `letters/8.txt:12`.
- Verified against the pre-edit extraction (`.scratch/mt-letters/`): all 2,022
  translated paragraphs keep their HTML tag skeleton, leading/trailing
  whitespace, line position and file name; ♪ ♡ ☆ “ ” ‘ ’ occur with identical
  per-paragraph counts; 0 Chinese ideographs and 0 CJK punctuation remain in
  any `<p>` or narrator label of either directory. Residual Han exists only in
  preserved directive paths/sprite tokens (286 lines in letters, 44 in
  anniversary3). LF line endings and UTF-8 without BOM preserved. Catalogs,
  maps, `public/stories-cn` untouched; no commit/push.

## 2026-12-22 — Doll Library names, sorting and card brightness

- Battle Voice Extras timeline entries now open their exact part key (the old code collapsed every part to the story's first file); next/continue also advances multi-part stories without branch graph.
- Neural Upgrade page sorted A–Z case-insensitively/naturally; Skins page sorted by canonical Doll name then skin title. Skin .card-art layer raised above the shade overlay so outfits render full brightness like MOD .card-doll.
- Canonicalized every upgrading and skin Doll name against interpreter girlsfrontline-min.json: e.g. HK416, Type 100, Type 4, Type 88, Hanyang Type 88, Type 97 Shotgun, Type 81 Carbine, Type 56/56-1, Beretta Model 38, Colt Revolver, Nagant Revolver, Lee-Enfield, Sten MkII, Welrod MkII, G11/G36/G3/MP5/MG5/MK23 (prefixes removed), FNC/FN-49/FAMAS/DSR-50, HMG21→HK21, QJY-88→Type 88. Generator, MOD/cover/skin generators and all 81 MOD mappings now use canonical keys.
- Verified local DOM: 82/82 MOD cards loaded and sorted, 160 skins sorted with valid artwork; vitest 9 files / 4,473 passed, type-check/lint/build passed; generator and MOD build idempotent.

## 2026-12-22 — Embed title, Auto/Space controls, delete offline downloads

- Embed metadata only (no preview image change): removed og:site_name (the small top brand line) and set og:title/twitter:title to Girls' Frontline Reader. og-preview.png is byte-identical to before; static title, manifest, in-app labels and backup format were left unchanged after user clarification.
- Reader: Auto toolbar button is always rendered (disabled at final end when auto is off) instead of vanishing whenever ended=true; pointer clicks anywhere in reader chrome now blur the clicked button, so Space no longer re-triggers Timeline or other leftover-focused buttons. Keyboard Tab activation keeps focus.
- Offline downloads: saved downloads now persist their exact URL manifest and clicking the downloaded icon removes that card's download; only cache entries not shared with other downloads are deleted. Legacy manifests are computed on removal when possible, retaining cache if another legacy download's URLs are unknown. Verified locally: Gray Zone Exploration 12 cache keys → saved → delete → 0 keys; Theater + Protocol Assimilation sharing six assets → delete Theater removes its 2 exclusive keys and Protocol keeps all 12.

## 2026-12-22 — Continuum Turbulence cover restored

- User asked to restore CT cover from audit export, then specified exact values: cover choice /images/background/2018summercg7.png, crop x50 y32 zoom1. Replaced the previous 2018summercg3.png / y38 override; verified local card resolves this src and object-position.

## 2026-12-22 — Read remaining branches before convergences; home returns beside last-read card

- Branch points now keep map order for unread live branches (first/topmost unread is primary) instead of shortest-length sorting; unread dead-end branches are still prioritized ahead of live branches.
- Before entering a merge with multiple feeders, if any feeder branch is still unread, the reader now stops at the end of the previous node with an "Unread branch available" / "Read another branch" offer (auto does not skip it). The offered jump is the topmost unread map node that can reach that merge, including branches that rejoined earlier, and repeats until all feeders are read. Implemented via ChapterBranchGraph.convergingUnreadBranch + StorySimulator.nextSuggestion alternativeBranch; next/auto respect it. Verified live-local: Isomer end of Lost Bargaining Chip III offers Cat and Mouse I first, then opens it; Souvenir lists A, B, C with A primary; branch tests 13 passed including dead-end priority.
- Home (ReadingOrderView) marks last-read cards with data-last-read and, on mount, scrolls the reading-order home to place that card 140px below the sticky topbar; it re-anchors while banner/lazy images resize the layout and stops on user scroll/pointer input. Verified with progress at -28-1-1: target Continuum Turbulence card visible with 140px gap below header, scrollTop 3945.

## 2026-12-22 — Reading-order side branches, canonical MOD titles, Singularity zoom

- Reading order now renders Neural Upgrade keys and the Maze Guess / Lost in Thoughts minor-event backstories as blue side branches: blue diamond kept on the orange main spine, dashed blue connector across the indentation only, indented blue-bordered card. 40 main cards + 15 side branches verified at 1400px; mobile branch width279px vs main319px, no overflow.
- Reading-order MOD titles now come from the matched canonical chapter name (same as Neural Upgrade tab): M4 SOPMOD II now displays "M4 SOPMOD II MOD" instead of "SOPMOD II MOD"; other MOD labels remain canonical. Data title updated and reading-order test added.
- Singularity cover crop zoom set to 1.05 (x50 y17 unchanged); verified local card style transform scale(1.05), origin 50% 17%.

## 2026-12-22 — Responsive cover clamping for padding/framed art

- Added src/data/cover-safe-bounds.json (generated by 	est/analyze-cover-bounds.py) with 122 padded/framed covers; square CGs record their real artwork rows, and the two white-frame promo PNGs (Singularity, Deep Dive) use interior bounds x16..869 y17..497 of 888x512.
- Added pure esolveCoverGeometry (src/story/coverGeometry.ts): given actual card image box + intrinsic image size, it keeps stored x/y/zoom whenever visible, clamps effective pan into safe bounds only when needed for the aspect ratio, and raises zoom only if the configured zoom cannot cover the safe region. Stored crop values are untouched (Hunt y remains 27, Singularity x50 y17 zoom1.05).
- StoryCard now observes its cover img box/intrinsic size and applies resolved style. Verified local mobile 390x844: Hunt effective object-position y becomes 30.6814% (no top black bar), Singularity stays zoom1.05 with white side frames cropped; desktop 1400x900: Hunt stays y27%, Singularity stays zoom1.05. Tests in test/cover-geometry.test.ts cover letterbox, promo frame at wide/narrow/height-limited sizes, and ordinary unframed art.

## 2026-12-22 — Map routing, unread-branch choices, cleaner labels, Space chrome focus

- Story map edges now render through dagre's routed waypoints (src/components/simulator/edgeRouting.ts, custom Vue Flow edge-routed slot in StoryChart) instead of Vue Flow's center-to-center bezier. Node positions convert dagre centers to Vue Flow top-left coordinates. Routes are checked across all 197 maps / 3,304 routed edges: zero edges intersect non-endpoint node boxes.
- Final approaches use a cubic tail into the target's LEFT edge with horizontal tangents (or the existing horizontal left approach if dagre already gives one). Corridors detouring around nodes keep their clearance until a gentle return near the target. Verified Isomer Lost Bargaining Chip III -> Above the Hubbub I and Under the Wall II -> Above the Hubbub I visually; regression tests include the Singularity long horizontal rail.
- convergingUnreadBranches replaces the single-target helper: returns every unread branch frontier sorted topmost-first with its contextual label. StorySimulator passes lternativeBranches; StoryTeller "More branches to read" lists all of them as buttons. Verified after reading route A to Lost Bargaining Chip III: offers Cat and Mouse I (Branch B, primary) and Beyond the Border I (Branch C).
- Branch numbering alternates depth: root A/B/C, then A1/A2, then A1a/A1b, then A1a1/A1a2... instead of accumulating 1s. Unit tests cover root/nested/deeper labels; browser showed Faith of Blood II Branch = Branch A1a1a and Faith of Blood III = Branch A1a1b.
- Space hardening: capture-phase keydown in StoryScene defuses native Space activation on reader chrome/timeline buttons, blurs them, and lets the normal advance keypress run. Verified with real CDP Space key events while Menu had focus: drawer stays closed, story advances. Multi-branch offer verified in browser with simulated existing route-A progress.

### Follow-up — accidental map row offset

- User noticed Above the Hubbub I sitting slightly below the Shark and the Sea row. Root cause was dagre coordinate assignment jitter (Shark row y177 vs merged continuation/Reign of Chaos row y183.5), not graph hierarchy. Added lignNearbyRows(graph, tolerance=8) in edgeRouting.ts: near-identical node rows snap to the upper row, and dagre waypoints on those old rows move by the same delta so routes follow the corrected nodes. Branch lanes spaced >8px stay separate. This also aligns the CT tail rows 570.5/577. Verified live local Isomer DOM: Shark VII top686, Above Hubbub I top686, branch node top659; re-audited 197 maps / 3,304 routed edges = 0 node collisions.

## 2026-12-22 — Consistent cubic map arrows, bounded panning, restored node scale

- Replaced mixed rounded-polyline/cubic routing with one transition primitive in outedNodeEdgePath: every dagre route is a single horizontal corridor; row changes at departure and arrival are cubic S-curves with horizontal tangents and shared midpoint control x, joined by straight horizontal runs. No quadratic corners or diagonal half-lines remain. Isomer's 60 paths contain only M/L/C; all 197 maps / 3,304 routed edges re-audited with 0 node collisions.
- Map panning is bounded with Vue Flow 	ranslate-extent from a separate graphBounds ref (min/max story-node boxes + 72px margin). Verified real pointer drags after zooming out: right/down drags clamp at translate x=47.271px (72px world margin at scale0.656542), left/up drags clamp at x=-4099.79px; nodes remain visible at both ends. Taller viewport than graph is centered vertically by the constraint.
- Adding width/height to Vue Flow node objects accidentally changed fitView zoom/node size. Removed those props from story nodes and kept bounds metadata separately; restored Lost Bargaining Chip III to 246x41 screen px at scale1.35 (old size).

## 2026-12-22 — Bounded smart service-worker cache

- Reworked public/sw.js runtime caching. Opportunistic media cache now keeps size/recency/hit metadata in gfstory-v4-cache-meta and evicts unpinned least-recently-used entries to an adaptive budget: 6% of browser storage quota, clamped to 32–128 MiB (96 MiB fallback). Single entries over 12 MiB are not opportunistically stored. All existing media max 10.36 MiB.
- Concurrent identical media/range requests share one network snapshot; media cache hits refresh LRU metadata. Audio Range requests are now intercepted and served as 206 partial responses from one cached full file (also supports suffix/open ranges and 416), instead of bypassing SW and refetching from mirrors.
- Story text uses stale-while-revalidate with 6h freshness; JSON/webmanifest uses 15min freshness. Fresh cached reads make no network request; stale reads return cached immediately and refresh once in background. Navigation/app code remain network-first/cache-first as before.
- Explicit offline downloads are pinned in gfstory-v4-pins by src/story/offline.ts (and re-pinned from saved manifests on startup). Pins are excluded from LRU eviction and budget accounting; removing an offline download unpins and messages SW to forget metadata. Legacy runtime cache entries without metadata are left untouched to protect old offline saves.
- Added test/service-worker.test.ts (vm harness with memory CacheStorage/fetch): 6 tests covering adaptive budget, concurrent dedupe + hit metadata, audio byte ranges, LRU eviction at 32 MiB, pinned exclusion + forget message, story SWR freshness/refresh. Production preview in real Edge confirmed SW activated/controls page, cached image twice (hits2), Range bytes0-99 and100-199 returned206 from a single full cached 11212-byte audio entry, and full fetch returned200 from cache.

### Follow-up — frequency-aware long-term tier

- User clarified long-term local storage should stay modest and one-off backgrounds/audio must not fill it. Runtime cache remains capped at 32–128 MiB total. Added a protected long-term tier inside that same budget: media reaching 3 uses (hits count first load + cache hits, persisted across evictions via bounded usage history up to 500 records) is marked frequent. Protected tier cap = 65% of runtime budget; excess/lowest-frequency protected entries are demoted to LRU. Normal one-off entries remain in probation LRU and are evicted first oldest-first; protected entries are only evicted if the tier itself exceeds total budget (lowest hits/oldest first). Explicit offline downloads remain pinned outside opportunistic budget.
- Metadata schema v2 adds usage history; existing v1 metadata migrates in memory. Tests now 9 in service-worker.test.ts: added long-term survival under one-off churn, 65% protected cap demotion, and frequency history surviving repeated evictions until third use promotes audio. Production build succeeded.

## 2026-12-22 — Transient Hide toggle, timeline part x/y, continuous timeline line

- Hide is no longer a persisted setting. Removed 	extboxHidden from ViewerSettings/defaults/normalization (legacy saved values ignored); StoryTeller now owns a local hideText = ref(false) reset on every story/chapter part load. Hide hides only the dialog; clicking Show restores it. Settings tests updated to assert legacy key is dropped.
- Timeline toggle now shows current part position (e.g. Timeline 4/24, aria-label includes part), panel header shows PART 4/24 · 24 PARTS. Position uses explicit part.current or matching storyKey fallback, so swapped part is visible.
- Fixed timeline line cut-off: pseudo-element was on the scroll container and only spanned the visible viewport. Wrapped nodes in .timeline-track-inner (width:max-content, position:relative) and moved ::before there so line spans first-dot to last-dot centers across full scroll width. Browser verified Isomer 24 parts: track clientWidth640/scrollWidth3168, inner3168, line3036px from centers66→3102; continuous at left and scrolled far right.
- Browser verified legacy stored textboxHidden:true ignored on reload; Hide → dialog display none/button Show, stored settings untouched; Show → block/button Hide; switching timeline to Cat and Mouse IV (5/24) reset dialog to block and button Hide.

## 2026-12-22 — Timeline rail alignment and responsive story-background cropping

- Timeline rail was 10px low after moving pseudo-element to inner wrapper: inner starts below track's 10px top padding, so top corrected from 16px to calc(6px + var(--timeline-node-pad-top)); coarse pointer sets variable to 0.19em matching node padding .25em at .76em font. Browser computed rail top6px/height2px center7px; first/last dot centres66→3102px align.
- Added 	est/analyze-background-bounds.py generating src/data/background-safe-bounds.json: 759 story backgrounds with baked dark letterbox padding, measured by sustained luminance/contrast runs to ignore thin decorative lines in padding; excludes intentional black title cards/logos/vignettes (<60% width or <30% height artwork). Examples bg-monument top.21777 bottom.78418, 2018summercg1 top.21875 bottom.78125.
- coverGeometry.safeBoundsForUrl now resolves local/remote cover and background URLs (decoded pathname). StoryScene measures its img box + natural size (ResizeObserver/load), computes esolveCoverGeometry with center preference and zoom1 for default/cover backgrounds, applying objectPosition/transform scale/origin. Explicit contain/custom styles preserved. This zooms just enough to hide baked bars at any viewport aspect: bg-monument at1400x900 zoom1.13497, at390x844 zoom1.76551, at1920x1080 zoom1. Screenshots confirmed full-bleed art at laptop/portrait with no bars/overflow; test added in cover-geometry.test.ts.

## 2026-12-23 — Reader background/CG controls and opening tutorial archive repair

- Removed duplicate part-count label inside the timeline popover; toggle still shows Timeline x/y.
- CG5 override: original mirrored storycg5.png is a vertically squashed 2048x450 art strip in a 1024-tall black canvas. Restored artwork strip to 2048x683 (3:1, nearest standard aspect to user-verified ~2048x670) in tracked public/covers/storycg5-fixed.png; resolveMediaUrl routes original CG5 URL there in dev and production.
- Settings gained independent Auto-zoom scenery backgrounds and Auto-zoom CG artwork toggles. Backgrounds are unclamped when enabled. CGs default to keeping at least 80% of base visible width (max auto zoom 100/cgVisible, adjustable 50–100% in drawer); if the requested zoom exceeds the clamp, no extra zoom is applied. Wide CGs that cannot retain the threshold under cover use contain instead. Disabled zoom restores default cover view.
- Storyline catalog regenerated: Prologue 12 parts, EP0 nine stages, both explicit linear maps; generator second run hash-identical. Focused tests cover settings, CG clamp and opening archive structure. Final Challenge is an official abridged retelling and remains alongside Prologue.

## 2026-12-23 (later) — Continuous CG zoom + full Sangvis Ferri stage split

- Supersedes the earlier all-or-nothing CG clamp: disabled auto-zoom now means true as-is contain for backgrounds and CGs. Enabled auto-zoom starts from the contained image and scales toward filling with real artwork. Scenery is unclamped. CG zoom is continuously clamped by minimum visible share: scale = min(required, 100/cgVisible), so CG5 at2560x1600 gives 1.00x at100%, 1.111x at90,1.25x at80(default),1.42857x at70,1.66667x at60,1.87408x at50. OFF is transform none; reset restores80%/1.25x. Verified live-local via CDP for every value and screenshot.
- New resolveContainedZoom in coverGeometry computes transform-origin for the contain baseline so artwork remains centered/panned inside safe bounds. resolveCoverGeometry remains for chapter cards.
- Catalog audit found same upstream bundling in EP1–8 and Arctic Warfare. Regenerated: EP1–8 each14 stages with canonical Elmo titles (EP1 also separate Always-404 bonus story); Arctic13 stages reordered to Elmo TOC. Maps: three mode lanes for EP1–8 (plus bonus lane EP1), Arctic single13-node chain. EP9–13 already per-stage; remaining later flags are appendices/bonus/minigame or missing local Point scripts.

## 2026-12-23 (final pass) — Cover-fill baseline, timeline restart/stages, persistent read status, CT choices and routing

- Zoom correction superseding the contain baseline: OFF and CG slider100% both keep the original cover-fill baseline (no extra zoom). ON starts from that fill and only adds zoom needed to cover baked padding; CG extra zoom is continuously capped at 100/cgVisible relative to cover. This fixes the small centred CG seen at100% (cg.1-6 is 1024 square with art only in rows223..801) and matches 'disabled should still fill'. Verified via geometry tests and browser.
- Timeline: selecting the already-active node restarts that bit from line one (StoryTeller exposes restartStory; updateStory(restart) bypasses resume/checkpoints). Fixed chunk watcher regression to forward the new chunk. Added Stage selection button inside timeline popover wired to open-map.
- Progress: timeline navigation no longer marks skipped forward steps read nor deletes later read records when going backwards; only actually finishing a story marks it read. handleNavigate likewise no longer speculates. Browser verified completed Drill stayed read after timeline back-navigation.
- Next chapter: offered when a terminal storyline lane is completed even if optional modes/bonus stories remain unread, as well as when the whole chapter is complete.
- CT choices: explicit mappings for Waste/Reserve/DO2/DO3/DO4/Black Doll/Signal Flare/Vile Rats remain in-script. Gameplay-outcome splits with no option lines (Support, Red Zone, Yellow Zone, Vengeance, A New Hope, IED, etc.) now show synthesized in-script route buttons from the stage graph instead of the regular end-panel branch picker. DO2 and DO3 genuinely repeat the same rescue-vs-command-post wording in their source scripts, with different targets. Verified DO2, DO3, and Support in browser; synthetic option navigates to chosen branch.
- CT map: direct short adjacent branches use one smooth cubic from source right edge to target left edge; same-row jitter rails are straight. DO4→Exploratory Attack starts at1514,120.5 (right edge) and curves once. Black Doll's three endings left-align at x2338 with equal50px gaps and fan out from its right edge. Tests updated/added.

## 2026-12-23 (arrow correction) — Connect CT arrows to actual node boxes; free minimap

- First routing pass started direct cubics at dagre reserved width/2, but rendered StoryNode boxes are narrower than reserved width; arrows visibly floated outside the real right border. Direct cubics now start at layout centre hidden inside the box, exit through the actual right edge, and arrive at target left edge. Verified local DOM/screenshot: DO2/DO3/DO4 fan-outs connected, DO4→Exploratory smooth single cubic, group2 Vengeance/Mark/ANewHope/VileRats all clean.
- Black Doll endings remain left-aligned at2338 and their outgoing curves start inside Black Doll and connect to each ending.
- Minimap is overview-only: pointer-events none !important overrides library inline all, so clicks pass to nodes behind. PAN_MARGIN increased72→360 so graph can be moved further clear of minimap. Computed pointer-events verified none.
- CT analysis subagent ct-analyzer reactivated to research contextual choice labels and DO2/3/4 repetition.

## 2026-12-23 (CT choices follow-up) — Contextual labels from ct-analyzer findings

- ct-analyzer confirmed DO2/DO3 genuinely repeat the same route template in source; DO3 also has an earlier three-reply ordinary dialogue group that is not a route split. DO4 wording differs and only shares destination Just Kidding with DO3 occupy. ROUTE_CHOICES keyed by source maps all17 targets correctly.
- Added CONTEXTUAL_ROUTE_LABELS/contextualRouteLabel in routeChoices.ts for all CT explicit split nodes and the six synthetic gameplay-outcome splits. StoryTeller displays these labels for original in-script options (matching still uses original script text) and synthetic buttons. Browser verified DO2 shows 'Rescue 9A-91's echelon at Strongpoint No.2…' vs 'Seize the command post…'; Support shows 'Hold the supply line with 416…' vs 'Fail to hold the line…'. DO3 labels name Thompson/Strongpoint3, DO4 names MP40/Strongpoint4. Tests now cover17 mapped targets and synthetic wording.
- ct-analyzer also flagged source/graph issues not changed here: -26-3-1 Red Zone→-26-4-1 Yellow Zone opening contradicts the Red Zone flare; canonical Mark-over-Vengeance is order-derived; routeDecision is in-memory only so reloading shared -25-6-1 loses whether it was reached via DO3 or DO4.

## 2026-12-23 (portrait proportions + choice labels) — Taunt Fairy / all sprite sizing

- Removed parenthesized destination/stage names from every contextual CT choice label; buttons now contain only the action text. Browser verified DO2 labels no longer show Defense Outpost/Howl names.
- Diagnosed Taunt Fairy: target_3.png is only512×512 while normal T-Dolls are2048×2048, but SpriteImage scaled every image to100% viewport height, so the low-res fairy was blown up to the same1123px box at1996×1123. At2560×1600 it reached1600px.
- Reference gfl-cutscene-interpreter stylesheet .storydoll{width:71%;bottom:-30%} on its square700px story canvas: all portraits get the same displayed width (497px), independent of native PNG size. Its raw scripts also contain numeric <Scale>/<Position> tags (e.g TauntFairy <Position>0,250); our mirror's converter discarded those numeric values and marks every sprite scale=-1/center=[-1,-1]. The generic width rule is what we borrowed for all sprites.
- Extracted pure computeSpriteGeometry into src/story/spriteGeometry.ts. Base portrait width is now71% of min(viewportWidth,viewportHeight), aspect preserved from natural dimensions; existing positive sprite.scale overrides and framed communication layout still apply. SpriteImage now consumes the helper.
- Browser measured Taunt at1996×1123: before box x436.5,y224.6,w1123,h1123; after x599.3,y387.4,w797.3,h797.3. Screenshot confirms whole fairy visible and proportionate. Normal HK416 asset now also797.3px wide/full-body fits screen rather than oversized1123px. Added test/sprite-geometry.test.ts covering512/1024/2048 assets, portrait viewport, explicit scale, and framed portraits.

## 2026-12-23 (relative original scales) — Restore numeric <Scale> overrides for all matched dolls

- Correction/extension to the entry above: the interpreter DOES apply per-line numeric <Scale> values to other dolls, not just generic71%. Raw upstream scripts have ~2030 lines with <Scale> (common values1.27,1.4,1.3,1.6,1.85,0.9,1.93 etc). Our mirror had dropped the numbers.
- Added tracked src/data/sprite-scale-overrides.json extracted from gf-data-us raw avgtxt, keyed by story filename and zero-based :sprites occurrence, with per-portrait numeric scales. 121 scripts,2420 overridden occurrences. src/story/spriteTransforms.ts injects scale=<number> into Markdown before compileMarkdown in StorySimulator (English only) and parses it into sprite.scale; names stay CSS-safe. SavedSprite.scale preserves the override when resuming a snapshot.
- Scale is a relative multiplier on the responsive71%-of-short-side base. Browser verified original NPC-MizunoAi line in -57-a1-1.txt with Scale1.27: at1996×1123 rendered1012.61px (width/short-side=.9017); at1280×720 rendered649.224px (same ratio). Screenshot desktop looks proportionate. Added sprite-transforms tests plus cross-resolution test in sprite-geometry.

## 2026-12-23 (long-term native AVG parity) — recovering authoritative engine data

- User provided installed PC client at D:\Games\Steam\steamapps\common\GIRLS' FRONTLINE EN (~12GB) and set completion bar: whole chapter all native visual effects; default screenshots indistinguishable/pixel-exact; optimized/configurable transitions, hold Space skips slow effects. Goal expanded accordingly. Not complete yet.
- Subagents running: avg-unpacker (all avgpicprefabs), avg-reverse (IL2CPP GameAssembly/metadata + animation inventory), ui-reference (video frame toolbar/textbox/squash measurements), avg-ui-assets (native avgtexture/UI prefabs).
- Extracted all911 native DialoguePicHolder prefabs via UnityPy: src/data/portrait-prefabs.json. Effective scale uses sparse orderScale by picname else root m_LocalScale.x; standard size1024, some1536; pivots; offsets. MP40 root1.35, FairyTaunt0.5, HK4161.4/1.6 variants, AK74U1.35. Root/prefab metadata supersedes generic width. src/story/portraitPrefabs.ts resolves image URL directory/picture; effectivePortraitScale normalizes1536.
- Added script numeric Position metadata src/data/sprite-position-overrides.json (531 stories,16053 occurrences/16760 portraits including Taunt Fairy [0,250]) and extended parse/injection; snapshot preserves layoutPosition.
- Native stage arithmetic currently implemented: reference height1440 units, short-side/1440 scale; box=1024*effectiveScale*unit; slots MIDDLE0, LEFT -271, RIGHT371, middleY -320; raw Position y lifts upward; pivot top handling provisional. MP40/Fairy screenshot normalized1264x711 visually much closer, but user rightly rejected visual 'exact' claims. Instrumental verification pending, including suspected wrong MP40 sprite mapping and position/scale offsets.
- User correction: non-speaker is muted, NOT grayscale. ui-reference disassembled AVGPicController.FocusOrDefocus: TweenColor non-speaker multiply RGB(0x66,0x66,0x66)=0.4 neutral, focus white; duration0.2666667s, focus delay0.2333333s. CSS changed brightness(.4) with matching transition delay; easeType pending. Earlier grayscale removed.
- Added active-speaker lookup src/story/spritePresentation.ts + src/data/speaker-aliases.json evidence from single-portrait lines; two-sprite MP40/Fairy line verified browser class speaker-dimmed on MP40 only. Needs native mute verification.
- UI reference supplied1264x711: LOG/AUTO boxes x18..75/y12..69 and x107..163; dialog outer x206..1058/y496..684; yellow accent solid~y525..532, starts aroundx532. Our toolbar/dialog responsive CSS restyling started but not yet verified or complete.

## 2026-12-23 (checkpoint) — authoritative native parity data, not complete

- DO NOT claim pixel parity complete. docs/avg-parity.md is the coverage ledger. Subagents completed reports/artifacts: .scratch/avg-unpacker (all911 prefabs/3579 pic slots), .scratch/avg-reverse/readme.md (exact runtime constants/clips/effects), .scratch/avg-ui/SPEC.md (native UI prefab/atlas measurements), .scratch/ui-reference/report.md (corrected curves).
- Implemented/recreated in runtime: all-prefab effective scale lookup, discrete Scale multiplicative semantics, raw script numeric Position injection, stage 2048x1152 min-scale, slots L-271/R371/M0/baseY-320 and authored pivots (center/top); linear RGBx0.4 mute with delays; native responsive LOG/AUTO icon geometry and bottom-right condensed labels; five-button order retained Menu/Log/Auto/Hide/Full with reduced spacing; responsive 120vmin dialogue panel with lighter native RGBA fill/dots/yellow translucent accent, typography reduced toward native sizes, gray diagonal line; timeline restored to Timeline label/count in SKIP chamfer styling; home cards box148 cut geometry/orange strip/CH.number-title flow/nonchapter treatment.
- Native decoded but NOT yet implemented: DialogueBoxIn/Disappear cubic height/translate/alpha/Word reveal; per-speaker transitions; portrait enter/exit slide ±79 linear233ms; PicShake 8-frame; reminiscence coloring; script PUNCH/open-eyes/shake; particle FX (103 prefabs/117 systems/60 animators) and bg_move/controlled shake; exact DialogueBorder tiled art; full chapter traversal pixel certification; hold-Space bypass all transitions.
- User rejects superficial 'similar' claims; only measured specs are acceptable. Default textbox fill tuned native RGBA16,12,13,.702 plus dots alpha.11, accent RGBA255,178,0,.702; fonts title48/body42 logical scaled. MP40 kept existing pic_MP40_D mirror as requested; SIFT and prefab decode both confirm native MP40(1)=D, no runtime game PNG copied.

## 2026-12-23 (communications box) - native comm-box geometry/animation module

- Extracted native `AVG<comm> box` prefab root (GO 17385 / RT 150759, resources.assets): 587x273, centre pivot, anchoredPosition (180,0), Image `LayerBord` 9-sliced (UI borders L170/B132/R111/T93), child `2DMask` RectMask2D (stretch, pos 19.44/27.6, sizeDelta -76.72/-94.7), child `Point` Tiled Image `LayerBord_Top` 75x79 (borders 49/9/11/46), AVGCommunicationBoxController lerpSpeed=10, TweenPosition/TweenColor.
- Native loop/decompiled: show grows only Y 273->825 using Lerp(273,825,clamp(lerpTime*10)) with lerpTime +=0.03 per Update call (4 samples); hide Lerp(825,270) + frame Image alpha 1->0.6->0.2->0. Prefab instantiated by UpdatePic for AVGEffect types 8/24 (CommunicationBox / Sp variant); 2+ simultaneous boxes rare (47 lines). Comm portrait controller is reparented under `2DMask` at mask centre + avgOffset + (0,-320); mask clips the portrait and tiled art.
- SetPicPosition(picInfo, commBoxRT) raw anchors L=-350/M=0/R=+450. Video frames (30fps) show entry slide of the whole frame by -79 units over 0.2333s linear; settled show positions therefore L=-429, M=-79, R=+371. Verified on 640x360 native frames: R card root centre x=435.94px (native +371) yellow border x=356..527/y=52..297; M entry starts x=320px (raw 0) and settles at 295.3px (-79).
- Added pure module `src/story/communicationBox.ts` (prefab/mask/frame/tile constants, slot allocation, height/alpha step curves, time state, keyframes, responsive layout + portrait rect) and `test/communication-box.test.ts` (10 tests). No component integration yet: SpriteImage framed branch / StoryScene still need to be switched to this module; current `.6`/11:16 frame is a web approximation and should be retired. Portrait glitch/scan effect is `PicControlEffect.ShowMessageEffect(0.5s)` (type 8) / `DoVibrate()` (type 24); shader textures not yet reproduced.

- Comm scan/glitch follow-up: portrait material is shipped shader `Unlit/UGUITexEffect` (globalgamemanagers.assets Shader 37) driven by `PicControlEffect`: textures `line` (256x256, pid 844) and `line2` (128x128, pid 2204); ScanColor=(0,0.63758,0.72794,0.616), ScanDistance=1, ScanSpeed=3, ScanDisturb=0.51*0.01=0.0051. Shader props `_LineTex,_MoveX,_LineYMove,_LineYPower,_OffsetR/G/B,_Step,_ScanTex,_ScanColor,_ScanDisturb,_ScanDistance,_ScanSpeed`. Scan stripe runs continuously via material; each UpdatePic/CommunicationBox triggers `ShowMessageEffect` with random 0.4-0.6s glitch burst (power=3, RGBRange 0.004-0.0052, per-frame random RGB offsets/line streaks). Added pure `src/story/commScanEffect.ts` + 4 tests (constants, burst sampling, triangle envelope, RGBA css); extracted textures under .scratch/ui-reference/comm_extract/. Exact compiled GPU shader math still to be replicated in renderer (WebGL/CSS filter).

## 2026-12-23 (background movement `<bg_move>`) - native RectTransform interpolation data/helper

- Installed raw extraction: `StreamingAssets/Res/Pc/mXe...assettextavg.ab` (3713 TextAssets) extracted read-only to `.scratch/bg-move/raw-installed`; content identical to `.scratch/gf-data-us-raw` after CRLF normalization. Scanned all 3713: 117 `<bg_move>` tags in 35 stories (105 root incl. one narrator/sprite-prefixed tag at -68-a-14 raw L135, 12 memoir). All have explicit pivot_x/pivot_y/scale/duration. Native DecodeLine scans the content segment after `||` only, so 116 are applied (64 duration=0 immediate, 52 animated 0.3–10 s; 44 distinct active backgrounds) and 1 narrator-prefix tag is inert (I verified native narrator parsing only handles Speaker/Position/Shake/Delay/通讯框/新通讯框/Scale/GradientShow/GradientHide/deco). Raw effect-tag inventory count 105 = root stories only; readme 65+ undercount.
- `startavg/start0.txt` has no `<bg_move>`/`storycg5` in installed raw (sha256 8a53e38a..., 2729 bytes, identical US dataset + live Amaryllis); mirrored `public/stories/startavg/start0.txt` (sha256 85f1e55f..., 5721 bytes, storycg5 at L42) is a newer/different revision also in stories-cn and not present in installed raw. No native params exist for a storycg5 pan; do not invent one.
- Decoded BackgroundMovement 0x1A31AC0/get params 0x1A33990/coroutine 0x1A4E190: target pivot=(pivot_x,pivot_y), target sizeDelta=(scale*2048)^2, duration<=0 applies target immediately and continues; duration>0 snapshots current pivot/sizeDelta then linearly Lerps both (Vector2.Lerp clamped) in scaled native seconds, calls CheckQueueAndPlayContinue(41) at end. RT 156119 anchors (.5,.5), anchoredPosition 0, rest pivot(.5,.5), sizeDelta(2048,2048); rect left=1024-pivotX*size, top=576-pivotY*size (stage CSS coords). Only <bg_move> touches this RT; state persists across lines/background changes until next move.
- Added `src/data/background-moves.json`: `stories` holds 116 native-applied entries keyed by story key, each with raw occurrence ordinal/mirrored physical line/raw line/background URL/params/scope/rawTag; top-level `ignored` holds the one inert narrator-prefix occurrence (raw occurrence 4 of -68-a-14, mirrored L452) so scheduling lookups never apply it. All 35 raw stories align page-for-page and text-exact to `public/stories`; each entry points to first `<p>` page of its raw line and the last active `:background[]` URL. Only mirrored leftover `bg_move` token is -68-a-14 L452 `:sprites[Erma/16/position,scale,bg_move]`, matching the inert narrator tag; real content moves in that story are L458 (occ 5) and L468 (occ 6).
- Added pure `src/story/backgroundMoves.ts`: `interpolateBackgroundMove` (normalized progress), `backgroundMoveTarget`, `backgroundMoveAtTime`, `backgroundMoveDurationMs`, `sampleBackgroundMove` (wall ms, enabled default true, animationSpeed percentage, reduceMotion/off snaps to target), state rect helper and data lookups by story/line/occurrence. Tests `test/background-moves.test.ts` 13 pass, eslint + type-check pass. Independent `.scratch/bg-move/verify.py` confirms raw counts/params, ignored scope, mirror lines/backgrounds. Integration in StoryTeller/StoryScene left to lead.
- Scanline correction: earlier scanline crops were the DIMMED/inactive comm portrait (9A-91 muted by FocusOrDefocus). Re-measured on the ACTIVE bright comm portrait (640x360@30fps frames 1400-1610, card right x356..527): visible effect is thin teal horizontal scan stripes (ScanColor=rgba(0,163,186,.616)) moving DOWN the mask at ~2.37 px/frame (~71 px/s, ~227.5 native/s), stripe spacing ~131 px (~419 native, period ~1.84 s), each crossing the 228px mask in ~3.2 s, with slight waviness from ScanDisturb=.0051. Extracted active frames: `.scratch/ui-reference/_comm_active_scanline_zoom.png`, `_comm_active_scanline_frame_1480/1482/1490.png`, full `_comm_active_full_*`. Added empirical constants/helper `COMM_SCAN_OBSERVED`, `commScanStripeOffset` + test in src/story/commScanEffect.ts.

## 2026-12-23 (cgfx) — Prologue CG visual effects recovered and recreated
- Raw `startavg/start0.txt` / `0-4-1.txt` has no `<common_effect>`: the storycg5 overlay is `<刮花>` (native `UGUIPrefabs/AVG/Scratch`, additive `Sprite-Add`, alpha 0.803, 5 film-dust plates switching every 0.04s with random non-repeating plate and random X/Y flip). `<火花>` references `AVGController.prefabParticleSpark` GO `火花粒子` (material `huohualizi`, additive; 2s lifetime, 15/s + burst 3, cone, 75x scale, Stretch 1.5).
- Added pure `src/story/cgEffects.ts` (native constants, vector scratch marks, deterministic spark simulation, raw-tag parser/reducer, `PROLOGUE_EFFECT_CUES`), reusable `src/components/viewer/CgDirtyEffect.vue` (procedural canvas/CSS; no native PNGs; toggleable/reduce-motion/delay), and `test/cg-effects.test.ts` (14 passing).
- Exact cue map: spark start `<火花>1.7</火花>` raw line 2 -> compiled line 20; stop raw 6 -> compiled 40; scratch start raw 7 -> compiled 42 background storycg5 through compiled 52; spark start bare `<火花>` raw 8 -> compiled 54 background 打海猫; stop raw 11 after compiled 66. See `src/story/cgEffects.ts` and `.scratch/cgfx-research/` for evidence.

## 2026-12-23 (session integration) — reader controls, comm art, CG effects, progress

- Public repo remains pinned to `2c5c602b5946deeeb98b020c7924ac319533cebbf9ed0c5b29831dd00c764b55`; local commits only, never push.
- Dialogue transition WAAPI keyframes + settings (animateTextbox/animatePortraits/reduceMotion/animationSpeed, text size 30–180, line spacing 24–400, resizable textbox with auto-fit). Native Dialog hide/reveal timings, crossfade verified live; typewriter still begins on reveal rather than native later content start.
- Dialog outline is now a single SVG mitered stroke (uniform solid left edge measured 3px at2560; removed even-odd CSS/double ring that faded/thinned). Fill/text stacking corrected (text alpha 1); removed ancestor filters that darkened the translucent panel. Accent starts at bevel end (45.08vmin→46.77vmin). Height pill restored top center; whole name header draggable for vertical/horizontal resize instead of just speaker text.
- Toolbar buttons switched to fixed translucent fill + frosted blur, no gradients, thinner/lower label text, smaller boxes. Home next-chapter arrow gradient removed (solid). Home cards and reading order restyled earlier in session.
- Portraits: native always-center vertical placement (removed misapplied donor pivot), corrected scriptScale proportions, linear ±79-unit enter/exit slide via portraitMotion.ts. MP40 mirror art retained.
- Comm boxes: integrated `CommBoxArt.vue` + `communicationBox.ts` geometry/animation; vector-traced SVG frame/tile art only, no runtime native PNGs. Live verified settled M card centered at x813.74 width733.17 height1030.44 at2558×1536, enter grow 273→825 and slide, hide collapse/fade, WebGL portrait scanline/RGB glitch with CSS fallback. GPU shader math is property-faithful reconstruction, not pixel-certified; type24 vibrate/reminiscence tint modes remain unimplemented.
- CG prologue: injected exact `PROLOGUE_EFFECT_CUES` as reader-only tags from mirrored physical script lines (not background filename matching). Live verified line20 Spark starts after1.7s, CG5 at42 activates Scratch and spark stops at66; CgDirtyEffect scratch/spark canvases procedural, no native PNGs. CG5 left→right sweep currently uses a 12s editorial duration because installed corpus lacks raw params for this newer mirrored revision; invented rough dark border was rejected and removed pending exact native `<边框>`/`<平移>` research. Spark streak dimensions enlarged (still approximation).
- `<bg_move>`: injected 116 native-applied occurrences into mirrored scripts by physical line; StoryTeller drives native pivot/size interpolation rAF, StoryScene maps stage RectTransform; live -72-a-22 first move produced scale2 square 2528px at1264×711. Reduced-motion/speed snap/timing supported; resume mid-move restores normal framing (gap).
- Timeline progress: jumping ahead marks earlier timeline entries/parts read (live -1-1-2→Layer Reversal marked first two read); going Home on last timeline bit marks current bit read (live -1-4-1 persisted read). Over-marking sibling parts narrowed to current bit.
- Checks at this checkpoint: pnpm type-check exit0; eslint src test clean; full vitest 22 files/4586 tests passed; pnpm build-only exit0. Default full-chapter pixel certification still NOT completed; SFX tags, post-"!" zoom/shake, remaining prologue effects, exhaustive shader/particle fidelity are still gaps.

## 2026-12-23 (native CG frame + pan correction) — replaces invented 12s CSS sweep

- Decoded `<边框>2</边框>`: `BackgroundInfo.backgroundFrameNumber=2` indexes `AVGPicPrefabs/backgroundFrame` DialoguePicHolder pic[2] = Sprite6720 `CGframe` (texture1400 512×288 RGBA black RGB, alpha grunge matte; rounded depth0..31px; stage size2048×1152.757 stretched ×4). Added generator data/functions in `cgEffects.ts`, procedural matte canvas above Scratch/Spark in `CgDirtyEffect.vue`; no image patch/fake SVG border. Live matte visually matches native torn edge reference; statistical corr .928 in cgfx artifact.
- Decoded `<平移>`: six-second linear TweenPosition of native stretched duplicate prefab CG Go20164 rect3540×2655 from x+745→−745 about stage center1024,576; duplicate destroyed at finish. CgDirtyEffect renders pan `img` with native stage transform, adjusted height to our cropped storycg5-fixed asset (2048×683 strip, visible art height1181 design) so no squashing. Removed old CSS `cg5-pan` object-position animation. Live at2320×1268: pan rect [-414,-35,4010,1337] at ~1.4s, correct panorama proportions; frame canvas remains after6s.
- Cues now injected: spark lines20/40/54/66, scratch42/54, frame42/54, pan42. Live prologue at42 verified scratch+frame canvases block, pan active; line20 spark block, frame/scratch none.
- Spark: streak dims 2.5×1.55 + 12% viewport overscan; live2560×1600 screenshot still naturally diagonal (dense center/right, sparse upper-left), not guaranteed uniform edge coverage. Toolbar final: fixed rgba translucent+blur5px solid fill, 52px squares at1264, Arial/Bahnschrift light condensed label lower, no gradients; live computed verified.
- Comm agent final refinements after prior build: lifecycle animation restored, glitch tied to mount/lifecycle with native fixed0.032 steps/pre-multiplied texture/thinner one stripe, vector font glyphs. Need rerun final build/tests after these plus CG frame integration.

## 2026-12-23 (cgfx follow-up) — Native CG5 grunge frame + 6s pan recovered
- `<边框>2</边框>` decoded: not black bars. `BackgroundInfo.backgroundFrameNumber=2` -> `DialoguePicHolder.pic[2]` = Sprite 6720 `CGframe`, Texture 1400 (512x288, RGB black, alpha-only grunge matte, holder 220086, Image 228039 on `backgroundFrame` GO21709, simple stretch to 2048x1152.757). Fitted matte: rounded-rect corner radius 48 tex px, alpha fringe depth 0..31 tex px, per-depth mean/sigma tables in `cgEffects.ts`; procedural `generateGrungeFrameAlpha()` matches native depth statistics (prototype corr .928).
- `<平移>` decoded: bare tag leaves AVGEffect.speed=0 -> `TranslationBackgroundPic(0)` keeps prefab TweenPosition default 6s. Prefab `UGUIPrefabs/AVG/CG` GO20164: duplicate Image 220628 of current bg sprite, Simple stretch to RectTransform 3540x2655, TweenPosition 221610 (745,0,0)->(-745,0,0), linear, destroy at6s. Covers stage throughout; native 6s sweep is stretched duplicate, not CSS object-position.
- Extended `src/story/cgEffects.ts`: GRUNGE_FRAME_NATIVE/ALPHA tables, `generateGrungeFrameAlpha`, `grungeFrameDepth`, `CG_PAN_NATIVE`, `panCenterXAt/panProgressAt/panDurationSeconds`; cues now 9 (adds frame-start@42, frame-stop@54, pan-start@42); parser/reducer support frame/pan. Extended `CgDirtyEffect.vue` props `frame`, `pan`, `panKey`, `backgroundUrl` with frame canvas (z above), panning duplicate img, reduce-motion disables pan. Tests 20 passing; lint clean; type errors none in our files. Harness captures `.scratch/cgfx2-research/harness-{frame-reduce,pan-live-1800ms,pan-live-4200ms,pan-ended}.png`.