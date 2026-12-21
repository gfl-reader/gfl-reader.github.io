# Continuum Turbulence (EP. 10.75) — Duplication & Branching Analysis

Analysis only. No repository source files were modified.
Source data: deployed reader `https://gfstory-en.pages.dev/stories/chapters.json` (chapter `EP. 10.75 Continuum Turbulence`, 49 stories, 86 `.txt` files) and each story file fetched from `https://gfstory-en.pages.dev/stories/<file>`.
Raw fetched copies: `.scratch/ct/*.txt` (86 files, 994,246 bytes, 14,568 raw lines). Helper scripts: `.scratch/{dup-scan,pair-scan,raw-diff,unique-lines,within-file,branch-blocks,branch-table,reading-order,stats}.mjs`.

A note on methodology: a "content line" below means a non-empty line carrying visible story text (dialogue or narration inside `<p>…</p>`), after stripping HTML and ignoring pure ellipsis lines (`...`, `…`), markdown code fences, and the `extern.defineCharacters` / `extern.preloadResources` header lines. Raw line numbers (`L…`) always refer to physical lines in the fetched file, so they can be used directly for edits.

---

## 1. Overall numbers

| Metric | Value |
|---|---|
| Story files in chapter | 86 |
| Raw lines in files | 14,568 |
| Content lines (visible story text) | 5,607 |
| Distinct content lines | 4,705 |
| Repeated content-line occurrences | 902 (16.1%) |
| Near-duplicate file pairs detected (>=6 shared content lines) | 34 |
| Files containing `- <p>…</p>` option blocks | 23 |
| Choice groups (consecutive option blocks) | 56 |
| Individual options | 150 |
| Groups where the chosen branch is actually tested with `` `branch == …` `` | 52 |
| Groups where `branch` is assigned but never read (no conditional text follows) | 4 |
| Within-file repeated content blocks (>=8 content lines) | 0 |

The reader compiles each file linearly; the duplication lives between files (`*first*` / `-2` variants), not inside a single file.

---

## 2. Structure map (reading order as declared in chapters.json)

Order below is the order of `stories[].files[]` in the chapter. `role` is inferred from content and the `2first` naming convention: files named `-X-Y-2first` are alternate/second-scene variants that repeat a block already used by a neighbouring file, and the `2first` copy is followed by its own continuation or by the canonical `-2` file.

| # | Story | File | Raw lines | Role / repeated relation |
|---|---|---|---|---|
| 0 | Waste | `-24-2-1.txt` | 52 | Opening + **route choice prompt** (helipad repairs vs Sangvis command post, L96–100) |
| 1 | Waste | `-24-2-2.txt` | 80 | Dead-end branch: SOP-II rampage, ends L80 `...THE END?`; ~90% repeats into `-24-3-2first` |
| 2 | Nightfall | `-24-3-2first.txt` | 124 | Interrogation frame + continuation. First 27/30 content lines = `-24-2-2`; tail L92–122 = interrogation block also in `-24-9-2first` |
| 3 | Nightfall | `-24-3-2.txt` | 88 | Shelter scene (`...SOP-II finds shelter…`). **100% text-identical to `-24-4-2first`** |
| 4 | Safe House | `-24-4-1.txt` | 139 | Safe house / repair dialogue |
| 5 | Safe House | `-24-4-2first.txt` | 46 | Duplicate of `-24-3-2` (L14–88) |
| 6 | Safe House | `-24-4-2.txt` | 40 | Resupply-point scene. **100% text-identical to `-24-5-2first`** |
| 7 | Auxiliary Power | `-24-5-1.txt` | 29 | Opening of next beat |
| 8 | Auxiliary Power | `-24-5-2first.txt` | 40 | Duplicate of `-24-4-2` (L14–76) |
| 9 | Reserve Outpost | `-24-6-1.txt` | 47 | Opening + **route choice prompt** (rescue T-Dolls vs capture command post, L80–86) |
| 10 | Reserve Outpost | `-24-6-2.txt` | 40 | Scarecrow fight aftermath. **96% identical to `-24-7-2first`** (1 wording difference) |
| 11 | Farewell, Scarecrow | `-24-7-1.txt` | 32 | “SOP-II chooses to sneak into the Sangvis reserve outpost…” |
| 12 | Farewell, Scarecrow | `-24-7-2first.txt` | 40 | Near-duplicate of `-24-6-2` (L14–68) |
| 13 | Farewell, Scarecrow | `-24-7-2.txt` | 42 | `SOP-II! Our defense line is up!` … `What…are you going to do?` **100% text-identical to `-24-8-2first`** |
| 14 | The Last Day | `-24-8-1.txt` | 179 | Long dialogue beat |
| 15 | The Last Day | `-24-8-2first.txt` | 42 | Duplicate of `-24-7-2` (L14–80) |
| 16 | The Last Day | `-24-8-2.txt` | 29 | Last stand, ends L54 `...THE END?`. First 14 content lines (L18–52) = opening of `-24-9-2first` |
| 17 | Bloodless Battlefield | `-24-9-2first.txt` | 51 | Shared 14-line opening then interrogation continuation (`Stop.` … `reconsider its…ending.`) |
| 18 | Bloodless Battlefield | `-24-9-2.txt` | 59 | **Untranslated Chinese duplicate** of the SOP-II/Scarecrow negotiation (same scene as `-24-10-2first`) |
| 19 | Peaceful Negotiations | `-24-10-1.txt` | 45 | Opening |
| 20 | Peaceful Negotiations | `-24-10-2first.txt` | 62 | English SOP-II/Scarecrow negotiation with 2-option choice (L26/30) |
| 21 | Peaceful Negotiations | `-24-10-2.txt` | 95 | **99% same visible text as `-24-11-2first`** (only staging differs) |
| 22 | Fortunate? | `-24-11-1.txt` | 70 | Opening |
| 23 | Fortunate? | `-24-11-2first.txt` | 95 | Duplicate of `-24-10-2` (L12–178, 80 content lines) |
| 24 | Fortunate? | `-24-11-2.txt` | 98 | **99% same visible text as `-24-12-2first`** |
| 25 | Sangvis Elite Outpost | `-24-12-1.txt` | 52 | Opening |
| 26 | Sangvis Elite Outpost | `-24-12-2first.txt` | 98 | Duplicate of `-24-11-2` (L14–184, 74 content lines) |
| 27 | Sangvis Elite Outpost | `-24-12-2.txt` | 48 | **94% same text as `-24-13-2first`** (25-line exact run) |
| 28 | Neural Fragments | `-24-13-1.txt` | 279 | Opening |
| 29 | Neural Fragments | `-24-13-2first.txt` | 48 | Near-duplicate of `-24-12-2` |
| 30 | Neural Fragments | `-24-13-2.txt` | 74 | RO/SOP-II last stand; 34/48 content lines repeat (with rewording) in `-24-14-2first` |
| 31 | Darkest Desire | `-24-14-1.txt` | 150 | Opening |
| 32 | Darkest Desire | `-24-14-2first.txt` | 74 | Reworded duplicate of `-24-13-2` (L96–140 exact 15-line run) |
| 33 | Darkest Desire | `-24-14-2.txt` | 25 | Short ending: `Daybreak on the Horizon — END` (L46). 14/18 content lines shared with `-24-15-2first` |
| 34 | Final Destination | `-24-15-1.txt` | 88 | Opening; 12-line block L126–148 also in `-25-6-1` / `-25-8-1` |
| 35 | Final Destination | `-24-15-2first.txt` | 62 | Shares 9-line opening with `-24-14-2`, diverges/continues |
| 36 | Final Destination | `-24-15-2.txt` | 339 | **86% duplicate of `-24-1-2first`** (208/241 content lines; 299 raw identical lines) |
| 37 | Ground Zero | `-24-1-1.txt` | 22 | Short opening |
| 38 | Ground Zero | `-24-1-2first.txt` | 339 | Same story as `-24-15-2`, lightly re-edited (punctuation/spacing wording differences); 12 real choice groups, 31 options |
| 39 | Unknown Enemy | `-25-1-1.txt` | 295 | Opening + 2 choice groups |
| 40 | Unknown Enemy | `-25-1-2first.txt` | 67 | Continuation |
| 41 | “Support” | `-25-2-1.txt` | 100 | Opening + choice group + tutorial footer |
| 42 | Griffin Expendables | `-25-3-1.txt` | 104 | Opening + choice group |
| 43 | Griffin Expendables | `-25-3-2first.txt` | 52 | Continuation |
| 44 | Defense Outpost 2 | `-25-4-1.txt` | 65 | Route choice prompt (rescue vs occupy command post, L118–120) |
| 45 | Defense Outpost 3 | `-25-5-1.txt` | 199 | Route choice prompt (same rescue vs command post, L388–390) + choice group |
| 46 | Just Kidding | `-25-6-1.txt` | 156 | Contains a **60-content-line block duplicated in `-25-8-1`** (L152–300 ↔ L280–428) |
| 47 | Defense Outpost 4 | `-25-7-1.txt` | 157 | Route advice + prompt (forgo rescue vs take the risk, L298–310) |
| 48 | Exploratory Attack | `-25-8-1.txt` | 220 | Hosts the other copy of the `-25-6-1` block (L280–428) |
| 49 | Exploratory Attack | `-25-8-2first.txt` | 31 | Short continuation |
| 50 | General Offensive | `-25-9-1.txt` | 37 | Opening |
| 51 | General Offensive | `-25-9-2first.txt` | 56 | **Byte-for-byte same body as `-25-10-2first`** (L16–108, 39 content lines) |
| 52 | For the Future | `-25-10-1.txt` | 64 | Opening |
| 53 | For the Future | `-25-10-2first.txt` | 56 | Exact duplicate of `-25-9-2first` |
| 54 | Black Doll | `-25-11-1.txt` | 63 | Route prompt: radar / helipad / command post (L112–118) |
| 55 | Roaring Sun | `-25-12-2first.txt` | 41 | Interrogation frame; tail L52–78 repeated in `-25-13/14/15-2first` |
| 56 | Howl of Terror | `-25-13-2first.txt` | 45 | Same tail L60–86 |
| 57 | Safe and Sound | `-25-14-2first.txt` | 60 | Same tail L90–116 |
| 58 | Short-lived Peace | `-25-15-2first.txt` | 75 | Same tail L120–146 |
| 59 | Final Flight | `-25-16-2first.txt` | 103 | Chapter beat ending `This will be the final story, I'll arrive at my own ending very soon.` |
| 60 | ELID-Infected | `-26-1-1.txt` | 243 | Opening |
| 61 | ELID-Infected | `-26-1-2first.txt` | 94 | Continuation + choice |
| 62 | Signal Flare | `-26-2-1.txt` | 66 | Opening + choices; L124 declares Red Zone vs Yellow Zone flare decision |
| 63 | Red Zone | `-26-3-1.txt` | 27 | Red-zone branch ending |
| 64 | Yellow Zone | `-26-4-1.txt` | 35 | Yellow-zone branch + tutorial footer |
| 65 | Vengeance | `-26-5-1.txt` | 63 | Shares 5-line `Pzzt` block L80–90 with `-26-6-1` |
| 66 | Vengeance | `-26-5-2first.txt` | 36 | Continuation |
| 67 | Mark | `-26-6-1.txt` | 63 | Shares `Pzzt` block L88–98 |
| 68 | Mark | `-26-6-2first.txt` | 22 | Short continuation |
| 69 | A New Hope | `-26-7-1.txt` | 83 | Dialogue + tutorial footer |
| 70 | Sum of All Wraths | `-26-8-2first.txt` | 72 | Contains 15-line interrogation block L108–136 |
| 71 | Vile Rats | `-26-9-1.txt` | 61 | Mission prompt: everyone enters building vs only DEFY+Ange, L100–114 |
| 72 | Luck | `-26-10-2first.txt` | 75 | Contains the 15-line interrogation block L114–142 |
| 73 | Bad News | `-26-11-1.txt` | 81 | Opening |
| 74 | Bad News | `-26-11-2first.txt` | 103 | Continuation + two 3-option groups |
| 75 | IED | `-26-12-1.txt` | 69 | Two 3-option groups |
| 76 | Stumbling Block | `-26-13-1.txt` | 81 | Choice group |
| 77 | Stumbling Block | `-26-13-2first.txt` | 279 | Long continuation + choice |
| 78 | White Doll | `-26-14-1.txt` | 65 | Opening + 2 choice groups |
| 79 | White Doll | `-26-14-2first.txt` | 23 | Short middle |
| 80 | White Doll | `-26-14-2end.txt` | 233 | Ending file; 3 choice groups (3-option, 2-option, 2-option) |
| 81 | Final Order | `-26-15-2first.txt` | 63 | Contains 15-line interrogation block L90–118 |
| 82 | Victor | `-26-18-2first.txt` | 70 | Contains 15-line interrogation block L104–132 |
| 83 | Hurricane Rescue | `-27-1-1.txt` | 29 | Opening |
| 84 | Hurricane Rescue | `-27-1-3round6.txt` | 114 | Epilogue + 4 choice groups (one unused) |
| 85 | Exile | `-28-1-1.txt` | 38 | Finale, ends L72 `Continuum Turbulence - END` |

