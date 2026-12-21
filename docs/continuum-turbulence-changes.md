# Continuum Turbulence (CT) story-data changes

## Latest revision (branch/timeline pass)

This supersedes the stub and R1/R2 mapping details in the historical notes below.

- Choice labels no longer carry the “(dead end)” suffix (`-24-2-1`, `-24-6-1`, `-25-4-1`, `-25-5-1`, `-25-7-1`).
- The “told in full in …” signposts were resolved per section context:
  - Cloned the referenced canonical content back over contextually needed parts: `-24-4-2first` ← `-24-3-2`, `-24-5-2first` ← `-24-4-2`, `-24-7-2first` ← original `-24-6-2`, `-24-8-2first` ← `-24-7-2`, `-25-10-2first` ← `-25-9-2first`.
  - Removed the misplaced duplicate sections/files entirely and dropped them from both `chapters.json` copies: `-24-10-2` (Peaceful Negotiations), `-24-12-2first` and `-24-12-2` (Sangvis Elite Outpost), `-24-15-2` (Final Destination).
- Route outcomes and reader navigation now agree with the `edges.ts` stage graph:
  - R1 Waste: helipad → Safe House, command post → Nightfall.
  - R2 Reserve Outpost: rescue → The Last Day, capture → Farewell, Scarecrow.
  - R6 Black Doll: radar → Safe and Sound, helipad → Short-lived Peace, command post → Final Flight.
  - R3/R4/R5 inline dead-end options keep their inline endings; R7/R8 map Red/Yellow Zone and Luck/Bad News.
- The in-reader timeline follows the active storyline route, dead-end branches show their own route and return to the split/choice, and section ends offer the next storyline (`Unknown Enemy` for CT). The previous stub/dedup details below are retained as historical analysis.

Original pass scope: English CT story files under `public/stories/` only; pre-edit backups of all 83 `-24/-25/-26` CT files (plus `-27-1-3round6.txt`) are in `.scratch/ct-before/public/stories/`; `.scratch/ct/` raw downloads are unchanged. `public/stories/-24-9-2.txt` was updated externally by the en-source subagent and was **not** edited or retranslated there.

## 1. Deduplicated / stubbed files (9 files, no keys deleted)

Canonical full copies were chosen by tag richness (extra sprites/effects/narrator/remote tags); ties kept the first/original staging. Every stub keeps its original 4-line `extern` header verbatim, compiles cleanly, and shows one short English signpost (no duplicated prose). `chapters.json` keys remain valid.

| Stubbed file | Canonical entry kept | Reason / evidence |
|---|---|---|
| `-24-10-2.txt` | `-24-11-2first.txt` (Fortunate? - Part 2) | D2 staging-only. B is richer: `Scarecrow` narrator label, `通讯框` effect + `remote`, proper `SOPIIDamage`; all 85 visible lines identical. 80 tag-differing lines, 0 text differences. |
| `-24-12-2first.txt` | `-24-11-2.txt` (Fortunate? - Part 3) | D3 staging-only. Canonical has 151 vs 149 sprite tags and an extra narrator variant; 0 visible-text differences. |
| `-24-4-2first.txt` | `-24-3-2.txt` (Nightfall - Part 2) | D4 staging-only (only `SOPII` vs `SOPIIDamage`); tie broken to first occurrence. 0 visible-text differences. |
| `-24-5-2first.txt` | `-24-4-2.txt` (Safe House - Part 3) | D5 staging-only; tie broken to first occurrence. 0 visible-text differences. |
| `-24-8-2first.txt` | `-24-7-2.txt` (Farewell, Scarecrow - Part 3) | D6 staging-only; tie broken to first occurrence. 0 visible-text differences. |
| `-24-12-2.txt` | `-24-13-2first.txt` (Neural Fragments - Part 2) | D7 staging-only. Canonical is richer: 6 distinct sprites vs 5 (uses `RO635/6` Dinergate sprite at the reveal), extra uncertain-narrator variants; 0 visible-text differences. |
| `-24-15-2.txt` | `-24-1-2first.txt` (Ground Zero - Part 2) | D13 near-exact duplicate. All 36 diff hunks (35 visible-text edits + 2 A-only ellipses; tags identical) reviewed: canonical `-24-1-2first` is already the richer/cleaner copy (two extra visible Commander `...` lines, correct `who's trusted`/`Very good.` wording, no unique B-only story content). Canonical full copy kept once. |
| `-25-10-2first.txt` | `-25-9-2first.txt` (General Offensive - Part 2) | D1 confirmed byte-identical SHA-256 (`BF8BB8...`); canonical first copy kept. |
| `-24-7-2first.txt` | `-24-6-2.txt` (Reserve Outpost - Part 2) | D8 near-exact duplicate (30/31 visible lines identical). Canonical keeps the fuller wording `it's a Griffin signal!`; only other difference is sprite variant. |

