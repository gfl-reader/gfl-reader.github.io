/**
 * Builds the generated Storyline Connections data for chapters that do not
 * have a hand-authored map, and fills in readable titles for raw script names.
 *
 * Usage:
 *   pnpm build-storyline-maps
 *
 * The cutscene interpreter snapshot is only needed when regenerating. The
 * generated JSON is checked in, so normal installs/builds do not need it.
 * Override its location with GF_INTERPRETER_DIR if necessary.
 */
import fs from 'node:fs';
import path from 'node:path';
import { organizeStorylineTrees } from './storyline-tree-structure';
import {
  PLAYLIST_CHAPTER_IDS,
  PLAYLIST_NODE_RENAMES,
  PLAYLIST_STORY_OVERRIDES,
  PLAYLIST_TREES,
} from './storyline-playlist-curation';

interface Story {
  name: string;
  description?: string;
  files: (string | string[])[];
}

interface Chapter {
  name: string;
  description?: string;
  stories: Story[];
}

type ChapterType = (
  'main' | 'event' | 'colab' | 'bonding' | 'upgrading'
  | 'anniversary' | 'anniversary5' | 'anniversary4' | 'anniversary3' | 'skin'
  | 'help'
);

type Chapters = Record<ChapterType, Chapter[]>;

interface InterpEpisode {
  name: string;
  parts: string[];
  part_names?: (string | null)[];
}

interface InterpGroup {
  name: string;
  episodes: InterpEpisode[];
}

interface InterpDb {
  story: Record<string, InterpGroup[]>;
}

interface Occurrence {
  groupKey: string;
  episodeIndex: number;
  partIndex: number;
}

interface GeneratedEdge {
  source: string;
  target: string;
}

interface GeneratedMap {
  type: ChapterType;
  name: string;
  source: 'interpreter' | 'catalog';
  sourceGroup?: string;
  groups: string[][];
  edges: GeneratedEdge[];
  /** Multiple authored trees are subtrees of one reader-facing chapter. */
  nested?: boolean;
  /** Empty selector/convergence nodes between routes; no script file exists. */
  virtualNodes?: { key: string; label: string }[];
}

interface TypeStats {
  total: number;
  hand: number;
  generated: number;
  interpreter: number;
  catalog: number;
}

const root = process.cwd();
const interpreterDir = process.env.GF_INTERPRETER_DIR
  ?? path.join(root, '.scratch/gfl-interpreter/gfl-cutscene-interpreter-master');
const chapterPath = path.join(root, 'src/assets/chapters.json');
const publicChapterPath = path.join(root, 'public/stories/chapters.json');
const databasePath = path.join(interpreterDir, 'chapterDatabase.json');
const outputPath = path.join(root, 'src/data/storyline-maps.json');

const chapterTypes: ChapterType[] = [
  'main', 'event', 'colab', 'bonding', 'upgrading',
  'anniversary', 'anniversary5', 'anniversary4', 'anniversary3', 'help', 'skin',
];

// Keep the existing hand-authored maps in edges.ts. The generator only fills
// the gaps; these ids are checked against it at runtime by the unit tests.
const HAND_AUTHORED = new Set([
  'main::Prologue',
  'main::EP. 0 Seed',
  'main::EP. 10.75 Continuum Turbulence',
  'main::EP. 11.75 Shattered Connexion',
  'main::EP. 12.5 Polarized Light',
]);

// Playlist-described chapters keep every real script node (including short
// interludes restored from previously over-eager upstream bundling).
const PLAYLIST_PROTECTED = new Set(PLAYLIST_CHAPTER_IDS);

// Operation Cube was renumbered from -6-* to -1-* in the mirrored script
// bundle. Its interpreter group also contains the later -7-* Blindfold files.
const RENAMED_CHAPTERS: Record<string, {
  groupName: string;
  fromPrefix: string;
  toPrefix: string;
}> = {
  'main::EP. 5.5 Operation Cube': {
    groupName: 'CH. 5.5: Operation Cube+',
    fromPrefix: '-1-',
    toPrefix: '-6-',
  },
};

// Audited gameplay-only stages: rules, ranking/score explanations, combat
// tutorials without a story scene, resource notifications and stage-clear
// reward messages. Anything with character dialogue or narrative flavour is
// kept (see docs/storyline-map-audit.md for the full audit record).
const REMOVED_STORIES = new Set([
  // EP. 11.75 Shattered Connexion (combat warnings/tutorials without story)
  '-33-51-4-point13117.txt', '-33-52-4-point13142.txt', '-33-62-4-point13467.txt',
  '-33-x1-4-point.txt', '-33-x2-4-point.txt', '-33-x3-4-point.txt',
  'battleavg/-33-44-1first.txt',
  // EP. 12.5 Polarized Light (scoring/ranking tips and HOC warnings)
  '-36-3-12-point90429.txt', '-36-3-14-point90521.txt', '-36-3-16-point90564.txt',
  '-36-3-38-point90883.txt', '-36-3-30-point90663.txt', '-36-ext-point70301.txt',
  '-36-ext-point90935.txt',
  // EP. 13.25 Dual Randomness: ranking-map junk, Snake Eater EX puzzle rules
  // and the Ange/Morridow jumping tutorial are gameplay-only.
  '-41-3-4-ex99point92405.txt',
  '-41-4-4-ex99point92686.txt',
  'battleavg/-41-specoalbattletips.txt',
  // EP. 13.5 Mirror Stage
  '-44-ext-01.txt', '-44-ext-02.txt', // ranking-map scoring rules
  '-44-ext-03.txt', '-44-ext-04.txt', // Operation Mistbuster zone instructions
  '-44-l-c-1-3h.txt', '-44-l-c-4-4_w.txt', // map hint / failure message
  '-44-l-c-1-4.txt', // map marker secret popup, no story
  '-44-l-c-d24-3-1.txt', '-44-l-c-d24-3-2.txt', '-44-l-c-di4-3.txt', // decryption progress popups
  '-44-t1-2-ex.txt', '-44-t2-1-ex.txt', '-44-t4-1-ex.txt', '-44-t4-2-ex.txt',
  '-44-t4-3-ex.txt', '-44-t4-4-ex.txt', '-44-t4-5-ex.txt', '-44-t2-3-ex .txt',
  // EP. 13.75 Poincaré Recurrence
  '-48-ext-01.txt', '-48-ext-4-1.txt', '-48-ext-4-3.txt', '-48-ext-4-4.txt',
  '-48-ext-5-2-2.txt', '-48-ext-5-2-3.txt', '-48-ext-5-2-4.txt', '-48-ext-5-2.txt',
  '-48-ext-5-3-2.txt', '-48-ext-5-3.txt', '-48-ext-5-4.txt', '-48-ext-6-1-2.txt',
  '-48-ext-6-1.txt', '-48-ext-6-2.txt', '-48-ext-6-3-2.txt', '-48-ext-6-3.txt',
  '-48-ext-6-4-2.txt', '-48-ext-6-4.txt', '-48-fixguide.txt',
  // EP. 13.8 Fixed Point
  '-51-ext-1-2.txt', '-51-ext-2-1.txt', '-51-ext-2-2-2.txt', '-51-ext-2-2.txt',
  '-51-ext-2-3.txt', '-51-ext-3-1.txt', '-51-ext-3-2.txt', '-51-ext-3-3.txt',
  '-51-ext-3-3-2.txt', '-51-ext-3-4.txt', '-51-rabbit-tip1.txt',
  'battleavg/-51-4-1-spetip.txt',
  '-51-4-1-env.txt', '-51-4-1-success.txt', '-51-4-3-env.txt', '-51-4-3-epup.txt',
  '-51-4-5-env1.txt', '-51-4-5-env2.txt', '-51-4-5-env3.txt', '-51-4-5-env4.txt',
  '-51-4-5-env5.txt', '-51-4-5-env6.txt', '-51-4-5-env7.txt',
  '-51-4-5-2env1.txt', '-51-4-5-2env2.txt', '-51-4-5-2env3.txt', '-51-4-5-2env4.txt',
  '-51-4-5-2env5.txt', '-51-4-5-2env6.txt', '-51-4-5-2env7.txt', '-51-4-5-2env8.txt',
  '-51-4-5-2env9.txt', '-51-5-1.txt', '-51-5-2.txt',
  // EP. 13.9 Longitudinal Strain
  '-54-0-1.txt', '-54-0-2.txt', '-54-ext-a3-3.txt', '-54-ext-a4.txt',
  '-54-ext-b1.txt', '-54-ext-c5.txt', '-54-alltip_ar18_2.txt',
  '-54-ext-b3-1.txt', '-54-ext-b3-2.txt', '-54-ext-b3-3.txt', '-54-ext-b3-4.txt',
  // EP. 14 Slow Shock
  '-58-ex-final.txt', '-58-ux-final.txt', '-58-bmp-guide.txt',
  '-58-ext-09-1.txt', '-58-ext-09-2.txt', '-58-ext-09-3.txt', '-58-ext-11-1.txt',
  '-58-ext-34-1.txt', '-58-ext-38-1.txt', '-58-ext-38-2.txt', '-58-ext-40-1.txt',
  '-58-ext-42-1.txt', '-58-ext-47-1.txt', '-58-ext-48-1.txt', '-58-f7-ext1.txt',
  // EP. 13.95 Eclipses & Saros
  '-56-l3t-1.txt', '-56-l3t-2.txt', '-56-l4s-1.txt', '-56-l4s-2.txt',
  '-56-l4s-3.txt', '-56-l4t-1.txt',
  // EP. 15.1 / 15.3 / 15.4 / 15.5 / 15.6 / 15.7 / 15.8 / 15.9
  '-68-ext-1.txt', '-70-ext-2-1.txt', '-70-ext-4-1.txt', '-70-ext-5-1.txt',
  '-71-15-ext.txt', '-71-22-ext-1.txt', '-71-22-ext-2.txt', '-71-22-ext-3.txt',
  '-72-ext-1-1.txt', '-74-ext-01.txt', '-74-ext-2-1.txt', '-74-ext-2-2.txt',
  '-74-ext-2-3.txt', '-74-ext-2-4.txt', '-75-ext-01.txt', '-75-ext-03.txt',
  '-76-ext-01.txt', '-76-ext-03.txt', '-76-ext-05.txt', '-77-ext-01.txt',
  // Event: Uncategorized gameplay/tutorial/status files
  'battleavg/-scar-tips.txt', 'battleavg/-slg-specialbattletips.txt',
  'battleavg/-slg-specialbattletips1-2.txt', 'battleavg/-slg-specialbattletips1.txt',
  'battleavg/-slg-specialbattletips2.txt', 'battleavg/-slg-specialbattletips3.txt',
  'battleavg/-y-px4boss.txt', 'battleavg/-yurine-boss.txt',
  'battleavg/vehicle_tank_tip1.txt', 'battleavg/vehicle_tank_tip2.txt',
  'battleavg/vehicle_warjack_tip1.txt',
  'daily_bonus_tips1.txt', 'daily_bonus_tips2.txt', 'daily_bonus_tips3.txt',
  'dailybonusguide-01.txt', 'dailybonusguide-02.txt', 'depguide-01.txt',
  'zlsr_leveltip1.txt', 'zlsr_leveltip2.txt', 'zlsr_leveltip3.txt',
  // Event: Lost in Thoughts blending tutorial/messages
  '-61-ext-1.txt', '-61-ext-11444.txt', '-61-ext-2.txt', '-61-ext-a1.txt',
  '-61-ext-a2.txt', '-61-ext-a2h.txt', '-61-ext-a3.txt', '-61-ext-b1.txt',
  '-61-ext-b1h.txt', '-61-ext-b2.txt', '-61-ext-b3.txt', '-61-ext-c1.txt',
  '-61-ext-guide.txt',
  // Colab: minigame instructions without a story scene
  'battleavg/-43-specialbattletips.txt', '-43-t0-ex.txt', '-43-t2-ex.txt',
  '-46-mn-t1.txt', '-46-mn-t2.txt', '-46-mn-t3.txt',
  'battleavg/-46-mn-t1.txt', 'battleavg/-46-mn-t2.txt', 'battleavg/-46-mn-t3.txt',
  '-73-ext-1.txt', '-73-guide-special1.txt', '-73-guide-special2.txt',
  '-73-guide-special3.txt', '-73-guide-special4.txt',
]);
// Kept intentionally even though the filename looks like a tip/tutorial:
// -41-specoalbattletips has a J/Angelia/Morridow scene; -36-5-ex plus
// battleavg/-36-specialbattletips has M4A1's speech; -31/-32 specialbattletips
// have character dialogue; -51-4-2-tip/-51-4-5-tip1 are story scenes.

// Pure gameplay hint/status files bundled inside otherwise narrative stories.
// They are pruned from the story's files array, leaving the story intact.
const REMOVED_FILES = new Set([
  '9-2-4n-point12571.txt',
  '12-1-4-point90005.txt', '12-1-4-point90009.txt', '12-2-4-point90087.txt',
  '12-1-1e-point90271.txt', '12-1-1e-point90278.txt',
  '13-ext13-1-point91126.txt', '13-ext13-3e-point91432.txt',
  '13-ext13-3-point91264.txt', '13-ext13-5-point91320.txt',
  '13-ext13-6-point91347.txt', '13-ext13-1e-point91358.txt',
  '-41-3-4-ex99point92495.txt',
  '-44-l-c-1-1.txt',
  '-32-ext-2-1-point94524.txt', '-32-ext-4-1.txt', '-32-ext-6-1.txt',
  'battleavg/-52-dxg.txt',
  // Whole-file 1:1 dialogue duplicates of earlier files in the same node
  // (retained on disk as source material; see RETAINED_UNREFERENCED_FILES).
  '-2-1-4-point2207.txt',
  '-7-1-3round1.txt', '-7-2-3round1.txt',
  '-7-3-3round1.txt', '-7-4-3round1.txt',
  'battleavg/-56-15-begin.txt', 'battleavg/-56-15-finish.txt',
]);

