# Storyline curation tracker

Generated from the live curation tables by `.scratch/build-curation-tracker.ts`. Do not mark a chapter done here unless its node names and branch tree have actually been reconciled against the cited source (Elmo Library chapter/book index, IOP Wiki story/map tables, official video playlist, and the local cutscene-interpreter database).

## Summary

- Catalog chapters: 297 (297 with a stage map; 0 without a stage map).
- Node naming: 72 playlist/curated chapters; 225 interpreter/catalog fallback chapters not individually source-audited.
- Branch trees: 61 playlist-curated trees; 1 Dual Randomness special graph; 5 hand-authored graphs in edges.ts; 96 interpreter-lane fallback trees; 45 catalog-flow fallback trees; 89 single-node maps.

## Status key

- **playlist verified** / **playlist curated**: names and tree checked against that chapter's official video playlist plus interpreter/Elmo/IOP evidence.
- **interpreter lanes fallback**: tree is generated from the interpreter episode/part table (or explicit evidence grouping); it is not a hand-reconciled branch tree.
- **catalog flow fallback**: no playlist; generated from native catalog order.
- **special POV-selector graph**: Dual Randomness is intentionally rendered by code-side Part/POV logic, not its linear generated map.
- Any chapter with a special note is listed below; unannotated fallback rows still need source comparison before being called done.

## Chapters