### Conditional syntax found in the corpus
The only branch conditions in all 86 files are these three forms (no `:label`, headings, or links to other files exist in these files; the branching is purely `- <p>option</p>` blocks with inline `` `branch = N` `` assignments and subsequent lines prefixed with `` `branch == 0 or branch == N` ``). Counts across the chapter:

- `` `branch == 0 or branch == 1` `` — 83 occurrences
- `` `branch == 0 or branch == 2` `` — 80 occurrences
- `` `branch == 0 or branch == 3` `` — 62 occurrences
- `` `branch = 1` `` — 56; `` `branch = 2` `` — 56; `` `branch = 3` `` — 38

`branch == 0` is the “no prior assignment” default, so the first conditional line(s) of every group fire before any option is chosen. There are no nested conditions, jumps, or cross-file links.

---

## 3. Duplicated story parts

### 3.1 Duplicate catalog (evidence)

Line ranges are raw physical lines. Percentages are shared content lines relative to the shorter file's content lines; the "exact run" is the longest contiguous content-line match (raw line ranges in both files).

| # | File A | File B | Shared / shorter | Longest exact run | Difference |
|---|---|---|---|---|---|
| D1 | `-25-9-2first.txt` | `-25-10-2first.txt` | 39/39 = 100% | L16–108 ↔ L16–108 (39) | None; 52/52 non-header raw lines identical |
| D2 | `-24-10-2.txt` | `-24-11-2first.txt` | 82/83 = 99% | L12–178 ↔ L12–178 (80) | Staging only: `SOPII` sprite / narrator `SOP-II` vs `SOPIIDamage` / `M4 SOPMOD II` (79 raw lines differ, 0 visible-text differences) |
| D3 | `-24-11-2.txt` | `-24-12-2first.txt` | 77/78 = 99% | L14–184 ↔ L14–184 (74) | Staging only (`SOPII` vs `SOPIIDamage` etc.; 0 visible-text differences) |
| D4 | `-24-3-2.txt` | `-24-4-2first.txt` | 34/34 = 100% | L14–88 ↔ L14–88 (34) | Staging only (19 sprite/tag differences) |
| D5 | `-24-4-2.txt` | `-24-5-2first.txt` | 31/31 = 100% | L14–76 ↔ L14–76 (31) | Staging only (25 sprite/tag differences) |
| D6 | `-24-7-2.txt` | `-24-8-2first.txt` | 30/30 = 100% | L14–80 ↔ L14–80 (30) | Staging only (30 sprite/tag differences) |
| D7 | `-24-12-2.txt` | `-24-13-2first.txt` | 31/33 = 94% | L12–70 ↔ L12–70 (25) | Staging only (23 differences); both are 33 content lines, 31 shared, 2 differing each |
| D8 | `-24-6-2.txt` | `-24-7-2first.txt` | 26/27 = 96% | L14–68 ↔ L14–68 (23) | 1 wording diff (see below) |
| D9 | `-24-2-2.txt` | `-24-3-2first.txt` | 27/30 = 90% | L52–78 ↔ L52–78 (12) | 3 wording/ending differences; B continues into interrogation |
| D10 | `-24-8-2.txt` | `-24-9-2first.txt` | 14/15 = 93% | L18–52 ↔ L18–52 (14) | Same 14-line block; A ends `...THE END?`, B has `...` then continues 30 more lines |
| D11 | `-24-13-2.txt` | `-24-14-2first.txt` | 34/48 = 71% | L96–140 ↔ L96–140 (15) | 14 pairs of reworded lines (same beat), staging |
| D12 | `-24-14-2.txt` | `-24-15-2first.txt` | 14/18 = 78% | L10–26 ↔ L10–26 (9) | 10 visible differences; B longer and continues differently |
| D13 | `-24-1-2first.txt` | `-24-15-2.txt` | 208/241 = 86% | L416–522 ↔ L416–522 (40) | 35 visible-text differences, mostly punctuation/spacing edits of same lines; 299 raw lines identical; both 339 raw lines |
| D14 | `-25-6-1.txt` | `-25-8-1.txt` | 66/122 = 54% | L152–300 ↔ L280–428 (60) | B embeds the 60-line block plus its own surrounding scenes |
| D15 | `-24-15-1.txt` | `-25-6-1.txt` | 20/74 = 27% | L126–148 ↔ L208–232 (12) | 12-line shared beat (`It's a new faction.`) |
| D16 | `-24-15-1.txt` | `-25-8-1.txt` | 20/74 = 27% | L126–148 ↔ L336–360 (12) | same 12-line block as D15 |
| D17 | `-26-10-2first.txt` | `-26-8-2first.txt` | 15/49 = 31% | L114–142 ↔ L108–136 (15) | shared interrogation block |
| D18 | `-26-10-2first.txt` | `-26-15-2first.txt` | 15/41 = 37% | L114–142 ↔ L90–118 (15) | shared interrogation block |
| D19 | `-26-10-2first.txt` | `-26-18-2first.txt` | 17/46 = 37% | L114–142 ↔ L104–132 (15) | shared interrogation block |
| D20 | `-26-15-2first.txt` | `-26-18-2first.txt` | 15/41 = 37% | L90–118 ↔ L104–132 (15) | shared interrogation block |
| D21 | `-26-15-2first.txt` | `-26-8-2first.txt` | 15/41 = 37% | L90–118 ↔ L108–136 (15) | shared interrogation block |
| D22 | `-26-18-2first.txt` | `-26-8-2first.txt` | 15/46 = 33% | L104–132 ↔ L108–136 (15) | shared interrogation block |
| D23 | `-24-3-2first.txt` | `-24-9-2first.txt` | 16/30 = 53% | L92–122 ↔ L66–96 (16) | shared interrogation block `Stop.` … `reconsider its…ending.` |
| D24 | `-25-12-2first.txt` | `-25-13-2first.txt` | 13/22 = 59% | L52–76 ↔ L60–84 (13) | shared interrogation tail |
| D25 | `-25-14-2first.txt` | `-25-15-2first.txt` | 13/42 = 31% | L90–114 ↔ L120–144 (13) | shared interrogation tail |
| D26 | `-25-12-2first.txt` | `-25-14-2first.txt` | 12/22 = 55% | L60–76 ↔ L98–114 (9) | shared interrogation tail |
| D27 | `-25-12-2first.txt` | `-25-15-2first.txt` | 12/22 = 55% | L60–76 ↔ L128–144 (9) | shared interrogation tail |
| D28 | `-25-13-2first.txt` | `-25-14-2first.txt` | 12/25 = 48% | L68–84 ↔ L98–114 (9) | shared interrogation tail |
| D29 | `-25-13-2first.txt` | `-25-15-2first.txt` | 12/25 = 48% | L68–84 ↔ L128–144 (9) | shared interrogation tail |
| D30 | `-26-5-1.txt` | `-26-6-1.txt` | 11/42 = 26% | L80–90 ↔ L88–98 (5) | shared `Pzzt` transmission block (`Angelia…`) |
| D31 | `-24-15-2first.txt` | `-25-6-1.txt` | 9/44 = 21% | L14–24 ↔ L258–268 (6) | shared 6-line block |
| D32 | `-24-15-2first.txt` | `-25-8-1.txt` | 8/44 = 18% | L14–24 ↔ L386–396 (6) | same 6-line block |
| D33 | `-24-14-2.txt` | `-25-6-1.txt` | 7/18 = 39% | L14–24 ↔ L258–268 (6) | same 6-line block |
| D34 | `-24-14-2.txt` | `-25-8-1.txt` | 7/18 = 39% | L14–24 ↔ L386–396 (6) | same 6-line block |