// Original source files deliberately excluded from every story node. Maze Guess
// keeps its five one-line gameplay tutorial cards on disk as mirrored source
// material even though its ten curated mission nodes do not bundle them.
const RETAINED_UNREFERENCED_FILES = new Set([
  '-59-t1.txt', '-59-t2.txt', '-59-t3.txt', '-59-t4.txt', '-59-t5.txt',
  // Glory Day mirror duplicate of -19-3-2.txt (byte-identical); retained as
  // source material but not read twice inside Waiting For You!
  '-19-3-2first.txt',
  // EP. 11 Great Escape alternate copy of point9292 (CN byte-identical to
  // 11-4-4e-point9292.txt, EN slightly reworded); retained as source
  // material but not reread inside Great Escape or promoted to a new node.
  '11-10-4-point9292.txt',
  // Duplicate scripts pruned from their story nodes wholesale; kept on
  // disk as mirrored source material (dialogue preserved in the retained
  // node files).
  '-2-1-4-point2207.txt',
  '-7-1-3round1.txt', '-7-2-3round1.txt',
  '-7-3-3round1.txt', '-7-4-3round1.txt',
  'battleavg/-56-15-begin.txt', 'battleavg/-56-15-finish.txt',
]);

// Curated display titles for chapters/extras whose raw names are not usable.
// Source priority: (1) official English archive titles from Elmo Library
// (book table of contents / chapter pages), including its normalized
// punctuation and capitalization; (2) the English interpreter's own meaningful
// names; (3) ONLY when both catalogs give nothing but a raw ID, a descriptive
// English title derived from the actual scene. Keep this table keyed by the
// story's primary file.
const MIRROR_TITLES: Record<string, string> = {
  // EP. 15.8 Virtual Pair: official Elmo Library English chapter titles.
  '-76-a-2.txt': 'Ashen Heaven',
  '-76-a-4.txt': 'Birth of the Devil',
  '-76-a-6.txt': 'Truth',
  '-76-a-8.txt': "Goddess' Reply",
  '-76-a-10.txt': 'Accolade',
  '-76-a-12.txt': 'Bloodstained Venus',
  '-76-a-14.txt': 'King vs King',
  '-76-a-16.txt': "Reichenbach's Symphony Ⅰ",
  '-76-a-18.txt': "Reichenbach's Symphony Ⅱ",
  '-76-a-20.txt': 'Player',
  '-77-a-2.txt': 'All the Lights in the Sky Are Stars',
  '-77-a-4.txt': 'New World',
  '-77-a-6.txt': 'Past the Infinite Darkness',
  '-77-a-8.txt': 'Achievement Point',
  '-77-a-10.txt': 'The Real Folk Blues, Part I',
  '-77-a-12.txt': 'The Real Folk Blues, Part II',
  '-77-a-14.txt': 'The Vision of Youth',
  '-77-a-16.txt': 'Coming of the Promised Day',
  '-77-a-18.txt': 'My Very Best Friend',
  '-77-a-20.txt': 'The Challengers',
  '-77-a-22.txt': 'Eclipse',
  '-77-a-24.txt': 'Hellfire',
  '-77-a-26.txt': 'Awakening',
  '-77-a-28.txt': 'Initialize',
  '-77-a-30.txt': 'Farewell to Tenderness',
  '-77-a-32.txt': 'From the New World',
  '-77-a-34.txt': 'Seeing a Dream Through to the End',
  '-77-a-44.txt': "Journey's End",
  '-77-a-46.txt': 'Perfect World',
  '-77-a-48.txt': 'Re;',
  // EP. 15.9: stage quotes that official catalogs list after Re;.
  '-78-8-0.txt': 'Stage 8-0',
  '-78-8-1.txt': 'Stage 8-1',
  '-78-8-2.txt': 'Stage 8-2',
  '-78-8-3.txt': 'Stage 8-3',
  // Silent Sandtable (the EP. 15.9 ranking-map story).
  '-77-1-1.txt': 'Silent Sandtable',
  // AN-94/Grig epilogue. Neither the CN catalog nor Elmo Library gives this
  // scene a title, so this is descriptive (from its closing line).
  '-77-a-50.txt': 'A Question for Grig',
  // EP. 13.5 Mirror Stage: the 14 news broadcasts are separate playlist nodes
  // named with the video's broadcast timestamps (see
  // storyline-playlist-curation.ts); this EX epilogue keeps its title.
  '-44-a1-1-1.txt': 'An Arrow in Flight I',
  // EP. 13.75: binary/roman/symbol stage labels from CN/Elmo; the playlist
  // curation layer prefixes them with the video's act titles.
  '-48-5-1.txt': '1',
  '-48-5-3.txt': '11',
  '-48-5-5.txt': '101',
  '-48-5-6.txt': '110',
  '-48-5-7-point.txt': '111',
  '-48-5-8.txt': '1000',
  '-48-5-10.txt': '1010',
  '-48-2-1-gd-1.txt': 'No. 10876',
  '-48-2-1-gd-2.txt': 'Who Am I?',
  '-48-2-1-gd-3.txt': 'Named Morridow',
  '-48-2-1-gd-4.txt': "The Sister's Trap",
  '-48-2-1-gd-5.txt': 'The Only Morridow',
  '-48-d1-3-1-gd-1.txt': 'The Black Tile Legend',
  '-48-d1-3-1-gd-2.txt': 'The Black Tile Legend',
  '-48-d2-3-1-gd-1.txt': "Bailey's Discovery",
  '-48-d2-3-1-gd-3.txt': 'Beneath the Tiles',
  '-48-d2-3-1-gd-4.txt': 'The Order Manifest',
  // EP. 13.8 Fixed Point: hidden narrative beats previously grouped under a
  // stage code or the chapter title.
  '-51-4-2-tip.txt': 'Not on the List',
  '-51-4-3-ss.txt': 'The Flying Nyto',
  '-51-4-4-ponit1.txt': 'Come Closer, M16',
  '-51-4-4-ponit3.txt': 'A Little Red',
  '-51-4-5-tip1.txt': 'Until Next Time',
  // EP. 13.9 Longitudinal Strain: hidden C-route beats and the orphaned
  // point file, plus the stray quote on the Étude title.
  '-54-a-13point1.txt': 'Fire Mission',
  '-54-b-6point1.txt': "Maggie's Jammer",
  '-54-b-6point2.txt': 'The Unlocked Panel',
  '-54-b-6point3.txt': 'The Perfect Alibi',
  '-54-c-15point2.txt': 'The Antique Wristwatch',
  '-54-t-1.txt': 'Étude No. 2',
  // EP. 15.7: Elmo Library's official English title ends in a dash; use it
  // verbatim rather than the shorter CN-literal "White Zone".
  '-75-a-14.txt': 'White Zone -',
  // Event: Lycan Sanctuary endings: official Elmo Library English titles.
  '-52-e-1.txt': 'Song of Medicines and Poisons',
  '-52-e-2.txt': 'Waiting Through the Night',
  '-52-e-3.txt': 'Sweet Soiree',
  '-52-e-4.txt': 'Nib of Innocence',
  '-52-e-5.txt': 'Dreamcatcher',
  // Event: Lost in Thoughts.
  '-61-2-1.txt': 'Double Insurance',
  '-61-3-1.txt': 'Endgame Puzzle',
  '-61-3-2.txt': 'Cognitive Dimension',
  '-61-3-3.txt': 'Perfect Promotion',
  // Event: The Photo Studio Mystery. The upstream English catalog had every
  // Episode I-VII title shifted onto the following file, contradicting both
  // the interpreter episode names and Elmo Library. These are Elmo's official
  // English titles restored to the matching files.
  '-37-1-1.txt': 'Rumors of the Haunted Mansion',
  '-37-2-1.txt': 'The Empty House',
  '-37-3-1first.txt': 'The Griffin Builder',
  '-37-4-1.txt': 'The Missing MDR',
  '-37-5-1first.txt': 'The Crooked Man',
  '-37-6-1.txt': 'The Seven Tangerine Pips',
  '-37-7-1first.txt': 'The Second Neural Cloud',
  '-37-8-1.txt': 'Lee Enfield\'s Last Bow I',
  '-37-9-1.txt': 'Lee Enfield\'s Last Bow II',
  // Event: The Waves Wrangler. Elmo and the interpreter both title -47-1-1
  // "Tidal Bore"; the upstream catalog's "Tidal Surge" was not official.
  '-47-1-1.txt': 'Tidal Bore',
  // Neural Upgrade memoirs: Elmo Library's official English chapter labels.
  // memoir/13_* and memoir/66_* were also mirrored as byte-identical root
  // copies 13_* and 66_* in the old Uncategorized bucket; those duplicates are
  // removed and only the canonical memoir files remain.
  'memoir/13_1.txt': 'Type 92 · 1',
  'memoir/13_2.txt': 'Type 92 · 2',
  'memoir/13_3.txt': 'Type 92 · 3',
  'memoir/13_4.txt': 'Type 92 · 4',
  'memoir/66_1.txt': 'Type 56-1 A · 1',
  'memoir/66_2.txt': 'Type 56-1 A · 2',
  'memoir/66_3.txt': 'Type 56-1 A · 3',
  'memoir/66_4.txt': 'Type 56-1 A · 4',
  // Tokarev's memoir: Elmo Library's official English chapter labels. The CN
  // catalog's literal "阶段 1..4" is not used where an English title exists.
  'memoir/6_1.txt': 'TT33 · 1',
  'memoir/6_2.txt': 'TT33 · 2',
  'memoir/6_3.txt': 'TT33 · 3',
  'memoir/6_4.txt': 'TT33 · 4',
  // Gray Zone Exploration (permanent mode added in 2023). Elmo only lists raw
  // DailyEventStep names; these descriptive titles come from their content.
  'dailyeventstep2-02.txt': 'A Bountiful Discovery',
  'dailyeventstep3-01.txt': "M240L's Warning",
  // Returning Commander (Elmo side book): Elmo lists chapters only as 1..5.
  'returnplayer/1.txt': 'Rendezvous Point A',
  'returnplayer/2.txt': 'Safe House 3',
  'returnplayer/4.txt': "Agent's Ambush",
  // Theater (Elmo side book lists only the raw TheaterGuide label).
  'theater/theaterguide.txt': 'Theater Briefing',
  // Protocol Assimilation tutorials: not indexed by Elmo or the interpreter;
  // titles are descriptive of the in-script dialogue.
  'tutorials/step1-02.txt': 'The New Mission',
  'tutorials/step2-01.txt': 'The Capture Operation',
  'tutorials/step3-01.txt': 'Svarog Heavy Industries',
  'battleavg/-suke-rogue.txt': 'One-Sided Recollection',
  // Battle voice fragments preserved as one archival node. Cheerleader
  // Fairy's cheer is in-character flavour (the fairy was a Mirror Stage
  // ranking reward); the Lunasia cues are the EP. 15.9 final-battle voices.
  'battleavg/-suke-huanhu.txt': 'Battle Voice Extras',
  // Colab: My Devil's Frontline shaved-ice side scenes (interpreter calls
  // them "Idk" and "Idk 2"; titles below describe the actual scenes).
  '-46-2-ws-1.txt': 'The Last Shaved Ice',
  '-46-2-ws-2.txt': 'The Life-Size Dummy',
};

// Official/curated grouping fixes that are applied to the generated catalogs
// every time they are rebuilt. The catalogs are build inputs and outputs, so
// each edit here is idempotent.
const SANDTABLE_EVENT = 'Silent Sandtable';
const SANDTABLE_FILES = ['-77-1-1.txt', '-77-a-50.txt'];
const UNCATEGORIZED_EVENT = 'Uncategorized';

// Elmo Library / cutscene interpreter archive: Prologue has 12 individual
// chapters (not one 10-file "Section 1"), and EP 0 The Seed has nine playable
// tutorial stages (the two placeholder 0-0/0-1 entries have no script files).
const PROLOGUE_PARTS: [file: string, title: string][] = [
  ['startavg/start0.txt', 'Part 1'],
  ['startavg/start1.txt', 'Part 2'],
  ['startavg/start2.txt', 'Part 3'],
  ['startavg/start3.txt', 'Part 4'],
  ['startavg/start4.txt', 'Part 5'],
  ['startavg/start5.txt', 'Part 6'],
  ['startavg/start6.txt', 'Part 7'],
  ['startavg/start7.txt', 'Part 8'],
  ['startavg/start8.txt', 'Part 9'],
  ['startavg/start9.txt', 'Part 10'],
  ['startavg/start10.txt', 'Part 11'],
  ['startavg/start11.txt', 'Part 12'],
];
const CHAPTER_ZERO_PARTS: [file: string, title: string][] = [
  ['0-1-1.txt', 'Warm-Up Exercise I'],
  ['0-1-2.txt', 'Warm-Up Exercise II'],
  ['0-2-1.txt', 'Dark Information I'],
  ['0-2-3round2.txt', 'Dark Information II'],
  ['0-2-2.txt', 'Dark Information III'],
  ['0-3-1.txt', 'Defend the Base I'],
  ['0-3-2.txt', 'Defend the Base II'],
  ['0-4-1.txt', 'Final Challenge I'],
  ['0-4-2.txt', 'Final Challenge II'],
];

