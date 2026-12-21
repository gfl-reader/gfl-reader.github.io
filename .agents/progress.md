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
