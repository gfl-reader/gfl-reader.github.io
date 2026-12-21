# Continuum Turbulence (CT) story-data changes

## Current state: contextual branch pass

This supersedes the earlier stub/clone pass. File numbers and the old `chapters.json` part arrays were treated as hints only; placements below come from the prose, the choice prompts and the branch endpoints. The English CT chapter now lists **72 files, each once**. `public/stories/chapters.json` and `src/assets/chapters.json` are identical, and every listed file exists; no other `-24/-25/-26/-27/-28` story file is present in `public/stories`.

Original pre-edit copies remain in `.scratch/ct-before/public/stories/`; the pre-rewrite files are in `.scratch/ct-redo-before/public/stories/`. Nothing was committed or pushed.

### Files removed from disk and from both chapter inventories (14)

The nine signpost stubs were **not** replaced with copies. Their referenced prose already existed in canonical files; removing the stubs from part arrays avoids replaying or interrupting the real scene.

| Removed file | Why |
|---|---|
| `-24-4-2first.txt` | Signpost stub for `-24-3-2`; that shelter/collapse scene is Safe House Part 2. |
| `-24-5-2first.txt` | Signpost stub for `-24-4-2`; that resupply-point scene is Auxiliary Power Part 2. |
| `-24-7-2first.txt` | Signpost stub for `-24-6-2`; the Scarecrow battle is Farewell, Scarecrow Part 2. |
| `-24-8-2first.txt` | Signpost stub for `-24-7-2`; the Cx4 defense-line scene is Farewell, Scarecrow Part 3. |
| `-25-10-2first.txt` | Signpost stub for `-25-9-2first`; General Offensive Part 2 already owns that text. |
| `-24-10-2.txt` | Earlier misplaced duplicate of Fortunate? content; already absent from the prior pass. |
| `-24-12-2first.txt` | Earlier misplaced duplicate of Fortunate? Part 3 content; already absent. |
| `-24-12-2.txt` | Earlier misplaced duplicate of Sangvis/Neural content; already absent. |
| `-24-15-2.txt` | Earlier misplaced duplicate of Ground Zero Part 2 content; already absent. |
| `-24-2-2.txt` | Truncated rampage/death variant ending `...THE END?`; the actual Waste lie branch is the longer Nightfall interrogation ending (`-24-3-2first`). It contains no unique prose and was previously kept as a false second lie branch. |
| `-24-8-2.txt` | Truncated Military shooting variant of Bloodless Battlefield; the canonical `-24-9-2first` continues with the Nyto interrogation and "another story." It is not a second part of The Last Day. |
| `-24-10-2first.txt` | Older variant of the Scarecrow power-supply negotiation already told by the official English `-24-9-2`; keeping both made Peaceful Negotiations replay the same scene. |
| `-24-13-2.txt` | Older rewording of the final Dinergate battle; it uses the normal RO sprite and does not follow the Dinergate reveal. `-24-14-2first` is the matching Dinergate continuation. |
| `-24-14-2.txt` | Truncated earlier epilogue ending "Daybreak on the Horizon — END"; the fuller continuation is `-24-15-2first` together with Final Destination Part 1. |

### Canonical files moved to the story/branch where their content belongs

- `-24-3-2.txt`: Nightfall → **Safe House Part 2**. After Safe House Part 1 leaves the safe house in rain, this scene finds shelter, collapses and trails off "…Until?".
- `-24-4-2.txt`: Safe House → **Auxiliary Power Part 2**. Auxiliary Power Part 1 wakes from that "Until?" with an idea and a resupply-point plan; Part 2 enters the Griffin resupply point, finds it looted and plans the Sangvis outpost.
- `-24-6-2.txt`: Reserve Outpost → **Farewell, Scarecrow Part 2**. It is the Scarecrow battle after sneaking into the reserve outpost, not a post-choice continuation of Reserve Outpost. Its old inline "Back to the choice" scaffolding was removed by restoring the clean original text. Farewell Part 3 immediately follows with Cx4's defense line and the Military pincers.
- `-24-9-2.txt`: Bloodless Battlefield → **Peaceful Negotiations Part 2**. It is the actual face-to-face negotiation/backup-power scene, matching the arrangement call in Peaceful Negotiations Part 1; it is not a continuation of Bloodless Battlefield's death ending.

### Current contextual inventory

Section 1 (`-24`):

| Story | Files in order |
|---|---|
| Ground Zero | `-24-1-1`, `-24-1-2first` |
| Waste | `-24-2-1` (R1 choice) |
| Nightfall (lie branch) | `-24-3-2first` — ends at interrogation/another-story frame |
| Safe House | `-24-4-1`, `-24-3-2` |
| Auxiliary Power | `-24-5-1`, `-24-4-2` |
| Reserve Outpost | `-24-6-1` (R2 choice) |
| Farewell, Scarecrow (lie branch) | `-24-7-1`, `-24-6-2`, `-24-7-2` |
| The Last Day | `-24-8-1` |
| Bloodless Battlefield (lie ending) | `-24-9-2first` |
| Peaceful Negotiations | `-24-10-1`, `-24-9-2` |
| Fortunate? | `-24-11-1`, `-24-11-2first`, `-24-11-2` |
| Sangvis Elite Outpost | `-24-12-1` |
| Neural Fragments | `-24-13-1`, `-24-13-2first` |
| Darkest Desire | `-24-14-1`, `-24-14-2first` |
| Final Destination | `-24-15-1`, `-24-15-2first` |