// Elmo Library lists every stage as its own chapter. The upstream catalog
// bundled consecutive stages into one story whenever their titles shared a
// prefix, so EP 1–8 and Arctic Warfare exposed only a handful of giant nodes.
// Titles below are per interpreter episode (Normal, Emergency, Midnight).
const EARLY_MAIN_STAGE_TITLES: Record<string, { groupName: string; titles: string[] }> = {
  'EP. 1 Awakening': {
    groupName: 'Chapter 1',
    titles: [
      'Drill', 'Transport the Injured', 'Investigate Anomalies', 'Missing Party',
      'Rescue Signal', 'Operation Uproot', 'Advanced Training I',
      'Advanced Training II', 'Advanced Training III', 'Advanced Training IV',
      'Petite Courrier I', 'Petite Courrier II', 'Petite Courrier III', 'Petite Courrier IV',
    ],
  },
  'EP. 2 Echo': {
    groupName: 'Chapter 2',
    titles: [
      'Record Trace', 'Emergency Reinforcement', 'Enemy Investigation',
      'Data Collection', 'Additional Commission', 'Termination',
      'Field Samples I', 'Field Samples II', 'Field Samples III', 'Field Samples IV',
      'Professional Help I', 'Professional Help II', 'Professional Help III',
      'Professional Help IV',
    ],
  },
  'EP. 3 Silence': {
    groupName: 'Chapter 3',
    titles: [
      'Clearing a Path', 'Intercepted Intelligence', 'Covert Reinforcement',
      'Defensive Operation', 'Swift Counterattack', 'No Hunting',
      'Data Retrieval I', 'Data Retrieval II', 'Data Retrieval III', 'Data Retrieval IV',
      'Anonymous Rescue I', 'Anonymous Rescue II', 'Anonymous Rescue III',
      'Anonymous Rescue IV',
    ],
  },
  'EP. 4 Message': {
    groupName: 'Chapter 4',
    titles: [
      'Assist the Mercenaries', 'Cut Off Reinforcement', 'Break Through Enemy Lines',
      'Search for Companions', 'Locate the Coordinates', 'Eradicate the Disturbance',
      'Reminiscing I', 'Reminiscing II', 'Reminiscing III', 'Reminiscing IV',
      'One-Week Teammates I', 'One-Week Teammates II', 'One-Week Teammates III',
      'One-Week Teammates IV',
    ],
  },
  'EP. 5 Kindling': {
    groupName: 'Chapter 5',
    titles: [
      'Drill Attendance', 'Raid Resistance', 'Counterstrike', 'Safeguard Retreat',
      'Internal Phenomenon', 'Order to Pursue', 'Solving the Mystery I',
      'Solving the Mystery II', 'Solving the Mystery III', 'Solving the Mystery IV',
      'Peculiar Vendor I', 'Peculiar Vendor II', 'Peculiar Vendor III', 'Peculiar Vendor IV',
    ],
  },
  'EP. 6 Comet': {
    groupName: 'Chapter 6',
    titles: [
      'Squad Negev', 'Double Rescue', 'Reunion', 'Prisoner', 'Resolve',
      'Late Farewell', 'Final Wish I', 'Final Wish II', 'Final Wish III', 'Final Wish IV',
      'People in the Flask I', 'People in the Flask II', 'People in the Flask III',
      'People in the Flask IV',
    ],
  },
  'EP. 7 Partner': {
    groupName: 'Chapter 7',
    titles: [
      'New Job', 'Sabotage', 'Daily Patrols', 'Ambush', 'Cat and Mouse', 'Reunion',
      'Retrieval I', 'Retrieval II', 'Retrieval III', 'Retrieval IV',
      'One-Sided Memory I', 'One-Sided Memory II', 'One-Sided Memory III',
      'One-Sided Memory IV',
    ],
  },
  'EP. 8 Spark': {
    groupName: 'Chapter 8',
    titles: [
      'Report Meeting', 'The Last Supper', 'Acceleration', 'Unwelcomed Guest',
      'Shadow in the Sky', 'Mission', 'Parader I', 'Parader II', 'Parader III',
      'Parader IV', 'Eagle and Jackdaw I', 'Eagle and Jackdaw II',
      'Eagle and Jackdaw III', 'Eagle and Jackdaw IV',
    ],
  },
  'EP. 7.5 Arctic Warfare': {
    groupName: 'CH. 7.5: Arctic Warfare',
    titles: [
      'The Wolves Gather I', 'The Wolves Gather II', 'The Wolves Gather III',
      'The Wolves Gather IV', 'Lighting Curfew I', 'Lighting Curfew II',
      'Lighting Curfew III', 'Lighting Curfew IV', 'Operation Homecoming I',
      'Operation Homecoming II', 'Operation Homecoming III',
      'Operation Homecoming IV', 'Down the Rabbit Hole',
    ],
  },
};

// Elmo's Arctic Warfare TOC puts the Stage 1-4 point interludes before the
// Stage 1-2 continuation. The old bundled story had them in a different order.
const ARCTIC_FILE_ORDER = [
  '-2-1-1.txt', '-2-1-4-point2007.txt',
  '-2-1-4-point2179.txt', '-2-1-2first.txt',
  '-2-2-1.txt', '-2-2-4-point2204.txt', '-2-2-2first.txt',
  '-2-3-1.txt', '-2-3-4-point2215.txt', '-2-3-4-point2058.txt', '-2-3-2first.txt',
  '-2-4-1.txt', '-2-4-2first.txt', '-2-4-2end.txt',
  '-3-1-1.txt', '-3-1-2first.txt',
  '-3-2-1.txt', '-3-2-2first.txt',
  '-3-3-1.txt', '-3-3-2first.txt',
  '-3-4-1.txt', '-3-4-4-point2499.txt', '-3-4-2first.txt', '-3-4-2end.txt',
  '-4-1-1.txt', '-4-1-2first.txt',
  '-4-2-1.txt', '-4-2-2first.txt',
  '-4-3-1.txt', '-4-3-2first.txt',
  '-4-4-1.txt', '-4-4-2first.txt', '-4-4-2end.txt',
  '-5-1-1.txt', '-5-1-3round10.txt',
];
const EXTRA_STAGE_STORIES: Record<string, string> = {
  'EP. 1 Awakening': 'Always-404',
};

// Night Battle ("Midnight") stages split out of their parent main-story
// chapters into their own reader-facing chapters, placed right after the
// chapter they belong to. Each night stage is still main story, just optional
// side content. Keyed by parent chapter number.
const NIGHT_STAGE_TITLES: Record<number, string> = {
  1: 'Petite Courier',
  2: 'Professional Help',
  3: 'Anonymous Rescue',
  4: 'One-Week Teammates',
  5: 'Peculiar Vendor',
  6: 'People in the Flask',
  7: 'One-Sided Memory',
  8: 'Eagle and the Jackdaw',
  9: 'The Way Back is Paved with Light',
  10: 'The Battlefield without Her',
};

// Night Battle script files use the N-N-Nn.txt naming (1-1-1n.txt ...), while
// Normal stages end in .txt and Emergency stages end in -e.txt.
const NIGHT_FILE = /^\d+-\d+-\d+n\.txt$/;

// Deep Dive's extracted in-game audio transcripts ("【Audio file #NNN】") are
// standalone archival clips kept as their own optional chapter right after
// Deep Dive, one story node per clip. They are short by design but are not
// scene fragments, so the short-scene collapse rule below must not merge them
// into each other.
const AUDIO_FILE_CHAPTER = 'EP. 8.5 Audio Files';
const AUDIO_FILE_NAME = /^-85-audio-(\d+)\.txt$/i;

function audioFileNumber(file: string): number | undefined {
  const match = AUDIO_FILE_NAME.exec(file);
  return match ? Number(match[1]) : undefined;
}

/**
 * Pull the Midnight (night battle) stories out of each early main-story
 * chapter (EP. 1 through EP. 10) and give them their own chapter,
 * inserted immediately after their parent chapter. Idempotent: once the
 * night stories live in their own chapter there is nothing left to move.
 */
function splitNightStages(chapters: Chapters): void {
  const mainList = chapters.main;
  if (!mainList) return;
  const chapterNumber = (name: string): number | undefined => {
    const match = /^EP\.\s*(\d+(?:\.\d+)?)\s/i.exec(name);
    return match ? Number(match[1]) : undefined;
  };
  const firstFile = (story: Story): string => (
    typeof story.files[0] === 'string' ? story.files[0] : story.files[0][0]
  );
  let i = 0;
  while (i < mainList.length) {
    const chapter = mainList[i];
    const number = chapterNumber(chapter.name);
    // Chapters already named "Night Stage" are the output of a previous
    // idempotent run and must not be split or duplicated again.
    if (!/Night Stage$/i.test(chapter.name)
      && number !== undefined && (number in NIGHT_STAGE_TITLES)) {
      const nightStories: Story[] = [];
      const kept: Story[] = [];
      chapter.stories.forEach((story) => {
        if (NIGHT_FILE.test(firstFile(story))) {
          nightStories.push(story);
        } else {
          kept.push(story);
        }
      });
      if (nightStories.length > 0) {
        chapter.stories = kept;
        const nightChapter: Chapter = {
          name: `EP. ${number} Night Stage`,
          description: '',
          stories: nightStories,
        };
        mainList.splice(i + 1, 0, nightChapter);
        i += 2;
      } else {
        i += 1;
      }
    } else {
      i += 1;
    }
  }
}

// Original (CN) release order from IOP Wiki's event periods. Seasonal/minor
// story campaigns are interleaved by their actual release dates rather than
// the EN archive listing: Waves Wrangler (2021-07-01) precedes One Coin Short
// (2021-12-16), and Maze Guess (2023-01-17) precedes Lost in Thoughts
// (2023-07-20) and Permitted! Reloading... (2023-09-28). Silent Sandtable
// belongs to the final chapter (2025-10). Permanent feature/side-story books
// and the editorial Battle Voice archive follow the dated campaigns.
const EVENT_RELEASE_ORDER = [
  'Freaky Pandemic',
  'A Snowy Night Capriccio',
  'The Photo Studio Mystery',
  'Far Side of the Sea',
  'Butterfly in a Cocoon',
  'The Waves Wrangler',
  'One Coin Short',
  'Love Bakery',
  'Lycan Sanctuary',
  'Maze Guess',
  'Lost in Thoughts',
  'Permitted! Reloading...',
  'Silent Sandtable',
  'Steel Rain Salute - Prelude',
  'Gray Zone Exploration',
  'Returning Commander',
  'Theater',
  'Protocol Assimilation',
  'Battle Voice Extras',
];

// Original (CN) collaboration release order: Operation Rabbit Hunt (2017-06),
// Hitoribocchi/Only Master (2017-11), Glory Day (2018-04), Valhalla (2019-06),
// Dream Theater (2020-07), Bounty Feast (2020-11), My Devil's Frontline
// (2021-07), The Glistening Bloom (2023-02), Through the Looking-Glass
// (2024-02), Lorenz Butterfly (2024-11).
const COLAB_RELEASE_ORDER = [
  'Operation Rabbit Hunt',
  'Only Master',
  'Glory Day',
  'Valhalla',
  'Dream Theater',
  'Bounty Feast',
  "My Devil's Frontline",
  'The Glistening Bloom',
  'Through the Looking-Glass',
  'Lorenz Butterfly',
];

// Griffin Memories stories in their numbered release order (C121..C124).
const BONDING_RELEASE_ORDER = [
  'Becoming a Star',
  'Weekend Poker Night',
  'Operation Starchaser',
  'Her Smile',
];