| Chapter | Node naming | Branch tree | Notes |
| --- | --- | --- | --- |
| main::Prologue | interpreter/catalog fallback (not source-audited) | hand-authored graph in edges.ts (11 edges) |  |
| main::EP. 1 Awakening | playlist verified | playlist curated (10 edges) | 11 nodes /10 edges explicit unified nested reading tree: Normal6 Drill -> Transport Injured -> Investigate Anomalies -> Missing Party -> Rescue Signal -> Operation Uproot then rollover bridge -> Emergency4 Advanced Training I -> II -> III -> IV then rollover bridge -> Always-404 bonus. Raw campaign1 marks Advanced Training if_emergency1; Elmo/interpreter confirm distinct Normal/Emergency tracks and titles. Always-404 local-only3 files April Fools extra absent raw missions. Bridges express established chapter reading rollover between completed tracks, not narrative sequels; Midnight Petite Courrier I-IV remain separate in EP.1 Night Stage chapter untouched |
| main::EP. 1 Night Stage | playlist verified (1 renames) | playlist curated (3 edges) | 4 nodes /3 edges explicit one linear Midnight chapter separate from EP1 Awakening: already-curated displayed titles Petite Courier I (playlist single-r rename retained), Petite Courrier II, III, IV. Raw campaign1 if_emergency3 ids90001-90004 sub1-4 and live Elmo spell all four Petite Courrier double-r; saved playlist only first single-r and existing PLAYLIST_NODE_RENAMES/tests deliberately preserve it, no silent rename. Interpreter Chapter1 Midnight1-1..1-4 and EN/CN/raw each8 scripts confirm four ordered N-first/N-second pairs: 1-1-1n->1-2-1n->1-3-1n->1-4-1n, no points/extras. Tree pinned; names/bundles unchanged |
| main::EP. 2 Echo | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Record Trace -> Emergency Reinforcement -> Enemy Investigation -> Data Collection -> Additional Commission -> Termination then rollover bridge -> Emergency4 Field Samples I -> II -> III -> IV. Raw campaign2 ids15-20 Normal and ids21-24 if_emergency1; interpreter Chapter2 and live Elmo28 parts confirm all titles/bundles. Field Samples are distinct Emergency mode track not narrative sequel; bridge expresses established reading rollover. Capsule Mode raw gameplay-only no local scripts; Professional Help I-IV Midnight8 scripts remain separate EP.2 Night Stage chapter untouched |
| main::EP. 2 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain Professional Help I-IV; interpreter Chapter2 Midnight pairs, raw campaign2 if_emergency3 ids90005-90008 and Elmo confirm existing names/bundles unchanged |
| main::EP. 3 Silence | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Clearing a Path -> Intercepted Intelligence -> Covert Reinforcement -> Defensive Operation -> Swift Counterattack -> No Hunting then rollover bridge -> Emergency4 Data Retrieval I -> II -> III -> IV. Raw campaign3 ids25-30 Normal and ids31-34 if_emergency1; interpreter Chapter3 and live Elmo28 parts confirm titles/bundles. Data Retrieval is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Data Mode raw gameplay-only no local scripts; Anonymous Rescue I-IV Midnight8 scripts remain separate EP.3 Night Stage chapter untouched |
| main::EP. 3 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain Anonymous Rescue I-IV; interpreter Chapter3 Midnight pairs, raw campaign3 if_emergency3 ids90009-90012 and Elmo confirm existing names/bundles unchanged |
| main::EP. 4 Message | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Assist the Mercenaries -> Cut Off Reinforcement -> Break Through Enemy Lines -> Search for Companions -> Locate the Coordinates -> Eradicate the Disturbance then rollover bridge -> Emergency4 Reminiscing I -> II -> III -> IV. Raw campaign4 ids35-40 Normal and ids41-44 if_emergency1; interpreter Chapter4 and live Elmo28 parts confirm titles/bundles. Reminiscing is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Neural Cloud Corridor raw gameplay-only no local scripts; One-Week Teammates I-IV Midnight8 scripts remain separate EP.4 Night Stage chapter untouched |
| main::EP. 4 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain One-Week Teammates I-IV; interpreter Chapter4 Midnight pairs, raw campaign4 if_emergency3 ids90013-90016 and Elmo confirm existing names/bundles unchanged |
| main::EP. 0 Seed | playlist verified | hand-authored graph in edges.ts (8 edges) |  |
| main::EP. 5 Kindling | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Drill Attendance -> Raid Resistance -> Counterstrike -> Safeguard Retreat -> Internal Phenomenon -> Order to Pursue then rollover bridge -> Emergency4 Solving the Mystery I -> II -> III -> IV. Raw campaign5 ids45-50 Normal and ids51-54 if_emergency1; interpreter Chapter5 and live Elmo28 parts confirm titles/bundles. Solving the Mystery is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Raw material-instance modes gameplay-only no local scripts; Peculiar Vendor I-IV Midnight8 scripts remain separate EP.5 Night Stage chapter untouched |
| main::EP. 5 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain Peculiar Vendor I-IV; interpreter Chapter5 Midnight pairs, raw campaign5 if_emergency3 ids90017-90020 and Elmo confirm existing names/bundles unchanged |
| main::EP. 5.5 Operation Cube | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 6 Comet | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Squad Negev -> Double Rescue -> Reunion -> Prisoner -> Resolve -> Late Farewell then rollover bridge -> Emergency4 Final Wish I -> II -> III -> IV. Raw campaign6 ids55-60 Normal and ids61-64 if_emergency1; interpreter Chapter6 and live Elmo28 parts confirm titles/bundles. Final Wish is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Many raw if_emergency2 training/boss/simulation or placeholder rows outside narrative/Elmo28 and absent local 6-* scripts, not fabricated; People in the Flask I-IV Midnight8 scripts remain separate EP.6 Night Stage chapter untouched |
| main::EP. 6 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain People in the Flask I-IV; interpreter Chapter6 Midnight pairs, raw campaign6 if_emergency3 ids90021-90024 and Elmo confirm existing names/bundles unchanged |
| main::EP. 7 Partner | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 New Job -> Sabotage -> Daily Patrols -> Ambush -> Cat and Mouse -> Reunion then rollover bridge -> Emergency4 Retrieval I -> II -> III -> IV. Raw campaign7 14 rows ids65-70 Normal and ids71-74 if_emergency1; interpreter Chapter7 and live Elmo28 parts confirm titles/bundles. Retrieval is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Midnight ids90025-90028 One-Sided Memory I-IV8 scripts remain separate EP.7 Night Stage chapter untouched |
| main::EP. 7 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight chain One-Sided Memory I-IV; interpreter Chapter7 Midnight pairs, raw campaign7 if_emergency3 ids90025-90028 and Elmo confirm existing names/bundles unchanged |
| main::EP. 7.5 Arctic Warfare | playlist verified | interpreter lanes fallback (12 edges) |  |
| main::EP. 7.75 Blindfold Theorem | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 8 Spark | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Report Meeting -> The Last Supper -> Acceleration -> Unwelcomed Guest -> Shadow in the Sky -> Mission then rollover bridge -> Emergency4 Parader I -> II -> III -> IV. Raw campaign8 14 rows ids75-80 Normal ids81-84 if_emergency1; interpreter Chapter8 and live Elmo29 parts confirm titles/bundles. Parader is distinct Emergency mode track not narrative sequel; bridge is established reading rollover. Midnight ids90029-90032 Eagle and Jackdaw I-IV9 scripts including 8-2-4n-point7123 bundled inside Night Stage II remain separate EP.8 Night Stage chapter untouched |
| main::EP. 8 Night Stage | playlist verified + 4 explicit story nodes | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight primary chain Eagle and Jackdaw I-IV; interpreter Chapter8 Midnight episodes, raw if_emergency3 ids90029-90032 and Elmo29 parts confirm titles. Corrected StageII bundle order to interpreter/prose: 8-2-1n -> 8-2-4n-point7123 -> 8-2-2n (upstream had point after end; 8-2-1n gives mortar briefing, Point7123 targets mortar/surrounding facilities, 8-2-2n opens Combat concluded all mortars disabled). Other three bundles already ordered pairs. Point remains inside node II not route step |
| main::EP. 8.5 Deep Dive | playlist verified | interpreter lanes fallback (12 edges) |  |
| main::EP. 8.5 Audio Files | interpreter/catalog fallback (not source-audited) | catalog flow fallback (17 edges) |  |
| main::EP. 9 Lost | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Banquet after Dark -> Probe -> Forum -> Double Search -> Prelude -> Breakthrough then rollover bridge -> Emergency4 Hawk and Hound I -> II -> III -> IV. Raw campaign9 14 rows ids85-90 Normal and ids91-94 if_emergency1; interpreter Chapter9 and live Elmo29 parts confirm titles/bundles. Hawk and Hound distinct Emergency mode track not narrative sequel; bridge established reading rollover. Midnight ids90033-90036 The Way Back is Paved with Light I-IV stay separate EP.9 Night Stage untouched; CN/raw-only 9-2-4n-point12571 part of NightStageII absent EN never enters parent. Parent20 scripts complete both mirrors |
| main::EP. 9 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight primary chain The Way Back is Paved with Light I-IV; interpreter Chapter9 Midnight episodes, raw if_emergency3 ids90033-90036 and Elmo29 headings confirm existing titles/bundles unchanged. Existing catalog keeps only EN-present scripts; CN/raw-only point12571 for II remains untouched outside EN catalog/not route step |
| main::EP. 10 Purgatory | playlist verified + 10 explicit story nodes | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree and two corrected in-node bundles: Normal6 Departure Day -> Toward the Frontlines -> Into the Hinterland -> Cleanup -> On the Run -> Desperate Breakout then rollover bridge -> Emergency4 Betrayal I -> II -> III -> IV. Raw campaign10 14 rows ids95-100 Normal ids101-104 if_emergency1; interpreter Chapter10 and live Elmo32 parts agree; Midnight ids90037-90040 The Battlefield without Her stay separate Night Stage untouched. Bundle correction: Cleanup now ordered 10-4-1 -> 10-4-4-point5302 -> 10-4-2 (interlude activates repeater/military units, following end observes them fighting); Betrayal II now 10-2-1e -> 10-2-4e-point5417 -> 10-2-2e (wake memory fragments/accept before next door scene). Upstream appended both points after endings; fixed to interpreter part order and prose continuity. Parent22+Night10=32 scripts both mirrors. Betrayal II distinct Emergency track not narrative sequel; bridge established reading rollover |
| main::EP. 10 Night Stage | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit linear Midnight primary chain The Battlefield without Her I-IV; interpreter Chapter10 Midnight episodes, raw if_emergency3 ids90037-90040 and Elmo32 parts confirm existing titles/bundles unchanged. II/IV already retain ordered local points80527/80626 inside their bundles as mid-stage parts, not route steps |
| main::EP. 10.5 Singularity | playlist verified (17 renames) | playlist curated (46 edges) |  |
| main::EP. 10.75 Continuum Turbulence | interpreter/catalog fallback (not source-audited) | hand-authored graph in edges.ts (53 edges) | dead-end chapter: canonical route straight; split-offs above; Final Order splits above Vengeance under even-fan symmetry |
| main::EP. 11 The Hunt | playlist verified + 10 explicit story nodes | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree and four corrected in-node bundles plus one duplicate excluded: Normal6 Torrent Breaker -> Electronic Eye -> Silent Pursuit -> Prior to Destruction -> House in the Street -> Underworld then rollover bridge -> Emergency4 Strange Journey -> Plan of Attack -> Fishing in Troubled Waters -> Great Escape. Raw campaign11 exactly10 rows ids105-110 Normal ids111-114 if_emergency1 no Night/gameplay rows; interpreter Chapter11 ten episodes matches titles. Bundle corrections to interpreter start->point->end and prose continuity: Torrent Breaker 11-1-1 -> 11-1-4-point9245 -> 11-1-2; House in Street 11-5-1 -> 11-5-4-point9015 -> 11-5-2; Strange Journey 11-1-1e -> 11-1-4e-point9102 -> 11-1-2e; Great Escape 11-4-1e -> 11-4-4e-point9292 -> 11-4-2e. Upstream appended each point after end. Extra 11-10-4-point9292.txt is alternate copy of GreatEscape point tip (CN SHA equal official; EN slightly reworded same6p tip), omitted interpreter, Elmo lists separately raw filename Stage10-4-Point9292 and no Stage10-4 mission exists. Excluded not node/not reread; retained on disk via RETAINED_UNREFERENCED_FILES. Canonical parent24 scripts + stray retained EN/CN/raw25. Bridge established reading rollover |
| main::EP. 11.5 Isomer | playlist verified (10 renames) | playlist curated (56 edges) | EX chapters linear between numbered stages; team-named POV selector at end of Souvenir for Part I; Parts II/III are selector hubs; lane end prompts other unread POVs; timeline follows active POV with PV and credits |
| main::EP. 11.75 Shattered Connexion | playlist verified | hand-authored graph in edges.ts (44 edges) |  |
| main::EP. 12 Gasp | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Rein Buckle -> Chasing Phantoms -> The Philosophy of Killing -> Smoke Signal -> Ephemeral Memories -> Goodbye Daybreak then rollover bridge -> Emergency4 Morning Conference I -> II -> III -> IV. Raw campaign12 exactly10 rows ids115-120 Normal ids121-124 if_emergency1 no Night/gameplay rows; interpreter Chapter12 ten episodes and live Elmo25 headings confirm titles. CN/raw-only five in-node gameplay point tips absent EN: 12-1-4-point90005, 12-1-4-point90009 under Normal12-1; 12-2-4-point90087 under Normal12-2; 12-1-1e-point90271, 12-1-1e-point90278 under Emergency12-1. Interpreter includes first three Normal points, Elmo all five as existing-title parts; not separate nodes. EN has core20 only; cannot add missing CN/raw tips without fabricating EN or broken refs, left untouched. Parent10/catalog titles/bundles unchanged20 EN+CN core; CN/raw root12=25. Morning Conference distinct Emergency track not narrative sequel; bridge established reading rollover |
| main::EP. 12.5 Polarized Light | playlist verified (1 renames) | hand-authored graph in edges.ts (51 edges) |  |
| main::EP. 13 The Oblivione | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit unified nested reading tree: Normal6 Stay in Position -> Confidential Document -> Familiar Figure -> Old Friend -> Closing In -> Coda then rollover bridge -> Emergency4 Immemorial I -> II -> III -> IV. Raw campaign13 exactly10 rows ids125-130 Normal ids131-134 if_emergency1 no Night/gameplay rows; interpreter Chapter13 ten core First/End pairs; live Elmo26 headings confirm ten titles. CN/raw-only six Chinese gameplay ext tips absent EN, grouped by Elmo under existing titles: Stay in Position owns13-ext13-1-point91126; Confidential Document owns13-ext13-3e-point91432; Old Friend owns13-ext13-3-point91264; Closing In owns13-ext13-5-point91320; Coda owns13-ext13-6-point91347; ImmemorialI owns13-ext13-1e-point91358. Filename numbers do not track catalog order; Elmo grouping authoritative. Interpreter omits all six ext scripts; not separate nodes. EN core20 only; cannot add CN-only tips without fabricated EN or broken refs, left untouched. Parent10 unchanged20 EN+CN core; CN/raw root13=26. Immemorial distinct Emergency track not narrative sequel; bridge established reading rollover |
| main::EP. 13.25 Dual Randomness | playlist verified | special POV-selector graph (code-side) | special POV-selector graph in dualRandomnessChart.ts (data tree is not the displayed graph); no Part V selector node; shared Credits (directly openable from selector/timelines) then Post-credits epilogue and ED on both POV timelines |
| main::EP. 13.5 Mirror Stage | playlist verified (19 renames) + 95 explicit story nodes | playlist curated (94 edges) |  |
| main::EP. 13.75 Poincaré Recurrence | playlist verified (57 renames) | interpreter lanes fallback (66 edges) |  |
| main::EP. 13.8 Fixed Point | playlist verified + 37 explicit story nodes | playlist curated (37 edges) |  |
| main::EP. 13.9 Longitudinal Strain | playlist verified (2 renames) | playlist curated (88 edges) | named character POVs (Lyudmila/Maggie/Erma; Villanelle/Wealthy Woman/Nikolai/Catherine/Rugosa/Pavel); Bar Counter, Toilet, Hanging Screen play their full scripts and show the POV selector only after story completion; branches straight |
| main::EP. 14 Slow Shock | playlist verified (59 renames) | playlist curated (58 edges) |  |
| main::EP. 13.95 Eclipses & Saros | playlist verified (1 renames) | playlist curated (18 edges) |  |
| main::EP. 15.1 The Summer Garden of Forking Paths | playlist verified | playlist curated (19 edges) |  |
| main::EP. 15.2 Cartesian Theater | playlist verified | playlist curated (17 edges) |  |
| main::EP. 15.3 Zero Charge | playlist verified (1 renames) | playlist curated (16 edges) |  |
| main::EP. 15.4 Angular Gyrus | playlist verified | playlist curated (19 edges) |  |
| main::EP. 15.5 Isolation Forest | playlist verified | playlist curated (18 edges) |  |
| main::EP. 15.6 Convolutional Kernel | playlist verified | playlist curated (26 edges) |  |
| main::EP. 15.7 Roche Limit | playlist verified (5 renames) | interpreter lanes fallback (16 edges) |  |
| main::EP. 15.8 Virtual Pair | playlist verified (2 renames) | interpreter lanes fallback (9 edges) |  |
| main::EP. 15.9 Quantum Fluctuation | playlist verified (20 renames) | playlist curated (20 edges) | names keep official outer quotes; official campaign order interleaves bad-ending scripts, video groups four after Re;; Event ED sits between Perfect World and separate Post-credits node (-77-a-46-postcredits.txt) before Re;; -78-8-0..3 merged into Re; |
| event::Freaky Pandemic | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit one linear Halloween2019 run: Spoiled Staccato -> Open Bag Surprise -> Shelf Life -> Preservative. Saved playlist and raw campaign-34 four rows ids10381-10384 sub1-4 agree; interpreter side.0 Halloween2019 Episodes I-IV and live Elmo5 headings confirm titles/bundles. First three nodes single scripts; Preservative owns two ordered parts -34-4-1first then -34-4-2end (Elmo Stage4-1 start/Stage4-2 end). All5 local scripts present in EN/CN/raw with no extras |
| event::A Snowy Night Capriccio | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit one linear Christmas2019 run: Sangvis Orphan -> Mission: Dinergate -> X-Dinergates -> Ode to Gifts. Saved playlist and raw campaign-35 four rows ids10385-10388 sub1-4 agree; interpreter side.1 Christmas2019 Episodes I-IV and live Elmo8 headings confirm titles/bundles. Each node owns its ordered First/End pair (StageN-1 start then N-2 end): eight local scripts all present EN/CN/raw with no extras |
| event::The Photo Studio Mystery | playlist verified | playlist curated (8 edges) | 9 nodes /8 edges one linear White Day2020 run; raw campaign -37 nine story missions each unlock from previous drop; interpreter side.2 Episodes I-IX and live Elmo23 parts confirm exact official titles and every multi-file bundle (Griffin Builder4 parts, Missing MDR2, Crooked Man2, Seven Tangerine Pips8, Second Neural Cloud3). Tenth raw mission Photo Studio Mystery ∞ opens from Second Neural drop but has no story script, not a node |
| event::Far Side of the Sea | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit one linear Summer2020 run: Island Getaway -> Wheel of Fortune -> Into the Dangerous Unknown -> Last of the Summer Days. Saved playlist and raw campaign-40 four rows ids10504-10507 sub1-4 agree; raw unlock chain each next open requires previous drop1050400->1050500->1050600 confirms strict order. Interpreter side.3 Summer2020 Far Side of the Sea Episodes I-IV and live Elmo8 headings confirm titles/bundles. Each node owns ordered First/End pair StageN-1 start then N-2 end: eight scripts all present EN/CN/raw with no extras |
| event::Butterfly in a Cocoon | playlist verified | playlist curated (7 edges) | 8 nodes /7 edges one linear Halloween2020 run: Cold Endless Night -> Discourse in Rain -> Reflection -> Reminiscence -> The Nameless -> Trackless Tears -> Evanescent Butterfly -> Breaking the Cocoon. Live Elmo14 AVG parts and interpreter side.4 four paired episodes confirm all files/nodes; The Nameless owns7 local scripts incl six mid-scene memory files. Playlist Memory Fragment01-06 are video-only headings without separate local scripts; raw gameplay maps Midnight Pursuit/NoMoreOmens/BrokenEchoes/NighttimeCarnival+EX have no narrative scripts not fabricated |
| event::The Waves Wrangler | playlist verified | playlist curated (3 edges) | 4 nodes /3 edges explicit one linear Summer2021 run: Tidal Bore -> Undercurrent -> Pursuit -> Zero-Sum. Saved playlist and raw campaign-47 four rows ids10780-10783 sub1-4 agree; raw drop unlock chain1078000->1078100->1078200 confirms strict order. Interpreter side.5 Summer2021 The Waves Wrangler Episodes I-IV confirm nodes. Tidal/Pursuit/ZeroSum each two local parts; Undercurrent owns three ordered local parts -47-2-1,-47-2-2,-47-2-ws-1 (Elmo heading Undercurrent Stage2-WS1 part of chapter). Raw-only -47-2-skill-1/2/3 absent EN/CN mirrors, zero prose paragraphs and listed by Elmo as Campaign47 extras; excluded not fabricated. Live Elmo book Waves Wrangler has9 narrative headings +3 raw skill notices. All9 mirrored scripts owned exactly once |
| event::One Coin Short | playlist verified | playlist curated (9 edges) | 10 nodes /9 edges explicit one linear Christmas event run: "When Will My Wish Come True?" -> A Person's Struggle I -> II -> Heavy Metal & Tender Wood I -> II -> Buried Deception I -> II -> Cherry Blossom Snowfall I -> II -> "When Fireworks Bloom". Saved playlist and raw campaign-49 ten rows ids10988-10997 sub1-10 agree; interpreter side.6 six episodes and live Elmo lead10 titles confirm all local scripts. Elmo also lists raw-only Point94780 and EXT-1-1/EXT-4-1 absent both EN/CN mirrors; not fabricated as nodes or bundled |
| event::Love Bakery | 25 explicit story nodes | playlist curated (24 edges) | 25 nodes; White Celebration opens doll-named POV selector; ten doll lanes are Giving Chocolates node (named for doll) → side story; Persica secret final lane; timeline follows active lane; no map lane-label overlay |
| event::Lycan Sanctuary | 14 explicit story nodes | evidence curated (13 edges) | 14 nodes; six stall stories then separate Chaos Relay Stage 7-1 → Stage 8-1; IOP vote winner tells the denouement and raw campaign unlocks all five ending missions only after Chaos Relay, so five endings branch terminally from Stage 8-1; Elmo lists Chaos Relay early, reading follows interpreter/campaign order; excluded battleavg/-52-DXG is unresolvable gameplay voice and 15 Elmo campaign extras are tips |
| event::Maze Guess | 10 explicit story nodes | playlist curated (11 edges) | 10 official mission nodes with full start → point scenes → end script order; raw campaign unlocks three parallel lanes (Inference/Analysis/Simulation) from Initial Inference and converges all three final stages on Bayesian Decision Theory; interpreter chapter order flattened into A→C→B chain and split point scenes arbitrarily; Divergence/Convergence have no story scripts and -59-t1..t5 are one-line gameplay tutorial tips excluded |
| event::Lost in Thoughts | playlist verified | playlist curated (4 edges) | 5 nodes /4 edges; names match playlist/Elmo/IOP; video order is names only, not a chain: the three -61-3 endings (Endgame Puzzle, Cognitive Dimension, Perfect Promotion) branch terminally from Double Insurance. IOP final Do Not Feed map unlocks them by quitting after 12/18/21 collected items; raw ending missions use separate drops 1144501/1144502/1144503. Raw -61-ext-* files are one-line Blending tutorial/pickup notices and are absent from the EN/CN narrative mirrors |
| event::Permitted! Reloading... | 10 explicit story nodes | evidence curated (9 edges) |  |
| event::Silent Sandtable | interpreter/catalog fallback (not source-audited) | single node |  |
| event::Steel Rain Salute - Prelude | interpreter/catalog fallback (not source-audited) | single node |  |
| event::Gray Zone Exploration | 2 explicit story nodes | evidence curated (1 edges) | 2 nodes /1 edge; permanent feature mode with two local daily-event scripts in strict step order: Kalina briefing on 6th Detachment discovery -> M240L warning about memory-distorting area. Elmo lists only raw step IDs; descriptive content titles retained. Not a seasonal campaign |
| event::Returning Commander | 3 explicit story nodes | evidence curated (2 edges) | 3 nodes /2 edges; Elmo side book lists five consecutive chapters 1..5; short chapters 3 and5 collapse with preceding chapter per rule, giving 1 Rendezvous Point A ->2+3 Safe House3 ->4+5 Agent's Ambush. Content titles descriptive (Elmo labels only1..5); single linear AR Team operation |
| event::Theater | interpreter/catalog fallback (not source-audited) | single node |  |
| event::Protocol Assimilation | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| event::Battle Voice Extras | interpreter/catalog fallback (not source-audited) | single node |  |
| colab::Operation Rabbit Hunt | 4 explicit story nodes | playlist curated (3 edges) | 4 nodes /3 edges; raw campaign -8 sub1 St. Elmo ->sub2 T-Doll Annihilation ->sub3 Hunting Game ->sub4 Operation Rabbit Hunt; interpreter Part I-IV confirms each node's full start/mid/end file order. Raw titles St. Elmo and T-Doll Annihilation retained over IOP variant translations Saint Elmo/Automaton Annihilation. Final node displays as Finale via chapter-free label rule; catalog title remains official |
| colab::Only Master | 8 explicit story nodes | playlist curated (7 edges) | 8 nodes /7 edges; chapter titles use cutscene interpreter English names verbatim at user request (The Honkai Descends, Curiousity Killed The Cat, Kiana Sorties, Entry Forbidden, Inauspicious Lightning, Swelling Desire, Resentment, If Only, One Day...); Elmo book titled Solitaire confirms order/tree only. -14 Stage1-1..1-4 -> -15 Stage2-1..2-4 one continuous linear Honkai Gakuen2 collab. Interpreter stage parts match every bundle including -14-1 point warning between start and second part. Afterword not local/narrative mirror not invented |
| colab::Glory Day | playlist verified + 11 explicit story nodes | playlist curated (5 edges) | 11 nodes /5 edges; six main stages Stalker -> HeartBeat -> Waiting For You! -> Sunset Rider -> Fate -> End of the Moonlight (raw missions -19/-20 confirm names). Five optional Fail rhythm minigames are standalone side-story roots (like Bloom optional lanes) associated with stages1-2..2-3: K2 - Ask to Wind (HeartBeat), M950A - Fallen Angel (Waiting), TMP - Virgin Force (Sunset), AEK-999 - Syriana (Fate), Thunder - Oblivion (End). Separate roots keep canonical route exactly main six and allow all optional scenes to be read; each packages gate notice + tutorial + egg epilogue, removed from main nodes. Raw video list accidentally repeats TMP last; IOP songs/story identify Thunder Oblivion. Byte-identical -19-3-2first duplicate retained on disk but not reread; non-script playlist entries Avec Nous!/Dream On You/Music Story not fabricated as nodes |
| colab::Valhalla | playlist verified + 16 explicit story nodes | playlist curated (15 edges) |  |
| colab::Dream Theater | playlist verified (5 renames) | playlist curated (13 edges) |  |
| colab::Bounty Feast | playlist verified (20 renames) | playlist curated (19 edges) |  |
| colab::My Devil's Frontline | playlist verified (1 renames) + 24 explicit story nodes | playlist curated (26 edges) |  |
| colab::The Glistening Bloom | playlist verified + 102 explicit story nodes | playlist curated (138 edges) |  |
| colab::Through the Looking-Glass | playlist verified (1 renames) | playlist curated (18 edges) | 19 nodes /18 edges one linear Ghost in the Shell run; live Elmo lists the exact19 narrative chapter titles/order then3 non-story -64-ext notices absent narrative mirror; interpreter I-X confirms multi-file parts; raw campaign -64 interleaves gameplay-only battle missions Breakthrough/Exception/Wish/Judgement and Impediment/Stolen Dreams/Ceaseless Mockery with no local scripts, not fabricated as story nodes |
| colab::Lorenz Butterfly | playlist verified (9 renames) | playlist curated (20 edges) |  |
| upgrading::Colt Revolver | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M1911 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Nagant Revolver | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Tokarev | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Stechkin | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Makarov | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::PPK | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::C96 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 92 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::PPSh-41 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MP5 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Sten MkII | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Beretta Model 38 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Micro Uzi | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M14 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Mosin-Nagant | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::SV-98 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Kar98k | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 56 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Lee-Enfield | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::FN-49 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::NTW-20 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M4A1 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M4 SOPMOD II | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::ST AR-15 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::AS Val | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::StG44 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::G3 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::G36 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::HK416 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 56-1 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Galil | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M1918 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M1919A4 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::LWMMG | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MG3 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Bren | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MP-446 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::IDW | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 64 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Hanyang Type 88 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M950A | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::UMP9 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::UMP45 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::G36C | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Welrod MkII | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Suomi | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::G11 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Super SASS | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MG4 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 79 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::EVO 3 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::PP-19 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::RO635 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M1897 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::M500 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::RMB-93 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 97 Shotgun | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::SPAS-12 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Ribeyrolles | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::F1 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Zas M21 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 80 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::XM3 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Gepard M1 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::AN-94 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::AK-12 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::K5 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::XM8 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MP-443 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::GSh-18 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Type 100 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::OBR | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Px4 Storm | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::KSVK | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Falcon | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::EM-2 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::MP41 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::DP-12 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::CR-21 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::AK-15 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| upgrading::Rex Zero 1 | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (3 edges) |  |
| bonding::Becoming a Star | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (10 edges) |  |
| bonding::Weekend Poker Night | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (9 edges) |  |
| bonding::Operation Starchaser | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (9 edges) |  |
| bonding::Her Smile | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (9 edges) |  |
| anniversary::Dolls | interpreter/catalog fallback (not source-audited) | catalog flow fallback (382 edges) |  |
| anniversary::Sangvis Ferri | interpreter/catalog fallback (not source-audited) | catalog flow fallback (23 edges) |  |
| anniversary::Humans | interpreter/catalog fallback (not source-audited) | catalog flow fallback (9 edges) |  |
| anniversary5::Dolls | interpreter/catalog fallback (not source-audited) | catalog flow fallback (360 edges) |  |
| anniversary5::Sangvis Ferri | interpreter/catalog fallback (not source-audited) | catalog flow fallback (18 edges) |  |
| anniversary5::Humans | interpreter/catalog fallback (not source-audited) | catalog flow fallback (9 edges) |  |
| anniversary4::Dolls | interpreter/catalog fallback (not source-audited) | catalog flow fallback (336 edges) |  |
| anniversary4::Humans | interpreter/catalog fallback (not source-audited) | catalog flow fallback (9 edges) |  |
| anniversary3::Dolls | interpreter/catalog fallback (not source-audited) | catalog flow fallback (332 edges) |  |
| anniversary3::Humans | interpreter/catalog fallback (not source-audited) | catalog flow fallback (9 edges) |  |
| help::Dolls | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (367 edges) |  |
| help::Sangvis Ferri | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (17 edges) |  |
| help::Humans | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (11 edges) |  |
| skin::Colt Revolver | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::M1911 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Stechkin | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Makarov | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::P38 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Thompson | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Vector | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::MP5 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::Skorpion | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::MP7 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::m45 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Springfield | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::M14 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M21 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Mosin-Nagant | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::SVD | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::SV-98 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Kar98k | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::WA2000 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::NTW-20 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::M16A1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M4A1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M4 SOPMOD II | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::ST AR-15 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::AK-74U | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::G41 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::G36 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (3 edges) |  |
| skin::HK416 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 56-1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::FAMAS | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::FNC | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M1918 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M1919A4 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::LWMMG | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::MG34 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::MG3 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Bren | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::IDW | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 64 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Grizzly MkV | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::M950A | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::SPP-1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Mk23 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::UMP9 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::UMP45 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::G36C | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::FAL | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::MG5 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::Serdyukov | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Welrod MkII | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Suomi | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::Z-62 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::PSG-1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::OTs-14 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::G11 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 79 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M99 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::EVO 3 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::SR-3MP | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Five-seveN | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::RO635 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::G28 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::IWS 2000 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::AEK-999 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M590 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::RMB-93 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Saiga-12 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 97 Shotgun | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::SPAS-12 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::AA-12 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::FP-6 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M1014 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::CZ75 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::PKP | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::Type 81 Carbine | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::ART556 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::TMP | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::F1 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::DSR-50 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::PzB 39 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::T91 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Contender | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::T-5000 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Ameli | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::S.A.T.8 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::JS05 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::K2 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Zas M21 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::Gepard M1 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| skin::Thunder | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Honey Badger | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::AN-94 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::AK-12 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::HK21 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::CZ52 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::K5 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::C-MS | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::MDR | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::TAC-50 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Model L | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 100 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::M870 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Px4 Storm | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::JS 9 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 88 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::P90 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::KSVK | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::Lewis | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::M200 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::PA-15 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::QBU-88 | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| skin::EM-2 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::MG36 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::R93 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Type 4 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::CAWS | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::DP-12 | interpreter/catalog fallback (not source-audited) | single node |  |
| skin::Zas M76 | interpreter/catalog fallback (not source-audited) | single node |  |