## 2. Route choice boxes R1-R8 + dead-end returns

All options are real reader `SelectLine` lists (`- <p>label</p>` + `branch`-style Lua assignment) compatible with the StoryInterpreter; route state uses a separate global `route` so existing `branch` groups are untouched. Added outcome/guidance lines use plain `:sprites[/0/] :remote[] :narrator[] :color[#fff]` paragraphs. Original prose prompts retained.

| ID | Files changed | What was added |
|---|---|---|
| R1 | `-24-2-1.txt`, `-24-2-2.txt` | In `-24-2-1`: choice `Go to the helipad for repairs` / `Fight your way to the Sangvis command post (dead end)`, with outcome guidance to Nightfall or to the dead-end `Waste - Part 2`. In dead-end `-24-2-2` after `...THE END?`: `Back to the choice: Go to the helipad for repairs` + guidance to Nightfall. |
| R2 | `-24-6-1.txt`, `-24-6-2.txt` | In `-24-6-1`: `Rescue the Griffin T-Dolls (eliminate all enemies to buy time)` / `Capture the enemy command post (abandon the rescue; dead end)`, guidance to Farewell, Scarecrow or to dead-end Reserve Outpost - Part 2. In dead-end `-24-6-2`: `Back to the choice: Rescue the Griffin T-Dolls ...` + guidance to Farewell, Scarecrow. |
| R3 | `-25-4-1.txt` | `Mount a rescue (escort the hostages to the helipad)` / `Occupy the enemy command post (forgo the rescue; dead end)`. Dead-end option shows dead-end narration, then inline `Back to the choice: Mount a rescue ...`; choosing it shows canonical rescue outcome (`Continue with Defense Outpost 3.`). |
| R4 | `-25-5-1.txt` | Same R4 rescue/occupy choice after the prompt; dead-end narration + inline `Back to the choice: Mount a rescue ...`; canonical outcome `Continue with Just Kidding.` Existing earlier 3-option `branch` group unchanged. |
| R5 | `-25-7-1.txt` | `Take the risk: mount the rescue` / `Forgo the rescue (dead end)`. Dead-end narration + inline `Back to the choice: Take the risk and mount the rescue`; canonical outcome `Continue with Exploratory Attack.` |
| R6 | `-25-11-1.txt` | 3-way choice: `Radar: leave Squad 404 and join Griffin` / `Helipad: regroup with Squad 404` / `Command post: stay behind for Griffin's special operation`; each shows an acknowledging outcome line. Non-dead-end; no cross-file jump exists. |
| R7 | `-26-2-1.txt` | 2-way choice: `Launch the signal flare over the Red Zone (shorter route, higher radiation)` / `Launch the signal flare over the Yellow Zone (more enemies)`; outcome guidance `Continue with Red Zone.` / `Continue with Yellow Zone.` Appended at true file end after its 3 existing `branch` groups. |
| R8 | `-26-9-1.txt` | 2-way choice: `Everyone enters the building (AK-12 and AN-94 retreat from a friendly helipad)` / `Only DEFY and Ange enter (establish a supply line and draw the enemies away)`; outcome lines. Non-dead-end; no dead-end label. |

## 3. Unused `branch` option groups fixed

Converted the no-divergence groups to cosmetic questions by replacing `branch = N` assignments with a no-op Lua comment (still keeps the required third Lua function element on each option, so selection advances normally to the shared reply; no branch variable is written or read).

- `-24-1-2first.txt` group 1 (L164-174): `Who are you?` / `Who am I?` / `M4...A1...?` -> same shared reply `They do not answer me...`.
- `-26-14-2end.txt` group 1 (L310-320): `What are you doing?` / `This isn't what we agreed!` / `This is your last chance. Got anything to say?` -> shared reply `The four Dolls offer no response at all...`.
- `-27-1-3round6.txt` group 3 (L140-146): `We both had no choice at the time.` / `I don't know what classified information is involved, nor do I care.` -> shared reply `None of that matters...`.
- The 4th unused group (`-24-15-2.txt` group 1, 3 options) disappeared with the D13 duplicate; `-24-15-2` is now the signpost stub. (3 remaining groups fixed = 8 live options; the 11 original unused options are all accounted for.)

## 4. `-24-9-2.txt` (official English update by en-source)

Not modified by me. Inspected current file: it is the externally supplied full official-English translation of the Scarecrow scene and compiles/runs cleanly (both `No.` and `(Lying) I did.` branches walked). Kept as-is. It is a divergent English variant of `-24-10-2first.txt` (different wording throughout and `-24-10-2first` has extra dialogue lines 32-34, e.g. Scarecrow `I'll run as far as I can...` and SOP-II `I know you're planning to escape from the Helipad...`). Deduplicating it would either overwrite the official translation or lose those unique lines, so both were kept; no Chinese prose remains. Only legacy `通讯框` sprite-effect token remains in its tag.

