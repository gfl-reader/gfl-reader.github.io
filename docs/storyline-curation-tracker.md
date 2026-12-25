# Storyline curation tracker

Generated from the live curation tables by `.scratch/build-curation-tracker.ts`. Do not mark a chapter done here unless its node names and branch tree have actually been reconciled against the cited source (Elmo Library chapter/book index, IOP Wiki story/map tables, official video playlist, and the local cutscene-interpreter database).

## Summary

- Catalog chapters: 296 (296 with a stage map; 0 without a stage map).
- Node naming: 68 playlist/curated chapters; 228 interpreter/catalog fallback chapters not individually source-audited.
- Branch trees: 22 playlist-curated trees; 1 Dual Randomness special graph; 5 hand-authored graphs in edges.ts; 133 interpreter-lane fallback trees; 47 catalog-flow fallback trees; 88 single-node maps.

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
| main::EP. 1 Awakening | playlist verified | interpreter lanes fallback (10 edges) |  |
| main::EP. 1 Night Stage | playlist verified (1 renames) | interpreter lanes fallback (3 edges) |  |
| main::EP. 2 Echo | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 2 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 3 Silence | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 3 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 4 Message | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 4 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 0 Chapter 0 | playlist verified | hand-authored graph in edges.ts (8 edges) |  |
| main::EP. 5 Kindling | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 5 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 5.5 Operation Cube | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 6 Comet | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 6 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 7 Partner | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 7 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 7.5 Arctic Warfare | playlist verified | interpreter lanes fallback (12 edges) |  |
| main::EP. 7.75 Blindfold Theorem | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 8 Spark | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 8 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 8.5 Deep Dive | playlist verified | interpreter lanes fallback (12 edges) |  |
| main::EP. 8.5 Audio Files | interpreter/catalog fallback (not source-audited) | catalog flow fallback (17 edges) |  |
| main::EP. 9 Lost | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 9 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 10 Purgatory | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 10 Night Stage | playlist verified | interpreter lanes fallback (3 edges) |  |
| main::EP. 10.5 Singularity | playlist verified (17 renames) | playlist curated (46 edges) |  |
| main::EP. 10.75 Continuum Turbulence | interpreter/catalog fallback (not source-audited) | hand-authored graph in edges.ts (53 edges) | dead-end chapter: canonical route straight; split-offs above; Final Order splits above Vengeance under even-fan symmetry |
| main::EP. 11 The Hunt | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 11.5 Isomer | playlist verified (10 renames) | playlist curated (56 edges) | EX chapters linear between numbered stages; team-named POV selector at end of Souvenir for Part I; Parts II/III are selector hubs; lane end prompts other unread POVs; timeline follows active POV with PV and credits |
| main::EP. 11.75 Shattered Connexion | playlist verified | hand-authored graph in edges.ts (44 edges) |  |
| main::EP. 12 Gasp | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 12.5 Polarized Light | playlist verified (1 renames) | hand-authored graph in edges.ts (51 edges) |  |
| main::EP. 13 The Oblivione | playlist verified | interpreter lanes fallback (9 edges) |  |
| main::EP. 13.25 Dual Randomness | playlist verified | special POV-selector graph (code-side) | special POV-selector graph in dualRandomnessChart.ts (data tree is not the displayed graph); no Part V selector node; shared Credits gated by both Ending POVs, then Post-credits epilogue and ED |
| main::EP. 13.5 Mirror Stage | playlist verified (19 renames) + 95 story nodes split | playlist curated (94 edges) |  |
| main::EP. 13.75 Poincaré Recurrence | playlist verified (57 renames) | interpreter lanes fallback (65 edges) |  |
| main::EP. 13.8 Fixed Point | playlist verified + 37 story nodes split | playlist curated (36 edges) |  |
| main::EP. 13.9 Longitudinal Strain | playlist verified (2 renames) | playlist curated (82 edges) | named character POVs (Lyudmila/Maggie/Erma; Villanelle/Wealthy Woman/Nikolai/Catherine/Rugosa/Pavel); Bar Counter, Toilet, Hanging Screen play their full scripts and show the POV selector only after story completion; branches straight |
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
| event::Freaky Pandemic | playlist verified | interpreter lanes fallback (3 edges) |  |
| event::A Snowy Night Capriccio | playlist verified | interpreter lanes fallback (3 edges) |  |
| event::The Photo Studio Mystery | playlist verified | interpreter lanes fallback (8 edges) |  |
| event::Far Side of the Sea | playlist verified | interpreter lanes fallback (3 edges) |  |
| event::Butterfly in a Cocoon | playlist verified | interpreter lanes fallback (7 edges) |  |
| event::The Waves Wrangler | playlist verified | interpreter lanes fallback (3 edges) |  |
| event::One Coin Short | playlist verified | interpreter lanes fallback (9 edges) |  |
| event::Love Bakery | 25 story nodes split | playlist curated (24 edges) | 25 nodes; White Celebration opens doll-named POV selector; ten doll lanes are Giving Chocolates node (named for doll) → side story; Persica secret final lane; timeline follows active lane; no map lane-label overlay |
| event::Lycan Sanctuary | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (12 edges) |  |
| event::Maze Guess | interpreter/catalog fallback (not source-audited) | interpreter lanes fallback (22 edges) |  |
| event::Lost in Thoughts | playlist verified | interpreter lanes fallback (4 edges) |  |
| event::Permitted! Reloading... | 10 story nodes split | playlist curated (9 edges) |  |
| event::Silent Sandtable | interpreter/catalog fallback (not source-audited) | single node |  |
| event::Gray Zone Exploration | interpreter/catalog fallback (not source-audited) | catalog flow fallback (1 edges) |  |
| event::Returning Commander | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| event::Theater | interpreter/catalog fallback (not source-audited) | single node |  |
| event::Protocol Assimilation | interpreter/catalog fallback (not source-audited) | catalog flow fallback (2 edges) |  |
| event::Battle Voice Extras | interpreter/catalog fallback (not source-audited) | single node |  |
| colab::Operation Rabbit Hunt | 4 story nodes split | interpreter lanes fallback (3 edges) |  |
| colab::Only Master | 8 story nodes split | interpreter lanes fallback (7 edges) |  |
| colab::Glory Day | playlist verified | interpreter lanes fallback (10 edges) |  |
| colab::Valhalla | playlist verified + 16 story nodes split | playlist curated (15 edges) |  |
| colab::Dream Theater | playlist verified (5 renames) | playlist curated (13 edges) |  |
| colab::Bounty Feast | playlist verified (20 renames) | playlist curated (19 edges) |  |
| colab::My Devil's Frontline | playlist verified (1 renames) + 24 story nodes split | playlist curated (26 edges) |  |
| colab::The Glistening Bloom | playlist verified + 102 story nodes split | playlist curated (138 edges) |  |
| colab::Through the Looking-Glass | playlist verified (1 renames) | interpreter lanes fallback (18 edges) |  |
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