Summary of the 34 pairs: 1 raw-identical (D1), 6 text-identical/staging-different (D2–D7), 6 reworded near-duplicate stories (D8–D13), 4 larger shared blocks / embedded scenes (D14–D16, D24–D30 family), and the rest interrogation-frame or short transmission blocks (D17–D23, D25–D34).

### 3.2 Exact snippets as evidence

**D1 — `-25-9-2first.txt` == `-25-10-2first.txt` (General Offensive / For the Future).**
Both files: raw L16 `<p>...End of operation.</p>` through raw L108 (39 content lines), only the two `extern.*` header lines differ.
```
-25-9-2first.txt L16: :classes[fade-in !blank] :sprites[/0/] :remote[] :narrator[] :color[#fff] <p>...End of operation.</p>
-25-10-2first.txt L16: :classes[fade-in !blank] :sprites[/0/] :remote[] :narrator[] :color[#fff] <p>...End of operation.</p>
```
Last content line of both (raw L108) is the same; the two `extern.defineCharacters` lines differ only in ordering of characters. This is a straight redundant re-show of the same epilogue scene under two story titles.

**D2 — `-24-10-2.txt` (Peaceful Negotiations) vs `-24-11-2first.txt` (Fortunate? first).**
L12–178 identical visible dialogue, 80 content lines. Example of the only differences (staging):
```
-24-10-2.txt       L16: ... :sprites[Cx4Storm/0/|SOPII/0/] ... :narrator[SOP-II]      <p>You guys are slow.</p>
-24-11-2first.txt  L16: ... :sprites[Cx4Storm/0/|SOPIIDamage/0/] ... :narrator[M4 SOPMOD II] <p>You guys are slow.</p>
-24-10-2.txt       L18: ... :narrator[Cx4 Storm] ... <p>Eh?! SOP-II, you actually—!</p>
```
The scene is the Cx4 Storm welcome-back dialogue, replayed as the opening of the next story with the “damaged” sprite set.

**D3 — `-24-11-2.txt` vs `-24-12-2first.txt`.** 74-content-line run L14–184 both files:
```
L14 both: :classes[fade-in !blank] :sprites[/0/] :remote[] :narrator[] :color[#fff] <p>...The battle concludes.</p>
```
Reworded only in sprite tags (`SOPII` vs `SOPIIDamage`).

**D4/D5/D6 — exact shelter/resupply/defence-line loops.**
```
-24-3-2.txt L14   == -24-4-2first.txt L14: <p>...SOP-II finds shelter and collapses to the ground. </p>   (run to L88, ends "...Until?")
-24-4-2.txt L14   == -24-5-2first.txt L14: <p>...SOP-II successfully enters the Griffin resupply point.</p> (run to L76, ends "Dear RO635...the things I do for friendship.")
-24-7-2.txt L14   == -24-8-2first.txt L14: <p>SOP-II! Our defense line is up!</p>                         (run to L80, ends "What...are you going to do?")
```
Each `2first` file is the previous story's closing scene replayed verbatim (only sprite IDs differ).