## 5. Verification (all run and passed)

- Backup first: 83 `-24/-25/-26` files + `-27-1-3round6.txt` copied to `.scratch/ct-before/public/stories/` before edits.
- `pnpm exec vite-node .scratch/ct-warnings.ts`: `BrocatelCompiler.compileToString` clean (no compiler warnings/errors) for all 23 files checked: 22 changed by me + external `-24-9-2.txt`.
- `pnpm exec vite-node .scratch/ct-verify.ts` (using `compileMarkdown` + `StoryInterpreter` via `.scratch/ct-walk.ts`): all 23 files compiled and walked end-to-end with no runtime errors. Log: `.scratch/ct-verify-default.log`.
- `pnpm exec vite-node .scratch/ct-verify-branches.ts`: **25/25** targeted branch scenarios passed, covering each R1-R8 option, dead-end paths returning to the inline retry choice and then canonical outcome, all options of the converted unused groups, and both `-24-9-2` choices. Log: `.scratch/ct-verify-branches.log`.
- `pnpm exec vitest run test/reading-order.test.ts`: **12/12 passed** (exit 0). Log: `.scratch/ct-reading-order-test.log`.
- `pnpm exec vitest run` (all suites, including `gf-stories`): **4675/4675 passed**, exit 0. Log: `.scratch/ct-vitest-all.log`.
- Header check (`.scratch/ct-check-headers-cjk.mjs`): all 22 of my modified files still have lines 1-4 byte-identical to their original `extern` header blocks. No original header was removed. Stubs keep original headers verbatim.
- CJK check: no new CJK-bearing line was added to any modified file (before/after scan). Literal `[\u4e00-\u9fff]` matches in modified files are only pre-existing asset/effect identifiers carried over unchanged from the originals: `通讯框` sprite effect in `-24-1-2first`, `-24-2-1`, `-25-7-1`, `-26-14-2end`, `-26-9-1` (and external `-24-9-2`), legacy header name `版娘` in canonical `-24-1-2first` header and `-24-15-2` stub header, and `作战室` effect in `-27-1-3round6`. Added signpost/choice/outcome text is ASCII English only. No Chinese prose remains in CT English files.
- No `src/`, `test/`, other-chapter story, or `chapters.json` files were touched by me; no git commit was made.

## 6. Intentionally left undone / limitations

- **No cross-file include or jump in this reader.** `- <p>...</p>` only sets a Lua variable inside the current file/VM; `compileMarkdown` loads a single file. Therefore shared blocks embedded in *different* files cannot be factored out without engine/config changes. I left them intact rather than truncating branch endings or losing unique surrounding prose:
  - D14 60-line block in `-25-6-1` L152-300 / `-25-8-1` L280-428: both files need it in their own surrounding mission conversation; surrounding lines differ, so removing either would break flow.
  - D24-D29 interrogation tail in `-25-12-2first`, `-25-13-2first`, `-25-14-2first`, `-25-15-2first`: four separate R6 branch endings; each needs its coda.
  - D17-D22 interrogation coda (15 lines) in `-26-8-2first`, `-26-10-2first`, `-26-15-2first`, `-26-18-2first`: four separate branch endings converging on the same frame; each needs its coda.
  - D23 `Stop.` interrogation coda in `-24-3-2first` / `-24-9-2first`: two separate branch endings; both need it.
  - D30 5-line `Pzzt` block in `-26-5-1` / `-26-6-1`; D15/D16 12-line block in `-24-15-1`, `-25-6-1`, `-25-8-1`; D31-D34 6-line block in `-24-14-2`, `-24-15-2first`, `-25-6-1`, `-25-8-1`: short repeated non-adjacent blocks embedded in unique scenes; no include mechanism, left intact.
- D9 (`-24-2-2` vs `-24-3-2first`), D10 (`-24-8-2` vs `-24-9-2first`), D11 (`-24-13-2` vs `-24-14-2first`), D12 (`-24-14-2` vs `-24-15-2first`): left intact. D9/D10/D12 share openings but diverge into different endings/continuations (both content-bearing); D11 is a reworded variant rather than an exact/staging-only duplicate, so collapsing it would drop alternate wording. None was in the explicit merge list.
- Route choices cannot navigate to another public file. Canonical route outcomes print the next story title (or branch echo for R6/R8); the reader still advances with the existing End-of-story/Continue or menu. R6/R7 are not dead ends; no cross-file "Back to the choice" buttons were added to their branch files (`-25-12..15-2first`, `-26-3-1`, `-26-4-1`), since returning across files is impossible in pure story markdown. Dead ends R1-R5 do return to the choice as implemented above.
- `-24-9-2.txt` vs `-24-10-2first.txt` divergent official English wording left as two variants (see §4).
