# Project working notes

GFL1 Reader (Girls' Frontline story reader). The Vue/Vite app lives in `src/`
and `public/`; story script assets are mirrored under `public/stories` (EN) and
`public/stories-cn` (CN). Do not launch a replacement GUI/server unless asked.

## Generated data

- `src/assets/chapters.json` and `public/stories/chapters.json` are generated
  build inputs/outputs and must remain byte-identical. They are git-ignored;
  the generator also updates the tracked `src/data/storyline-maps.json` and
  deletes unreferenced original story files.
- Run `pnpm build-storyline-maps` after catalog/generator changes. The
  generator is idempotent; verify a second run leaves the catalogs and maps
  hash-identical. It reads the interpreter snapshot from
  `.scratch/gfl-interpreter/gfl-cutscene-interpreter-master`.
- `pnpm build-line-counts` regenerates `src/data/story-line-counts.json`, the EN/CN displayed-prose line weights used by the header read percentage. It reads the mirrored `public/stories` and `public/stories-cn` scripts after reader-side hidden-text filters; rerun it when story text changes.
- `pnpm build-covers` regenerates `src/assets/chapter-images.json` fallback
  covers from story backgrounds. Explicit covers/crops live in
  `src/data/cover-choices.json` and `src/data/cover-crops.json`, keyed by
  chapter display name.
- Evidence and audit decisions are recorded in `docs/storyline-map-audit.md`;
  keep it current when restructuring catalog data.

## Checks

`pnpm type-check`, `pnpm lint:check`, `pnpm exec vitest run test --exclude .scratch/**`,
`pnpm build-only`. The `.scratch/` folder contains local research/work copies
(including copied tests) and must not be committed or treated as source.

## Working agreement

- No git commit/push/tag/PR unless the user asks.
- Record durable progress in `.agents/progress.md`.
- Preserve the short-scene collapse rule in the storyline generator: branchless
  nodes under 10 paragraphs merge into a neighbouring scene; do not add stub
  nodes or fabricate missing scripts.