**D8 — `-24-6-2.txt` vs `-24-7-2first.txt`.** Only one wording difference:
```
-24-6-2.txt      L70: Pzzzt...detected...it's a Griffin signal!
-24-7-2first.txt L70: Pzzzt...detected...Griffin signal!
```

**D9 — `-24-2-2.txt` vs `-24-3-2first.txt`.** Same opening (SOP-II rampage) with three differences; `-24-3-2first` then keeps going into interrogation:
```
-24-2-2.txt      L36: I can't...I can't trust M16 anymore...        | -24-3-2first.txt L36: I can't...I can't believe M16 anymore...
-24-2-2.txt      L50: ...rampage, wrecking everything in her path. | -24-3-2first.txt L50: ...wrecking everything.
-24-2-2.txt      L80: ...THE END?                                   | -24-3-2first.txt L80: ...  (then L82-124 interrogation room)
```

**D10 — `-24-8-2.txt` vs `-24-9-2first.txt`.** 14 identical content lines L18–52; A ends `...THE END?`, B replaces that with `...` and continues:
```
A L54 / B L54: A: <p>...THE END?</p>   B: <p>...</p>
B L56: :background[] ... /images/background/bg-interrogationroom.png
B L66: <p>Stop. </p>
```

**D11 — `-24-13-2.txt` vs `-24-14-2first.txt`.** Same scene, 14 reworded pairs, e.g.:
```
-24-13-2.txt L20: SOP-II...!                           | -24-14-2first.txt L20: SOP-II!!
-24-13-2.txt L26: Get up! You're crushing me!          | -24-14-2first.txt L26: Get up! You're squishing me!
-24-13-2.txt L68: It's the end of the line, SOP-II.    | -24-14-2first.txt L68: End of the line, SOP-II.
```
Neither is simply deletable without choosing a canonical wording.

**D12 — `-24-14-2.txt` vs `-24-15-2first.txt`.**
```
L10 both: <p>...After wiping out the enemies, 416 leads SOP-II onward.</p>   (exact run L10-26; 14/18 shared)
-24-14-2.txt      L46: Daybreak on the Horizon — END   (file ends here)
-24-15-2first.txt L118: ...And that would be another story.   (B is 44 content lines, continues past the shared block)
```

**D13 — `-24-1-2first.txt` (Ground Zero) vs `-24-15-2.txt` (Final Destination).** Largest duplicate story in the chapter: 208 of 241 content lines shared, 299 raw lines identical, biggest exact run L416–522. Both are 339 lines. Differences are copy-edit variants, e.g.:
```
A L12 (9A-91): Kalina, the Military's tanks have breached our defense outpost! Requesting permission to retreat?
B L12 (9A-91): Kalina, the Military's tanks have breached our defense outpost! Permission to retreat?
A L16 (Kalina): H-Hold on a minute! There's still a lot of us who haven't—
B L16 (Kalina): Hold...hold on a minute! There's still a lot of people who haven't—
```
Both contain the same 12 choice groups (31 options, 50 conditional lines), so the interrogation/“amend your story” dialogue and every player choice appear twice in the compiled chapter. Opening line is the same in both:
```
L4: <p>Kalina, the Military's tanks have breached our defense...</p>
```
and the final content line of both is the same narration (`Hopefully I will still think the same way…`). This is the single most impactful merge target: ~60% of the chapter's duplicate occurrences come from this one pair plus the nested duplicates inside each copy.

**D14 — `-25-6-1.txt` (Just Kidding) vs `-25-8-1.txt` (Exploratory Attack).** A 60-content-line block (`416`/`Mk 12`/`A-91`/`Python` dialogue starting “We need to chase them off…”) sits at L152–300 of `-25-6-1` and L280–428 of `-25-8-1`; surrounding scenes differ. Evidence:
```
-25-6-1.txt L152 == -25-8-1.txt L280: :sprites[HK416/0/|A91/0/] :remote[] :narrator[416] ... <p>We need to chase them off. The Commander said that strongpoint is too close to the extraction point. It's not good if it falls into enemy hands.</p>
```
The outer scene of `-25-8-1` (Strongpoint No.4) embeds the `-25-6-1` conversation before its own continuation; the 60-line block is exact and non-adjacent.

**D15/D16 — `-24-15-1.txt` L126–148 reused at `-25-6-1.txt` L208–232 and `-25-8-1.txt` L336–360.** 12 content lines from “It's a new faction.” through the exchange about the new enemy type.

**D17–D22 — Interrogation coda repeated at the end of four `-26-*` second files.** `-26-10-2first.txt` L114–142, `-26-8-2first.txt` L108–136, `-26-15-2first.txt` L90–118, `-26-18-2first.txt` L104–132 all run the same 15 content lines:
```
first: <p>We are surprised you are still capable of such deception under these circumstances. </p>
last:  <p>At the very least, she has to keep dying till I can live... </p>
```

**D23 — `-24-3-2first.txt` L92–122 reused at `-24-9-2first.txt` L66–96.** 16 lines, from `<p>Stop. </p>` to `<p>It is time for another story, and I have to reconsider its...ending.</p>`.

**D24–D29 — Interrogation tail repeated across the four `-25-12/13/14/15-2first` files.** 13-content-line block starting at L52 / L60 / L90 / L120 respectively:
```
first: <p>I do not understand, Commander, how you are still in the mood to tell jokes under such circumstances.</p>
near end: <p>...Smack!</p> / <p>Crude jokes won't fool us no matter how many times you try.</p>
```

**D30 — `-26-5-1.txt` L80–90 and `-26-6-1.txt` L88–98**, 5 content lines:
```
<p><span style="color: #00CCFF">...Pzzt...pzzzzt.</span></p>
<p><span style="color: #00CCFF">Angelia...</span> </p>
<p><span style="color: #00CCFF">I knew you wouldn't disappoint me.</span></p>
```
This is a radio-transmission frame, cheap to deduplicate.

**D31–D34 — short 6-line shared block** at `-24-14-2.txt` L14–24 / `-24-15-2first.txt` L14–24 / `-25-6-1.txt` L258–268 / `-25-8-1.txt` L386–396 (the 416/SOP-II/RO outro fragment).