const TOKAREV_MEMOIR_FILES = [
  'memoir/6_1.txt', 'memoir/6_2.txt', 'memoir/6_3.txt', 'memoir/6_4.txt',
];
const ZONGZI_DUPLICATE_ROOTS = new Set([
  '13_1.txt', '13_2.txt', '13_3.txt', '13_4.txt',
  '66_1.txt', '66_2.txt', '66_3.txt', '66_4.txt',
]);
// Battle voice fragments that the upstream mirror dumped into the bucket.
// Only one line/sequence each; they have no branch or narrative edges.
// Order here is editorial (Past -> Now -> Future, then the "Last" cues);
// the whole set is kept as one archival multi-file node.
const BATTLE_VOICE_FILES = [
  'battleavg/-suke-huanhu.txt',
  'battleavg/-lunasia-past.txt',
  'battleavg/-lunasia-now.txt',
  'battleavg/-lunasia-future.txt',
  'battleavg/-lunasia-lastbegin.txt',
  'battleavg/-lunasia-lastbattle.txt',
  'battleavg/-lunasia-lastace.txt',
  'battleavg/-lunasia-lastgain.txt',
  'battleavg/-lunasia-last.txt',
];
// Love Bakery: the upstream catalog packed every "-50-3-*" White Day
// "Giving Chocolates" vignette into the White Celebration story. The
// interpreter pairs each vignette with the matching Doll's side episode
// (EP1..EP10), and keeps Persica's 30-paragraph coffee visit as its own final
// episode (EP11). -50-3-1 ("Wrong chocolate") genuinely belongs to White
// Celebration and stays there.
const CHOCOLATE_PAIRS: Record<string, string> = {
  '-50-3-2.txt': '-50-2-1.txt',
  '-50-3-3.txt': '-50-2-2.txt',
  '-50-3-4.txt': '-50-2-3.txt',
  '-50-3-5.txt': '-50-2-4.txt',
  '-50-3-6.txt': '-50-2-5.txt',
  '-50-3-7.txt': '-50-2-6.txt',
  '-50-3-8.txt': '-50-2-7.txt',
  '-50-3-9.txt': '-50-2-8.txt',
  '-50-3-10.txt': '-50-2-9.txt',
  '-50-3-11.txt': '-50-2-10.txt',
};
const PERSICA_CHOCOLATE_FILE = '-50-3-12.txt';
const DREAM_FILES = [
  '-77-a-34.txt', '-77-a-36.txt', '-77-a-38.txt', '-77-a-40.txt', '-77-a-42.txt',
];
const STAGE_QUOTES = [
  ['-78-8-0.txt', 'Stage 8-0'],
  ['-78-8-1.txt', 'Stage 8-1'],
  ['-78-8-2.txt', 'Stage 8-2'],
  ['-78-8-3.txt', 'Stage 8-3'],
] as const;

// Interpreter episodes whose flows are alternative game modes, not one
// continuous story. They must never be glued together by the singleton rule.

// Narrative extras that the interpreter snapshot omits. Their placement is
// recorded explicitly instead of guessing from catalog adjacency.
type ExtraPlacement = { ownLane: true } | { after: string };
const EXTRA_PLACEMENTS: Record<string, Record<string, ExtraPlacement>> = {
  'main::EP. 1 Awakening': {
    // April Fools micro-scenes sit beside the tutorial, not inside Drill.
    'always-404-1-1-1.txt': { ownLane: true },
  },
  'main::EP. 13.5 Mirror Stage': {
    // EX stage epilogue (416 leaves Squad 404). Independent of the main lanes.
  },
  'main::EP. 13.9 Longitudinal Strain': {
    // Hidden C-route beat: -54-c-15point1 is already the tail of the c-14
    // node, so point2 follows that node before c-16.
    '-54-c-15point2.txt': { after: '-54-c-14.txt' },
  },
  'main::EP. 13.75 Poincaré Recurrence': {
    // Hidden point scenes from Rekindling Starlight III (P1-P5) sit between
    // Rekindling Starlight II and IV in the walkthrough.
    '-48-2-1-gd-1.txt': { after: '-48-2-2.txt' },
    '-48-2-1-gd-2.txt': { after: '-48-2-1-gd-1.txt' },
    '-48-2-1-gd-3.txt': { after: '-48-2-1-gd-2.txt' },
    '-48-2-1-gd-4.txt': { after: '-48-2-1-gd-3.txt' },
    '-48-2-1-gd-5.txt': { after: '-48-2-1-gd-4.txt' },
    // Reversing Entropy IIIB P1/P2 and H-P1..H-P4 hidden point scenes sit
    // between IIA and IVB, not after Post-credits.
    '-48-d1-3-1-gd-1.txt': { after: '-48-3-2.txt' },
    '-48-d2-3-1-gd-1.txt': { after: '-48-d1-3-1-gd-1.txt' },
    '-48-d2-3-1-gd-3.txt': { after: '-48-d2-3-1-gd-1.txt' },
    '-48-d2-3-1-gd-4.txt': { after: '-48-d2-3-1-gd-3.txt' },
  },
  'colab::Dream Theater': {
    // Bonus shooting-range skit, separate from the play chapters.
    'battleavg/-38-specialbattletips.txt': { ownLane: true },
  },
};

// Catalog-only side/feature books. Each lane is one self-contained sequence;
// the membership lists stay in primary-file space because short scenes have
// already been folded into their host by the time lanes are built.
const CATALOG_LANES: Record<string, string[][]> = {
  'event::Gray Zone Exploration': [
    ['dailyeventstep2-02.txt', 'dailyeventstep3-01.txt'],
  ],
  'event::Returning Commander': [
    ['returnplayer/1.txt', 'returnplayer/2.txt', 'returnplayer/4.txt'],
  ],
  'event::Theater': [
    ['theater/theaterguide.txt'],
  ],
  'event::Protocol Assimilation': [
    ['tutorials/step1-02.txt', 'tutorials/step2-01.txt', 'tutorials/step3-01.txt'],
  ],
  'event::Battle Voice Extras': [
    [BATTLE_VOICE_FILES[0]],
  ],
};

const norm = (file: string) => file.replace(/\\/g, '/').toLowerCase();
const chapterId = (type: ChapterType, name: string) => `${type}::${name}`;
const filesOf = (story: Story) => story.files.map((file) => (
  typeof file === 'string' ? file : file[0]
));

// Canonical English Doll names from IOP Wiki's T-Doll Index (its global
// data-server-doll names) plus the cutscene interpreter's doll table. The old
// mirrored catalogs leaked internal names, EN-only romanisations and faction
// prefixes: "416", "100 Shiki", "4 Shiki", "64 Shiki", "HMG21", "Ingram",
// "SKS" and compressed Type numbers.
const CANONICAL_DOLL_NAMES: Record<string, string> = {
  '100 Shiki': 'Type 100',
  '4 Shiki': 'Type 4',
  416: 'HK416',
  433: 'HK433',
  512: 'HK512',
  '62 Shiki': 'Type 62',
  '64 Shiki': 'Howa Type 64',
  '89 Shiki': 'Howa Type 89',
  AK74M: 'AK-74M',
  'Alma Armas': 'Alma',
  'Am KSG': 'KSG',
  'Am RFB': 'RFB',
  Astra: 'Astra Revolver',
  'Carcano M91/38': 'Carcano M91∕38',
  'CF-05': 'CF05',
  CZ100: 'CZ 100',
  'Dana Zane': 'Dana',
  'Dorothy Haze': 'Dorothy',
  'El Clear': 'Clear',
  'El Fail': 'Fail',
  'Fedorov Avtomat': 'Fedorov',
  'FF F2000': 'F2000',
  'FF FN49': 'FN-49',
  'FF FNC': 'FNC',
  'FF FNP9': 'FNP-9',
  'FF M249SAW': 'M249 SAW',
  'FI M82': 'M82',
  'Five-seven': 'Five-seveN',
  'Fr FAMAS': 'FAMAS',
  G17: 'Glock 17',
  'Gd DSR-50': 'DSR-50',
  'Gr G11': 'G11',
  'Gr G28': 'G28',
  'Gr G3': 'G3',
  'Gr G36': 'G36',
  'Gr G36c': 'G36C',
  'Gr G41': 'G41',
  'Gr HK33': 'HK33',
  'Gr HK45': 'HK45',
  'Gr MG23': 'HK23',
  'Gr MG36': 'MG36',
  'Gr MG4': 'MG4',
  'Gr MG5': 'MG5',
  'Gr Mk23': 'Mk23',
  'Gr MP5': 'MP5',
  'Gr MP7': 'MP7',
  'Gr P30': 'P30',
  'Gr PSG-1': 'PSG-1',
  'Gr SL8': 'SL8',
  'Gr USPCompact': 'USP Compact',
  'Gr VP70': 'VP70',
  Grizzly: 'Grizzly MkV',
  HMG21: 'HK21',
  Ingram: 'MAC-10',
  'Jill Stingray': 'Jill',
  'K-PDW': 'KAC-PDW',
  'Lee Enfield': 'Lee-Enfield',
  LTLX7000: 'LTLX 7000',
  // The Nagant revolver memoir is not the M1895 CB machine gun.
  M1895: 'Nagant Revolver',
  M38: 'Beretta Model 38',
  'Martini–Henry': 'Martini-Henry',
  'Model 99': 'Savage 99',
  'Mondragon M1908': 'Mondragon',
  Nova: 'Supernova',
  Pekola: 'Pekora',
  PM5: 'V-PM5',
  PzB39: 'PzB 39',
  'QJY-88': 'Type 88',
  'S-ACR': 'Steyr ACR',
  SAA: 'Colt Revolver',
  Scout: 'Steyr Scout',
  'Sei Asagiri': 'Sei',
  SKS: 'Simonov',
  SR2: 'SR-2',
  SSG3000: 'SSG 3000',
  'Stella Hoshii': 'Stella',
  'STEN MkII': 'Sten MkII',
  'STEN MkⅡ': 'Sten MkII',
  TFQ: 'TF-Q',
  Type53: 'Type 53',
  'Type56-1': 'Type 56-1',
  Type56R: 'Type 56',
  Type59: 'Type 59',
  Type03: 'Type 03',
  Type63: 'Type 63',
  Type64: 'Type 64',
  Type79: 'Type 79',
  Type80: 'Type 80',
  Type81R: 'Type 81 Carbine',
  Type88: 'Hanyang Type 88',
  Type92: 'Type 92',
  Type95: 'Type 95',
  Type97: 'Type 97',
  Type97S: 'Type 97 Shotgun',
  VM59: 'BM59',
  'Welrod MkⅡ': 'Welrod MkII',
};

// Restore the real script bundles that the playlist sources (interpreter part
// names, Elmo Library chapter index, IOP Wiki story table) list as separate
// nodes. Local-only bonus scenes stay in their own nodes or remain attached to
// the story that owns them.
function applyPlaylistStoryOverrides(chapters: Chapters): void {
  chapterTypes.forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      const id = chapterId(type, chapter.name);
      const targetChapter = chapter;
      const override = PLAYLIST_STORY_OVERRIDES[id];
      if (override) {
        const oldStories = chapter.stories;
        const oldFiles = new Map<string, Story>();
        oldStories.forEach((story) => filesOf(story).forEach((file) => oldFiles.set(file, story)));
        targetChapter.stories = override.map((entry) => {
          const files = entry.files ?? [];
          const primary = Array.isArray(files[0]) ? files[0][0] : (files[0] ?? '');
          const host = oldFiles.get(primary)
            ?? files.map((file) => oldFiles.get(Array.isArray(file) ? file[0] : file))
              .find((story): story is Story => story !== undefined);
          return {
            name: entry.name,
            description: host?.description ?? '',
            files,
          };
        });
      }
      const tree = PLAYLIST_TREES[id];
      const { stories } = targetChapter;
      const firstGroup = tree?.groups[0] ?? [];
      const edgeTargets = tree?.edges.map(([, target]) => target) ?? [];
      const linear = tree !== undefined
        && firstGroup.length === 1
        && tree.edges.length === stories.length - 1
        && new Set(tree.edges.map(([source]) => source)).size === tree.edges.length
        && new Set(edgeTargets).size === edgeTargets.length;
      if (!tree || !linear) return;
      // Linear playlist trees are the final reading order, so keep the
      // catalog stories in that same order (branch graphs keep authored order).
      const byKey = new Map(stories.map((story) => {
        const first = story.files[0];
        return [Array.isArray(first) ? first[0] : first, story];
      }));
      // Follow the authored edges from the root. Edge arrays may list a
      // subtree's internal edges before the bridge into that subtree, so
      // target-array order is not necessarily the linear reading order.
      const nextByKey = new Map(tree.edges);
      const order = [...firstGroup];
      while (order.length <= stories.length) {
        const next = nextByKey.get(order[order.length - 1]);
        if (next === undefined) break;
        order.push(next);
      }
      if (order.length !== stories.length
        || new Set(order).size !== stories.length
        || order.some((key) => !byKey.has(key))) return;
      targetChapter.stories = order.map((key) => byKey.get(key)!);
    });
  });
}