Section 2 (`-25`), order as listed by the chapter:

| Story | Files in order |
|---|---|
| Unknown Enemy | `-25-1-1`, `-25-1-2first` |
| "Support" | `-25-2-1` |
| Griffin Expendables | `-25-3-1`, `-25-3-2first` |
| Defense Outpost 2 | `-25-4-1` (R3 choice) |
| Defense Outpost 3 | `-25-5-1` (R4 choice) |
| Just Kidding | `-25-6-1` |
| Defense Outpost 4 | `-25-7-1` (R5 choice) |
| Exploratory Attack | `-25-8-1`, `-25-8-2first` |
| General Offensive | `-25-9-1`, `-25-9-2first` |
| For the Future | `-25-10-1` |
| Black Doll | `-25-11-1` (R6 choice) |
| Roaring Sun | `-25-12-2first` |
| Howl of Terror | `-25-13-2first` |
| Safe and Sound | `-25-14-2first` |
| Short-lived Peace | `-25-15-2first` |
| Final Flight | `-25-16-2first` |

Section 3 (`-26`/`-27`/`-28`):

| Story | Files in order |
|---|---|
| ELID-Infected | `-26-1-1`, `-26-1-2first` |
| Signal Flare | `-26-2-1` (R7 choice) |
| Red Zone | `-26-3-1` |
| Yellow Zone | `-26-4-1` |
| Vengeance | `-26-5-1`, `-26-5-2first` |
| Mark | `-26-6-1`, `-26-6-2first` |
| A New Hope | `-26-7-1` |
| Sum of All Wraths | `-26-8-2first` |
| Vile Rats | `-26-9-1` (R8 choice) |
| Luck | `-26-10-2first` |
| Bad News | `-26-11-1`, `-26-11-2first` |
| IED | `-26-12-1` |
| Stumbling Block | `-26-13-1`, `-26-13-2first` |
| White Doll | `-26-14-1`, `-26-14-2first`, `-26-14-2end` |
| Final Order | `-26-15-2first` |
| Victor | `-26-18-2first` |
| Hurricane Rescue | `-27-1-1`, `-27-1-3round6` |
| Exile | `-28-1-1` |

### Graph and route corrections

- `edges.ts`: White Doll now leads to **Hurricane Rescue**, which leads to **Exile**. Previously White Doll jumped straight to Exile, leaving Hurricane Rescue as a disconnected root/orphan; its opening follows directly from the escape in White Doll Part 3.
- `routeChoices.ts` R1/R2 now intentionally send the wrong choice into a real lie-branch ending; no "Continue with X" outcome prose is used.
- R3 Defense Outpost 2: mount a rescue → Defense Outpost 3; occupy the command post → **Howl of Terror** (real interrogation ending).
- R4 Defense Outpost 3: mount a rescue → **Defense Outpost 4**; occupy the command post → **Just Kidding** (rejoins later). The previous pass had rescue and occupy reversed and faked the occupy branch inline.
- R5 Defense Outpost 4: take the risk → Exploratory Attack; forgo the rescue → **Just Kidding** (rejoins later), not an inline dead end.
- R6 Black Doll: radar → Safe and Sound; helipad → Short-lived Peace; command post → Final Flight (right path into ELID-Infected).
- R7 Signal Flare: Red Zone / Yellow Zone; R8 Vile Rats: everyone enters → Luck (lie ending), only DEFY → Bad News (right path).
- Obsolete inline "Back to the choice" / occupy / forgo scaffolding was removed from `-25-4-1`, `-25-5-1`, `-25-7-1`, and `-24-6-2`. The route option labels and their chosen-outcome lines remain, without target-name "Continue with" sentences; dead branches end in their own canonical file.
- `branches.ts` / `navigation.ts` add transition-aware routing: a branch target reachable from two splits keeps the actual split it was chosen from.
- `StorySimulator.vue` keeps the resolved branch context while the reader advances through parts and downstream stories, so R5's timeline stays `… Defense Outpost 3 > Defense Outpost 4 > Just Kidding …` instead of collapsing to the shorter generic Just Kidding path.
- `progress.ts`: marking previously visited route steps read preserves their saved state/checkpoint instead of replacing the record with a bare read flag. This is required for "Back to the choice" to reopen the exact R1/R2/R3/R6/R8 options and for R7 to reopen Red Zone's branch chooser.
- `StoryTeller.vue`: new-story loading immediately hides old end/resume overlays; staging-only blank lines are skipped so a chapter/file ends only after real prose, with the last line left behind the completion panel; loading guards continue to prevent flash during autoplay/navigation.