### 3.3 Untranslated duplicate (not in the 34 text-based pairs)
`-24-9-2.txt` is entirely Simplified Chinese and is the same scene as English `-24-10-2first.txt` (SOP-II confronts Scarecrow and gets the backup power supply; identical 2-option branch at L26/L30 `没有。` / `（说谎）我带了。` ↔ `I'm unarmed.` / `(Lie) I have them.`, same closing narration “M16……你说的话，我好像理解了……” ↔ “M16... I think I understand what you were talking about...”). Because the text is in another language the structural matcher did not count it; it still results in a Chinese scene appearing in the middle of the English chapter before the English rerun in `-24-10-2first.txt`. Note the English version also has extra lines (e.g. Scarecrow's “I'll run as far as I can…” / “I know you're planning to escape from the Helipad…” at `-24-10-2first` L80–84) that are absent from the Chinese file — so it is a divergent translation, not a pure copy.

### 3.4 Repeated non-story boilerplate
The mission tutorial footer is repeated verbatim 9 times (in `-24-2-1.txt` L96, `-25-2-1.txt` L192, `-25-4-1.txt` L120, `-25-5-1.txt` L390, `-25-7-1.txt` L310, `-25-11-1.txt` L118, `-26-4-1.txt` L62, `-26-7-1.txt` L158, `-26-9-1.txt` L114; plus three differently-worded variants in `-24-6-1.txt` L86, `-25-5-1.txt`, `-25-7-1.txt`). These are game-instruction screens, not narrative; best replaced by one shared UI notice instead of being duplicated as dialogue.

Character encoding artefacts worth cleaning while editing: `-24-1-2first.txt` L184 contains `â€”` (UTF-8 em dash mangled through Latin-1), and `-26-9-1.txt` L112–114 contains `ã€…ã€‘` in the Mission Prompt lines.

---

## 4. Divergence points

There are two distinct kinds of divergence. **(A) Route-level mission branching** is described in prose “mission prompt” passages at the end of particular files; these are the points where the reader should show an explicit choice box. **(B) Local dialogue choices** are the `- <p>…</p>` / `` `branch = N` `` groups; all of them are short flavour branchlets that rejoin within 1–4 lines, i.e. none of them changes the route.

### 4.1 Route-level divergences (explicit choice boxes recommended)

| ID | Decision point (file, raw lines) | Text / declared options | Observed branch files and dead end |
|---|---|---|---|
| R1 | `-24-2-1.txt` L94–100 (Waste, end of file) | L98: “Your choices are to go to the helipad for repairs, or to fight your way to the Sangvis command post.” | **Option A — Go to the helipad for repairs** → continuation into Nightfall (`-24-3-2first` / `-24-3-2`, the shelter/repair chain). **Option B — Fight your way to the Sangvis command post** → `-24-2-2.txt`: SOP-II cuts the transmission, rampages alone, is shot in the back; ends L80 `...THE END?`. This is the short dead-end branch (38 content lines; ~90% of its text is then repeated as the opening of `-24-3-2first`). Return “back to the choice” at L80 of `-24-2-2.txt`. |
| R2 | `-24-6-1.txt` L80–86 (Reserve Outpost, end of file) | L82: “If you choose to rescue the Griffin T-Dolls, you will need to eliminate all enemies to buy time for them.” L84: “If you capture the enemy command post, you will be considered to have abandoned the rescue and left the battlefield.” | **Option A — Rescue the Griffin T-Dolls (eliminate all enemies)** → leads into `-24-7-1` (“SOP-II chooses to sneak into the Sangvis reserve outpost and steal an auxiliary power supply…”). **Option B — Capture the enemy command post (abandon the rescue)** → `-24-6-2` (Scarecrow fight aftermath, “I have to...survive...”), a short 40-raw-line dead-end variant that then repeats as `-24-7-2first`. Offer “back to the choice” after the `-24-6-2` / `-24-7-2first` ending. |
| R3 | `-25-4-1.txt` L118–120 (Defense Outpost 2, end) | L118: “If you choose to mount a rescue, escort the hostages to the helipad and have them withdraw.” L120: “Once you occupy the enemy command post, you'll forgo the rescue and exit the battlefield.” | **Option A — Mount the rescue (escort hostages to the helipad)** = continue to the next story (`-25-5-1` Defense Outpost 3). **Option B — Occupy the enemy command post (forgo the rescue)** = short exit dead end ending at the prompt's own block / no dedicated epilogue file; return to choice at the end of the block. |
| R4 | `-25-5-1.txt` L388–390 (Defense Outpost 3, end) | Same rescue-vs-command-post prompt (L386–390). | **Option A — Rescue** → continue (`-25-6-1` Just Kidding). **Option B — Occupy command post** → dead end at end of this file; show “back to the choice”. |
| R5 | `-25-7-1.txt` L298–310 (Defense Outpost 4, end) | L302: “Forgo the rescue or take the risk - I'll trust you no matter your decision, Commander.” L304–308: rescue instructions. | **Option A — Take the risk / mount the rescue** → continue to `-25-8-1` Exploratory Attack. **Option B — Forgo the rescue** → dead end at end of file; show “back to the choice”. |
| R6 | `-25-11-1.txt` L112–118 (Black Doll, end) | L112: “Heading towards the radar signifies leaving Squad 404 and joining Griffin.” L114: “Heading towards the helipad means regrouping with Squad 404.” L116: “Heading towards the command post entails staying behind to participate in Griffin's special operation.” | Three-way branch into the “Roaring Sun / Howl of Terror / Safe and Sound / Short-lived Peace” cluster (`-25-12-2first`, `-25-13-2first`, `-25-14-2first`, `-25-15-2first`), each of which repeats the same interrogation tail and then converges toward `-25-16-2first`. All four files end with `Or at the very least...a bit more credible.`/`...` variants, so the branch ends are these files' final line. Label options **Radar (leave Squad 404, join Griffin)**, **Helipad (regroup with Squad 404)**, **Command post (stay for Griffin's special operation)**. |
| R7 | `-26-2-1.txt` L124 (Signal Flare, end) | “Where should we launch the signal flare? Over the Red Zone, where the route is shorter but the radiation is higher, or the Yellow Zone, where there are more enemies? Please make your decision ASAP!” | **Option A — Red Zone** → `-26-3-1.txt` (27 raw lines): “...In the end, I decided to have 416 launch the signal flare over the Red Zone.” Then ends `Cough...cough, cough...! Cough!`. **Option B — Yellow Zone** → `-26-4-1.txt` (35 raw lines): “...In the end, I decided to have 416 launch the signal flare over the Yellow Zone.” Then tutorial footer. Both are short branch files that converge into the Vengeance/Mark story (`-26-5-1`, `-26-6-1`); neither is a terminal game-over. |
| R8 | `-26-9-1.txt` L108–114 (Vile Rats, end) | L110–112: “If you choose【everyone enters the building】, have AK-12 and AN-94 retreat from a friendly helipad.” / “If you opt for【only DEFY and Ange enter the building】, establish a supply line and draw the enemies away.” | **Option A — Everyone enters the building** and **Option B — Only DEFY and Ange enter** both continue into the Luck/White Doll chain (`-26-10-2first` … `-26-14-2end`). No dead-end file; branch is reflected only in the shared interrogation coda. Present both as non-dead-end choices. |

Additional mission-prompt footers that repeat the generic route instructions without naming a new distinct pair of options: `-25-2-1.txt` L192 (defend the supply line), `-25-10-2first.txt`/other generic footers listed in 3.4, `-26-4-1.txt` L62, `-26-7-1.txt` L158. They can share one UI component.

### 4.2 Options that are short dead ends vs rejoin (local dialogue choices)

All 56 option groups were parsed (full table in Appendix A). Key facts:

- Every option that has conditional body text **rejoins the main line within 1–4 dialogue lines** (`rejoin` column in Appendix A). There are no local option-level dead ends: a group's branches all point at the same next line.
- Branch-only bodies are tiny: typically 1 shared line per branch (52 groups have bodies of 1–4 raw lines; longest is 4 lines, e.g. `-24-1-2first` group 1/2 and `-26-14-1` group 1 with 4 lines per branch).
- **Dead-end / non-divergent options** are groups where chosen branch value is never read afterwards:
  - `-24-1-2first.txt` group 1, L164–175: “Who are you?” / “Who am I?” / “M4...A1...?” (`branch` 1/2/3) — no conditional line between L176 and the next group at L188. All three get the same reply “They do not answer me. They simply continue their monologue.”
  - `-24-15-2.txt` group 1, L164–175: identical unused trio (duplicate copy inside D13).
  - `-26-14-2end.txt` group 1, L310–321: “What are you doing?” / “This isn't what we agreed!” / “This is your last chance. Got anything to say?” — no `branch ==` lines; the four Dolls silently keep walking. (3 options, zero divergence.)
  - `-27-1-3round6.txt` group 3, L140–147: “We both had no choice at the time.” / “I don't know what classified information is involved, nor do I care.” — no conditional text; Zelinsky continues regardless.
- Groups where only two of three options differ visibly (third shares text with one of the others) still rejoin; e.g. `-24-1-2first` group 4 etc. handled by normal conditional lines.
- Item A.3/A.4: choice UI can still be shown for these as “flavour” questions, but they should not be marketed as divergence points; alternatively collapse them to a non-branching dialogue if the source is cleaned.

Because option assignments overwrite `branch` each time and default is 0, the compiled reader without conditional evaluation prints **all** branch texts back-to-back; with evaluation it picks correctly. The duplicated copies (`-24-15-2` vs `-24-1-2first`) each re-run the same option groups, which is why option groups 1–12 of `-24-1-2first` appear again in `-24-15-2`.

---

## 5. Proposed edits

### 5.1 Duplicated blocks: merge/remove plan (no unique content lost)

| Action | Target | Rationale / what to keep |
|---|---|---|
| Delete redundant file | `-25-10-2first.txt` (D1) | Body is 100% identical to `-25-9-2first.txt` L16–108. Keep `-25-9-2first.txt` as canonical or have `-25-10-2first` link to it. Saves 56 raw lines. |
| Collapse to one shared body, keep staging variants only if the reader needs them | D2: `-24-11-2first` = `-24-10-2`; D3: `-24-12-2first` = `-24-11-2`; D4: `-24-4-2first` = `-24-3-2`; D5: `-24-5-2first` = `-24-4-2`; D6: `-24-8-2first` = `-24-7-2`; D7: `-24-13-2first` = `-24-12-2` | Visible text identical; only `:sprites[…]`/`:narrator[…]` names differ (`SOPII`/`SOP-II` vs `SOPIIDamage`/`M4 SOPMOD II`, `Cx4Storm`/`Cx4 Storm`, etc.). Pick one canonical copy per scene; if both sprite sets must be supported, parameterise the sprite set rather than duplicating 19–80 raw lines per file. |
| Merge near-duplicates, choosing canonical wording | D8 `-24-6-2` ≈ `-24-7-2first` (only “it's a Griffin signal!” vs “Griffin signal!”); D9 `-24-2-2` into `-24-3-2first`; D10 `-24-8-2` into `-24-9-2first`; D11 `-24-13-2` vs `-24-14-2first`; D12 `-24-14-2` vs `-24-15-2first`; D13 `-24-1-2first` vs `-24-15-2` | D8: keep one file, delete the other. D9: `-24-2-2` carries the terminal `...THE END?` for the dead-end branch while `-24-3-2first` carries the interrogation-room continuation; share the rampage opening (L14–78) once and branch at the last line. D10: share the 14-line opening (L18–52) once, with `...THE END?` for the dead-end ending vs `bg-interrogationroom` continuation for the true branch. D11: same scene re-edited; choose one wording; 14 reworded pairs must be reviewed (list in §3.2). D12: share L10–26, keep both endings (short `Daybreak on the Horizon — END` vs longer continuation). D13: pick one canonical copy (presumably the re-edited `-24-15-2` or `-24-1-2first`; review the 35 punctuation/wording diffs first), remove the other 339-line file; this alone removes 208 repeated content-line occurrences including 12 option groups and 50 conditional lines. |
| Extract shared block once, reference from both | D14 (60-line `-25-6-1` L152–300 ↔ `-25-8-1` L280–428); D15/D16 12-line block (`-24-15-1` L126–148 ↔ `-25-6-1` L208–232 ↔ `-25-8-1` L336–360); D17–D22 15-line interrogation coda across `-26-8/10/15/18-2first`; D23 16-line interrogation block in `-24-3-2first`/`-24-9-2first`; D24–D29 9–13-line interrogation tail in `-25-12/13/14/15-2first`; D30 5-line `Pzzt` radio block in `-26-5-1`/`-26-6-1`; D31–D34 6-line outro block in `-24-14-2`/`-24-15-2first`/`-25-6-1`/`-25-8-1` | These are exact shared blocks embedded in files whose surrounding content is unique. Remove the embedded copy from one side and replace with a shared include/reference; check that staging differences in the block are reconciled first. Keep the unique surrounding lines of every file. |
| Do not merge | `-24-9-2.txt` (Chinese) | It is untranslated and its text diverges from English `-24-10-2first.txt`; needs a translation fix, not a deletion, unless the Chinese file is confirmed to be a leftover. |

### 5.2 Where to show an explicit choice box (and which option is the dead end)

Insert a choice box at the end of the decision file, before the next reading-order file:

1. **`-24-2-1.txt`** — label: “Your choices are to go to the helipad for repairs, or to fight your way to the Sangvis command post.”
   - “Go to the helipad for repairs” → continues to Nightfall.
   - “Fight your way to the Sangvis command post” → **dead end** `-24-2-2.txt`, final line L80 `...THE END?`; there show **“Back to the choice”** (return to R1).
2. **`-24-6-1.txt`** — “Rescue the Griffin T-Dolls (eliminate all enemies to buy time)” vs “Capture the enemy command post (abandon the rescue)”. The second → **short dead-end variant** `-24-6-2.txt` / its repeat `-24-7-2first.txt`; “Back to the choice” at end of that variant. First → `-24-7-1.txt` continues.
3. **`-25-4-1.txt`** — “Mount a rescue (escort the hostages to the helipad)” vs “Occupy the enemy command post (forgo the rescue and exit)”. Second → dead end at file end; “Back to the choice”.
4. **`-25-5-1.txt`** — same labels as R3; second → dead end at file end; “Back to the choice”; first → `-25-6-1`.
5. **`-25-7-1.txt`** — “Take the risk: mount the rescue” vs “Forgo the rescue”. Second → dead end at file end; “Back to the choice”; first → `-25-8-1`.
6. **`-25-11-1.txt`** — three labels: “Radar — leave Squad 404 and join Griffin”, “Helipad — regroup with Squad 404”, “Command post — stay behind for Griffin's special operation”. These lead into the `-25-12-2first` … `-25-15-2first` cluster; those four files each end with the shared interrogation tail — place **“Back to the choice”** at their final line.
7. **`-26-2-1.txt`** — “Launch the signal flare over the Red Zone (shorter route, higher radiation)” vs “over the Yellow Zone (more enemies)”. Red Zone → `-26-3-1.txt` ends `Cough...cough, cough...! Cough!`; Yellow Zone → `-26-4-1.txt` ends its tutorial footer. Neither is fatal; both should offer **“Back to the choice”** at their end (or converge forward if the reader supports continuation).
8. **`-26-9-1.txt`** — “Everyone enters the building (have AK-12 and AN-94 retreat from a friendly helipad)” vs “Only DEFY and Ange enter (establish a supply line and draw the enemies away)”. Both are non-dead-end route choices continuing to the Luck/White Doll chain.

The explicit “back to the choice” moments are therefore the terminal lines: `-24-2-2.txt` L80, `-24-6-2.txt`/`-24-7-2first.txt` last content line, `-25-4-1.txt`, `-25-5-1.txt`, `-25-7-1.txt` ends, and the four `-25-12/13/14/15-2first.txt` ends (shared interrogation tail).

### 5.3 Local options / conditional cleanup

- Keep the 52 groups whose branch text is real; render each as an in-dialogue choice, with each branch shown only for its value and rejoining at the listed line. Because branch bodies are 1–4 lines, they can stay inline.
- For the 4 unused groups (§4.2), either drop the `branch = N` assignments and keep one shared response (they are currently three-option or two-option prompts with identical replies, 11 options in total, which will look broken if a choice UI highlights only one), or mark them as cosmetic questions with no separate branch.
- The duplicated option sets inside `-24-15-2` disappear automatically once D13 is merged.

---

## 6. Uncertainty / caveats

- Assignment of files to in-game routes (which file is "Option A" vs "Option B" beyond the explicitly named prompt texts) is inferred from reading order, the `2first` suffix, and the narrative context quoted above; the source files themselves contain no explicit route IDs, labels, or cross-file links.
- Character/word-level near-duplicates were classified by exact normalized visible text (`narrator|text`). Reworded duplicates (D11–D13, Chinese file) were verified by reading; a few very short overlaps (<4 content lines) unrelated to story repetition were deliberately ignored.
- The deployed reader's actual runtime rendering was not executed here; the structure was derived from the markdown files and the fetched `chapters.json` only.

---

## Appendix A — All option groups (56 groups, 150 options)

Columns: option label with raw line; `branch` value assigned; raw lines that exist only when that branch is chosen; line where the flow rejoins the unconditional text. `none` means the option sets `branch` but no conditional line ever reads it (no divergence).


#### `-24-1-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Who are you? (L164) | 1 | none | — |
| 1 | Who am I? (L168) | 2 | none | — |
| 1 | M4...A1...? (L172) | 3 | none | — |
| 2 | You're called Nyto, right? (L188) | 1 | L200–L206 (4 lines) | L222 |
| 2 | Can you speak? (L192) | 2 | L208–L212 (3 lines) | L222 |
| 2 | Can I have a glass of water? (L196) | 3 | L214–L220 (4 lines) | L222 |
| 3 | What happened after that? My memories might not be too clear. (L230) | 1 | L238 | L242 |
| 3 | Who wants to know? Your master? (L234) | 2 | L240 | L242 |
| 4 | Who...ARE you? (L276) | 1 | L286–L288 (2 lines) | L290 |
| 4 | What are you up to, Nyto? Is this some kind of verbal cosplay? (L280) | 2 | L292 | L294 |
| 5 | Whoever you are, I've been waiting too long for this. (L304) | 1 | L312 | L316 |
| 5 | Who's on the mission? Can you ensure your own safety? (L308) | 2 | L314 | L316 |
| 6 | So you want me to make up stories, then? (L328) | 1 | L340 | L350 |
| 6 | I... will try... (L332) | 2 | L342 | L350 |
| 6 | No human alive is better than me at lying. (L336) | 3 | L344–L348 (3 lines) | L350 |
| 7 | I still remember. Don't look down on me. (L358) | 1 | L366 | L372 |
| 7 | Will I have to use it? (L362) | 2 | L368–L370 (2 lines) | L372 |
| 8 | Who came up with that code phrase, anyway? (L380) | 1 | L388 | L392 |
| 8 | Do I need to say anything? (L384) | 2 | L390 | L392 |
| 9 | I'm awake! I'm awake! (L462) | 1 | L474–L476 (2 lines) | L486 |
| 9 | You could tell? I thought my acting was pretty good. (L466) | 2 | L478–L480 (2 lines) | L486 |
| 9 | Are you Griffin T-Dolls? (L470) | 3 | L482–L484 (2 lines) | L486 |
| 10 | Good to see you. Thanks for rescuing me. (L498) | 1 | L510–L512 (2 lines) | L522 |
| 10 | How did you find me? (L502) | 2 | L514–L516 (2 lines) | L522 |
| 10 | Where are we? (L506) | 3 | L518–L520 (2 lines) | L522 |
| 11 | There's still a lot of people who haven't been rescued yet, I can't leave! (L572) | 1 | L584–L586 (2 lines) | L596 |
| 11 | Kalina... She's still in the base, I can't abandon her! (L576) | 2 | L588–L590 (2 lines) | L596 |
| 11 | I just spoke with Persica. There's someone I need to rescue. (L580) | 3 | L592–L594 (2 lines) | L596 |
| 12 | She was killed by the Military's soldiers. (L642) | 1 | L654–L656 (2 lines) | L662 |
| 12 | I don't know what happened to her. (L646) | 2 | L658 | L662 |
| 12 | I know she might have killed one or two of you. (L650) | 3 | L660 | L662 |

#### `-24-10-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | I'm unarmed. (L26) | 1 | L34–L38 (2 lines) | L42 |
| 1 | (Lie) I have them. (L30) | 2 | L36–L40 (2 lines) | L42 |

#### `-24-13-2.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Is everyone alright, SOP-II?! (L108) | 1 | L120 | L126 |
| 1 | Long time no see! It's been an entire day! Did you miss me? (L112) | 2 | L122 | L126 |
| 1 | These new weapons pack quite the punch, huh? (L116) | 3 | L124 | L126 |

#### `-24-14-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Is everyone alright, SOP-II?! (L108) | 1 | L120 | L126 |
| 1 | Long time no see! It's been an entire day! Did you miss me? (L112) | 2 | L122 | L126 |
| 1 | These new weapons pack quite the punch, huh? (L116) | 3 | L124 | L126 |

#### `-24-15-2.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Who are you? (L164) | 1 | none | — |
| 1 | Who am I? (L168) | 2 | none | — |
| 1 | M4...A1...? (L172) | 3 | none | — |
| 2 | You're called Nyto, right? (L188) | 1 | L200–L206 (4 lines) | L222 |
| 2 | Can you speak? (L192) | 2 | L208–L212 (3 lines) | L222 |
| 2 | Can I have a glass of water? (L196) | 3 | L214–L220 (4 lines) | L222 |
| 3 | What happened after that? My memories might not be too clear. (L230) | 1 | L238 | L242 |
| 3 | Who wants to know? Your master? (L234) | 2 | L240 | L242 |
| 4 | Who...ARE you? (L276) | 1 | L286–L288 (2 lines) | L290 |
| 4 | What are you up to, Nyto? Is this some kind of verbal cosplay? (L280) | 2 | L292 | L294 |
| 5 | Whoever you are, I've been waiting too long for this. (L304) | 1 | L312 | L316 |
| 5 | Who's on the mission? Can you ensure your own safety? (L308) | 2 | L314 | L316 |
| 6 | So you want me to make up stories, then? (L328) | 1 | L340 | L350 |
| 6 | I...will try... (L332) | 2 | L342 | L350 |
| 6 | No human alive is better than me at lying. (L336) | 3 | L344–L348 (3 lines) | L350 |
| 7 | I still remember. Don't look down on me. (L358) | 1 | L366 | L372 |
| 7 | Will I have to use it? (L362) | 2 | L368–L370 (2 lines) | L372 |
| 8 | Who came up with that code phrase, anyway? (L380) | 1 | L388 | L392 |
| 8 | Do I need to say anything? (L384) | 2 | L390 | L392 |
| 9 | I'm awake! I'm awake! (L462) | 1 | L474–L476 (2 lines) | L486 |
| 9 | You could tell? I thought my acting was pretty good. (L466) | 2 | L478–L480 (2 lines) | L486 |
| 9 | Are you Griffin T-Dolls? (L470) | 3 | L482–L484 (2 lines) | L486 |
| 10 | Good to see you. Thanks for rescuing me. (L498) | 1 | L510–L512 (2 lines) | L522 |
| 10 | How did you find me? (L502) | 2 | L514–L516 (2 lines) | L522 |
| 10 | Where are we? (L506) | 3 | L518–L520 (2 lines) | L522 |
| 11 | There's still a lot of people who haven't been rescued yet, I can't leave! (L572) | 1 | L584–L586 (2 lines) | L596 |
| 11 | Kalina...  She's still in the base, I can't abandon her! (L576) | 2 | L588–L590 (2 lines) | L596 |
| 11 | I just spoke with Persica. There's someone I need to rescue. (L580) | 3 | L592–L594 (2 lines) | L596 |
| 12 | She was killed by the Military's soldiers. (L642) | 1 | L654–L656 (2 lines) | L662 |
| 12 | I don't know what happened to her. (L646) | 2 | L658 | L662 |
| 12 | I know she might have killed one or two of you. (L650) | 3 | L660 | L662 |

#### `-24-15-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | If you don't know what she did, how do you know she's important? (L94) | 1 | L106 | L114 |
| 1 | I'm sure you know more than I do. (L98) | 2 | L108–L110 (2 lines) | L114 |
| 1 | How did you know about Squad 404? (L102) | 3 | L112 | L114 |

#### `-24-9-2.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | 没有。 (L26) | 1 | L34–L38 (2 lines) | L42 |
| 1 | （说谎）我带了。 (L30) | 2 | L36–L40 (2 lines) | L42 |

#### `-25-1-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | You look exhausted. (L130) | 1 | L142 | L148 |
| 1 | How's the extraction point doing? (L134) | 2 | L144 | L148 |
| 1 | What is the status of the strongpoints? (L138) | 3 | L146 | L148 |
| 2 | I'll be counting on you then! (L564) | 1 | L576 | L582 |
| 2 | Can I...trust you? (L568) | 2 | L578 | L582 |
| 2 | Actually, I don't mind if you stay as my adjutant. (L572) | 3 | L580 | L582 |

#### `-25-16-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | I don't have a clue. (L128) | 1 | L140 | L146 |
| 1 | I'm not telling you. (L132) | 2 | L142 | L146 |
| 1 | She never would have told me. (L136) | 3 | L144 | L146 |

#### `-25-2-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | I'm working on it! (L162) | 1 | L174 | L180 |
| 1 | You think I haven't prepared for that? (L166) | 2 | L176 | L180 |
| 1 | Just hold out for a bit longer, help is on the way! (L170) | 3 | L178 | L180 |

#### `-25-3-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | I'll coordinate their position to support you. (L176) | 1 | L188 | L196 |
| 1 | You want another show? Just like last time? (L180) | 2 | L190–L192 (2 lines) | L196 |
| 1 | You're really getting into your role as my adjutant, 416. (L184) | 3 | L194 | L196 |

#### `-25-5-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Sorry, but I'm not giving up on anybody! (L320) | 1 | L332 | L338 |
| 1 | I'll take that into consideration depending on how the situation develops... (L324) | 2 | L334 | L338 |
| 1 | If I give up just like that, how am I ever going to face them again? (L328) | 3 | L336 | L338 |

#### `-25-6-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | SOP-II, you're still alive! (L280) | 1 | L292 | L300 |
| 1 | RO...where are you? (L284) | 2 | L294 | L300 |
| 1 | Welcome back to Griffin! I knew you'd be alright! (L288) | 3 | L296–L298 (2 lines) | L300 |

#### `-25-8-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | SOP-II, you're still alive! (L408) | 1 | L420 | L428 |
| 1 | RO...where are you? (L412) | 2 | L422 | L428 |
| 1 | Welcome back to Griffin! I knew you'd be alright! (L416) | 3 | L424–L426 (2 lines) | L428 |

#### `-26-1-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Miss Persica! Are you okay? (L96) | 1 | L112–L114 (2 lines) | L120 |
| 1 | I think I heard a familiar voice? (L100) | 2 | L108–L110 (2 lines) | L120 |
| 1 | Persica...who's that again? (L104) | 3 | L116–L118 (2 lines) | L120 |

#### `-26-11-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | What if we've found some raw materials? (L102) | 1 | L114–L116 (2 lines) | L128 |
| 1 | Do you think the military will be fooled by a blurry figure? (L106) | 2 | L118–L120 (2 lines) | L128 |
| 1 | Can you find any dye in the medical room? (L110) | 3 | L122–L126 (3 lines) | L128 |
| 2 | I'm here to save you. Are you trying to sabotage my mission? (L162) | 1 | L174 | L180 |
| 2 | Think about Task Force DEFY. Are you giving up on them? (L166) | 2 | L176 | L180 |
| 2 | Waving your white flag already? There's still time to think! (L170) | 3 | L178 | L180 |

#### `-26-12-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | The HOCs. (L50) | 1 | L62 | L68 |
| 1 | If you can't escape, don't. (L54) | 2 | L64 | L68 |
| 1 | Want to be the bad guy, just this once? (L58) | 3 | L66 | L68 |
| 2 | You shouldn't just give up on your chance for survival. That's not the behavior of proper soldiers. (L102) | 1 | L114 | L120 |
| 2 | A good commander doesn't only do things that are 100% guaranteed to succeed. (L106) | 2 | L116 | L120 |
| 2 | I will buy the time. Please believe in me! (L110) | 3 | L118 | L120 |

#### `-26-13-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | I'm used to being in danger. This is just another mission. (L88) | 1 | L100–L104 (3 lines) | L114 |
| 1 | Finish the job right before us first. Then we can think about what comes next. (L92) | 2 | L106–L108 (2 lines) | L114 |
| 1 | You've given me so much help. It's time I did something for you. (L96) | 3 | L110–L112 (2 lines) | L114 |

#### `-26-13-2first.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | It's not actually that safe, but I do have help. (L464) | 1 | L476 | L486 |
| 1 | I've been enjoying myself. (L468) | 2 | L478–L480 (2 lines) | L486 |
| 1 | It's almost over - don't jinx it! (L472) | 3 | L482–L484 (2 lines) | L486 |

#### `-26-14-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Crap, but thank goodness you're on your way, SOP-II and RO. (L38) | 1 | L50–L56 (4 lines) | L74 |
| 1 | I'm alright. At least I'm glad to see you've brought Ange back safe, 416. (L42) | 2 | L58–L64 (4 lines) | L74 |
| 1 | Are you sure you want to come get us, DEFY? (L46) | 3 | L66–L72 (4 lines) | L74 |
| 2 | You won't, monster! (L98) | 1 | L110 | L116 |
| 2 | Oh really? I'm terrified. (L102) | 2 | L112 | L116 |
| 2 | You're calling just to say that? (L106) | 3 | L114 | L116 |

#### `-26-14-2end.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | What are you doing? (L310) | 1 | none | — |
| 1 | This isn't what we agreed! (L314) | 2 | none | — |
| 1 | This is your last chance. Got anything to say? (L318) | 3 | none | — |
| 2 | It's been a while, UMP45. (L360) | 1 | L368–L372 (2 lines) | L376 |
| 2 | Is everyone from Squad 404 here? (L364) | 2 | L370–L374 (2 lines) | L376 |
| 3 | UMP45? ...Is that you? (L412) | 1 | L420–L426 (4 lines) | L434 |
| 3 | We meet again, 416. (L416) | 2 | L428–L432 (3 lines) | L434 |

#### `-26-2-1.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | The rescue target isn't me. (L24) | 1 | L32 | L36 |
| 1 | That isn't the last batch of T-Dolls, 416. (L28) | 2 | L34 | L36 |
| 2 | To prepare for all contingencies in case anything happens to her. (L68) | 1 | L76 | L80 |
| 2 | The information contains her coordinates. With that, we can rescue her. (L72) | 2 | L78 | L80 |
| 3 | I can't leave until I make sure everyone is safe. (L88) | 1 | L96 | L100 |
| 3 | Ange has helped me out a lot. I can't leave her behind. (L92) | 2 | L98 | L100 |

#### `-27-1-3round6.txt`

| # | Option (raw line) | branch var | Branch-only lines (raw) | Rejoins at |
|---|---|---|---|---|
| 1 | Your new clothes look really cool, Kalina! (L38) | 1 | L50–L52 (2 lines) | L62 |
| 1 | Who are they, and why were they willing to do so much for us? (L42) | 2 | L54–L56 (2 lines) | L62 |
| 1 | How are Mr. Kryuger and Miss Helian? (L46) | 3 | L58–L60 (2 lines) | L62 |
| 2 | Do we have a new job? (L86) | 1 | L98–L100 (2 lines) | L106 |
| 2 | Who are "those people"? (L90) | 2 | L102 | L106 |
| 2 | Does this have something to do with Ange? (L94) | 3 | L104 | L106 |
| 3 | We both had no choice at the time. (L140) | 1 | none | — |
| 3 | I don't know what classified information is involved, nor do I care. (L144) | 2 | none | — |
| 4 | Is there a higher cause than one's country? (L164) | 1 | L176 | L184 |
| 4 | I don't have a choice, do I? (L168) | 2 | L178–L180 (2 lines) | L184 |
| 4 | I don't care as long as I can stay in Griffin. (L172) | 3 | L182 | L184 |