function main() {
  const chapters = JSON.parse(fs.readFileSync(chapterPath, 'utf8')) as Chapters;
  const chapterZero = chapters.main.find((chapter) => chapter.name === 'EP. 0 Chapter 0');
  if (chapterZero) chapterZero.name = 'EP. 0 Seed';
  // Only the Doll Library cards and collection doll names are renamed; story
  // text, file paths and reading-order IDs are untouched. Idempotent: canonical
  // names have no key.
  (['upgrading', 'skin'] as const).forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      const targetChapter = chapter;
      targetChapter.name = CANONICAL_DOLL_NAMES[targetChapter.name] ?? targetChapter.name;
    });
  });
  (['anniversary', 'anniversary3', 'anniversary4', 'anniversary5', 'help'] as const)
    .forEach((type) => {
      (chapters[type] ?? []).forEach((chapter) => {
        chapter.stories.forEach((story) => {
          const targetStory = story;
          const normalized = targetStory.name.replace(/\u00a0/g, ' ');
          targetStory.name = CANONICAL_DOLL_NAMES[normalized] ?? normalized;
        });
      });
    });
  const db = JSON.parse(fs.readFileSync(databasePath, 'utf8')) as InterpDb;
  const originalFiles = new Set<string>();
  chapterTypes.forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      chapter.stories.forEach((story) => filesOf(story).forEach((file) => originalFiles.add(file)));
    });
  });

  function stripOrdinalPrefix(title: string, type: ChapterType, chapterName: string): string {
    let result = title
      .replace(/^\s*\d+\s*[-–—]\s+/, '')
      .replace(/^\s*\d+-(?:α|β|γ)\d+\s+/u, '')
      .replace(/^\s*\d+-[A-Za-z]\d+\s+/, '');
    if (type === 'main' && chapterName.includes('13.9')) {
      const rest = result.replace(/^\s*\d+\s+/, '');
      if (rest !== result && /^[A-Za-z0-9]/.test(rest) && !/^[A-Z]\s/.test(rest)) {
        result = rest;
      }
    }
    return result.trim() || title;
  }

  function primaryFile(story: Story): string {
    const first = story.files[0];
    return Array.isArray(first) ? first[0] : first;
  }

  // Official EP. 15.9 structure (CN campaign catalog, Elmo Library):
  // - main: -77-a-2..48 with the five "End of the Dream" pieces read in
  //   interpreter order, then the four Stage 8 quotes after Re;;
  // - the Silent Sandtable ranking-map event owns -77-1-1 and the -77-a-50
  //   AN-94/Grig scene;
  // - Suke Rogue is a Mirror Stage interlude ("One-Sided Recollection")
  //   between Ariadne's Clew I and III.
  function applyCatalogStructure(): void {
    const finalChapter = chapters.main.find((chapter) => (
      chapter.name === 'EP. 15.9 Quantum Fluctuation'
    ));
    if (finalChapter) {
      const host = finalChapter.stories.find((story) => (
        primaryFile(story) === DREAM_FILES[0]
      ));
      DREAM_FILES.slice(1).forEach((file) => {
        const index = finalChapter.stories.findIndex((story) => primaryFile(story) === file);
        if (index >= 0 && host) {
          const [extra] = finalChapter.stories.splice(index, 1);
          host.files.push(...filesOf(extra).filter((name) => !filesOf(host).includes(name)));
        }
      });
      if (host) {
        host.files.sort((a, b) => {
          const key = (file: string | string[]) => (Array.isArray(file) ? file[0] : file);
          return DREAM_FILES.indexOf(key(a)) - DREAM_FILES.indexOf(key(b));
        });
      }
      finalChapter.stories.forEach((story) => {
        const targetStory = story;
        targetStory.files = targetStory.files.filter((file) => {
          const key = typeof file === 'string' ? file : file[0];
          return !SANDTABLE_FILES.includes(key);
        });
      });
      finalChapter.stories = finalChapter.stories.filter((story) => story.files.length > 0);
      STAGE_QUOTES.forEach(([file, title]) => {
        if (!finalChapter.stories.some((story) => filesOf(story).includes(file))) {
          finalChapter.stories.push({ name: title, description: '', files: [file] });
        }
      });
    }

    let sandtable = chapters.event.find((chapter) => chapter.name === SANDTABLE_EVENT);
    if (!sandtable) {
      sandtable = { name: SANDTABLE_EVENT, description: '', stories: [] };
      chapters.event.push(sandtable);
    }
    chapters.event.forEach((chapter) => {
      if (chapter.name === SANDTABLE_EVENT) return;
      const targetChapter = chapter;
      targetChapter.stories.forEach((story) => {
        const targetStory = story;
        targetStory.files = targetStory.files.filter((file) => {
          const key = typeof file === 'string' ? file : file[0];
          return !SANDTABLE_FILES.includes(key);
        });
      });
      targetChapter.stories = targetChapter.stories.filter((story) => story.files.length > 0);
    });
    const mergedSandtable = sandtable.stories.find((story) => (
      SANDTABLE_FILES.every((file) => filesOf(story).includes(file))
    ));
    if (mergedSandtable) {
      // The tiny epilogue has already been folded into the opening scene.
      sandtable.stories = [mergedSandtable];
      mergedSandtable.files = [...new Set(filesOf(mergedSandtable))];
    } else {
      sandtable.stories = SANDTABLE_FILES.map((file) => (
        sandtable!.stories.find((story) => filesOf(story).includes(file))
        ?? { name: '', description: '', files: [file] }
      ));
    }

    const suke = 'battleavg/-suke-rogue.txt';
    const mirror = chapters.main.find((chapter) => chapter.name === 'EP. 13.5 Mirror Stage');
    const uncategorized = chapters.event.find((chapter) => chapter.name === 'Uncategorized');
    if (mirror && uncategorized) {
      uncategorized.stories.forEach((story) => {
        const targetStory = story;
        targetStory.files = targetStory.files.filter((file) => (
          (typeof file === 'string' ? file : file[0]) !== suke
        ));
      });
      uncategorized.stories = uncategorized.stories.filter((story) => story.files.length > 0);
      if (!mirror.stories.some((story) => filesOf(story).includes(suke))) {
        const story: Story = { name: 'One-Sided Recollection', description: '', files: [suke] };
        const afterIndex = mirror.stories.findIndex((item) => (
          primaryFile(item) === '-44-b2-2-1.txt'
        ));
        if (afterIndex >= 0) {
          mirror.stories.splice(afterIndex + 1, 0, story);
        } else {
          mirror.stories.push(story);
        }
      }
    }

    const splitEarlyStages = (
      chapterName: string,
      parts: [file: string, title: string][],
    ) => {
      const chapter = chapters.main.find((item) => item.name === chapterName);
      if (!chapter) return;
      const previous = new Map<string, Story>();
      chapter.stories.forEach((story) => {
        filesOf(story).forEach((file) => previous.set(file.toLowerCase(), story));
      });
      chapter.stories = parts.map(([file, title]) => {
        const original = previous.get(file.toLowerCase());
        return {
          name: title,
          description: original?.description ?? '',
          files: [file],
        };
      });
    };
    splitEarlyStages('Prologue', PROLOGUE_PARTS);
    splitEarlyStages('EP. 0 Seed', CHAPTER_ZERO_PARTS);

    // The upstream English catalog collapsed consecutive interpreter episodes
    // under their shared title prefix. Restore one story per stage, keeping
    // all of that stage's script parts together and in catalog reading order.
    const allInterpGroups = Object.values(db.story).flat();
    Object.entries(EARLY_MAIN_STAGE_TITLES).forEach(([chapterName, spec]) => {
      const chapter = chapters.main.find((item) => item.name === chapterName);
      const group = allInterpGroups.find((item) => item.name === spec.groupName);
      if (!chapter || !group) {
        throw new Error(`Early stage split: missing chapter or interpreter group ${chapterName}`);
      }
      if (group.episodes.length !== spec.titles.length) {
        throw new Error(
          `Early stage split: ${chapterName} has ${group.episodes.length} episodes, `
          + `expected ${spec.titles.length}`,
        );
      }
      const originalStories = chapter.stories;
      const owner = new Map<string, Story>();
      originalStories.forEach((story) => {
        filesOf(story).forEach((file) => owner.set(norm(file), story));
      });
      const originalOrder = chapterName === 'EP. 7.5 Arctic Warfare'
        ? ARCTIC_FILE_ORDER
        : originalStories.flatMap(filesOf);
      const used = new Set<string>();
      const stories: Story[] = [];
      group.episodes.forEach((episode, index) => {
        const episodeFiles = new Set(episode.parts.map(norm));
        const files = originalOrder.filter((file) => episodeFiles.has(norm(file)));
        if (files.length === 0) {
          // Night battle files may have been moved to their own chapter on a
          // previous build; skip them here (they live in the night-stage chapter).
          return;
        }
        files.forEach((file) => used.add(norm(file)));
        stories.push({
          name: spec.titles[index],
          description: owner.get(norm(files[0]))?.description ?? '',
          files,
        });
      });
      const leftovers = originalOrder.filter((file) => !used.has(norm(file)));
      if (leftovers.length > 0) {
        const extraName = EXTRA_STAGE_STORIES[chapterName];
        if (!extraName) {
          throw new Error(
            `Early stage split: unexpected files in ${chapterName}: ${leftovers.join(', ')}`,
          );
        }
        stories.push({ name: extraName, description: '', files: leftovers });
      }
      chapter.stories = stories;
    });

    // Pull the Midnight (night battle) stages out of each parent chapter and
    // into their own reader-facing chapter, placed right after the parent.
    splitNightStages(chapters);
  }

  // One-time, idempotent migration of the old upstream "Uncategorized"
  // bucket plus the event display-name cleanup. Running it again on the
  // generated catalog is a no-op apart from the stable archive ordering.
  function applyEventCatalogStructure(): void {
    chapters.event.forEach((chapter) => {
      const target = chapter;
      // CN's archive prefixes seasonal campaigns with a calendar grouping
      // ("C.E. 2019/2020/2021 ..."), including at least one wrong year for the
      // EN release. Elmo/IOP display the plain campaign title.
      target.name = target.name.replace(/^C\.E\.\s+\d{4}\s+/, '').trim();
    });

    const bucketIndex = chapters.event.findIndex((chapter) => (
      chapter.name === UNCATEGORIZED_EVENT
    ));
    if (bucketIndex >= 0) {
      const bucket = chapters.event[bucketIndex];
      const remaining = [...bucket.stories];
      const takeByPrimary = (file: string): Story => {
        const index = remaining.findIndex((story) => primaryFile(story) === file);
        if (index < 0) {
          throw new Error(`Uncategorized migration: missing story ${file}`);
        }
        const [story] = remaining.splice(index, 1);
        return story;
      };

      // Earlier short-scene collapse had appended these tiny battle scenes
      // to whichever story preceded them in the flat directory listing
      // (66_4, the last zongzi duplicate). Detach them first.
      const battleVoiceFound = new Set<string>();
      remaining.forEach((story) => {
        const target = story;
        target.files = target.files.filter((file) => {
          const key = typeof file === 'string' ? file : file[0];
          if (!BATTLE_VOICE_FILES.includes(key)) {
            return true;
          }
          battleVoiceFound.add(key);
          return false;
        });
      });

      const tokarevStories = TOKAREV_MEMOIR_FILES.map((file) => {
        const story = takeByPrimary(file);
        if (!story.description) {
          story.description = 'Tokarev Neural Upgrade';
        }
        return story;
      });
      const dailyStories = [
        takeByPrimary('dailyeventstep2-02.txt'),
        takeByPrimary('dailyeventstep3-01.txt'),
      ];
      const returningStories = [
        takeByPrimary('returnplayer/1.txt'),
        takeByPrimary('returnplayer/2.txt'),
        takeByPrimary('returnplayer/4.txt'),
      ];
      const theaterStories = [takeByPrimary('theater/theaterguide.txt')];
      const tutorialStories = [
        takeByPrimary('tutorials/step1-02.txt'),
        takeByPrimary('tutorials/step2-01.txt'),
        takeByPrimary('tutorials/step3-01.txt'),
      ];

      const missingBattleVoices = BATTLE_VOICE_FILES.filter((file) => (
        !battleVoiceFound.has(file)
      ));
      if (missingBattleVoices.length > 0) {
        throw new Error(
          `Uncategorized migration: missing battle voice files ${missingBattleVoices.join(', ')}`,
        );
      }

      // Everything left must be one of the byte-identical root copies of a
      // Neural Upgrade memoir already owned by memoir/13_* or memoir/66_*.
      const unexpected = remaining.filter((story) => (
        !ZONGZI_DUPLICATE_ROOTS.has(primaryFile(story)) || filesOf(story).length !== 1
      ));
      if (unexpected.length > 0) {
        throw new Error(
          `Uncategorized migration: unhandled stories ${unexpected
            .map((story) => primaryFile(story)).join(', ')}`,
        );
      }
      bucket.stories = [];

      const addEventChapter = (name: string, stories: Story[]) => {
        if (chapters.event.some((chapter) => chapter.name === name)) {
          throw new Error(`Event migration: chapter already exists: ${name}`);
        }
        chapters.event.push({ name, description: '', stories });
      };

      if (chapters.upgrading.some((chapter) => chapter.name === 'Tokarev')) {
        throw new Error('Event migration: upgrading Tokarev already exists');
      }
      const tokarev: Chapter = { name: 'Tokarev', description: '', stories: tokarevStories };
      // Official memoir order follows the interpreter's MOD 3 episode order:
      // Tokarev sits between M1895 and Stechkin.
      let insertAt = chapters.upgrading.findIndex((chapter) => chapter.name === 'Stechkin');
      if (insertAt < 0) {
        insertAt = chapters.upgrading.length;
      }
      chapters.upgrading.splice(insertAt, 0, tokarev);

      addEventChapter('Gray Zone Exploration', dailyStories);
      addEventChapter('Returning Commander', returningStories);
      addEventChapter('Theater', theaterStories);
      addEventChapter('Protocol Assimilation', tutorialStories);
      addEventChapter('Battle Voice Extras', [{
        name: 'Battle Voice Extras',
        description: 'In-character battle voice fragments kept together without a narrative reading order.',
        files: [...BATTLE_VOICE_FILES],
      }]);
      chapters.event.splice(bucketIndex, 1);
    }

    // Steel Rain Salute - Prelude is the first standalone ranking-map story
    // (CN 2026-02-05). Its scripts are sourced from the EN game data mirror;
    // the live cutscene interpreter lists Stage 1-0 and the story under
    // episode "1" followed by EXT. Only the narrative event is catalogued; the
    // short tutorial and rules parts fold into it through the normal collapse
    // pass (Elmo titles: "Stage 1-0", "Steel Rain Salute - Prelude",
    // "79-EXT-01").
    if (!chapters.event.some((chapter) => chapter.name === 'Steel Rain Salute - Prelude')) {
      const steelRainScripts = ['-79-1-0.txt', '-79-1-1.txt', '-79-ext-01.txt'];
      steelRainScripts.forEach((file) => {
        if (!fs.existsSync(path.join(root, 'public/stories', file))) {
          throw new Error(`Steel Rain Salute - Prelude script missing: ${file}`);
        }
      });
      chapters.event.push({
        name: 'Steel Rain Salute - Prelude',
        description: '',
        stories: [
          { name: 'Stage 1-0', description: '', files: ['-79-1-0.txt'] },
          { name: 'Steel Rain Salute - Prelude', description: '', files: ['-79-1-1.txt'] },
          { name: '79-EXT-01', description: '', files: ['-79-ext-01.txt'] },
        ],
      });
    }

    const sortByReleaseOrder = (
      list: Chapter[],
      names: string[],
    ): Chapter[] => {
      const rank = new Map(names.map((name, index) => [name, index]));
      return list
        .map((chapter, index) => ({ chapter, index }))
        .sort((left, right) => (
          (rank.get(left.chapter.name) ?? names.length)
          - (rank.get(right.chapter.name) ?? names.length)
          || left.index - right.index
        ))
        .map(({ chapter }) => chapter);
    };
    chapters.event = sortByReleaseOrder(chapters.event, EVENT_RELEASE_ORDER);
    chapters.colab = sortByReleaseOrder(chapters.colab, COLAB_RELEASE_ORDER);
    chapters.bonding = sortByReleaseOrder(chapters.bonding, BONDING_RELEASE_ORDER);
  }

  // Rehome Love Bakery's paired White Day vignettes (idempotent: after the
  // first rebuild White Celebration no longer carries them).
  function applyLoveBakeryStructure(): void {
    const loveBakery = chapters.event.find((chapter) => chapter.name === 'Love Bakery');
    if (!loveBakery) return;
    const whiteCelebration = loveBakery.stories.find((story) => (
      primaryFile(story) === '-50-1-4.txt'
    ));
    if (!whiteCelebration) return;
    const moveTo: { target: Story; file: string | string[] }[] = [];
    let persica: string | string[] | undefined;
    const targetStory = whiteCelebration;
    targetStory.files = targetStory.files.filter((file) => {
      const key = typeof file === 'string' ? file : file[0];
      const pairedPrimary = CHOCOLATE_PAIRS[key];
      if (pairedPrimary) {
        const target = loveBakery.stories.find((story) => (
          primaryFile(story) === pairedPrimary
        ));
        if (!target) {
          throw new Error(`Love Bakery vignette ${key} has no host ${pairedPrimary}`);
        }
        moveTo.push({ target, file });
        return false;
      }
      if (key === PERSICA_CHOCOLATE_FILE) {
        persica = file;
        return false;
      }
      return true;
    });
    moveTo.forEach(({ target, file }) => {
      const key = typeof file === 'string' ? file : file[0];
      if (!filesOf(target).includes(key)) {
        target.files.push(file);
      }
    });
    if (persica !== undefined
      && !loveBakery.stories.some((story) => primaryFile(story) === PERSICA_CHOCOLATE_FILE)) {
      loveBakery.stories.push({
        name: 'Persica',
        description: '',
        files: [persica],
      });
    }
  }

  // Deep Dive Audio Files: one standalone story per extracted in-game audio
  // transcript. Self-healing and idempotent: if an earlier build's short-scene
  // collapse folded clips together (e.g. #017/#018 onto #016), every
  // -85-audio-NNN.txt file is pulled back out into its own node, and the
  // chapter always sits immediately after Deep Dive.
  function normalizeAudioFilesChapter(): void {
    const audioFiles = new Set<string>();
    chapters.main.forEach((chapter) => {
      chapter.stories.forEach((story) => {
        filesOf(story).forEach((file) => {
          if (AUDIO_FILE_NAME.test(file)) {
            audioFiles.add(file);
          }
        });
      });
    });
    if (audioFiles.size === 0) {
      return;
    }
    chapters.main.forEach((chapter) => {
      const target = chapter;
      target.stories = target.stories
        .map((story) => ({
          ...story,
          files: story.files.filter((file) => {
            const key = typeof file === 'string' ? file : file[0];
            return !AUDIO_FILE_NAME.test(key);
          }),
        }))
        .filter((story) => story.files.length > 0);
    });
    const stories: Story[] = [...audioFiles]
      .sort((left, right) => (audioFileNumber(left) ?? 0) - (audioFileNumber(right) ?? 0))
      .map((file) => ({
        name: `Audio File #${String(audioFileNumber(file) ?? 0).padStart(3, '0')}`,
        description: '',
        files: [file],
      }));
    let audioChapter = chapters.main.find((chapter) => chapter.name === AUDIO_FILE_CHAPTER);
    if (!audioChapter) {
      const deepDiveIndex = chapters.main.findIndex(
        (chapter) => chapter.name === 'EP. 8.5 Deep Dive',
      );
      if (deepDiveIndex < 0) {
        throw new Error('Audio Files chapter: missing EP. 8.5 Deep Dive');
      }
      audioChapter = { name: AUDIO_FILE_CHAPTER, description: '', stories: [] };
      chapters.main.splice(deepDiveIndex + 1, 0, audioChapter);
    }
    audioChapter.stories = stories;
    const currentIndex = chapters.main.indexOf(audioChapter);
    const deepDiveIndex = chapters.main.findIndex(
      (chapter) => chapter.name === 'EP. 8.5 Deep Dive',
    );
    if (currentIndex !== deepDiveIndex + 1) {
      const [removed] = chapters.main.splice(currentIndex, 1);
      const anchor = chapters.main.findIndex((chapter) => chapter.name === 'EP. 8.5 Deep Dive');
      chapters.main.splice(anchor + 1, 0, removed);
    }
  }

  // Singularity's credits roll sits at the end of the "Endgame" story node
  // (-18-6-2first.txt). The train battleavg node that follows it
  // (battleavg/-18-day3-6b.txt, paired with -6c) is the Post-credits node.
  // The official playlist calls that train battle "Second Moon"; the reader
  // keeps it directly after Endgame and labels it "Post-credits" so the
  // reading flow Endgame -> credits -> Post-credits -> Goodbye, Dragon Palace
  // stays clear.
  function applyCreditsPostStoryNames(): void {
    const singularity = chapters.main.find((chapter) => (
      chapter.name === 'EP. 10.5 Singularity'
    ));
    if (!singularity) return;
    const postCredits = singularity.stories.find((story) => (
      filesOf(story).some((file) => file.toLowerCase() === 'battleavg/-18-day3-6b.txt')
    ));
    if (postCredits) {
      postCredits.name = 'Post-credits';
      // Keep the catalog order in step with the graph: the post-credits train
      // episode follows Endgame (the credits-bearing node), not Messenger.
      const postIndex = singularity.stories.indexOf(postCredits);
      const endgameIndex = singularity.stories.findIndex((story) => (
        filesOf(story).includes('-18-6-1.txt')
      ));
      if (endgameIndex >= 0 && postIndex !== endgameIndex + 1) {
        singularity.stories.splice(postIndex, 1);
        const anchor = singularity.stories.findIndex((story) => (
          filesOf(story).includes('-18-6-1.txt')
        ));
        singularity.stories.splice(anchor + 1, 0, postCredits);
      }
    }
  }

  // EP. 13.75's hidden point scenes belong to their own stages, not after the
  // credits. The interpreter exposes EXT/D1/D2 as trailing bonus episodes,
  // while the walkthrough places the same blocks in-stage:
  //   Rekindling Starlight II (-48-2-2) -> III P1-P5 (GD 1-5) -> IV (-48-2-4)
  //   Reversing Entropy IIA (-48-3-2) -> IIIB P1/P2 + H-P1..H-P4 -> IVB (-48-3-4)
  // The one-line theta-EX field note (-48-ext-4-3-2) belongs to Falling Star
  // theta after Eta and folds into Falling Star Eta through the normal
  // short-scene collapse rule.
  function normalizePoincareHiddenScenes(): void {
    const chapter = chapters.main.find((item) => item.name === 'EP. 13.75 Poincaré Recurrence');
    if (!chapter) return;

    const keyOf = (file: string | string[]): string => (Array.isArray(file) ? file[0] : file);
    const hiddenPatterns = [
      /^-48-2-1-gd-\d+\.txt$/i,
      /^-48-ext-4-3-2\.txt$/i,
      /^-48-d1-3-1-gd-\d+\.txt$/i,
      /^-48-d2-3-1-gd-\d+\.txt$/i,
    ];
    const isHiddenFile = (file: string) => hiddenPatterns.some((pattern) => pattern.test(file));
    const hiddenFiles = new Set<string>();
    const oldByFile = new Map<string, Story>();
    chapter.stories.forEach((story) => {
      filesOf(story).forEach((file) => {
        if (isHiddenFile(file)) {
          hiddenFiles.add(file);
          oldByFile.set(file, story);
        }
      });
    });
    if (hiddenFiles.size === 0) return;

    chapter.stories = chapter.stories
      .map((story) => ({
        ...story,
        files: story.files.filter((file) => !isHiddenFile(keyOf(file))),
      }))
      .filter((story) => story.files.length > 0);

    const hiddenStory = (name: string, files: string[]): Story | undefined => {
      const present = files.filter((file) => hiddenFiles.has(file));
      if (present.length === 0) return undefined;
      return {
        name,
        description: oldByFile.get(present[0])?.description ?? '',
        files: present,
      };
    };

    const rekindlingSpecs: [string, string][] = [
      ['-48-2-1-gd-1.txt', 'No. 10876'],
      ['-48-2-1-gd-2.txt', 'Who Am I?'],
      ['-48-2-1-gd-3.txt', 'Named Morridow'],
      ['-48-2-1-gd-4.txt', "The Sister's Trap"],
      ['-48-2-1-gd-5.txt', 'The Only Morridow'],
    ];
    const reversingSpecs: [string, string[]][] = [
      ['The Black Tile Legend', ['-48-d1-3-1-gd-1.txt', '-48-d1-3-1-gd-2.txt']],
      ["Bailey's Discovery", ['-48-d2-3-1-gd-1.txt', '-48-d2-3-1-gd-2.txt']],
      ['Beneath the Tiles', ['-48-d2-3-1-gd-3.txt']],
      ['The Order Manifest', ['-48-d2-3-1-gd-4.txt']],
    ];
    const required = (story: Story | undefined): story is Story => story !== undefined;
    const rekindling = rekindlingSpecs
      .map(([file, name]) => hiddenStory(name, [file]))
      .filter(required);
    const reversing = reversingSpecs
      .map(([name, files]) => hiddenStory(name, files))
      .filter(required);

    const insertAfter = (anchor: string, additions: Story[]) => {
      if (additions.length === 0) return;
      const anchorIndex = chapter.stories.findIndex((story) => filesOf(story).includes(anchor));
      if (anchorIndex < 0) {
        chapter.stories.push(...additions);
        return;
      }
      chapter.stories.splice(anchorIndex + 1, 0, ...additions);
    };

    if (hiddenFiles.has('-48-ext-4-3-2.txt')) {
      const eta = chapter.stories.find((story) => filesOf(story).includes('-48-4-7.txt'));
      if (eta && !filesOf(eta).includes('-48-ext-4-3-2.txt')) {
        eta.files.push('-48-ext-4-3-2.txt');
      }
    }
    insertAfter('-48-2-2.txt', rekindling);
    insertAfter('-48-3-2.txt', reversing);
  }

  // Restore the separate Post-credits node that plays after a credits roll
  // when the epilogue lines live in a dedicated mirrored script
  // (<credit-story>-postcredits.txt). Both files are real extracted scripts:
  // the credits-bearing node stops at the roll cue and the epilogue follows
  // as its own node in the catalog/map/reading timeline.
  const CREDITS_POST_STORY_FILES: Record<string, { after: string; name: string }[]> = {
    // Installed older Credits2 endings: the original node stops at its END
    // title and carries the re-anchored native Credits2 cue at its end; the
    // post-credits node holds the epilogue prose without a duplicate cue.
    'EP. 13.75 Poincaré Recurrence': [
      { after: '-48-6-12.txt', name: '-48-6-12-postcredits.txt' },
    ],
    'EP. 13.8 Fixed Point': [
      { after: '-51-4-14.txt', name: '-51-4-14-postcredits.txt' },
    ],
    'EP. 13.9 Longitudinal Strain': [
      { after: '-54-o-15.txt', name: '-54-o-15-postcredits.txt' },
    ],
    'EP. 14 Slow Shock': [
      { after: '-58-3-f20.txt', name: '-58-3-f20-postcredits.txt' },
    ],
    'EP. 13.5 Mirror Stage': [
      { after: '-44-b4-4-2.txt', name: '-44-b4-4-2-postcredits.txt' },
    ],
    'EP. 13.25 Dual Randomness': [
      { after: '-41-6-2.txt', name: '-41-6-2-postcredits.txt' },
    ],
    'EP. 15.9 Quantum Fluctuation': [
      { after: '-77-a-46.txt', name: '-77-a-46-postcredits.txt' },
    ],
  };

  function applyCreditsPostStoryNodes(): void {
    Object.entries(CREDITS_POST_STORY_FILES).forEach(([chapterName, specs]) => {
      const chapter = chapters.main.find((item) => item.name === chapterName);
      if (!chapter) return;
      specs.forEach(({ after, name }) => {
        if (chapter.stories.some((story) => filesOf(story).includes(name))) {
          return;
        }
        const afterIndex = chapter.stories.findIndex((story) => (
          filesOf(story).includes(after)
        ));
        if (afterIndex < 0) return;
        chapter.stories.splice(afterIndex + 1, 0, {
          name: 'Post-credits',
          description: '',
          files: [name],
        });
      });
    });
  }

  applyCatalogStructure();
  normalizeAudioFilesChapter();
  applyCreditsPostStoryNames();
  applyEventCatalogStructure();
  applyLoveBakeryStructure();
  applyPlaylistStoryOverrides(chapters);
  // Official playlist titles are applied last, so re-assert the requested
  // post-credits label after them.
  applyCreditsPostStoryNames();
  applyCreditsPostStoryNodes();
  normalizePoincareHiddenScenes();

  let mirrorTitlesApplied = 0;
  let ordinalTitlesChanged = 0;
  let storiesRemoved = 0;
  let secondaryFilesRemoved = 0;
  chapterTypes.forEach((type) => {
    const list = chapters[type] ?? [];
    list.forEach((chapter) => {
      const targetChapter = chapter;
      targetChapter.stories = targetChapter.stories.filter((story) => {
        const files = filesOf(story);
        if (files.length === 0 || REMOVED_STORIES.has(files[0])) {
          storiesRemoved += 1;
          return false;
        }
        return true;
      });
      targetChapter.stories.forEach((story) => {
        const targetStory = story;
        const before = targetStory.files.length;
        targetStory.files = targetStory.files.filter((file) => {
          const key = typeof file === 'string' ? file : file[0];
          return !REMOVED_FILES.has(key);
        });
        secondaryFilesRemoved += before - targetStory.files.length;
        const primary = filesOf(targetStory)[0];
        if (MIRROR_TITLES[primary] && targetStory.name !== MIRROR_TITLES[primary]) {
          targetStory.name = MIRROR_TITLES[primary];
          mirrorTitlesApplied += 1;
        }
        const cleaned = stripOrdinalPrefix(targetStory.name, type, targetChapter.name);
        if (cleaned !== targetStory.name) {
          targetStory.name = cleaned;
          ordinalTitlesChanged += 1;
        }
      });
    });
  });

  const occurrences = new Map<string, Occurrence[]>();
  Object.entries(db.story).forEach(([grp, groups]) => {
    groups.forEach((group, gi) => {
      group.episodes.forEach((episode, episodeIndex) => {
        episode.parts.forEach((part, partIndex) => {
          const key = norm(part);
          const list = occurrences.get(key) ?? [];
          list.push({ groupKey: `${grp}|${gi}`, episodeIndex, partIndex });
          occurrences.set(key, list);
        });
      });
    });
  });

  function findGroup(groupName: string): { key: string; group: InterpGroup } | undefined {
    const entries = Object.entries(db.story);
    for (let gi = 0; gi < entries.length; gi += 1) {
      const [grp, groups] = entries[gi];
      const index = groups.findIndex((group) => group.name === groupName);
      if (index >= 0) {
        return { key: `${grp}|${index}`, group: groups[index] };
      }
    }
    return undefined;
  }

  function meaningfulTitle(value: string | null | undefined): value is string {
    if (typeof value !== 'string') {
      return false;
    }
    const title = value.trim();
    if (title === '') {
      return false;
    }
    if (/\.txt$/i.test(title) || /^-\d/.test(title) || /^\d+$/.test(title)) {
      return false;
    }
    if (/^\?+(\s|$)/.test(title)) {
      return false;
    }
    if (/^Unused part\?/i.test(title)) {
      return false;
    }
    return true;
  }

  function cleanedFileTitle(file: string): string {
    const segments = file.split('/');
    const base = segments.pop() ?? file;
    const stem = base.replace(/\.txt$/i, '');
    const folder = segments.length > 0 ? segments[segments.length - 1] : '';
    const decorate = (value: string) => value
      .replace(/^[\s\-_]+/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter((token) => token !== '')
      .map((token) => token[0].toUpperCase() + token.slice(1))
      .join(' ');
    // A bare "1" or "6 1" is not a useful title; keep its folder for context.
    const needsFolder = folder !== '' && folder.toLowerCase() !== 'battleavg'
      && /^[\d\s]+$/.test(stem.replace(/[-_]+/g, ' '));
    const title = decorate(stem);
    if (needsFolder) {
      return `${decorate(folder)} ${title}`.trim();
    }
    return title;
  }

  // Mirrors the raw-name detection in chapterData.ts, but distinguishes
  // genuinely numeric display names (e.g. anniversary "416") from numeric
  // artifacts that have an interpreter title to replace them.
  function rawNameKind(name: string, story: Story): 'strong' | 'numeric' | null {
    const clean = name.trim();
    if (clean === '') {
      return 'strong';
    }
    if (/\.txt$/i.test(clean) || /^-\d/.test(clean)) {
      return 'strong';
    }
    if (/^\d+$/.test(clean)) {
      return 'numeric';
    }
    const first = filesOf(story)[0] ?? '';
    const base = first.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
    if (base !== '' && clean.toLowerCase() === base.toLowerCase()) {
      return 'strong';
    }
    if (clean === first || /^(battleavg|letters|memoir|fetter|skin)[/\\]/i.test(clean)) {
      return 'strong';
    }
    return null;
  }

  interface FilePosition {
    episodeIndex: number;
    partIndex: number;
  }

  function buildChapter(type: ChapterType, chapter: Chapter): {
    map?: GeneratedMap;
    titleChanges: { from: string; to: string }[];
    rawRemaining: string[];
  } {
    const id = chapterId(type, chapter.name);
    const nodes = chapter.stories.map((story, index) => {
      const files = filesOf(story);
      return {
        index, story, files, key: files[0],
      };
    });
    const nodeKeys = nodes.map((node) => node.key);
    const nodeIndex = new Map(nodeKeys.map((key, index) => [key, index]));

    // Pick the interpreter group this chapter came from by exact (normalized)
    // file overlap. Skin anthologies are deliberately catalog-ordered: each
    // character chapter is a small independent sequence, not one episode per
    // skin.
    let primaryKey: string | undefined;
    let primaryGroup: InterpGroup | undefined;
    let primaryLabel: string | undefined;
    const renamed = RENAMED_CHAPTERS[id];
    if (renamed) {
      const found = findGroup(renamed.groupName);
      if (found) {
        primaryKey = found.key;
        primaryGroup = found.group;
        primaryLabel = found.group.name;
      }
    } else if (type !== 'skin') {
      const counts = new Map<string, number>();
      chapter.stories.forEach((story) => {
        filesOf(story).forEach((file) => {
          const matches = occurrences.get(norm(file)) ?? [];
          const seen = new Set<string>();
          matches.forEach((match) => {
            if (!seen.has(match.groupKey)) {
              seen.add(match.groupKey);
              counts.set(match.groupKey, (counts.get(match.groupKey) ?? 0) + 1);
            }
          });
        });
      });
      const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      const totalFiles = chapter.stories.reduce((sum, story) => sum + story.files.length, 0);
      const threshold = Math.max(2, Math.floor(totalFiles * 0.25));
      if (ranked.length > 0 && ranked[0][1] >= threshold) {
        const [top] = ranked[0];
        primaryKey = top;
        const [grp, gi] = primaryKey.split('|');
        primaryGroup = db.story[grp][Number(gi)];
        primaryLabel = primaryGroup.name;
      }
    }

    function occurrencesForFile(file: string): Occurrence[] {
      let key = norm(file);
      if (renamed && key.startsWith(renamed.fromPrefix)) {
        key = `${renamed.toPrefix}${key.slice(renamed.fromPrefix.length)}`;
      }
      const all = occurrences.get(key) ?? [];
      if (primaryKey) {
        return all.filter((entry) => entry.groupKey === primaryKey);
      }
      return [];
    }

    const nodePosition = new Map<string, FilePosition>();
    nodes.forEach((node) => {
      let best: FilePosition | undefined;
      node.files.forEach((file) => {
        occurrencesForFile(file).forEach((entry) => {
          if (!best
            || entry.episodeIndex < best.episodeIndex
            || (entry.episodeIndex === best.episodeIndex && entry.partIndex < best.partIndex)) {
            best = { episodeIndex: entry.episodeIndex, partIndex: entry.partIndex };
          }
        });
      });
      if (best) {
        nodePosition.set(node.key, best);
      }
    });

    // Titles: only replace raw script names. Good existing titles are kept.
    const titleChanges: { from: string; to: string }[] = [];
    const rawRemaining: string[] = [];
    if (primaryGroup) {
      nodes.forEach((node) => {
        // Curated titles (including intentional numeric ones such as the
        // binary EP. 13.75 episode labels) are final even when their node's
        // file had a raw name upstream.
        if (MIRROR_TITLES[node.key] === node.story.name) {
          return;
        }
        const kind = rawNameKind(node.story.name, node.story);
        if (!kind || (kind === 'numeric' && !['main', 'event', 'colab'].includes(type))) {
          return;
        }
        const { story } = node;
        let partTitle: string | undefined;
        let episodeTitle: string | undefined;
        node.files.forEach((file) => {
          occurrencesForFile(file).forEach((entry) => {
            const episode = primaryGroup!.episodes[entry.episodeIndex];
            const rawPartTitle = (episode.part_names ?? [])[entry.partIndex];
            if (!partTitle && meaningfulTitle(rawPartTitle)) {
              partTitle = rawPartTitle.trim();
            }
            if (!episodeTitle && meaningfulTitle(episode.name)) {
              episodeTitle = episode.name.trim();
            }
          });
        });
        const candidate = partTitle ?? episodeTitle;
        if (candidate) {
          if (candidate !== story.name) {
            titleChanges.push({ from: story.name, to: candidate });
            story.name = candidate;
          }
        } else if (kind === 'strong') {
          const fallback = cleanedFileTitle(node.key);
          if (fallback && fallback !== story.name) {
            titleChanges.push({ from: story.name, to: fallback });
            story.name = fallback;
          }
        }
        if (kind) {
          rawRemaining.push(node.key);
        }
      });
    } else {
      nodes.forEach((node) => {
        const kind = rawNameKind(node.story.name, node.story);
        if (kind === 'strong'
          || (kind === 'numeric' && ['main', 'event', 'colab'].includes(type))) {
          const { story } = node;
          const fallback = cleanedFileTitle(node.key);
          if (fallback && fallback !== story.name) {
            titleChanges.push({ from: story.name, to: fallback });
            story.name = fallback;
          }
        }
        if (kind && (kind === 'strong' || ['main', 'event', 'colab'].includes(type))) {
          rawRemaining.push(node.key);
        }
      });
    }

    // Playlist-derived names are final for nodes that exist locally; values
    // follow the video wording, with German umlauts restored where the video
    // transliterated them.
    const playlistRenames = PLAYLIST_NODE_RENAMES[id] ?? {};
    nodes.forEach((node) => {
      const target = playlistRenames[node.key];
      if (target && target !== node.story.name) {
        titleChanges.push({ from: node.story.name, to: target });
        const targetStory = node.story;
        targetStory.name = target;
      }
    });
    // The Singularity node that plays after the credits roll is labelled
    // "Post-credits" by request, even though the official playlist titles the
    // train battle node "Second Moon".
    nodes.forEach((node) => {
      if (node.key.toLowerCase() === 'battleavg/-18-day3-6b.txt'
        && node.story.name !== 'Post-credits') {
        titleChanges.push({ from: node.story.name, to: 'Post-credits' });
        const targetStory = node.story;
        targetStory.name = 'Post-credits';
      }
    });

    if (HAND_AUTHORED.has(id)) {
      return { map: undefined, titleChanges, rawRemaining };
    }

    const curatedTree = PLAYLIST_TREES[id];
    if (curatedTree) {
      const curatedSource: GeneratedMap['source'] = (
        primaryGroup && nodePosition.size > 0 ? 'interpreter' : 'catalog'
      );
      const curatedMap: GeneratedMap = {
        type,
        name: chapter.name,
        source: curatedSource,
        ...(curatedTree.nested === false ? {} : { nested: true }),
        ...(curatedTree.virtualNodes?.length
          ? { virtualNodes: curatedTree.virtualNodes.map((node) => ({ ...node })) }
          : {}),
        ...(curatedSource === 'interpreter' && primaryLabel
          ? { sourceGroup: primaryLabel }
          : {}),
        groups: curatedTree.groups.map((group) => [...group]),
        edges: curatedTree.edges.map(([sourceKey, targetKey]) => ({
          source: sourceKey,
          target: targetKey,
        })),
      };
      return { map: curatedMap, titleChanges, rawRemaining };
    }

    let flows: string[][] = [];
    let source: GeneratedMap['source'] = 'catalog';

    if (primaryGroup && nodePosition.size > 0) {
      source = 'interpreter';
      const flowByEpisode = new Map<number, { key: string; sort: number; index: number }[]>();
      primaryGroup.episodes.forEach((_, episodeIndex) => flowByEpisode.set(episodeIndex, []));
      nodes.forEach((node) => {
        const position = nodePosition.get(node.key);
        if (position) {
          flowByEpisode.get(position.episodeIndex)!.push({
            key: node.key,
            sort: position.partIndex,
            index: node.index,
          });
        }
      });

      // Unmatched local extras attach to the flow of the nearest mapped
      // neighbour in catalog order, unless an evidence-backed placement is
      // recorded in EXTRA_PLACEMENTS.
      const explicitPlacements = EXTRA_PLACEMENTS[id] ?? {};
      const explicitKeys = new Set(Object.keys(explicitPlacements));
      const unmatched = nodes.filter((node) => (
        !nodePosition.has(node.key) && !explicitKeys.has(node.key)
      ));
      unmatched.forEach((node) => {
        let previous: { index: number; position: FilePosition } | undefined;
        let next: { index: number; position: FilePosition } | undefined;
        nodes.forEach((other) => {
          const position = nodePosition.get(other.key);
          if (!position) {
            return;
          }
          if (other.index < node.index
            && (!previous || other.index > previous.index)) {
            previous = { index: other.index, position };
          }
          if (other.index > node.index && (!next || other.index < next.index)) {
            next = { index: other.index, position };
          }
        });
        const targetEpisode = previous?.position.episodeIndex
          ?? next?.position.episodeIndex
          ?? 0;
        let sort: number;
        if (previous && next && next.position.episodeIndex === previous.position.episodeIndex
          && next.position.partIndex > previous.position.partIndex) {
          const span = next.position.partIndex - previous.position.partIndex;
          const offset = (node.index - previous.index) / (next.index - previous.index);
          sort = previous.position.partIndex + span * offset;
        } else if (previous) {
          sort = previous.position.partIndex + (node.index - previous.index) * 0.001;
        } else if (next) {
          sort = next.position.partIndex - (next.index - node.index) * 0.001;
        } else {
          sort = node.index;
        }
        flowByEpisode.get(targetEpisode)!.push({
          key: node.key,
          sort,
          index: node.index,
        });
      });

      // Main story chapters list Normal/Emergency/Midnight as separate game
      // modes. Each mode is its own linear flow instead of one giant chain.
      const modeOf = (name: string) => {
        const match = /^(Normal|Emergency|Midnight)\b/.exec(name);
        return match ? match[1] : undefined;
      };
      const episodeModes = primaryGroup.episodes.map((episode) => modeOf(episode.name));
      const allModes = episodeModes.every((mode) => mode !== undefined);
      const uniqueModes = new Set(episodeModes);
      if (type === 'main' && allModes && uniqueModes.size > 1) {
        flows = [...uniqueModes].map((mode) => {
          const entries = [...flowByEpisode.entries()]
            .filter(([episodeIndex]) => episodeModes[episodeIndex] === mode)
            .flatMap(([episodeIndex, list]) => list.map((entry) => ({
              ...entry,
              sort: episodeIndex * 10000 + entry.sort,
            })))
            .sort((a, b) => a.sort - b.sort || a.index - b.index);
          return entries.map((entry) => entry.key);
        });
      } else {
        const orderedFlows = [...flowByEpisode.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([episodeIndex, list]) => ({
            episodeIndex,
            keys: list
              .sort((a, b) => a.sort - b.sort || a.index - b.index)
              .map((entry) => entry.key),
          }))
          .filter((flow) => flow.keys.length > 0);
        // Persistent perspective markers in the interpreter's episode names:
        // "C. Side I" / "A. Side I" (Dual Randomness) and "Episode 1A" /
        // "Episode 1B" (Mirror Stage). Interpreter notes say these are
        // concurrent perspectives, so keep each perspective as one lane
        // instead of leaving every episode as its own isolated lane.
        const sideKey = (name: string) => {
          const side = /^([A-Z])\. Side\b/.exec(name);
          if (side) return side[1];
          const episode = /^Episode \d+([A-Z])\b/.exec(name);
          return episode ? episode[1] : undefined;
        };
        const withSides = orderedFlows.map((flow) => ({
          ...flow,
          side: sideKey(primaryGroup!.episodes[flow.episodeIndex].name),
        }));
        const sideCount = new Set(withSides.map((flow) => flow.side).filter(Boolean)).size;
        if (sideCount >= 2) {
          const laneBySide = new Map<string, string[]>();
          withSides.forEach((flow) => {
            if (!flow.side) return;
            const lane = laneBySide.get(flow.side) ?? [];
            lane.push(...flow.keys);
            laneBySide.set(flow.side, lane);
          });
          flows = [
            ...laneBySide.values(),
            ...withSides.filter((flow) => !flow.side).map((flow) => flow.keys),
          ];
        } else {
          flows = orderedFlows.map((flow) => flow.keys);
        }
      }

      // Merge singleton episode flows into a neighbouring flow so no chapter
      // is rendered as a grid of edgeless orphan nodes. Alternative game-mode
      // flows (Normal/Emergency/Midnight) are distinct reading lanes and must
      // never be chained into one another.
      const alternativeModes = type === 'main' && allModes && uniqueModes.size > 1;
      if (flows.length > 1 && !alternativeModes) {
        const merged: string[][] = [];
        let pending: string[] = [];
        flows.forEach((flow) => {
          if (flow.length >= 2) {
            merged.push([...pending, ...flow]);
            pending = [];
          } else {
            pending = [...pending, ...flow];
          }
        });
        if (pending.length > 0) {
          if (merged.length > 0) {
            merged[merged.length - 1].push(...pending);
          } else {
            merged.push(pending);
          }
        }
        flows = merged;
      }

      // Move explicitly placed nodes only after lane ordering/merging. This
      // also pulls mapped nodes out of the interpreter's trailing bonus
      // episodes and back into their narrative stage.
      Object.entries(explicitPlacements).forEach(([key, placement]) => {
        if (!nodeIndex.has(key)) return;
        flows = flows
          .map((flow) => flow.filter((item) => item !== key))
          .filter((flow) => flow.length > 0);
        if ('ownLane' in placement) {
          flows.push([key]);
          return;
        }
        const laneIndex = flows.findIndex((flow) => flow.includes(placement.after));
        if (laneIndex < 0) {
          flows.push([key]);
          return;
        }
        const anchor = flows[laneIndex].indexOf(placement.after);
        flows[laneIndex].splice(anchor + 1, 0, key);
      });
    }

    if (flows.length === 0) {
      source = 'catalog';
      const lanes = CATALOG_LANES[id];
      if (lanes) {
        flows = lanes
          .map((lane) => lane.filter((key) => nodeIndex.has(key)))
          .filter((lane) => lane.length > 0);
        const listed = new Set(flows.flat());
        nodeKeys.forEach((key) => {
          if (!listed.has(key)) flows.push([key]);
        });
      } else {
        flows = [nodeKeys];
      }
    }

    // Defensive: make sure every node is represented exactly once, even if
    // interpreter data contained unexpected duplicates or omissions.
    const seen = new Set<string>();
    flows = flows.map((flow) => flow.filter((key) => {
      if (!nodeIndex.has(key) || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })).filter((flow) => flow.length > 0);
    nodes.forEach((node) => {
      if (!seen.has(node.key)) {
        if (flows.length === 0) {
          flows.push([node.key]);
        } else {
          flows[flows.length - 1].push(node.key);
        }
        seen.add(node.key);
      }
    });

    // Tiny branchless interludes (fewer than 10 spoken/narrated paragraphs in
    // total) are part of a neighbouring scene, never a separate map node.
    // Count the whole story so merges are idempotent on rebuilds.
    const paragraphs = (file: string) => {
      try {
        const text = fs.readFileSync(path.join(root, 'public/stories', file), 'utf8');
        return (text.match(/<p>(?!<\/p>).*?<\/p>/g) ?? []).length;
      } catch {
        return 99;
      }
    };
    const storiesByKey = new Map(
      chapter.stories.map((story) => [filesOf(story)[0], story]),
    );
    const shortKeys = new Set(
      [...storiesByKey].filter(([, story]) => (
        filesOf(story).reduce((sum, file) => sum + paragraphs(file), 0) < 10
      )).map(([key]) => key),
    );
    // Audio Files are discrete archival clips, not scene fragments, so they
    // keep one node per clip even when below the paragraph threshold.
    if (['main', 'event', 'colab'].includes(type)
      && chapter.name !== AUDIO_FILE_CHAPTER
      && !PLAYLIST_PROTECTED.has(id)) {
      const sourceChapter = chapter;
      flows = flows.map((flow) => {
        const kept: string[] = [];
        const absorbed = new Set<string>();
        flow.forEach((key, index) => {
          if (absorbed.has(key) || !storiesByKey.has(key)) {
            return;
          }
          const previous = kept.length > 0 ? kept[kept.length - 1] : undefined;
          if (previous && shortKeys.has(key)) {
            const host = storiesByKey.get(previous);
            const extra = storiesByKey.get(key);
            if (host && extra) {
              host.files.push(...extra.files);
              storiesByKey.delete(key);
              sourceChapter.stories = sourceChapter.stories.filter((story) => story !== extra);
              return;
            }
          }
          if (!previous && shortKeys.has(key)) {
            // A tiny opening has nothing before it: absorb the following scene
            // onto it, keeping the first node's key/edge so the map stays valid.
            const nextKey = flow[index + 1];
            const host = storiesByKey.get(key);
            const nextStory = nextKey ? storiesByKey.get(nextKey) : undefined;
            if (host && nextStory) {
              host.name = nextStory.name;
              if (nextStory.description) {
                host.description = nextStory.description;
              }
              host.files.push(...nextStory.files);
              storiesByKey.delete(nextKey);
              absorbed.add(nextKey);
              sourceChapter.stories = sourceChapter.stories
                .filter((story) => story !== nextStory);
            }
          }
          kept.push(key);
        });
        return kept;
      }).filter((flow) => flow.length > 0);
    }

    const edges: GeneratedEdge[] = [];
    flows.forEach((flow) => {
      for (let i = 0; i + 1 < flow.length; i += 1) {
        edges.push({ source: flow[i], target: flow[i + 1] });
      }
    });
    // Interpreter episodes are listed in curated reading order. Connect each
    // generated lane to the next lane in that order so the map is a connected
    // reading path rather than a stack of unrelated components. Hand-authored
    // Do not invent reading-order bridges between unrelated flows. If there is
    // no evidence connecting two flows, they stay visibly separate lanes.
    const groups = flows.map((flow) => [flow[0]]);
    const unsortedMap = {
      type,
      name: chapter.name,
      source,
      ...(source === 'interpreter' && primaryLabel ? { sourceGroup: primaryLabel } : {}),
      groups,
      edges,
    };
    const treeMap = organizeStorylineTrees(unsortedMap);
    const generatedMap: GeneratedMap = {
      ...unsortedMap,
      groups: treeMap.groups,
      edges: treeMap.edges,
      ...(treeMap.nested ? { nested: true } : {}),
    };
    return {
      map: generatedMap,
      titleChanges,
      rawRemaining,
    };
  }

  const generated: Record<string, GeneratedMap> = {};
  const stats = {
    chapters: 0,
    byType: {} as Record<string, TypeStats>,
    titleChanges: 0,
    rawNames: 0,
    rawRemaining: [] as string[],
  };
  chapterTypes.forEach((type) => {
    const list = chapters[type] ?? [];
    stats.byType[type] = {
      total: list.length, hand: 0, generated: 0, interpreter: 0, catalog: 0,
    };
    list.forEach((chapter) => {
      const id = chapterId(type, chapter.name);
      stats.chapters += 1;
      const result = buildChapter(type, chapter);
      stats.titleChanges += result.titleChanges.length;
      if (result.rawRemaining.length > 0) {
        stats.rawNames += result.rawRemaining.length;
      }
      if (HAND_AUTHORED.has(id)) {
        stats.byType[type].hand += 1;
      } else if (result.map) {
        generated[id] = result.map;
        stats.byType[type].generated += 1;
        stats.byType[type][result.map.source] += 1;
      }
    });
  });

  chapters.main.forEach((chapter) => {
    if (chapter.name === 'EP. 10.5 Singularity') {
      const keys = chapter.stories.map((story) => filesOf(story)[0]);
      if (keys.includes('undefined')) {
        throw new Error('missing node key');
      }
    }
  });

  const output = {
    version: 1,
    description: 'Generated Storyline Connections maps for chapters without hand-authored edges. See test/build-storyline-maps.ts.',
    chapters: generated,
  };
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

  const serialized = JSON.stringify(chapters);
  fs.writeFileSync(chapterPath, serialized);
  fs.writeFileSync(publicChapterPath, serialized);

  const referenced = new Set<string>();
  chapterTypes.forEach((type) => {
    (chapters[type] ?? []).forEach((chapter) => {
      chapter.stories.forEach((story) => filesOf(story).forEach((file) => referenced.add(file)));
    });
  });
  const storiesDir = path.join(root, 'public/stories');
  let filesDeleted = 0;
  originalFiles.forEach((file) => {
    if (referenced.has(file) || RETAINED_UNREFERENCED_FILES.has(file)) return;
    const target = path.resolve(storiesDir, file);
    if (!target.startsWith(path.resolve(storiesDir) + path.sep)) {
      throw new Error(`refusing to delete outside stories directory: ${file}`);
    }
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
      filesDeleted += 1;
    }
  });

  const generatedCount = Object.keys(generated).length;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({
    chapters: stats.chapters,
    handAuthored: stats.chapters - generatedCount,
    generated: generatedCount,
    byType: stats.byType,
    titleChanges: stats.titleChanges,
    rawRemainingBefore: stats.rawNames,
    mirrorTitlesApplied,
    ordinalTitlesChanged,
    storiesRemoved,
    secondaryFilesRemoved,
    filesDeleted,
  }, null, 2));
}

main();
