/* eslint-disable */
import {
  ISOMER_CHAPTER_ID,
  ISOMER_EX_TITLES,
  ISOMER_PARTS,
  ISOMER_POV_HUBS,
  ISOMER_PROLOGUE_KEY,
  isomerGraphEdges,
} from '../src/story/isomer';
import {
  LOVE_BAKERY_CHAPTER_ID,
  LOVE_BAKERY_LEAD_INS,
  LOVE_BAKERY_LANES,
  LOVE_BAKERY_WHITE_CELEBRATION_KEY,
} from '../src/story/loveBakery';

/**
 * Curated Storyline Connections data from the playlist .txt orders,
 * cross-checked against the cutscene interpreter, Elmo Library, and IOP Wiki.
 *
 * - PLAYLIST_CHAPTER_IDS: chapters with a playlist description; their nodes
 *   are exempt from the under-10-paragraph short-scene collapse.
 * - PLAYLIST_STORY_OVERRIDES: explicit story bundles where the local source
 *   had merged files that the order lists as separate nodes.
 * - PLAYLIST_NODE_RENAMES: final video names keyed by primary script file.
 * - PLAYLIST_TREES: explicit playlist reading trees keyed by primary file.
 */

export const PLAYLIST_CHAPTER_IDS: string[] = [
  "colab::Bounty Feast",
  "colab::Dream Theater",
  "colab::Glory Day",
  "colab::Lorenz Butterfly",
  "colab::My Devil's Frontline",
  "colab::The Glistening Bloom",
  "colab::Through the Looking-Glass",
  "colab::Valhalla",
  "event::A Snowy Night Capriccio",
  "event::Butterfly in a Cocoon",
  "event::Far Side of the Sea",
  "event::Freaky Pandemic",
  "event::Lost in Thoughts",
  "event::One Coin Short",
  "event::The Photo Studio Mystery",
  "event::The Waves Wrangler",
  "main::EP. 0 Chapter 0",
  "main::EP. 1 Awakening",
  "main::EP. 1 Night Stage",
  "main::EP. 10 Night Stage",
  "main::EP. 10 Purgatory",
  "main::EP. 10.5 Singularity",
  "main::EP. 11 The Hunt",
  "main::EP. 11.5 Isomer",
  "main::EP. 11.75 Shattered Connexion",
  "main::EP. 12 Gasp",
  "main::EP. 12.5 Polarized Light",
  "main::EP. 13 The Oblivione",
  "main::EP. 13.25 Dual Randomness",
  "main::EP. 13.5 Mirror Stage",
  "main::EP. 13.75 Poincaré Recurrence",
  "main::EP. 13.8 Fixed Point",
  "main::EP. 13.9 Longitudinal Strain",
  "main::EP. 13.95 Eclipses & Saros",
  "main::EP. 14 Slow Shock",
  "main::EP. 15.1 The Summer Garden of Forking Paths",
  "main::EP. 15.2 Cartesian Theater",
  "main::EP. 15.3 Zero Charge",
  "main::EP. 15.4 Angular Gyrus",
  "main::EP. 15.5 Isolation Forest",
  "main::EP. 15.6 Convolutional Kernel",
  "main::EP. 15.7 Roche Limit",
  "main::EP. 15.8 Virtual Pair",
  "main::EP. 15.9 Quantum Fluctuation",
  "main::EP. 2 Echo",
  "main::EP. 2 Night Stage",
  "main::EP. 3 Night Stage",
  "main::EP. 3 Silence",
  "main::EP. 4 Message",
  "main::EP. 4 Night Stage",
  "main::EP. 5 Kindling",
  "main::EP. 5 Night Stage",
  "main::EP. 5.5 Operation Cube",
  "main::EP. 6 Comet",
  "main::EP. 6 Night Stage",
  "main::EP. 7 Night Stage",
  "main::EP. 7 Partner",
  "main::EP. 7.5 Arctic Warfare",
  "main::EP. 7.75 Blindfold Theorem",
  "main::EP. 8 Night Stage",
  "main::EP. 8 Spark",
  "main::EP. 8.5 Deep Dive",
  "main::EP. 9 Lost",
  "main::EP. 9 Night Stage"
];

export const PLAYLIST_STORY_OVERRIDES: Record<string, { name: string; files?: (string | string[])[] }[]> = {
  "main::EP. 13.8 Fixed Point": [
    {
      "name": "Stinger",
      "files": [
        "-51-1-1.txt"
      ]
    },
    {
      "name": "Black Box",
      "files": [
        "-51-1-2.txt"
      ]
    },
    {
      "name": "Secret Watch",
      "files": [
        "-51-1-3.txt"
      ]
    },
    {
      "name": "Pursuit I",
      "files": [
        "-51-1-4.txt"
      ]
    },
    {
      "name": "Pursuit II",
      "files": [
        "-51-ext-1-1.txt"
      ]
    },
    {
      "name": "Nike I",
      "files": [
        "-51-1-6.txt"
      ]
    },
    {
      "name": "\"Dead Sea\"",
      "files": [
        "-51-1-8.txt"
      ]
    },
    {
      "name": "Flutter",
      "files": [
        "-51-2-1.txt"
      ]
    },
    {
      "name": "Wheelrut",
      "files": [
        "-51-2-3.txt"
      ]
    },
    {
      "name": "Lurking II",
      "files": [
        "-51-2-5.txt"
      ]
    },
    {
      "name": "Vortex",
      "files": [
        "-51-2-7.txt"
      ]
    },
    {
      "name": "Gardener",
      "files": [
        "-51-2-8.txt"
      ]
    },
    {
      "name": "Commencement",
      "files": [
        "-51-3-1.txt"
      ]
    },
    {
      "name": "Against The Light I",
      "files": [
        "-51-3-3.txt"
      ]
    },
    {
      "name": "Intersection Point I",
      "files": [
        "-51-3-5.txt"
      ]
    },
    {
      "name": "Strongarm",
      "files": [
        "-51-3-7.txt"
      ]
    },
    {
      "name": "Fissure",
      "files": [
        "-51-3-8.txt"
      ]
    },
    {
      "name": "Blood Moon II",
      "files": [
        "-51-3-10.txt"
      ]
    },
    {
      "name": "Reflection",
      "files": [
        "-51-3-12.txt"
      ]
    },
    {
      "name": "Open The Way",
      "files": [
        "-51-4-1.txt"
      ]
    },
    {
      "name": "Elevation",
      "files": [
        "-51-4-2.txt"
      ]
    },
    {
      "name": "Ascent",
      "files": [
        "-51-4-3.txt"
      ]
    },
    {
      "name": "Incursion",
      "files": [
        "-51-4-5.txt"
      ]
    },
    {
      "name": "Old Rain II",
      "files": [
        "-51-4-7.txt"
      ]
    },
    {
      "name": "Lonely Island II",
      "files": [
        "-51-4-9.txt"
      ]
    },
    {
      "name": "Traitor II",
      "files": [
        "-51-4-11.txt"
      ]
    },
    {
      "name": "Solution",
      "files": [
        "-51-4-13.txt"
      ]
    },
    {
      "name": "Endpoint",
      "files": [
        "-51-4-14.txt"
      ]
    },
    {
      "name": "Simulation I",
      "files": [
        "-51-slg-mission-1.txt"
      ]
    },
    {
      "name": "Simulation II",
      "files": [
        "-51-slg-mission-2.txt"
      ]
    },
    {
      "name": "Simulation III",
      "files": [
        "-51-slg-mission-3.txt"
      ]
    },
    {
      "name": "Simulation IV",
      "files": [
        "-51-slg-mission-4.txt"
      ]
    },
    {
      "name": "Not on the List",
      "files": [
        "-51-4-2-tip.txt"
      ]
    },
    {
      "name": "The Flying Nyto",
      "files": [
        "-51-4-3-ss.txt"
      ]
    },
    {
      "name": "Come Closer, M16",
      "files": [
        "-51-4-4-ponit1.txt",
        "-51-4-4-ponit2.txt"
      ]
    },
    {
      "name": "A Little Red",
      "files": [
        "-51-4-4-ponit3.txt",
        "-51-4-4-ponit4.txt"
      ]
    },
    {
      "name": "Until Next Time",
      "files": [
        "-51-4-5-tip1.txt"
      ]
    }
  ],
  "colab::Valhalla": [
    {
      "name": "Didgeridoo Tutorial",
      "files": [
        [
          "-32-1-1.txt",
          "Part 1"
        ],
        [
          "battleavg/-32-specialbattletips-fly.txt",
          "Minigame tips 1"
        ],
        [
          "battleavg/-32-specialbattletips-spdup.txt",
          "Minigame tips 2"
        ],
        [
          "-32-1-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_1.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Adolescence",
      "files": [
        [
          "-32-2-1.txt",
          "Part 1"
        ],
        [
          "-32-10-4-point12875.txt",
          "Point Event"
        ],
        [
          "-32-2-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_2.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Pioneer",
      "files": [
        [
          "-32-3-1.txt",
          "Part 1"
        ],
        [
          "-32-3-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_3.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Sonic Boom",
      "files": [
        [
          "-32-4-1.txt",
          "Part 1"
        ],
        [
          "-32-12-4-point12932.txt",
          "Point Event"
        ],
        [
          "-32-4-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_4.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Chicken Breast",
      "files": [
        [
          "-32-5-1.txt",
          "Part 1"
        ],
        [
          "-32-13-4-point12945.txt",
          "Point Event"
        ],
        [
          "-32-5-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_5.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Fear of Public Speaking",
      "files": [
        [
          "-32-6-1.txt",
          "Part 1"
        ],
        [
          "-32-6-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_6.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "Truth or Dare",
      "files": [
        [
          "-32-7-1.txt",
          "Part 1"
        ],
        [
          "-32-15-4-point13027.txt",
          "Point Event"
        ],
        [
          "-32-7-2first.txt",
          "Part 2"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_7.txt",
          "Bartender Story"
        ]
      ]
    },
    {
      "name": "The Last Rain In The World",
      "files": [
        [
          "-32-8-1.txt",
          "Part 1"
        ],
        [
          "-32-16-4-point13052.txt",
          "Point Event"
        ],
        [
          "-32-8-4-point12833.txt",
          "Point Event"
        ],
        [
          "-32-8-2first.txt",
          "Part 2"
        ],
        [
          "-32-8-2end.txt",
          "Part 3"
        ]
      ]
    },
    {
      "name": "Bar Story",
      "files": [
        [
          "va11/va11_8.txt",
          "Bartender Story"
        ]
      ]
    }
  ],
  "colab::My Devil's Frontline": [
    {
      "name": "Crossing of World Lines",
      "files": [
        "-46-0-1.txt"
      ]
    },
    {
      "name": "Inter-Dimensional Commission",
      "files": [
        "-46-1-1.txt"
      ]
    },
    {
      "name": "The Client's True Identity",
      "files": [
        "-46-1-2.txt"
      ]
    },
    {
      "name": "Summer, Books, and Shaved Ice",
      "files": [
        "-46-2-1.txt"
      ]
    },
    {
      "name": "Frozen",
      "files": [
        "-46-2-ws-1.txt",
        "-46-2-ws-2.txt"
      ]
    },
    {
      "name": "Girl Beyond Reach",
      "files": [
        "-46-3-1.txt",
        "-46-3-ss-1.txt",
        "-46-3-ss-2.txt",
        "-46-3-ss-3.txt"
      ]
    },
    {
      "name": "Goodbye, Tail",
      "files": [
        "-46-4-1.txt"
      ]
    },
    {
      "name": "Missing Heroine",
      "files": [
        "-46-5-1.txt",
        "-46-5-ss-1.txt"
      ]
    },
    {
      "name": "Jinbocho Without Her",
      "files": [
        "-46-6-1.txt"
      ]
    },
    {
      "name": "Griffin Without Her",
      "files": [
        "-46-6-2.txt"
      ]
    },
    {
      "name": "Devil's Paradise",
      "files": [
        "-46-7-1.txt"
      ]
    },
    {
      "name": "Debt and Oath",
      "files": [
        "-46-7-2.txt"
      ]
    },
    {
      "name": "Plastic Memory",
      "files": [
        "-46-9-1.txt",
        "-46-9-2.txt"
      ]
    },
    {
      "name": "Life in a Bowl",
      "files": [
        "-46-9-3.txt",
        "-46-9-4.txt"
      ]
    },
    {
      "name": "Girl in the Back Alley",
      "files": [
        "-46-9-5.txt",
        "-46-9-6.txt"
      ]
    },
    {
      "name": "The One Who Knocks",
      "files": [
        "-46-9-7.txt",
        "-46-9-8.txt"
      ]
    },
    {
      "name": "The Journey Home",
      "files": [
        "-46-7-3.txt"
      ]
    },
    {
      "name": "Devil in Destitute",
      "files": [
        "-46-8-1.txt"
      ]
    },
    {
      "name": "Eating Shaved Ice 1",
      "files": [
        "-46-2-ss-1.txt"
      ]
    },
    {
      "name": "Eating Shaved Ice 2",
      "files": [
        "-46-2-ss-2.txt"
      ]
    },
    {
      "name": "Eating Shaved Ice 3",
      "files": [
        "-46-2-ss-3.txt"
      ]
    },
    {
      "name": "Eating Shaved Ice 4",
      "files": [
        "-46-2-ss-4.txt"
      ]
    },
    {
      "name": "Eating Shaved Ice 5",
      "files": [
        "-46-2-ss-5.txt"
      ]
    },
    {
      "name": "Afterwards",
      "files": [
        "-46-3-ss-4.txt"
      ]
    }
  ],
  "main::EP. 13.5 Mirror Stage": [
    {
      "name": "Absent",
      "files": [
        "-44-a0-1.txt"
      ]
    },
    {
      "name": "An Arrow in Flight I",
      "files": [
        "-44-a1-1-1.txt"
      ]
    },
    {
      "name": "An Arrow in Flight II",
      "files": [
        "-44-a1-1first.txt"
      ]
    },
    {
      "name": "Torricelli's Trumpet I",
      "files": [
        "-44-a1-2-1.txt"
      ]
    },
    {
      "name": "Torricelli's Trumpet II",
      "files": [
        "-44-a1-2first.txt"
      ]
    },
    {
      "name": "Torricelli's Trumpet III",
      "files": [
        "-44-a1-2-2.txt"
      ]
    },
    {
      "name": "Athena's Owl",
      "files": [
        "-44-a1-3.txt"
      ]
    },
    {
      "name": "Selene's Dream",
      "files": [
        "-44-b0-1.txt"
      ]
    },
    {
      "name": "The Way of What is to Come",
      "files": [
        "-44-b1-1a.txt"
      ]
    },
    {
      "name": "Survival Guide",
      "files": [
        "-44-b1-1b.txt"
      ]
    },
    {
      "name": "Wrestling Snakes I",
      "files": [
        "-44-b1-1first.txt",
        "-44-b1-1-1point.txt",
        "-44-b1-1-2point.txt"
      ]
    },
    {
      "name": "Wrestling Snakes II",
      "files": [
        "-44-b1-1-2.txt"
      ]
    },
    {
      "name": "The Birth of Apate I",
      "files": [
        "-44-b1-2-1.txt"
      ]
    },
    {
      "name": "The Birth of Apate II",
      "files": [
        "-44-b1-2first.txt",
        "-44-b1-2end.txt"
      ]
    },
    {
      "name": "Lurking",
      "files": [
        "-44-b1-2a.txt"
      ]
    },
    {
      "name": "Hemera Points to the Light I",
      "files": [
        "-44-b1-3-1.txt"
      ]
    },
    {
      "name": "Hemera Points to the Light II",
      "files": [
        "-44-b1-3first.txt"
      ]
    },
    {
      "name": "Hemera Points to the Light III",
      "files": [
        "-44-b1-3-2.txt"
      ]
    },
    {
      "name": "Shoulders of a Griffin I",
      "files": [
        "-44-b1-4-1.txt"
      ]
    },
    {
      "name": "Shoulders of a Griffin III",
      "files": [
        "-44-b1-4-2.txt"
      ]
    },
    {
      "name": "Ship of Theseus I",
      "files": [
        "-44-b2-1-1.txt"
      ]
    },
    {
      "name": "Ship of Theseus II",
      "files": [
        "-44-b2-1-a.txt",
        "-44-b2-1-b.txt",
        "-44-b2-1-c.txt",
        "-44-l-c-2-1.txt"
      ]
    },
    {
      "name": "Ship of Theseus III",
      "files": [
        "-44-b2-1-2.txt"
      ]
    },
    {
      "name": "Balls and Vase",
      "files": [
        "-44-a2-1.txt"
      ]
    },
    {
      "name": "Cretan Liar",
      "files": [
        "-44-a2-2.txt"
      ]
    },
    {
      "name": "Reflection",
      "files": [
        "-44-a2-2a.txt"
      ]
    },
    {
      "name": "Cracks",
      "files": [
        "-44-a2-3a.txt"
      ]
    },
    {
      "name": "Ariadne's Clew I",
      "files": [
        "-44-b2-2-1.txt"
      ]
    },
    {
      "name": "One-Sided Recollection",
      "files": [
        "battleavg/-suke-rogue.txt"
      ]
    },
    {
      "name": "Ariadne's Clew III",
      "files": [
        "-44-b2-2-2.txt"
      ]
    },
    {
      "name": "Heraclitus' River I",
      "files": [
        "-44-a2-3-1.txt"
      ]
    },
    {
      "name": "Heraclitus' River II",
      "files": [
        "-44-a2-3first.txt",
        "-44-a2-3-point93393.txt",
        "-44-a2-3-point93555.txt"
      ]
    },
    {
      "name": "Heraclitus' River III",
      "files": [
        "-44-a2-3-2.txt"
      ]
    },
    {
      "name": "The Grain of Millet I",
      "files": [
        "-44-a2-4-1.txt"
      ]
    },
    {
      "name": "The Grain of Millet II",
      "files": [
        "-44-a2-4first.txt"
      ]
    },
    {
      "name": "The Grain of Millet III",
      "files": [
        "-44-a2-4-2.txt"
      ]
    },
    {
      "name": "Night Festival",
      "files": [
        "-44-a2-4a.txt"
      ]
    },
    {
      "name": "Cretan Labyrinth I",
      "files": [
        "-44-b2-3-1.txt"
      ]
    },
    {
      "name": "Cretan Labyrinth II",
      "files": [
        "-44-b2-3-a.txt",
        "-44-b2-3-b.txt",
        "-44-b2-3-c.txt",
        "-44-b2-3-d.txt"
      ]
    },
    {
      "name": "Cretan Labyrinth III",
      "files": [
        "-44-b2-3-2.txt"
      ]
    },
    {
      "name": "The Indecipherable Heart",
      "files": [
        "-44-b2-3a.txt"
      ]
    },
    {
      "name": "The Prisoner's Dilemma I",
      "files": [
        "-44-a2-5-1.txt"
      ]
    },
    {
      "name": "The Prisoner's Dilemma III",
      "files": [
        "-44-a2-5-2.txt"
      ]
    },
    {
      "name": "Flash",
      "files": [
        "-44-a2-5a.txt"
      ]
    },
    {
      "name": "Dreams on the Island of Dia I",
      "files": [
        "-44-b2-4-1.txt"
      ]
    },
    {
      "name": "Dreams on the Island of Dia II",
      "files": [
        "-44-b2-4-2-1point.txt",
        "-44-b2-4-2-2point.txt",
        "-44-b2-4-2-2end.txt"
      ]
    },
    {
      "name": "Dreams on the Island of Dia III",
      "files": [
        "-44-b2-4-3.txt"
      ]
    },
    {
      "name": "Dreams on the Island of Dia IV",
      "files": [
        "-44-b2-4-4.txt"
      ]
    },
    {
      "name": "Cratylus' River I",
      "files": [
        "-44-a3-1-1.txt"
      ]
    },
    {
      "name": "Cratylus' River III",
      "files": [
        "-44-a3-1-2.txt"
      ]
    },
    {
      "name": "Defying the Moerae I",
      "files": [
        "-44-b3-1-1.txt"
      ]
    },
    {
      "name": "Defying the Moerae III",
      "files": [
        "-44-b3-1-2.txt"
      ]
    },
    {
      "name": "Clothos' Thread I",
      "files": [
        "-44-b3-2-1.txt"
      ]
    },
    {
      "name": "Clothos' Thread II",
      "files": [
        "-44-b3-2first.txt"
      ]
    },
    {
      "name": "Clothos' Thread III",
      "files": [
        "-44-b3-2-2.txt"
      ]
    },
    {
      "name": "Achilles and the Tortoise I",
      "files": [
        "-44-a3-2-1.txt"
      ]
    },
    {
      "name": "Achilles and the Tortoise III",
      "files": [
        "-44-a3-2-2.txt"
      ]
    },
    {
      "name": "Lachesis' Measure I",
      "files": [
        "-44-b3-3-1.txt"
      ]
    },
    {
      "name": "Lachesis' Measure II",
      "files": [
        "-44-b3-3first.txt",
        "-44-b3-4-1point.txt",
        "-44-l-c-3-3_b.txt",
        "-44-l-c-3-3_b1.txt"
      ]
    },
    {
      "name": "Lachesis' Measure III",
      "files": [
        "-44-b3-3-2.txt"
      ]
    },
    {
      "name": "Atropos' Shears I",
      "files": [
        "-44-b3-4-1.txt"
      ]
    },
    {
      "name": "Atropos' Shears III",
      "files": [
        "-44-b3-4-2.txt"
      ]
    },
    {
      "name": "Zeno's Circle of Knowledge",
      "files": [
        "-44-a3-3.txt"
      ]
    },
    {
      "name": "Schrödinger's cat",
      "files": [
        "-44-a4-1.txt"
      ]
    },
    {
      "name": "Remembrance",
      "files": [
        "-44-a4-1a.txt"
      ]
    },
    {
      "name": "Pandora's Box I",
      "files": [
        "-44-a4-2-1.txt"
      ]
    },
    {
      "name": "Pandora's Box III",
      "files": [
        "-44-a4-2-2.txt"
      ]
    },
    {
      "name": "Brain in a Vat I",
      "files": [
        "-44-a4-3-1.txt"
      ]
    },
    {
      "name": "Brain in a Vat III",
      "files": [
        "-44-a4-3-2.txt"
      ]
    },
    {
      "name": "Möbius Strip",
      "files": [
        "-44-a4-4.txt"
      ]
    },
    {
      "name": "Nyx's Night I",
      "files": [
        "-44-b4-1-1.txt"
      ]
    },
    {
      "name": "Nyx's Night II",
      "files": [
        "-44-b4-1-2.txt",
        "-44-l-c-4-1_t.txt"
      ]
    },
    {
      "name": "Nyx's Night IV",
      "files": [
        "-44-b4-1-3.txt"
      ]
    },
    {
      "name": "Hypnos' Eyes I",
      "files": [
        "-44-b4-2-1.txt"
      ]
    },
    {
      "name": "Hypnos' Eyes III",
      "files": [
        "-44-b4-2-2.txt"
      ]
    },
    {
      "name": "Thanatos' Kiss I",
      "files": [
        "-44-b4-3-1.txt"
      ]
    },
    {
      "name": "Thanatos' Kiss III",
      "files": [
        "-44-b4-3-2.txt"
      ]
    },
    {
      "name": "Chaos' Abyss I",
      "files": [
        "-44-b4-4-1.txt"
      ]
    },
    {
      "name": "Chaos' Abyss II",
      "files": [
        "-44-b4-4first.txt"
      ]
    },
    {
      "name": "Chaos' Abyss III",
      "files": [
        "-44-b4-4-2.txt"
      ]
    },
    {
      "name": "Post-credits",
      "files": [
        "-44-b4-4-2-postcredits.txt"
      ]
    },
    {
      "name": "AM 10:00",
      "files": [
        "-44-n-0.txt"
      ]
    },
    {
      "name": "PM 08:03",
      "files": [
        "-44-n-0-a.txt"
      ]
    },
    {
      "name": "PM 10:00",
      "files": [
        "-44-n-1.txt"
      ]
    },
    {
      "name": "PM 04:35",
      "files": [
        "-44-n-1-a.txt"
      ]
    },
    {
      "name": "AM 10:00",
      "files": [
        "-44-n-2-1.txt"
      ]
    },
    {
      "name": "PM 06:30",
      "files": [
        "-44-n-2-2.txt"
      ]
    },
    {
      "name": "PM 11:07",
      "files": [
        "-44-n-2-a.txt"
      ]
    },
    {
      "name": "AM 10:00",
      "files": [
        "-44-n-3-1.txt"
      ]
    },
    {
      "name": "PM 03:03",
      "files": [
        "-44-n-3-a.txt"
      ]
    },
    {
      "name": "PM 11:01",
      "files": [
        "-44-n-3-b.txt"
      ]
    },
    {
      "name": "AM 08:06",
      "files": [
        "-44-n-4-a.txt"
      ]
    },
    {
      "name": "AM 11:05",
      "files": [
        "-44-n-4-b.txt"
      ]
    },
    {
      "name": "PM 06:09",
      "files": [
        "-44-n-4-c.txt"
      ]
    },
    {
      "name": "PM 11:01",
      "files": [
        "-44-n-4-d.txt"
      ]
    }
  ],
  "colab::Operation Rabbit Hunt": [
    {
      "name": "St. Elmo",
      "files": [
        "-8-1-1.txt",
        "-8-1-2first.txt"
      ]
    },
    {
      "name": "T-Doll Annihilation",
      "files": [
        "-8-2-1.txt",
        "-8-2-2first.txt",
        "-8-2-2end.txt"
      ]
    },
    {
      "name": "Hunting Game",
      "files": [
        "-8-3-1.txt",
        "-8-3-2first.txt"
      ]
    },
    {
      "name": "Operation Rabbit Hunt",
      "files": [
        "-8-4-1.txt",
        "-8-4-2first.txt",
        "-8-4-2end.txt"
      ]
    }
  ],
  "colab::Only Master": [
    {
      "name": "The Honkai Descends",
      "files": [
        "-14-1-1.txt",
        "-14-1-4-point4968.txt",
        "-14-1-2first.txt"
      ]
    },
    {
      "name": "Curiousity Killed The Cat",
      "files": [
        "-14-2-1.txt",
        "-14-2-2first.txt"
      ]
    },
    {
      "name": "Kiana Sorties",
      "files": [
        "-14-3-1.txt",
        "-14-3-2first.txt"
      ]
    },
    {
      "name": "Entry Forbidden",
      "files": [
        "-14-4-1.txt",
        "-14-4-2first.txt",
        "-14-4-2end.txt"
      ]
    },
    {
      "name": "Inauspicious Lightning",
      "files": [
        "-15-1-1.txt",
        "-15-1-2first.txt"
      ]
    },
    {
      "name": "Swelling Desire",
      "files": [
        "-15-2-1.txt",
        "-15-2-2first.txt",
        "-15-2-2end.txt"
      ]
    },
    {
      "name": "Resentment",
      "files": [
        "-15-3-1.txt",
        "-15-3-2first.txt"
      ]
    },
    {
      "name": "If Only, One Day...",
      "files": [
        "-15-4-1.txt",
        "-15-4-2first.txt",
        "-15-4-2end.txt"
      ]
    }
  ]
};

export const PLAYLIST_NODE_RENAMES: Record<string, Record<string, string>> = {
  "main::EP. 1 Night Stage": {
    "1-1-1n.txt": "Petite Courier I"
  },
  "colab::Through the Looking-Glass": {
    "-64-3-3.txt": "Earl Grey Gin"
  },
  "main::EP. 15.8 Virtual Pair": {
    "-76-a-16.txt": "Reichenbach's Symphony I",
    "-76-a-18.txt": "Reichenbach's Symphony II"
  },
  "main::EP. 13.95 Eclipses & Saros": {
    "-56-15-point3.txt": "Third Contact"
  },
  "main::EP. 12.5 Polarized Light": {
    "-36-5-1.txt": "Unfathomable Singularity"
  },
  "main::EP. 15.3 Zero Charge": {
    "-70-a-4.txt": "Doppelgänger"
  },
  "main::EP. 13.5 Mirror Stage": {
    "-44-b1-1a.txt": "The Way of What is to Come",
    "-44-b3-2-1.txt": "Clothos' Thread I",
    "-44-b3-2first.txt": "Clothos' Thread II",
    "-44-b3-2-2.txt": "Clothos' Thread III",
    "-44-a4-1.txt": "Schrödinger's cat",
    "-44-n-0.txt": "AM 10:00",
    "-44-n-0-a.txt": "PM 08:03",
    "-44-n-1.txt": "PM 10:00",
    "-44-n-1-a.txt": "PM 04:35",
    "-44-n-2-1.txt": "AM 10:00",
    "-44-n-2-2.txt": "PM 06:30",
    "-44-n-2-a.txt": "PM 11:07",
    "-44-n-3-1.txt": "AM 10:00",
    "-44-n-3-a.txt": "PM 03:03",
    "-44-n-3-b.txt": "PM 11:01",
    "-44-n-4-a.txt": "AM 08:06",
    "-44-n-4-b.txt": "AM 11:05",
    "-44-n-4-c.txt": "PM 06:09",
    "-44-n-4-d.txt": "PM 11:01"
  },
  "main::EP. 15.7 Roche Limit": {
    "-75-a-2.txt": "Tokarev's Memory I",
    "-75-a-8.txt": "Tokarev's Memory II",
    "-75-a-18.txt": "Tokarev's Memory III",
    "-75-a-24.txt": "Tokarev's Memory IV",
    "-75-a-14.txt": "White Zone"
  },
  "main::EP. 10.5 Singularity": {
    "-16-4-1.txt": "Stroke Dead-Center I",
    "-16-5-2first.txt": "Stroke Dead-Center II",
    "-16-6-2first.txt": "Stroke Dead-Center III",
    "-16-7-2first.txt": "Stroke Dead-Center IV",
    "-16-8-4-point5627.txt": "Compression Initiates I",
    "-16-9-2first.txt": "Compression Initiates II",
    "-16-10-1.txt": "Compression Initiates III",
    "-16-11-2first.txt": "Compression Initiates IV",
    "-16-12-2first.txt": "Re-Ignition I",
    "-16-13-2first.txt": "Re-Ignition II",
    "-16-14-2first.txt": "Re-Ignition III",
    "-16-15-2first.txt": "Re-Ignition IV",
    "-17-14-1.txt": "Minor Pieces Draw I",
    "-17-15-1.txt": "Minor Pieces Draw II",
    "-17-16-1.txt": "Minor Pieces Draw III",
    "-17-17-1.txt": "Minor Pieces Draw IV",
    "battleavg/-18-day3-6b.txt": "Second Moon"
  },
  "colab::Dream Theater": {
    "-38-4-1first.txt": "Honest Pinocchio",
    "-38-4-1end.txt": "Promised Dawn",
    "-38-5-1first.txt": "Garden of Old",
    "-38-5-1end.txt": "Hai capito",
    "-38-6-1first.txt": "That which must be protected"
  },
  "colab::Bounty Feast": {
    "-43-0-1.txt": "The Night Before",
    "-43-1-1.txt": "Hudson Refugee Camp",
    "-43-2-1.txt": "New York Public Library",
    "-43-3-1.txt": "Grand Central Terminal",
    "-43-4-1.txt": "Dark Zone",
    "-43-5-1.txt": "Extraction Point",
    "-43-a-1.txt": "Connection Successful",
    "-43-b-1.txt": "Chug It!",
    "-43-b-2.txt": "Pickled Cucumber!",
    "-43-b-3.txt": "Big Ivan!",
    "-43-c-1.txt": "Stir the Ingredients",
    "-43-c-2.txt": "Cut and Decorate",
    "-43-c-3.txt": "Story of Baking",
    "-43-d-1.txt": "Alcohol Detector",
    "-43-d-2.txt": "Scales of Justice",
    "-43-e-1.txt": "A Small Target",
    "-43-e-2.txt": "A Large Target",
    "-43-f-1.txt": "Hide Behind the Wall!",
    "-43-f-2.txt": "Hide Inside the Bushes!",
    "-43-f-3.txt": "Hide Inside the Bug!"
  },
  "main::EP. 15.9 Quantum Fluctuation": {
    "-77-a-2.txt": "\"All The Lights in the Sky Are Stars\"",
    "-77-a-4.txt": "\"New World\"",
    "-77-a-6.txt": "\"Past The Infinite Darkness\"",
    "-77-a-8.txt": "\"Achievement Point\"",
    "-77-a-10.txt": "\"The Real Folk Blues, Part I\"",
    "-77-a-12.txt": "\"The Real Folk Blues, Part II\"",
    "-77-a-14.txt": "\"The Vision of Youth\"",
    "-77-a-16.txt": "\"Coming of the Promised Day\"",
    "-77-a-18.txt": "\"My Very Best Friend\"",
    "-77-a-20.txt": "\"The Challengers\"",
    "-77-a-22.txt": "\"Eclipse\"",
    "-77-a-24.txt": "\"Hellfire\"",
    "-77-a-26.txt": "\"Awakening\"",
    "-77-a-28.txt": "\"Initialize\"",
    "-77-a-30.txt": "\"Farewell To Tenderness\"",
    "-77-a-32.txt": "\"From the New World\"",
    "-77-a-34.txt": "\"Seeing A Dream Through to the End\"",
    "-77-a-44.txt": "\"Journey's End\"",
    "-77-a-46.txt": "\"Perfect World\"",
    "-77-a-48.txt": "\"Re;\""
  },
  "main::EP. 13.9 Longitudinal Strain": {
    "-54-c-8point1.txt": "Torna a Surriento",
    "-54-o-7.txt": "Door to First-Class Carriage"
  },
  "main::EP. 14 Slow Shock": {
    "-58-start.txt": "Black Iris",
    "-58-1-a1.txt": "In the Wild North",
    "-58-1-a2.txt": "Beech Grove I",
    "-58-1-a4.txt": "Stag Beetle",
    "-58-1-a6.txt": "Morning Sunlight on the Snow",
    "-58-1-a7.txt": "The Pontine Marshes at Sunset",
    "-58-1-b1.txt": "Evening; Red Tree",
    "-58-1-b3.txt": "Gray Tree",
    "-58-1-b5.txt": "Tableau No. 1",
    "-58-1-b6.txt": "Wing of a Blue Roller",
    "-58-1-c1.txt": "The Swan, Group IX No. 1",
    "-58-1-c2.txt": "Sunlight in the Blue Room",
    "-58-1-c3.txt": "The Angelus",
    "-58-1-c4.txt": "Blown Away",
    "-58-1-c6.txt": "The Goldfinch",
    "-58-1-c8.txt": "The Swan, Group IX No. 6",
    "-58-1-d1.txt": "Harmony in Blue and Silver",
    "-58-1-d2.txt": "Fiddler on the Roof",
    "-58-1-d3-point1.txt": "Isle of the Dead",
    "-58-1-d4.txt": "The Wave",
    "-58-1-d5.txt": "Clock with Blue Wing",
    "-58-1-d6-point1.txt": "Death and Life",
    "-58-1-d7.txt": "Moonlit Night on the Dnipro",
    "-58-2-r1.txt": "Tree of Life",
    "-58-2-t1.txt": "Central Control Room Monitor",
    "-58-2-t2.txt": "Operating Table",
    "-58-2-r3.txt": "Left Turn-Right Turn",
    "-58-2-t3.txt": "Pass Box",
    "-58-2-t4.txt": "Purifier",
    "-58-2-r4.txt": "Girl Before a Mirror",
    "-58-3-f1.txt": "The Red Rider",
    "-58-3-f2.txt": "Wanderer above the Sea of Fog",
    "-58-3-f4.txt": "Arrangement in Grey and Black",
    "-58-3-f5.txt": "Allegory of Sculpture",
    "-58-3-f7.txt": "The Son of Man",
    "-58-3-f8.txt": "The Persistence of Memory",
    "-58-3-f10.txt": "White on White",
    "-58-3-f11.txt": "The Crossing of the Red Sea",
    "-58-3-f13.txt": "The Deluge",
    "-58-3-f14.txt": "Knight, Death and the Devil",
    "-58-3-f16.txt": "Death and Fire",
    "-58-3-f17.txt": "Black Cross",
    "-58-3-f19.txt": "Altarpiece No. 1",
    "-58-3-f20.txt": "Sunset",
    "-58-s1-1.txt": "Platform",
    "-58-s1-2.txt": "Passage Below the Platform",
    "-58-s2-1.txt": "Eastern Tower, Great Hall",
    "-58-s2-2.txt": "Eastern Tower, Level 2 (East)",
    "-58-s2-3.txt": "Eastern Tower, Level 3 (West)",
    "-58-s3-1.txt": "Bee Sting System",
    "-58-s3-2.txt": "Eastern Tower, Level 32",
    "-58-s3-3.txt": "Eastern Tower, Level 37",
    "-58-s3-4.txt": "Eastern Tower, Level 40",
    "-58-s4-1.txt": "Relic Experiment Area",
    "-58-s4-2.txt": "Control Center",
    "-58-s4-3.txt": "Visual Simulation Area",
    "-58-s4-4.txt": "Projection Experiment Area",
    "-58-s5.txt": "Operation Level",
    "-58-s6.txt": "Secret Corridor"
  },
  "colab::Lorenz Butterfly": {
    "-73-e-4.txt": "The Unfading White Garb",
    "-73-e-6.txt": "Glistening Ashes",
    "-73-d-2.txt": "The Gold-Hungry Rat",
    "-73-d-4.txt": "The Executor",
    "-73-d-6.txt": "Who Is the Fish",
    "-73-h-2.txt": "Private Execution",
    "-73-h-4.txt": "Beyond Offense",
    "-73-h-6.txt": "Bullet Holes Never Heal",
    "-73-e3-begin.txt": "The Unexpected Suspect"
  },
  "colab::My Devil's Frontline": {
    "-46-2-ws-1.txt": "Frozen"
  },
  "main::EP. 13.75 Poincaré Recurrence": {
    "-48-1-0.txt": "Decreasing Entropy ①",
    "-48-1-1.txt": "Decreasing Entropy ②",
    "-48-1-3.txt": "Decreasing Entropy ④",
    "-48-1-4.txt": "Decreasing Entropy ⑤",
    "-48-1-6.txt": "Decreasing Entropy ⑦",
    "-48-1-7.txt": "Decreasing Entropy ⑧",
    "-48-1-9.txt": "Decreasing Entropy ⑩",
    "-48-1-10.txt": "Decreasing Entropy ⑪",
    "-48-1-12.txt": "Decreasing Entropy ⑫",
    "-48-1-13.txt": "Decreasing Entropy ⑭",
    "-48-1-14.txt": "Decreasing Entropy ⑮",
    "-48-2-1.txt": "Rekindling Starlight I",
    "-48-2-2.txt": "Rekindling Starlight II",
    "-48-2-4.txt": "Rekindling Starlight IV",
    "-48-2-5.txt": "Rekindling Starlight V",
    "-48-2-6.txt": "Rekindling Starlight VI",
    "-48-2-8.txt": "Rekindling Starlight VIII",
    "-48-2-9.txt": "Rekindling Starlight IX",
    "-48-2-11.txt": "Rekindling Starlight XI",
    "-48-2-12.txt": "Rekindling Starlight XII",
    "-48-2-14.txt": "Rekindling Starlight XIV",
    "-48-2-15.txt": "Rekindling Starlight XV",
    "-48-3-1.txt": "Reversing Entropy IA",
    "-48-3-2.txt": "Reversing Entropy IIA",
    "-48-3-4.txt": "Reversing Entropy IVB",
    "-48-3-5.txt": "Reversing Entropy VB",
    "-48-3-6.txt": "Reversing Entropy VIB",
    "-48-3-8.txt": "Reversing Entropy IB",
    "-48-3-9.txt": "Reversing Entropy IIB",
    "-48-3-10.txt": "Reversing Entropy IIIA",
    "-48-3-12.txt": "Reversing Entropy VA",
    "-48-3-14.txt": "Reversing Entropy VIIA",
    "-48-4-1.txt": "Falling Star Alpha",
    "-48-4-2.txt": "Falling Star Beta",
    "-48-4-3.txt": "Falling Star Gamma",
    "-48-4-5.txt": "Falling Star Epsilon",
    "-48-4-7.txt": "Falling Star Eta",
    "-48-4-9.txt": "Falling Star Iota",
    "-48-4-11.txt": "Falling Star Lambda",
    "-48-4-12.txt": "Falling Star Mu",
    "-48-4-13.txt": "Falling Star Nu",
    "-48-5-1.txt": "Darkest Decline 1",
    "-48-5-3.txt": "Darkest Decline 11",
    "-48-5-5.txt": "Darkest Decline 101",
    "-48-5-6.txt": "Darkest Decline 110",
    "-48-5-7-point.txt": "Darkest Decline 111",
    "-48-5-8.txt": "Darkest Decline 1000",
    "-48-5-10.txt": "Darkest Decline 1010",
    "-48-6-1.txt": "Endgame Chaos Pico",
    "-48-6-2.txt": "Endgame Chaos Nano",
    "-48-6-4.txt": "Endgame Chaos Milli",
    "-48-6-6.txt": "Endgame Chaos Deci",
    "-48-6-7.txt": "Endgame Chaos Deca",
    "-48-6-9.txt": "Endgame Chaos Kilo",
    "-48-6-10-point.txt": "Endgame Chaos Mega",
    "-48-6-11.txt": "Endgame Chaos Giga",
    "-48-6-12.txt": "Endgame Chaos Tera"
  },

};

export interface PlaylistTree {
  edges: [string, string][];
  groups: string[][];
  /**
   * False for independent optional lanes that deliberately stay disconnected
   * from the main tree. Default authored trees are nested as one conversation.
   */
  nested?: boolean;
  /** Empty selector/convergence hubs between parts (no local script). */
  virtualNodes?: { key: string; label: string }[];
}

export const PLAYLIST_TREES: Record<string, PlaylistTree> = {
  "main::EP. 10.5 Singularity": {
    "edges": [
      [
        "-16-2-1.txt",
        "-16-3-1.txt"
      ],
      [
        "-16-3-1.txt",
        "-16-4-1.txt"
      ],
      [
        "-16-4-1.txt",
        "-16-5-2first.txt"
      ],
      [
        "-16-5-2first.txt",
        "-16-6-2first.txt"
      ],
      [
        "-16-6-2first.txt",
        "-16-7-2first.txt"
      ],
      [
        "-16-7-2first.txt",
        "-16-16-1.txt"
      ],
      [
        "-16-3-1.txt",
        "-16-8-4-point5627.txt"
      ],
      [
        "-16-8-4-point5627.txt",
        "-16-9-2first.txt"
      ],
      [
        "-16-9-2first.txt",
        "-16-10-1.txt"
      ],
      [
        "-16-10-1.txt",
        "-16-11-2first.txt"
      ],
      [
        "-16-11-2first.txt",
        "-16-16-1.txt"
      ],
      [
        "-16-10-1.txt",
        "-16-12-2first.txt"
      ],
      [
        "-16-12-2first.txt",
        "-16-13-2first.txt"
      ],
      [
        "-16-13-2first.txt",
        "-16-14-2first.txt"
      ],
      [
        "-16-14-2first.txt",
        "-16-15-2first.txt"
      ],
      [
        "-16-15-2first.txt",
        "-16-16-1.txt"
      ],
      [
        "-16-16-1.txt",
        "-17-1-1.txt"
      ],
      [
        "-17-1-1.txt",
        "-17-2-1.txt"
      ],
      [
        "-17-2-1.txt",
        "-17-3-1.txt"
      ],
      [
        "-17-3-1.txt",
        "-17-4-1.txt"
      ],
      [
        "-17-4-1.txt",
        "-17-5-2first.txt"
      ],
      [
        "-17-5-2first.txt",
        "-17-18-1.txt"
      ],
      [
        "-17-4-1.txt",
        "-17-6-2first.txt"
      ],
      [
        "-17-6-2first.txt",
        "-17-7-2first.txt"
      ],
      [
        "-17-7-2first.txt",
        "-17-8-2first.txt"
      ],
      [
        "-17-8-2first.txt",
        "-17-9-2first.txt"
      ],
      [
        "-17-9-2first.txt",
        "-17-18-1.txt"
      ],
      [
        "-17-1-1.txt",
        "-17-10-1.txt"
      ],
      [
        "-17-10-1.txt",
        "-17-11-1.txt"
      ],
      [
        "-17-11-1.txt",
        "-17-12-2first.txt"
      ],
      [
        "-17-12-2first.txt",
        "-17-13-1.txt"
      ],
      [
        "-17-13-1.txt",
        "-17-18-1.txt"
      ],
      [
        "-17-12-2first.txt",
        "-17-14-1.txt"
      ],
      [
        "-17-14-1.txt",
        "-17-15-1.txt"
      ],
      [
        "-17-15-1.txt",
        "-17-16-1.txt"
      ],
      [
        "-17-16-1.txt",
        "-17-17-1.txt"
      ],
      [
        "-17-17-1.txt",
        "-17-18-1.txt"
      ],
      [
        "-17-18-1.txt",
        "-18-1-1.txt"
      ],
      [
        "-18-1-1.txt",
        "-18-2-1.txt"
      ],
      [
        "-18-2-1.txt",
        "-18-3-1.txt"
      ],
      [
        "-18-3-1.txt",
        "-18-4-1.txt"
      ],
      [
        "-18-4-1.txt",
        "-18-5-1.txt"
      ],
      [
        "-18-5-1.txt",
        "-18-6-1.txt"
      ],
      [
        "-18-6-1.txt",
        "battleavg/-18-day3-6b.txt"
      ],
      [
        "battleavg/-18-day3-6b.txt",
        "-18-7-1.txt"
      ],
      [
        "-18-7-1.txt",
        "-18-8-1.txt"
      ]
    ],
    "groups": [
      [
        "-16-2-1.txt"
      ]
    ]
  },
  "main::EP. 13.8 Fixed Point": {
    "edges": [
      [
        "-51-1-1.txt",
        "-51-1-2.txt"
      ],
      [
        "-51-1-2.txt",
        "-51-1-3.txt"
      ],
      [
        "-51-1-3.txt",
        "-51-1-4.txt"
      ],
      [
        "-51-1-4.txt",
        "-51-ext-1-1.txt"
      ],
      [
        "-51-ext-1-1.txt",
        "-51-1-6.txt"
      ],
      [
        "-51-1-6.txt",
        "-51-1-8.txt"
      ],
      [
        "-51-1-8.txt",
        "-51-2-1.txt"
      ],
      [
        "-51-2-1.txt",
        "-51-2-3.txt"
      ],
      [
        "-51-2-3.txt",
        "-51-2-5.txt"
      ],
      [
        "-51-2-5.txt",
        "-51-2-7.txt"
      ],
      [
        "-51-2-7.txt",
        "-51-2-8.txt"
      ],
      [
        "-51-2-8.txt",
        "-51-3-1.txt"
      ],
      [
        "-51-3-1.txt",
        "-51-3-3.txt"
      ],
      [
        "-51-3-3.txt",
        "-51-3-5.txt"
      ],
      [
        "-51-3-5.txt",
        "-51-3-7.txt"
      ],
      [
        "-51-3-7.txt",
        "-51-3-8.txt"
      ],
      [
        "-51-3-8.txt",
        "-51-3-10.txt"
      ],
      [
        "-51-3-10.txt",
        "-51-3-12.txt"
      ],
      [
        "-51-3-12.txt",
        "-51-4-1.txt"
      ],
      [
        "-51-4-1.txt",
        "-51-4-2.txt"
      ],
      [
        "-51-4-2.txt",
        "-51-4-3.txt"
      ],
      [
        "-51-4-3.txt",
        "-51-4-5.txt"
      ],
      [
        "-51-4-5.txt",
        "-51-4-7.txt"
      ],
      [
        "-51-4-7.txt",
        "-51-4-9.txt"
      ],
      [
        "-51-4-9.txt",
        "-51-4-11.txt"
      ],
      [
        "-51-4-11.txt",
        "-51-4-13.txt"
      ],
      [
        "-51-4-13.txt",
        "-51-4-14.txt"
      ],
      [
        "-51-4-14.txt",
        "-51-4-14-postcredits.txt"
      ],
      [
        "-51-4-14-postcredits.txt",
        "-51-slg-mission-1.txt"
      ],
      [
        "-51-slg-mission-1.txt",
        "-51-slg-mission-2.txt"
      ],
      [
        "-51-slg-mission-2.txt",
        "-51-slg-mission-3.txt"
      ],
      [
        "-51-slg-mission-3.txt",
        "-51-slg-mission-4.txt"
      ],
      [
        "-51-slg-mission-4.txt",
        "-51-4-2-tip.txt"
      ],
      [
        "-51-4-2-tip.txt",
        "-51-4-3-ss.txt"
      ],
      [
        "-51-4-3-ss.txt",
        "-51-4-4-ponit1.txt"
      ],
      [
        "-51-4-4-ponit1.txt",
        "-51-4-4-ponit3.txt"
      ],
      [
        "-51-4-4-ponit3.txt",
        "-51-4-5-tip1.txt"
      ]
    ],
    "groups": [
      [
        "-51-1-1.txt"
      ]
    ]
  },
  "colab::Valhalla": {
    "edges": [
      [
        "-32-1-1.txt",
        "va11/va11_1.txt"
      ],
      [
        "va11/va11_1.txt",
        "-32-2-1.txt"
      ],
      [
        "-32-2-1.txt",
        "va11/va11_2.txt"
      ],
      [
        "va11/va11_2.txt",
        "-32-3-1.txt"
      ],
      [
        "-32-3-1.txt",
        "va11/va11_3.txt"
      ],
      [
        "va11/va11_3.txt",
        "-32-4-1.txt"
      ],
      [
        "-32-4-1.txt",
        "va11/va11_4.txt"
      ],
      [
        "va11/va11_4.txt",
        "-32-5-1.txt"
      ],
      [
        "-32-5-1.txt",
        "va11/va11_5.txt"
      ],
      [
        "va11/va11_5.txt",
        "-32-6-1.txt"
      ],
      [
        "-32-6-1.txt",
        "va11/va11_6.txt"
      ],
      [
        "va11/va11_6.txt",
        "-32-7-1.txt"
      ],
      [
        "-32-7-1.txt",
        "va11/va11_7.txt"
      ],
      [
        "va11/va11_7.txt",
        "-32-8-1.txt"
      ],
      [
        "-32-8-1.txt",
        "va11/va11_8.txt"
      ]
    ],
    "groups": [
      [
        "-32-1-1.txt"
      ]
    ]
  },
  "colab::My Devil's Frontline": {
    "edges": [
      [
        "-46-0-1.txt",
        "-46-1-1.txt"
      ],
      [
        "-46-1-1.txt",
        "-46-1-2.txt"
      ],
      [
        "-46-1-2.txt",
        "-46-2-1.txt"
      ],
      [
        "-46-2-1.txt",
        "-46-2-ws-1.txt"
      ],
      [
        "-46-2-ws-1.txt",
        "-46-3-1.txt"
      ],
      [
        "-46-3-1.txt",
        "-46-4-1.txt"
      ],
      [
        "-46-4-1.txt",
        "-46-5-1.txt"
      ],
      [
        "-46-5-1.txt",
        "-46-6-1.txt"
      ],
      [
        "-46-6-1.txt",
        "-46-6-2.txt"
      ],
      [
        "-46-6-2.txt",
        "-46-7-1.txt"
      ],
      [
        "-46-7-1.txt",
        "-46-7-2.txt"
      ],
      [
        "-46-7-2.txt",
        "-46-9-1.txt"
      ],
      [
        "-46-7-2.txt",
        "-46-9-3.txt"
      ],
      [
        "-46-7-2.txt",
        "-46-9-5.txt"
      ],
      [
        "-46-7-2.txt",
        "-46-9-7.txt"
      ],
      [
        "-46-9-1.txt",
        "-46-7-3.txt"
      ],
      [
        "-46-9-3.txt",
        "-46-7-3.txt"
      ],
      [
        "-46-9-5.txt",
        "-46-7-3.txt"
      ],
      [
        "-46-9-7.txt",
        "-46-7-3.txt"
      ],
      [
        "-46-7-3.txt",
        "-46-8-1.txt"
      ],
      [
        "-46-8-1.txt",
        "-46-2-ss-1.txt"
      ],
      [
        "-46-2-ss-1.txt",
        "-46-2-ss-2.txt"
      ],
      [
        "-46-2-ss-2.txt",
        "-46-2-ss-3.txt"
      ],
      [
        "-46-2-ss-3.txt",
        "-46-2-ss-4.txt"
      ],
      [
        "-46-2-ss-4.txt",
        "-46-2-ss-5.txt"
      ],
      [
        "-46-2-ss-5.txt",
        "-46-3-ss-4.txt"
      ]
    ],
    "groups": [
      [
        "-46-0-1.txt"
      ]
    ]
  },
  "colab::Dream Theater": {
    "edges": [
      [
        "-38-0-1.txt",
        "-38-1-1.txt"
      ],
      [
        "-38-1-1.txt",
        "-38-2-1.txt"
      ],
      [
        "-38-2-1.txt",
        "-38-2-3.txt"
      ],
      [
        "-38-2-3.txt",
        "-38-3-1.txt"
      ],
      [
        "-38-3-1.txt",
        "-38-3-1first.txt"
      ],
      [
        "-38-3-1first.txt",
        "-38-3-3.txt"
      ],
      [
        "-38-3-3.txt",
        "battleavg/-38-specialbattletips.txt"
      ],
      [
        "battleavg/-38-specialbattletips.txt",
        "-38-4-1first.txt"
      ],
      [
        "-38-4-1first.txt",
        "-38-4-1end.txt"
      ],
      [
        "-38-4-1end.txt",
        "-38-5-1first.txt"
      ],
      [
        "-38-5-1first.txt",
        "-38-5-1end.txt"
      ],
      [
        "-38-5-1end.txt",
        "-38-6-1first.txt"
      ],
      [
        "-38-6-1first.txt",
        "-38-7-1.txt"
      ]
    ],
    "groups": [
      [
        "-38-0-1.txt"
      ]
    ]
  },
  "colab::Bounty Feast": {
    "edges": [
      [
        "-43-0-1.txt",
        "-43-1-1.txt"
      ],
      [
        "-43-1-1.txt",
        "-43-2-1.txt"
      ],
      [
        "-43-2-1.txt",
        "-43-3-1.txt"
      ],
      [
        "-43-3-1.txt",
        "-43-4-1.txt"
      ],
      [
        "-43-4-1.txt",
        "-43-5-1.txt"
      ],
      [
        "-43-5-1.txt",
        "-43-a-1.txt"
      ],
      [
        "-43-a-1.txt",
        "-43-d-1.txt"
      ],
      [
        "-43-d-1.txt",
        "-43-d-2.txt"
      ],
      [
        "-43-d-2.txt",
        "-43-e-1.txt"
      ],
      [
        "-43-e-1.txt",
        "-43-e-2.txt"
      ],
      [
        "-43-e-2.txt",
        "-43-c-1.txt"
      ],
      [
        "-43-c-1.txt",
        "-43-c-2.txt"
      ],
      [
        "-43-c-2.txt",
        "-43-c-3.txt"
      ],
      [
        "-43-c-3.txt",
        "-43-b-1.txt"
      ],
      [
        "-43-b-1.txt",
        "-43-b-2.txt"
      ],
      [
        "-43-b-2.txt",
        "-43-b-3.txt"
      ],
      [
        "-43-b-3.txt",
        "-43-f-1.txt"
      ],
      [
        "-43-f-1.txt",
        "-43-f-2.txt"
      ],
      [
        "-43-f-2.txt",
        "-43-f-3.txt"
      ]
    ],
    "groups": [
      [
        "-43-0-1.txt"
      ]
    ]
  },
  "main::EP. 15.3 Zero Charge": {
    "edges": [
      [
        "-70-a-2.txt",
        "-70-a-4.txt"
      ],
      [
        "-70-a-4.txt",
        "-70-s-1.txt"
      ],
      [
        "-70-s-1.txt",
        "-70-a-6.txt"
      ],
      [
        "-70-a-6.txt",
        "-70-a-8.txt"
      ],
      [
        "-70-a-8.txt",
        "-70-s-2.txt"
      ],
      [
        "-70-s-2.txt",
        "-70-a-10.txt"
      ],
      [
        "-70-a-10.txt",
        "-70-a-12.txt"
      ],
      [
        "-70-a-12.txt",
        "-70-s-3.txt"
      ],
      [
        "-70-s-3.txt",
        "-70-a-14.txt"
      ],
      [
        "-70-a-14.txt",
        "-70-a-16.txt"
      ],
      [
        "-70-a-16.txt",
        "-70-s-4.txt"
      ],
      [
        "-70-s-4.txt",
        "-70-a-18.txt"
      ],
      [
        "-70-a-18.txt",
        "-70-a-20.txt"
      ],
      [
        "-70-a-20.txt",
        "-70-s-5.txt"
      ],
      [
        "-70-s-5.txt",
        "-70-a-22.txt"
      ],
      [
        "-70-a-22.txt",
        "-70-e-1.txt"
      ]
    ],
    "groups": [
      [
        "-70-a-2.txt"
      ]
    ]
  },
  "main::EP. 15.4 Angular Gyrus": {
    "edges": [
      [
        "-71-a-2.txt",
        "-71-a-4.txt"
      ],
      [
        "-71-a-4.txt",
        "-71-a-6.txt"
      ],
      [
        "-71-a-6.txt",
        "-71-a-8.txt"
      ],
      [
        "-71-a-8.txt",
        "-71-s-1.txt"
      ],
      [
        "-71-s-1.txt",
        "-71-a-10.txt"
      ],
      [
        "-71-a-10.txt",
        "-71-a-12.txt"
      ],
      [
        "-71-a-12.txt",
        "-71-s-2.txt"
      ],
      [
        "-71-s-2.txt",
        "-71-a-14.txt"
      ],
      [
        "-71-a-14.txt",
        "-71-a-16.txt"
      ],
      [
        "-71-a-16.txt",
        "-71-a-18.txt"
      ],
      [
        "-71-a-18.txt",
        "-71-s-3.txt"
      ],
      [
        "-71-s-3.txt",
        "-71-a-20.txt"
      ],
      [
        "-71-a-20.txt",
        "-71-a-22.txt"
      ],
      [
        "-71-a-22.txt",
        "-71-s-4.txt"
      ],
      [
        "-71-s-4.txt",
        "-71-a-24.txt"
      ],
      [
        "-71-a-24.txt",
        "-71-a-26.txt"
      ],
      [
        "-71-a-26.txt",
        "-71-s-5.txt"
      ],
      [
        "-71-s-5.txt",
        "-71-a-28.txt"
      ],
      [
        "-71-a-28.txt",
        "-71-a-30.txt"
      ]
    ],
    "groups": [
      [
        "-71-a-2.txt"
      ]
    ]
  },
  "main::EP. 15.2 Cartesian Theater": {
    "edges": [
      [
        "-69-a-2.txt",
        "-69-a-4.txt"
      ],
      [
        "-69-a-4.txt",
        "-69-s-1.txt"
      ],
      [
        "-69-s-1.txt",
        "-69-a-6.txt"
      ],
      [
        "-69-a-6.txt",
        "-69-a-8.txt"
      ],
      [
        "-69-a-8.txt",
        "-69-s-2.txt"
      ],
      [
        "-69-s-2.txt",
        "-69-a-10.txt"
      ],
      [
        "-69-a-10.txt",
        "-69-a-12.txt"
      ],
      [
        "-69-a-12.txt",
        "-69-s-3.txt"
      ],
      [
        "-69-s-3.txt",
        "-69-a-14.txt"
      ],
      [
        "-69-a-14.txt",
        "-69-a-16.txt"
      ],
      [
        "-69-a-16.txt",
        "-69-a-18.txt"
      ],
      [
        "-69-a-18.txt",
        "-69-s-4.txt"
      ],
      [
        "-69-s-4.txt",
        "-69-a-20.txt"
      ],
      [
        "-69-a-20.txt",
        "-69-s-5.txt"
      ],
      [
        "-69-s-5.txt",
        "-69-a-22.txt"
      ],
      [
        "-69-a-22.txt",
        "-69-a-24.txt"
      ],
      [
        "-69-a-24.txt",
        "-69-e-1.txt"
      ]
    ],
    "groups": [
      [
        "-69-a-2.txt"
      ]
    ]
  },
  "main::EP. 15.5 Isolation Forest": {
    "edges": [
      [
        "-72-a-2.txt",
        "-72-a-4.txt"
      ],
      [
        "-72-a-4.txt",
        "-72-a-6.txt"
      ],
      [
        "-72-a-6.txt",
        "-72-s-1.txt"
      ],
      [
        "-72-s-1.txt",
        "-72-a-8.txt"
      ],
      [
        "-72-a-8.txt",
        "-72-a-10.txt"
      ],
      [
        "-72-a-10.txt",
        "-72-a-12.txt"
      ],
      [
        "-72-a-12.txt",
        "-72-s-2.txt"
      ],
      [
        "-72-s-2.txt",
        "-72-a-14.txt"
      ],
      [
        "-72-a-14.txt",
        "-72-a-16.txt"
      ],
      [
        "-72-a-16.txt",
        "-72-s-3.txt"
      ],
      [
        "-72-s-3.txt",
        "-72-a-18.txt"
      ],
      [
        "-72-a-18.txt",
        "-72-a-20.txt"
      ],
      [
        "-72-a-20.txt",
        "-72-s-4.txt"
      ],
      [
        "-72-s-4.txt",
        "-72-a-22.txt"
      ],
      [
        "-72-a-22.txt",
        "-72-s-5.txt"
      ],
      [
        "-72-s-5.txt",
        "-72-a-24.txt"
      ],
      [
        "-72-a-24.txt",
        "-72-a-26.txt"
      ],
      [
        "-72-a-26.txt",
        "-72-a-28.txt"
      ]
    ],
    "groups": [
      [
        "-72-a-2.txt"
      ]
    ]
  },
  "main::EP. 15.6 Convolutional Kernel": {
    "edges": [
      [
        "-74-a-0.txt",
        "-74-s-1.txt"
      ],
      [
        "-74-s-1.txt",
        "-74-a-2.txt"
      ],
      [
        "-74-a-2.txt",
        "-74-a-4.txt"
      ],
      [
        "-74-a-4.txt",
        "-74-a-6.txt"
      ],
      [
        "-74-a-6.txt",
        "-74-s-2.txt"
      ],
      [
        "-74-s-2.txt",
        "-74-a-8.txt"
      ],
      [
        "-74-a-8.txt",
        "-74-a-10.txt"
      ],
      [
        "-74-a-10.txt",
        "-74-s-3.txt"
      ],
      [
        "-74-s-3.txt",
        "-74-a-12.txt"
      ],
      [
        "-74-a-12.txt",
        "-74-s-4.txt"
      ],
      [
        "-74-s-4.txt",
        "-74-a-14.txt"
      ],
      [
        "-74-a-14.txt",
        "-74-a-16.txt"
      ],
      [
        "-74-a-16.txt",
        "-74-a-18.txt"
      ],
      [
        "-74-a-18.txt",
        "-74-s-5.txt"
      ],
      [
        "-74-s-5.txt",
        "-74-a-20.txt"
      ],
      [
        "-74-a-20.txt",
        "-74-a-22.txt"
      ],
      [
        "-74-a-22.txt",
        "-74-a-24.txt"
      ],
      [
        "-74-a-24.txt",
        "-74-s-6.txt"
      ],
      [
        "-74-s-6.txt",
        "-74-a-26.txt"
      ],
      [
        "-74-a-26.txt",
        "-74-a-28.txt"
      ],
      [
        "-74-a-28.txt",
        "-74-a-30.txt"
      ],
      [
        "-74-a-30.txt",
        "-74-s-7.txt"
      ],
      [
        "-74-s-7.txt",
        "-74-a-32.txt"
      ],
      [
        "-74-a-32.txt",
        "-74-a-34.txt"
      ],
      [
        "-74-a-34.txt",
        "-74-a-36.txt"
      ],
      [
        "-74-a-36.txt",
        "-74-a-38.txt"
      ]
    ],
    "groups": [
      [
        "-74-a-0.txt"
      ]
    ]
  },
  "main::EP. 15.1 The Summer Garden of Forking Paths": {
    "edges": [
      [
        "-68-a-2.txt",
        "-68-a-4.txt"
      ],
      [
        "-68-a-4.txt",
        "-68-s-1.txt"
      ],
      [
        "-68-s-1.txt",
        "-68-a-6.txt"
      ],
      [
        "-68-a-6.txt",
        "-68-a-8.txt"
      ],
      [
        "-68-a-8.txt",
        "-68-s-2.txt"
      ],
      [
        "-68-s-2.txt",
        "-68-a-10.txt"
      ],
      [
        "-68-a-10.txt",
        "-68-a-12.txt"
      ],
      [
        "-68-a-12.txt",
        "-68-s-3.txt"
      ],
      [
        "-68-s-3.txt",
        "-68-a-14.txt"
      ],
      [
        "-68-a-14.txt",
        "-68-a-16.txt"
      ],
      [
        "-68-a-16.txt",
        "-68-s-4.txt"
      ],
      [
        "-68-s-4.txt",
        "-68-a-18.txt"
      ],
      [
        "-68-a-18.txt",
        "-68-a-20.txt"
      ],
      [
        "-68-a-20.txt",
        "-68-s-5.txt"
      ],
      [
        "-68-s-5.txt",
        "-68-a-22.txt"
      ],
      [
        "-68-a-22.txt",
        "-68-e-1.txt"
      ],
      [
        "-68-e-1.txt",
        "-68-point-1.txt"
      ],
      [
        "-68-point-1.txt",
        "-68-point-3.txt"
      ],
      [
        "-68-point-3.txt",
        "-68-point-4.txt"
      ]
    ],
    "groups": [
      [
        "-68-a-2.txt"
      ]
    ]
  },
  "main::EP. 15.9 Quantum Fluctuation": {
    "edges": [
      [
        "-77-a-2.txt",
        "-77-a-4.txt"
      ],
      [
        "-77-a-4.txt",
        "-77-a-6.txt"
      ],
      [
        "-77-a-6.txt",
        "-77-a-8.txt"
      ],
      [
        "-77-a-8.txt",
        "-77-a-10.txt"
      ],
      [
        "-77-a-10.txt",
        "-77-a-12.txt"
      ],
      [
        "-77-a-12.txt",
        "-77-a-14.txt"
      ],
      [
        "-77-a-14.txt",
        "-77-a-16.txt"
      ],
      [
        "-77-a-16.txt",
        "-77-a-18.txt"
      ],
      [
        "-77-a-18.txt",
        "-77-a-20.txt"
      ],
      [
        "-77-a-20.txt",
        "-77-a-22.txt"
      ],
      [
        "-77-a-22.txt",
        "-77-a-24.txt"
      ],
      [
        "-77-a-24.txt",
        "-77-a-26.txt"
      ],
      [
        "-77-a-26.txt",
        "-77-a-28.txt"
      ],
      [
        "-77-a-28.txt",
        "-77-a-30.txt"
      ],
      [
        "-77-a-30.txt",
        "-77-a-32.txt"
      ],
      [
        "-77-a-32.txt",
        "-77-a-34.txt"
      ],
      [
        "-77-a-34.txt",
        "-77-a-44.txt"
      ],
      [
        "-77-a-44.txt",
        "-77-a-46.txt"
      ],
      [
        "-77-a-46.txt",
        "-77-a-48.txt"
      ]
    ],
    "groups": [
      [
        "-77-a-2.txt"
      ]
    ]
  },
  "main::EP. 13.25 Dual Randomness": {
    "edges": [
      [
        "-41-1-1first.txt",
        "-41-1-1end.txt"
      ],
      [
        "-41-1-1end.txt",
        "-41-1-3first.txt"
      ],
      [
        "-41-1-3first.txt",
        "-41-1-3end.txt"
      ],
      [
        "-41-1-3end.txt",
        "-41-1-2.txt"
      ],
      [
        "-41-1-2.txt",
        "-41-1-4.txt"
      ],
      [
        "-41-1-4.txt",
        "-41-2-1first.txt"
      ],
      [
        "-41-2-1first.txt",
        "-41-2-2first.txt"
      ],
      [
        "-41-2-2first.txt",
        "-41-2-3first.txt"
      ],
      [
        "-41-2-3first.txt",
        "-41-2-4first.txt"
      ],
      [
        "-41-2-4first.txt",
        "-41-2-5first.txt"
      ],
      [
        "-41-2-5first.txt",
        "-41-2-6.txt"
      ],
      [
        "-41-2-6.txt",
        "-41-2-7.txt"
      ],
      [
        "-41-2-7.txt",
        "-41-2-8.txt"
      ],
      [
        "-41-2-8.txt",
        "-41-2-9.txt"
      ],
      [
        "-41-2-9.txt",
        "-41-2-10.txt"
      ],
      [
        "-41-2-10.txt",
        "-41-2-11.txt"
      ],
      [
        "-41-2-11.txt",
        "-41-2-12.txt"
      ],
      [
        "-41-2-12.txt",
        "-41-3-1first.txt"
      ],
      [
        "-41-3-1first.txt",
        "-41-3-2first.txt"
      ],
      [
        "-41-3-2first.txt",
        "-41-3-3first.txt"
      ],
      [
        "-41-3-3first.txt",
        "-41-3-4first.txt"
      ],
      [
        "-41-3-4first.txt",
        "-41-3-5.txt"
      ],
      [
        "-41-3-5.txt",
        "-41-3-6.txt"
      ],
      [
        "-41-3-6.txt",
        "-41-3-7.txt"
      ],
      [
        "-41-3-7.txt",
        "-41-3-8.txt"
      ],
      [
        "-41-3-8.txt",
        "-41-3-9.txt"
      ],
      [
        "-41-3-9.txt",
        "-41-3-10.txt"
      ],
      [
        "-41-3-10.txt",
        "-41-3-11.txt"
      ],
      [
        "-41-3-11.txt",
        "-41-3-12.txt"
      ],
      [
        "-41-3-12.txt",
        "-41-4-1first.txt"
      ],
      [
        "-41-4-1first.txt",
        "-41-4-2first.txt"
      ],
      [
        "-41-4-2first.txt",
        "-41-4-3first.txt"
      ],
      [
        "-41-4-3first.txt",
        "-41-4-4first.txt"
      ],
      [
        "-41-4-4first.txt",
        "-41-4-5.txt"
      ],
      [
        "-41-4-5.txt",
        "-41-4-6.txt"
      ],
      [
        "-41-4-6.txt",
        "-41-4-7.txt"
      ],
      [
        "-41-4-7.txt",
        "-41-4-8.txt"
      ],
      [
        "-41-4-8.txt",
        "-41-4-9.txt"
      ],
      [
        "-41-4-9.txt",
        "-41-4-10.txt"
      ],
      [
        "-41-4-10.txt",
        "-41-4-11.txt"
      ],
      [
        "-41-4-11.txt",
        "-41-5-1first.txt"
      ],
      [
        "-41-5-1first.txt",
        "-41-5-2first.txt"
      ],
      [
        "-41-5-2first.txt",
        "-41-5-3first.txt"
      ],
      [
        "-41-5-3first.txt",
        "-41-5-4first.txt"
      ],
      [
        "-41-5-4first.txt",
        "-41-5-5.txt"
      ],
      [
        "-41-5-5.txt",
        "-41-6-1.txt"
      ],
      [
        "-41-6-1.txt",
        "-41-6-2.txt"
      ],
      [
        "-41-6-2.txt",
        "-41-6-2-postcredits.txt"
      ]
    ],
    "groups": [
      [
        "-41-1-1first.txt"
      ]
    ]
  },
  "main::EP. 13.9 Longitudinal Strain": {
    "edges": [
      [
        "-54-o-1.txt",
        "-54-o-2.txt"
      ],
      [
        "-54-o-2.txt",
        "-54-o-3.txt"
      ],
      [
        "-54-o-3.txt",
        "-54-a-1.txt"
      ],
      [
        "-54-a-1.txt",
        "-54-a-3.txt"
      ],
      [
        "-54-a-3.txt",
        "-54-a-4.txt"
      ],
      [
        "-54-a-4.txt",
        "-54-o-4.txt"
      ],
      [
        "-54-o-3.txt",
        "-54-b-1.txt"
      ],
      [
        "-54-b-1.txt",
        "-54-b-3.txt"
      ],
      [
        "-54-b-3.txt",
        "-54-o-4.txt"
      ],
      [
        "-54-o-3.txt",
        "-54-c-1.txt"
      ],
      [
        "-54-c-1.txt",
        "-54-c-3.txt"
      ],
      [
        "-54-c-3.txt",
        "-54-c-4.txt"
      ],
      [
        "-54-c-4.txt",
        "-54-o-4.txt"
      ],
      [
        "-54-o-4.txt",
        "-54-o-5.txt"
      ],
      [
        "-54-o-5.txt",
        "-54-a-5.txt"
      ],
      [
        "-54-a-5.txt",
        "-54-a-7.txt"
      ],
      [
        "-54-a-7.txt",
        "-54-o-6.txt"
      ],
      [
        "-54-o-5.txt",
        "-54-b-4.txt"
      ],
      [
        "-54-b-4.txt",
        "-54-b-5.txt"
      ],
      [
        "-54-b-5.txt",
        "-54-b-7.txt"
      ],
      [
        "-54-b-7.txt",
        "-54-o-6.txt"
      ],
      [
        "-54-o-5.txt",
        "-54-c-5.txt"
      ],
      [
        "-54-c-5.txt",
        "-54-c-7.txt"
      ],
      [
        "-54-c-7.txt",
        "-54-c-8point1.txt"
      ],
      [
        "-54-c-8point1.txt",
        "-54-o-6.txt"
      ],
      [
        "-54-o-6.txt",
        "-54-o-7.txt"
      ],
      [
        "-54-o-7.txt",
        "-54-c-9.txt"
      ],
      [
        "-54-c-9.txt",
        "-54-c-10point1.txt"
      ],
      [
        "-54-c-10point1.txt",
        "-54-c-11.txt"
      ],
      [
        "-54-c-11.txt",
        "-54-o-8.txt"
      ],
      [
        "-54-o-8.txt",
        "-54-b-9.txt"
      ],
      [
        "-54-b-9.txt",
        "-54-b-11.txt"
      ],
      [
        "-54-b-11.txt",
        "-54-o-9.txt"
      ],
      [
        "-54-o-9.txt",
        "-54-a-9.txt"
      ],
      [
        "-54-a-9.txt",
        "-54-a-10.txt"
      ],
      [
        "-54-a-10.txt",
        "-54-a-11.txt"
      ],
      [
        "-54-a-11.txt",
        "-54-o-10.txt"
      ],
      [
        "-54-o-10.txt",
        "-54-o-11.txt"
      ],
      [
        "-54-o-11.txt",
        "-54-b-12.txt"
      ],
      [
        "-54-b-12.txt",
        "-54-b-14.txt"
      ],
      [
        "-54-b-14.txt",
        "-54-o-12.txt"
      ],
      [
        "-54-o-12.txt",
        "-54-a-12.txt"
      ],
      [
        "-54-a-12.txt",
        "-54-a-14.txt"
      ],
      [
        "-54-a-14.txt",
        "-54-o-13.txt"
      ],
      [
        "-54-o-13.txt",
        "-54-c-12.txt"
      ],
      [
        "-54-c-12.txt",
        "-54-c-14.txt"
      ],
      [
        "-54-c-14.txt",
        "-54-c-16.txt"
      ],
      [
        "-54-c-16.txt",
        "-54-o-14.txt"
      ],
      [
        "-54-o-14.txt",
        "-54-o-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-t-1.txt"
      ],
      [
        "-54-t-1.txt",
        "-54-t-2.txt"
      ],
      [
        "-54-t-2.txt",
        "-54-t-3.txt"
      ],
      [
        "-54-t-3.txt",
        "-54-t-4.txt"
      ],
      [
        "-54-t-4.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-p-1.txt"
      ],
      [
        "-54-p-1.txt",
        "-54-p-2.txt"
      ],
      [
        "-54-p-2.txt",
        "-54-p-3.txt"
      ],
      [
        "-54-p-3.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-k-1.txt"
      ],
      [
        "-54-k-1.txt",
        "-54-k-2.txt"
      ],
      [
        "-54-k-2.txt",
        "-54-k-3.txt"
      ],
      [
        "-54-k-3.txt",
        "-54-k-4.txt"
      ],
      [
        "-54-k-4.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-d-1.txt"
      ],
      [
        "-54-d-1.txt",
        "-54-d-2.txt"
      ],
      [
        "-54-d-2.txt",
        "-54-d-3.txt"
      ],
      [
        "-54-d-3.txt",
        "-54-d-4.txt"
      ],
      [
        "-54-d-4.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-w-1.txt"
      ],
      [
        "-54-w-1.txt",
        "-54-w-2.txt"
      ],
      [
        "-54-w-2.txt",
        "-54-w-3.txt"
      ],
      [
        "-54-w-3.txt",
        "-54-w-4.txt"
      ],
      [
        "-54-w-4.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-o-15.txt",
        "-54-o-15-postcredits.txt"
      ],
      [
        "-54-o-15-postcredits.txt",
        "-54-n-1.txt"
      ],
      [
        "-54-n-1.txt",
        "-54-n-2.txt"
      ],
      [
        "-54-n-2.txt",
        "-54-n-3.txt"
      ],
      [
        "-54-n-3.txt",
        "-54-a-15.txt"
      ],
      [
        "-54-a-15.txt",
        "-54-a-13point1.txt"
      ],
      [
        "-54-a-13point1.txt",
        "-54-b-6point1.txt"
      ],
      [
        "-54-b-6point1.txt",
        "-54-b-6point2.txt"
      ],
      [
        "-54-b-6point2.txt",
        "-54-b-6point3.txt"
      ],
      [
        "-54-b-6point3.txt",
        "-54-c-15point2.txt"
      ]
    ],
    "groups": [
      [
        "-54-o-1.txt"
      ]
    ]
  },
  "colab::Lorenz Butterfly": {
    "edges": [
      [
        "-73-a-2.txt",
        "-73-a-4.txt"
      ],
      [
        "-73-a-4.txt",
        "-73-a-6.txt"
      ],
      [
        "-73-a-6.txt",
        "-73-a-8.txt"
      ],
      [
        "-73-a-8.txt",
        "-73-a-10.txt"
      ],
      [
        "-73-a-10.txt",
        "-73-a-12.txt"
      ],
      [
        "-73-a-12.txt",
        "-73-a-14.txt"
      ],
      [
        "-73-a-14.txt",
        "-73-a-16.txt"
      ],
      [
        "-73-a-16.txt",
        "-73-a-18.txt"
      ],
      [
        "-73-a-18.txt",
        "-73-a-20.txt"
      ],
      [
        "-73-a-20.txt",
        "-73-a-22.txt"
      ],
      [
        "-73-a-22.txt",
        "-73-a-24.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-e3-begin.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-e-4.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-e-6.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-d-2.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-d-4.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-d-6.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-h-2.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-h-4.txt"
      ],
      [
        "-73-a-24.txt",
        "-73-h-6.txt"
      ]
    ],
    "groups": [
      [
        "-73-a-2.txt"
      ]
    ]
  },
  "main::EP. 13.5 Mirror Stage": {
    "edges": [
      [
        "-44-a0-1.txt",
        "-44-a1-1-1.txt"
      ],
      [
        "-44-a1-1-1.txt",
        "-44-a1-1first.txt"
      ],
      [
        "-44-a1-1first.txt",
        "-44-a1-2-1.txt"
      ],
      [
        "-44-a1-2-1.txt",
        "-44-a1-2first.txt"
      ],
      [
        "-44-a1-2first.txt",
        "-44-a1-2-2.txt"
      ],
      [
        "-44-a1-2-2.txt",
        "-44-a1-3.txt"
      ],
      [
        "-44-a1-3.txt",
        "-44-a2-1.txt"
      ],
      [
        "-44-a2-1.txt",
        "-44-a2-2.txt"
      ],
      [
        "-44-a2-2.txt",
        "-44-a2-2a.txt"
      ],
      [
        "-44-a2-2a.txt",
        "-44-a2-3-1.txt"
      ],
      [
        "-44-a2-3-1.txt",
        "-44-a2-3first.txt"
      ],
      [
        "-44-a2-3first.txt",
        "-44-a2-3a.txt"
      ],
      [
        "-44-a2-3a.txt",
        "-44-a2-3-2.txt"
      ],
      [
        "-44-a2-3-2.txt",
        "-44-a2-4-1.txt"
      ],
      [
        "-44-a2-4-1.txt",
        "-44-a2-4first.txt"
      ],
      [
        "-44-a2-4first.txt",
        "-44-a2-4-2.txt"
      ],
      [
        "-44-a2-4-2.txt",
        "-44-a2-4a.txt"
      ],
      [
        "-44-a2-4a.txt",
        "-44-a2-5-1.txt"
      ],
      [
        "-44-a2-5-1.txt",
        "-44-a2-5-2.txt"
      ],
      [
        "-44-a2-5-2.txt",
        "-44-a2-5a.txt"
      ],
      [
        "-44-a2-5a.txt",
        "-44-a3-1-1.txt"
      ],
      [
        "-44-a3-1-1.txt",
        "-44-a3-1-2.txt"
      ],
      [
        "-44-a3-1-2.txt",
        "-44-a3-2-1.txt"
      ],
      [
        "-44-a3-2-1.txt",
        "-44-a3-2-2.txt"
      ],
      [
        "-44-a3-2-2.txt",
        "-44-a3-3.txt"
      ],
      [
        "-44-a3-3.txt",
        "-44-a4-1.txt"
      ],
      [
        "-44-a4-1.txt",
        "-44-a4-1a.txt"
      ],
      [
        "-44-a4-1a.txt",
        "-44-a4-2-1.txt"
      ],
      [
        "-44-a4-2-1.txt",
        "-44-a4-2-2.txt"
      ],
      [
        "-44-a4-2-2.txt",
        "-44-a4-3-1.txt"
      ],
      [
        "-44-a4-3-1.txt",
        "-44-a4-3-2.txt"
      ],
      [
        "-44-a4-3-2.txt",
        "-44-a4-4.txt"
      ],
      [
        "-44-a4-4.txt",
        "-44-b0-1.txt"
      ],
      [
        "-44-b0-1.txt",
        "-44-b1-1a.txt"
      ],
      [
        "-44-b1-1a.txt",
        "-44-b1-1b.txt"
      ],
      [
        "-44-b1-1b.txt",
        "-44-b1-1first.txt"
      ],
      [
        "-44-b1-1first.txt",
        "-44-b1-1-2.txt"
      ],
      [
        "-44-b1-1-2.txt",
        "-44-b1-2-1.txt"
      ],
      [
        "-44-b1-2-1.txt",
        "-44-b1-2a.txt"
      ],
      [
        "-44-b1-2a.txt",
        "-44-b1-2first.txt"
      ],
      [
        "-44-b1-2first.txt",
        "-44-b1-3-1.txt"
      ],
      [
        "-44-b1-3-1.txt",
        "-44-b1-3first.txt"
      ],
      [
        "-44-b1-3first.txt",
        "-44-b1-3-2.txt"
      ],
      [
        "-44-b1-3-2.txt",
        "-44-b1-4-1.txt"
      ],
      [
        "-44-b1-4-1.txt",
        "-44-b1-4-2.txt"
      ],
      [
        "-44-b1-4-2.txt",
        "-44-b2-1-1.txt"
      ],
      [
        "-44-b2-1-1.txt",
        "-44-b2-1-a.txt"
      ],
      [
        "-44-b2-1-a.txt",
        "-44-b2-1-2.txt"
      ],
      [
        "-44-b2-1-2.txt",
        "-44-b2-2-1.txt"
      ],
      [
        "-44-b2-2-1.txt",
        "battleavg/-suke-rogue.txt"
      ],
      [
        "battleavg/-suke-rogue.txt",
        "-44-b2-2-2.txt"
      ],
      [
        "-44-b2-2-2.txt",
        "-44-b2-3-1.txt"
      ],
      [
        "-44-b2-3-1.txt",
        "-44-b2-3-a.txt"
      ],
      [
        "-44-b2-3-a.txt",
        "-44-b2-3-2.txt"
      ],
      [
        "-44-b2-3-2.txt",
        "-44-b2-3a.txt"
      ],
      [
        "-44-b2-3a.txt",
        "-44-b2-4-1.txt"
      ],
      [
        "-44-b2-4-1.txt",
        "-44-b2-4-2-1point.txt"
      ],
      [
        "-44-b2-4-2-1point.txt",
        "-44-b2-4-3.txt"
      ],
      [
        "-44-b2-4-3.txt",
        "-44-b2-4-4.txt"
      ],
      [
        "-44-b2-4-4.txt",
        "-44-b3-1-1.txt"
      ],
      [
        "-44-b3-1-1.txt",
        "-44-b3-1-2.txt"
      ],
      [
        "-44-b3-1-2.txt",
        "-44-b3-2-1.txt"
      ],
      [
        "-44-b3-2-1.txt",
        "-44-b3-2first.txt"
      ],
      [
        "-44-b3-2first.txt",
        "-44-b3-2-2.txt"
      ],
      [
        "-44-b3-2-2.txt",
        "-44-b3-3-1.txt"
      ],
      [
        "-44-b3-3-1.txt",
        "-44-b3-3first.txt"
      ],
      [
        "-44-b3-3first.txt",
        "-44-b3-3-2.txt"
      ],
      [
        "-44-b3-3-2.txt",
        "-44-b3-4-1.txt"
      ],
      [
        "-44-b3-4-1.txt",
        "-44-b3-4-2.txt"
      ],
      [
        "-44-b3-4-2.txt",
        "-44-b4-1-1.txt"
      ],
      [
        "-44-b4-1-1.txt",
        "-44-b4-1-2.txt"
      ],
      [
        "-44-b4-1-2.txt",
        "-44-b4-1-3.txt"
      ],
      [
        "-44-b4-1-3.txt",
        "-44-b4-2-1.txt"
      ],
      [
        "-44-b4-2-1.txt",
        "-44-b4-2-2.txt"
      ],
      [
        "-44-b4-2-2.txt",
        "-44-b4-3-1.txt"
      ],
      [
        "-44-b4-3-1.txt",
        "-44-b4-3-2.txt"
      ],
      [
        "-44-b4-3-2.txt",
        "-44-b4-4-1.txt"
      ],
      [
        "-44-b4-4-1.txt",
        "-44-b4-4first.txt"
      ],
      [
        "-44-b4-4first.txt",
        "-44-b4-4-2.txt"
      ],
      [
        "-44-b4-4-2.txt",
        "-44-b4-4-2-postcredits.txt"
      ],
      [
        "-44-b4-4-2-postcredits.txt",
        "-44-n-0.txt"
      ],
      [
        "-44-n-0.txt",
        "-44-n-0-a.txt"
      ],
      [
        "-44-n-0-a.txt",
        "-44-n-1.txt"
      ],
      [
        "-44-n-1.txt",
        "-44-n-1-a.txt"
      ],
      [
        "-44-n-1-a.txt",
        "-44-n-2-1.txt"
      ],
      [
        "-44-n-2-1.txt",
        "-44-n-2-2.txt"
      ],
      [
        "-44-n-2-2.txt",
        "-44-n-2-a.txt"
      ],
      [
        "-44-n-2-a.txt",
        "-44-n-3-1.txt"
      ],
      [
        "-44-n-3-1.txt",
        "-44-n-3-a.txt"
      ],
      [
        "-44-n-3-a.txt",
        "-44-n-3-b.txt"
      ],
      [
        "-44-n-3-b.txt",
        "-44-n-4-a.txt"
      ],
      [
        "-44-n-4-a.txt",
        "-44-n-4-b.txt"
      ],
      [
        "-44-n-4-b.txt",
        "-44-n-4-c.txt"
      ],
      [
        "-44-n-4-c.txt",
        "-44-n-4-d.txt"
      ]
    ],
    "groups": [
      [
        "-44-a0-1.txt"
      ]
    ]
  },
  "main::EP. 14 Slow Shock": {
    "edges": [
      [
        "-58-start.txt",
        "-58-2-r1.txt"
      ],
      [
        "-58-1-a1.txt",
        "-58-1-a2.txt"
      ],
      [
        "-58-1-a2.txt",
        "-58-1-a4.txt"
      ],
      [
        "-58-1-a4.txt",
        "-58-1-a6.txt"
      ],
      [
        "-58-1-a6.txt",
        "-58-1-a7.txt"
      ],
      [
        "-58-1-a7.txt",
        "-58-2-r1.txt"
      ],
      [
        "-58-1-b1.txt",
        "-58-1-b3.txt"
      ],
      [
        "-58-1-b3.txt",
        "-58-1-b5.txt"
      ],
      [
        "-58-1-b5.txt",
        "-58-1-b6.txt"
      ],
      [
        "-58-1-b6.txt",
        "-58-2-r1.txt"
      ],
      [
        "-58-1-c1.txt",
        "-58-1-c2.txt"
      ],
      [
        "-58-1-c2.txt",
        "-58-1-c3.txt"
      ],
      [
        "-58-1-c3.txt",
        "-58-1-c4.txt"
      ],
      [
        "-58-1-c4.txt",
        "-58-1-c6.txt"
      ],
      [
        "-58-1-c6.txt",
        "-58-1-c8.txt"
      ],
      [
        "-58-1-c8.txt",
        "-58-2-r1.txt"
      ],
      [
        "-58-1-d1.txt",
        "-58-1-d2.txt"
      ],
      [
        "-58-1-d2.txt",
        "-58-1-d3-point1.txt"
      ],
      [
        "-58-1-d3-point1.txt",
        "-58-1-d4.txt"
      ],
      [
        "-58-1-d4.txt",
        "-58-1-d5.txt"
      ],
      [
        "-58-1-d5.txt",
        "-58-1-d6-point1.txt"
      ],
      [
        "-58-1-d6-point1.txt",
        "-58-1-d7.txt"
      ],
      [
        "-58-1-d7.txt",
        "-58-2-r1.txt"
      ],
      [
        "-58-2-r1.txt",
        "-58-2-t1.txt"
      ],
      [
        "-58-2-t1.txt",
        "-58-2-t2.txt"
      ],
      [
        "-58-2-t2.txt",
        "-58-2-r3.txt"
      ],
      [
        "-58-2-r3.txt",
        "-58-2-t3.txt"
      ],
      [
        "-58-2-t3.txt",
        "-58-2-t4.txt"
      ],
      [
        "-58-2-t4.txt",
        "-58-2-r4.txt"
      ],
      [
        "-58-2-r4.txt",
        "-58-3-f1.txt"
      ],
      [
        "-58-3-f1.txt",
        "-58-3-f2.txt"
      ],
      [
        "-58-3-f2.txt",
        "-58-3-f4.txt"
      ],
      [
        "-58-3-f4.txt",
        "-58-3-f5.txt"
      ],
      [
        "-58-3-f5.txt",
        "-58-3-f7.txt"
      ],
      [
        "-58-3-f7.txt",
        "-58-3-f8.txt"
      ],
      [
        "-58-3-f8.txt",
        "-58-3-f10.txt"
      ],
      [
        "-58-3-f10.txt",
        "-58-3-f11.txt"
      ],
      [
        "-58-3-f11.txt",
        "-58-3-f13.txt"
      ],
      [
        "-58-3-f13.txt",
        "-58-3-f14.txt"
      ],
      [
        "-58-3-f14.txt",
        "-58-3-f16.txt"
      ],
      [
        "-58-3-f16.txt",
        "-58-3-f17.txt"
      ],
      [
        "-58-3-f17.txt",
        "-58-3-f19.txt"
      ],
      [
        "-58-3-f19.txt",
        "-58-3-f20.txt"
      ],
      [
        "-58-3-f20.txt",
        "-58-s1-1.txt"
      ],
      [
        "-58-s1-1.txt",
        "-58-s1-2.txt"
      ],
      [
        "-58-s1-2.txt",
        "-58-s2-1.txt"
      ],
      [
        "-58-s2-1.txt",
        "-58-s2-2.txt"
      ],
      [
        "-58-s2-2.txt",
        "-58-s2-3.txt"
      ],
      [
        "-58-s2-3.txt",
        "-58-s3-1.txt"
      ],
      [
        "-58-s3-1.txt",
        "-58-s3-2.txt"
      ],
      [
        "-58-s3-2.txt",
        "-58-s3-3.txt"
      ],
      [
        "-58-s3-3.txt",
        "-58-s3-4.txt"
      ],
      [
        "-58-s3-4.txt",
        "-58-s4-1.txt"
      ],
      [
        "-58-s4-1.txt",
        "-58-s4-2.txt"
      ],
      [
        "-58-s4-2.txt",
        "-58-s4-3.txt"
      ],
      [
        "-58-s4-3.txt",
        "-58-s4-4.txt"
      ],
      [
        "-58-s4-4.txt",
        "-58-s5.txt"
      ],
      [
        "-58-s5.txt",
        "-58-s6.txt"
      ]
    ],
    "groups": [
      [
        "-58-start.txt",
        "-58-1-a1.txt",
        "-58-1-b1.txt",
        "-58-1-c1.txt",
        "-58-1-d1.txt"
      ]
    ]
  }
};

// The Glistening Bloom is a training-simulation event: each Day/Night phase
// offers activity stages that diverge into their own scene and reconverge at
// the shared Noon/Night story. The video playlist lists those choices as
// nested location labels; Elmo lists the same scenes in route order; the live
// campaign database and localized script titles supply their official names.
// The ten stat-gated endings are terminal. The video's "Character" section is
// a separate menu of seven optional affinity lanes (Encounter I/II, Fate III),
// so those lanes are roots beside the main route rather than false main forks.
const GLISTENING_BLOOM_NAMES: [string, string][] = [
  ["-57-0-1.txt", "From Griffin, With Love"],
  // Day 1 – Day choices, then the shared Noon story.
  ["-57-d1-1.txt", "Convenience Store - Welcome!"],
  ["-57-a1-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-c1-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-w1-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-x1-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-1-1.txt", "Day 1 – Noon"],
  // Day 1 – Night choices, then the shared Night story.
  ["-57-l1-2.txt", "Convenience Store - Welcome!"],
  ["-57-w1-2.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-x1-2.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-a1-2.txt", "Bathhouse - Glup, Glup"],
  ["-57-d1-2.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-1-2.txt", "Day 1 – Night"],
  // Day 2 – Day choices and shared Noon story.
  ["-57-d2-1.txt", "Convenience Store - Welcome!"],
  ["-57-x2-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-y2-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-c2-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-l2-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-2-1.txt", "Day 2 – Noon"],
  // Day 2 – Night choices and shared Night story.
  ["-57-y2-2.txt", "Convenience Store - Welcome!"],
  ["-57-l2-2.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-c2-2.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-w2-2.txt", "Bathhouse - Glup, Glup"],
  ["-57-x2-2.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-2-2.txt", "Day 2 – Night"],
  // Day 3 – Day choices and shared Noon story.
  ["-57-d3-1.txt", "Convenience Store - Welcome!"],
  ["-57-l3-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-y3-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-w3-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-x3-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-3-1.txt", "Day 3 – Noon"],
  // Day 3 – Night has two activity choices, then the shared Night story.
  ["-57-3-point1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-3-point2.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-3-2.txt", "Day 3 – Night"],
  // Day 4 – Day choices and shared Noon story.
  ["-57-y4-1.txt", "Convenience Store - Welcome!"],
  ["-57-a4-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-c4-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-4-1.txt", "Day 4 – Noon"],
  // Day 4 – Night choices and shared Night story.
  ["-57-d4-2.txt", "Convenience Store - Welcome!"],
  ["-57-l4-2.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-y4-2.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-a4-2.txt", "Bathhouse - Glup, Glup"],
  ["-57-x4-2.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-4-2.txt", "Day 4 – Night"],
  // Day 5 – Day choices and shared Noon story.
  ["-57-d5-1.txt", "Convenience Store - Welcome!"],
  ["-57-l5-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-a5-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-w5-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-x5-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-5-1.txt", "Day 5 – Noon"],
  // Day 5 – Night choices and shared Night story.
  ["-57-c5-2.txt", "Convenience Store - Welcome!"],
  ["-57-w5-2.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-d5-2.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-x5-2.txt", "Bathhouse - Glup, Glup"],
  ["-57-l5-2.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-5-2.txt", "Day 5 – Night"],
  // Day 6 – Day choices and shared Noon story.
  ["-57-d6-1.txt", "Convenience Store - Welcome!"],
  ["-57-a6-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-c6-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-w6-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-x6-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-6-1.txt", "Day 6 – Noon"],
  // Day 6 – Night has two activity choices, then the shared Night story.
  ["-57-6-point2.txt", "Convenience Store - Welcome!"],
  ["-57-6-point1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-6-2.txt", "Day 6 – Night"],
  // Day 7 – Day choices and shared Noon story.
  ["-57-y7-1.txt", "Convenience Store - Welcome!"],
  ["-57-a7-1.txt", "Dance Studio - Head Up, Back Straight, Hip Turned"],
  ["-57-l7-1.txt", "Karaoke Box - Do-Re-Mi"],
  ["-57-d7-1.txt", "Bathhouse - Glup, Glup"],
  ["-57-w7-1.txt", "Fast Food Restaurant - Hiss, Sizzle, Whoosh"],
  ["-57-7-1.txt", "Day 7 – Noon"],
  // Ten terminal endings selected by the five stat totals.
  ["-57-8-0.txt", "A Night of Laughter and Tears"],
  ["-57-8-1.txt", "A Night of Neon Colors"],
  ["-57-8-2.txt", "A Night of Rising Wind"],
  ["-57-8-3.txt", "A Night of Grayish White"],
  ["-57-8-4.txt", "A Loose Backdrop"],
  ["-57-8-5.txt", "Don't Let the Music Stop, Dance Till You Drop"],
  ["-57-8-6.txt", "The Distance from Shoulder to Shoulder"],
  ["-57-8-7.txt", "Do Your Best, Part-Timer!"],
  ["-57-8-8.txt", "Rush! To the Top!"],
  ["-57-8-9.txt", "Inspiration! Springing Forth!"],
  // Optional affinity lanes: Encounter I (Day 3), Encounter II (Day 6),
  // Fate III (Day 7), one continuous three-story lane per character.
  ["-57-y3-2.txt", "Keep Clear!"],
  ["-57-y6-2.txt", "Precious Treasure"],
  ["-57-y7-2.txt", "Heart of the Cherry Blossom"],
  ["-57-x3-2.txt", "Rampaging Radio Show!"],
  ["-57-x6-2.txt", "Rampaging Memories!"],
  ["-57-x7-2.txt", "Rampage at the Graduation Ceremony"],
  ["-57-a3-2.txt", "Pavilion in the Rain"],
  ["-57-a6-2.txt", "Moonlit Ocean"],
  ["-57-a7-2.txt", "Dazzling Love"],
  ["-57-c3-2.txt", "Strangers in a Foreign Land"],
  ["-57-c6-2.txt", "When Did the Moon Start Shining?"],
  ["-57-c7-2.txt", "Drifting Apart in the Haze"],
  ["-57-w3-2.txt", "Traveler in Time"],
  ["-57-w6-2.txt", "Sound of the Sea"],
  ["-57-w7-2.txt", "Until the Sun Goes Down"],
  ["-57-l3-2.txt", "Perfect Strangers"],
  ["-57-l6-2.txt", "Top Secret Agent"],
  ["-57-l7-2.txt", "The Remains of the Day"],
  ["-57-d3-2.txt", "Night-Time Fantasia"],
  ["-57-d6-2.txt", "Gift Giver"],
  ["-57-d7-2.txt", "\"Please Don't Go\""],
];

const GLISTENING_BLOOM_PHASES: { before: string; choices: string[]; after: string }[] = [
  { before: "-57-0-1.txt", choices: ["-57-d1-1.txt", "-57-a1-1.txt", "-57-c1-1.txt", "-57-w1-1.txt", "-57-x1-1.txt"], after: "-57-1-1.txt" },
  { before: "-57-1-1.txt", choices: ["-57-l1-2.txt", "-57-w1-2.txt", "-57-x1-2.txt", "-57-a1-2.txt", "-57-d1-2.txt"], after: "-57-1-2.txt" },
  { before: "-57-1-2.txt", choices: ["-57-d2-1.txt", "-57-x2-1.txt", "-57-y2-1.txt", "-57-c2-1.txt", "-57-l2-1.txt"], after: "-57-2-1.txt" },
  { before: "-57-2-1.txt", choices: ["-57-y2-2.txt", "-57-l2-2.txt", "-57-c2-2.txt", "-57-w2-2.txt", "-57-x2-2.txt"], after: "-57-2-2.txt" },
  { before: "-57-2-2.txt", choices: ["-57-d3-1.txt", "-57-l3-1.txt", "-57-y3-1.txt", "-57-w3-1.txt", "-57-x3-1.txt"], after: "-57-3-1.txt" },
  { before: "-57-3-1.txt", choices: ["-57-3-point1.txt", "-57-3-point2.txt"], after: "-57-3-2.txt" },
  { before: "-57-3-2.txt", choices: ["-57-y4-1.txt", "-57-a4-1.txt", "-57-c4-1.txt"], after: "-57-4-1.txt" },
  { before: "-57-4-1.txt", choices: ["-57-d4-2.txt", "-57-l4-2.txt", "-57-y4-2.txt", "-57-a4-2.txt", "-57-x4-2.txt"], after: "-57-4-2.txt" },
  { before: "-57-4-2.txt", choices: ["-57-d5-1.txt", "-57-l5-1.txt", "-57-a5-1.txt", "-57-w5-1.txt", "-57-x5-1.txt"], after: "-57-5-1.txt" },
  { before: "-57-5-1.txt", choices: ["-57-c5-2.txt", "-57-w5-2.txt", "-57-d5-2.txt", "-57-x5-2.txt", "-57-l5-2.txt"], after: "-57-5-2.txt" },
  { before: "-57-5-2.txt", choices: ["-57-d6-1.txt", "-57-a6-1.txt", "-57-c6-1.txt", "-57-w6-1.txt", "-57-x6-1.txt"], after: "-57-6-1.txt" },
  { before: "-57-6-1.txt", choices: ["-57-6-point2.txt", "-57-6-point1.txt"], after: "-57-6-2.txt" },
  { before: "-57-6-2.txt", choices: ["-57-y7-1.txt", "-57-a7-1.txt", "-57-l7-1.txt", "-57-d7-1.txt", "-57-w7-1.txt"], after: "-57-7-1.txt" },
];

const GLISTENING_BLOOM_CHARACTER_LANES: string[][] = [
  ["-57-y3-2.txt", "-57-y6-2.txt", "-57-y7-2.txt"],
  ["-57-x3-2.txt", "-57-x6-2.txt", "-57-x7-2.txt"],
  ["-57-a3-2.txt", "-57-a6-2.txt", "-57-a7-2.txt"],
  ["-57-c3-2.txt", "-57-c6-2.txt", "-57-c7-2.txt"],
  ["-57-w3-2.txt", "-57-w6-2.txt", "-57-w7-2.txt"],
  ["-57-l3-2.txt", "-57-l6-2.txt", "-57-l7-2.txt"],
  ["-57-d3-2.txt", "-57-d6-2.txt", "-57-d7-2.txt"],
];

{
  const bloomId = "colab::The Glistening Bloom";
  PLAYLIST_STORY_OVERRIDES[bloomId] = GLISTENING_BLOOM_NAMES.map(([file, name]) => ({
    name,
    files: [file],
  }));
  const edges: [string, string][] = [];
  GLISTENING_BLOOM_PHASES.forEach(({ before, choices, after }) => {
    choices.forEach((choice) => {
      edges.push([before, choice]);
      edges.push([choice, after]);
    });
  });
  ["-57-8-0.txt", "-57-8-1.txt", "-57-8-2.txt", "-57-8-3.txt", "-57-8-4.txt",
    "-57-8-5.txt", "-57-8-6.txt", "-57-8-7.txt", "-57-8-8.txt", "-57-8-9.txt"]
    .forEach((ending) => edges.push(["-57-7-1.txt", ending]));
  GLISTENING_BLOOM_CHARACTER_LANES.forEach((lane) => {
    for (let index = 0; index + 1 < lane.length; index += 1) {
      edges.push([lane[index], lane[index + 1]]);
    }
  });
  PLAYLIST_TREES[bloomId] = {
    edges,
    groups: [[
      "-57-0-1.txt",
      ...GLISTENING_BLOOM_CHARACTER_LANES.map((lane) => lane[0]),
    ]],
  };
}

// Isomer selector topology and EX ordering are defined once in src/story/isomer.ts.
PLAYLIST_NODE_RENAMES[ISOMER_CHAPTER_ID] = { ...ISOMER_EX_TITLES };
PLAYLIST_TREES[ISOMER_CHAPTER_ID] = {
  edges: isomerGraphEdges(),
  groups: [[ISOMER_PROLOGUE_KEY]],
  virtualNodes: ISOMER_POV_HUBS.map((node) => ({ ...node }))
};

// Eclipses & Saros: the interpreter lists Ingress/Egress, Antumbra/Umbra,
// Mare Crisium/Mare Tranquillitatis and Outer/Inner Lagrange Point as
// consecutive parts of one storyline (paired Aliana/Amaris scene cuts),
// not selectable POVs or endings. Keep all 19 nodes in one linear chain.
PLAYLIST_TREES["main::EP. 13.95 Eclipses & Saros"] = {
  edges: [["-56-1-a.txt", "-56-1-b.txt"], ["-56-1-b.txt", "-56-2-0.txt"], ["-56-2-0.txt", "-56-4-0.txt"], ["-56-4-0.txt", "-56-5-a.txt"], ["-56-5-a.txt", "-56-5-b.txt"], ["-56-5-b.txt", "-56-6-0.txt"], ["-56-6-0.txt", "-56-8-0.txt"], ["-56-8-0.txt", "-56-9-a.txt"], ["-56-9-a.txt", "-56-9-b.txt"], ["-56-9-b.txt", "-56-10-0.txt"], ["-56-10-0.txt", "-56-12-0.txt"], ["-56-12-0.txt", "-56-13-a.txt"], ["-56-13-a.txt", "-56-13-b.txt"], ["-56-13-b.txt", "-56-14-0.txt"], ["-56-14-0.txt", "-56-15-point3.txt"], ["-56-15-point3.txt", "-56-16-0.txt"], ["-56-16-0.txt", "-56-17-a.txt"], ["-56-17-a.txt", "-56-17-b.txt"]],
  groups: [["-56-1-a.txt"]],
};

// Love Bakery POV lanes are defined in src/story/loveBakery.ts. White
// Celebration is the real hub story; each doll lane keeps the Giving
// Chocolates vignette and recipient side story as separate official nodes,
// with Persica's secret coffee visit as the hidden final lane.
{
  const loveId = LOVE_BAKERY_CHAPTER_ID;
  const extraLeadFiles: Record<string, string[]> = {
    "-50-1-3.txt": [
      "-50-ext-1-3-2.txt", "-50-ext-1-3.txt", "-50-ext-0-1.txt", "-50-ext-0-2.txt",
      "-50-ext-0-3.txt", "-50-ext-0-4.txt", "-50-ext-0-5.txt", "-50-ext-0-6.txt",
      "-50-ext-0-7.txt",
    ],
    // White Celebration keeps its boundary beats and wrong-chocolate reaction.
    "-50-1-4.txt": [
      "-50-ext-1-4-1.txt", "-50-ext-1-4-2.txt", "-50-ext-1-4-3.txt",
      "-50-ext-1-4-4.txt", "-50-ext-1-4-5.txt", "-50-ext-1-4-6.txt", "-50-3-1.txt",
    ],
  };
  PLAYLIST_STORY_OVERRIDES[loveId] = [
    ...LOVE_BAKERY_LEAD_INS.map(({ key, title }) => ({
      name: title,
      files: [key, ...(extraLeadFiles[key] ?? [])],
    })),
    ...LOVE_BAKERY_LANES.flatMap((lane) => lane.nodes.map((key, index) => ({
      name: lane.titles[index],
      files: [key],
    }))),
  ];
  const edges: [string, string][] = [];
  for (let i = 0; i + 1 < LOVE_BAKERY_LEAD_INS.length; i += 1) {
    edges.push([LOVE_BAKERY_LEAD_INS[i].key, LOVE_BAKERY_LEAD_INS[i + 1].key]);
  }
  LOVE_BAKERY_LANES.forEach((lane) => {
    edges.push([LOVE_BAKERY_WHITE_CELEBRATION_KEY, lane.nodes[0]]);
    for (let i = 0; i + 1 < lane.nodes.length; i += 1) {
      edges.push([lane.nodes[i], lane.nodes[i + 1]]);
    }
  });
  PLAYLIST_TREES[loveId] = {
    edges,
    groups: [["-50-1-1.txt"]],
  };
}

// Permitted! Reloading...: Elmo and IOP list ten consecutive narrative
// chapters in one fixed sequence. Elmo's three additional Campaign 62 entries
// are one-line combat tutorial tips (no local narrative script), so they are
// not stage-selector nodes. The story is a single linear chain.
{
  const permittedId = "event::Permitted! Reloading...";
  const chapters: { name: string; file: string }[] = [
    { name: "Supplementary Testing", file: "-62-1.txt" },
    { name: "Call-to-Arms", file: "-62-2.txt" },
    { name: "Unexpected Development", file: "-62-3.txt" },
    { name: "Survival Margin", file: "-62-4.txt" },
    { name: "Restart", file: "-62-5.txt" },
    { name: "Outsider Insight", file: "-62-6.txt" },
    { name: "New-Found Courage", file: "-62-7.txt" },
    { name: "Never Too Late", file: "-62-8.txt" },
    { name: "On the Horizon", file: "-62-9.txt" },
    { name: "Revelations", file: "-62-10.txt" },
  ];
  PLAYLIST_STORY_OVERRIDES[permittedId] = chapters.map(({ name, file }) => ({
    name,
    files: [file],
  }));
PLAYLIST_TREES[permittedId] = {
    edges: chapters.slice(0, -1).map(({ file }, index): [string, string] => (
      [file, chapters[index + 1].file]
    )),
    groups: [["-62-1.txt"]],
  };
}

// Quantum Fluctuation: the post-ED Perfect World epilogue is its own real
// mirrored script node, inserted between Perfect World and Re;. The Event ED
// media node is placed between those two story nodes by stageChartGraph.
{
  const quantumId = "main::EP. 15.9 Quantum Fluctuation";
  const quantum = PLAYLIST_TREES[quantumId];
  const oldEdge = quantum.edges.findIndex(([source, target]) => (
    source === "-77-a-46.txt" && target === "-77-a-48.txt"
  ));
  if (oldEdge < 0) throw new Error("Quantum Fluctuation Perfect World edge missing");
  quantum.edges.splice(
    oldEdge,
    1,
    ["-77-a-46.txt", "-77-a-46-postcredits.txt"],
    ["-77-a-46-postcredits.txt", "-77-a-48.txt"],
  );
}

// Lycan Sanctuary: six stall stories and the two Chaos Relay scripts form the
// shared run. Raw campaign 52 missions unlock the endings only after Chaos
// Relay, and IOP states the vote winner tells the denouement. The five ending
// scripts are therefore terminal alternatives from Episode IX, not a chain.
{
  const lycanId = "event::Lycan Sanctuary";
  const shared: [string, string][] = [
    ["Lycan: The Hunt Prologue", "-52-0-1.txt"],
    ["Hunter's Patrol", "-52-1-1.txt"],
    ["Target or Trap", "-52-2-1.txt"],
    ["Twilight Labyrinth I", "-52-3-1.txt"],
    ["Witch's Tent", "-52-4-1.txt"],
    ["Pond of Demons", "-52-5-1.txt"],
    ["Signal Fire", "-52-6-1.txt"],
    // Elmo separates the two real Chaos Relay scripts; the raw campaign table
    // has one mission named Chaos Relay, so Elmo's stage-coded titles keep the
    // nodes distinct without inventing names.
    ["Chaos Relay · Stage 7-1", "-52-7-1.txt"],
    ["Chaos Relay · Stage 8-1", "-52-8-1.txt"],
  ];
  const endings: [string, string][] = [
    ["Song of Medicines and Poisons", "-52-e-1.txt"],
    ["Waiting Through the Night", "-52-e-2.txt"],
    ["Sweet Soiree", "-52-e-3.txt"],
    ["Nib of Innocence", "-52-e-4.txt"],
    ["Dreamcatcher", "-52-e-5.txt"],
  ];
  PLAYLIST_STORY_OVERRIDES[lycanId] = [...shared, ...endings].map(([name, file]) => ({
    name,
    files: [file],
  }));
  const edges: [string, string][] = shared.slice(1).map(([, file], index) => (
    [shared[index][1], file]
  ));
  const denouement = shared[shared.length - 1][1];
  endings.forEach(([, file]) => edges.push([denouement, file]));
  PLAYLIST_TREES[lycanId] = {
    edges,
    groups: [[shared[0][1]]],
  };
}

// Maze Guess: the ten raw story missions define the stage nodes. Each mission
// bundles its own AVG parts in the interpreter's start -> mid-scene -> end
// order. Raw campaign unlocks show three parallel lanes from Initial Inference
// converging on Bayesian Decision Theory. Divergence/Convergence have no story
// scripts, and -59-t1..t5 are one-line gameplay tutorial cards.
{
  const mazeId = "event::Maze Guess";
  const stages: { name: string; files: string[] }[] = [
    {
      name: "Initial Inference",
      files: [
        "-59-a-1-start.txt", "-59-a-1-point1.txt", "-59-a-1-point2.txt",
        "-59-a-1-point3.txt", "-59-a-1-end.txt",
      ],
    },
    {
      name: "Analytic Inference",
      files: [
        "-59-a-2-start.txt", "-59-a-2-point1.txt", "-59-a-2-point2.txt",
        "-59-a-2-end.txt",
      ],
    },
    {
      name: "Transcendental Inference",
      files: [
        "-59-a-3-start.txt", "-59-a-3-point1.txt", "-59-a-3-point2.txt",
        "-59-a-3-end.txt",
      ],
    },
    {
      name: "Interpolation Analysis",
      files: [
        "-59-b-1-start.txt", "-59-b-1-point1.txt", "-59-b-1-point2.txt",
        "-59-b-1-point3.txt", "-59-b-1-end.txt",
      ],
    },
    {
      name: "Error Analysis",
      files: [
        "-59-b-2-start.txt", "-59-b-2-point1.txt", "-59-b-2-point2.txt",
        "-59-b-2-end.txt",
      ],
    },
    {
      name: "Asymptotic Analysis",
      files: [
        "-59-b-3-start.txt", "-59-b-3-point1.txt", "-59-b-3-point2.txt",
        "-59-b-3-point3.txt", "-59-b-3-end.txt",
      ],
    },
    {
      name: "Harmonic Simulation",
      files: [
        "-59-c-1-start.txt", "-59-c-1-point1.txt", "-59-c-1-point2.txt",
        "-59-c-1-end.txt",
      ],
    },
    {
      name: "Real Analysis Simulation",
      files: [
        "-59-c-2-start.txt", "-59-c-2-point1.txt", "-59-c-2-end.txt",
      ],
    },
    {
      name: "Complex Manifold Simulation",
      files: [
        "-59-c-3-start.txt", "-59-c-3-point1.txt", "-59-c-3-point2.txt",
        "-59-c-3-end.txt",
      ],
    },
    {
      name: "Bayesian Decision Theory",
      files: [
        "-59-m-start.txt", "-59-m-point1.txt", "-59-m-point2.txt",
        "-59-m-point3.txt", "-59-m-end.txt",
      ],
    },
  ];
  PLAYLIST_STORY_OVERRIDES[mazeId] = stages.map(({ name, files }) => ({
    name,
    files,
  }));
  const edges: [string, string][] = [
    // Three lanes unlock together after Initial Inference.
    ["-59-a-1-start.txt", "-59-a-2-start.txt"],
    ["-59-a-1-start.txt", "-59-b-1-start.txt"],
    ["-59-a-1-start.txt", "-59-c-1-start.txt"],
    // Each lane advances through its own three missions.
    ["-59-a-2-start.txt", "-59-a-3-start.txt"],
    ["-59-b-1-start.txt", "-59-b-2-start.txt"],
    ["-59-b-2-start.txt", "-59-b-3-start.txt"],
    ["-59-c-1-start.txt", "-59-c-2-start.txt"],
    ["-59-c-2-start.txt", "-59-c-3-start.txt"],
    // Bayesian Decision requires the final stage of every lane.
    ["-59-a-3-start.txt", "-59-m-start.txt"],
    ["-59-b-3-start.txt", "-59-m-start.txt"],
    ["-59-c-3-start.txt", "-59-m-start.txt"],
  ];
  PLAYLIST_TREES[mazeId] = {
    edges,
    groups: [["-59-a-1-start.txt"]],
  };
}

// Lost in Thoughts: IOP and the raw mission drops confirm the three -61-3
// scripts are mutually exclusive endings, not consecutive stages. Quitting
// the final Do Not Feed map after collecting 12, 18 or all 21 items unlocks
// Endgame Puzzle, Cognitive Dimension or Perfect Promotion respectively.
// The video playlist lists every ending, so it gives narration names only.
{
  const lostId = "event::Lost in Thoughts";
  PLAYLIST_TREES[lostId] = {
    edges: [
      ["-61-1-1.txt", "-61-2-1.txt"],
      ["-61-2-1.txt", "-61-3-1.txt"],
      ["-61-2-1.txt", "-61-3-2.txt"],
      ["-61-2-1.txt", "-61-3-3.txt"],
    ],
    groups: [["-61-1-1.txt"]],
  };
}

// Gray Zone Exploration is a permanent mode rather than a video-backed event.
// Its two local daily-event scripts read strictly in step order: Kalina's
// briefing about the 6th Detachment's discovery, then M240L's warning that the
// area distorts Doll memories. Elmo only exposes the raw step IDs, so the
// existing descriptive titles are retained. Two nodes / one linear edge.
{
  const grayZoneId = "event::Gray Zone Exploration";
  PLAYLIST_STORY_OVERRIDES[grayZoneId] = [
    { name: "A Bountiful Discovery", files: ["dailyeventstep2-02.txt"] },
    { name: "M240L's Warning", files: ["dailyeventstep3-01.txt"] },
  ];
  PLAYLIST_TREES[grayZoneId] = {
    edges: [["dailyeventstep2-02.txt", "dailyeventstep3-01.txt"]],
    groups: [["dailyeventstep2-02.txt"]],
  };
}

// Returning Commander: Elmo side book lists five consecutive chapters 1..5.
// Chapters 3 and 5 are short (<10 paragraph continuation beats), so the
// established short-scene collapse keeps them with their preceding chapter:
// 1 = Rendezvous Point A, 2+3 = Safe House 3, 4+5 = Agent's Ambush. The story
// is one linear AR Team operation, not three parallel routes.
{
  const returningId = "event::Returning Commander";
  PLAYLIST_STORY_OVERRIDES[returningId] = [
    { name: "Rendezvous Point A", files: ["returnplayer/1.txt"] },
    {
      name: "Safe House 3",
      files: ["returnplayer/2.txt", "returnplayer/3.txt"],
    },
    {
      name: "Agent's Ambush",
      files: ["returnplayer/4.txt", "returnplayer/5.txt"],
    },
  ];
  PLAYLIST_TREES[returningId] = {
    edges: [
      ["returnplayer/1.txt", "returnplayer/2.txt"],
      ["returnplayer/2.txt", "returnplayer/4.txt"],
    ],
    groups: [["returnplayer/1.txt"]],
  };
}

// BlazBlue/Guilty Gear collab: raw missions -8 are numbered sub1 St. Elmo,
// sub2 T-Doll Annihilation, sub3 Hunting Game, sub4 Operation Rabbit Hunt,
// and interpreter Part I-IV lists each stage's AVG parts in the same order.
// The story is one linear four-stage run; the duplicate music-swap crossover
// group is not a second catalog tree.
{
  const rabbitId = "colab::Operation Rabbit Hunt";
  PLAYLIST_TREES[rabbitId] = {
    edges: [
      ["-8-1-1.txt", "-8-2-1.txt"],
      ["-8-2-1.txt", "-8-3-1.txt"],
      ["-8-3-1.txt", "-8-4-1.txt"],
    ],
    groups: [["-8-1-1.txt"]],
  };
}

// Honkai Gakuen 2 collab (Elmo book "Solitaire"; catalog id Only Master):
// eight chapter titles use the cutscene interpreter's English names verbatim
// at user request (including its "Curiousity" spelling). Both campaigns
// -14/-15 are one continuous sequence, and the interpreter's
// Stage 1-1..1-4 -> Stage 2-1..2-4 parts match every node's file order.
{
  const onlyMasterId = "colab::Only Master";
  PLAYLIST_TREES[onlyMasterId] = {
    edges: [
      ["-14-1-1.txt", "-14-2-1.txt"],
      ["-14-2-1.txt", "-14-3-1.txt"],
      ["-14-3-1.txt", "-14-4-1.txt"],
      ["-14-4-1.txt", "-15-1-1.txt"],
      ["-15-1-1.txt", "-15-2-1.txt"],
      ["-15-2-1.txt", "-15-3-1.txt"],
      ["-15-3-1.txt", "-15-4-1.txt"],
    ],
    groups: [["-14-1-1.txt"]],
  };
}

// DJMAX Glory Day: six raw campaign story missions form the main chain. Each
// optional Fail-boss rhythm minigame has a small story package (gate notice,
// in-character tutorial, post-challenge epilogue). IOP Minigames maps the five
// songs to stages 1-2..2-3; they are optional standalone side-story roots,
// like Bloom's optional affinity lanes, not five nodes appended after the
// finale and not forced onto the canonical main spine. The
// last raw video list accidentally repeats TMP - Virgin Force; IOP and the
// song/story pairing identify the stage2-3 song as Thunder - Oblivion.
{
  const gloryId = "colab::Glory Day";
  const main: { name: string; files: string[] }[] = [
    { name: "Stalker", files: ["-19-1-1.txt", "-19-1-2first.txt"] },
    { name: "HeartBeat", files: ["-19-2-1.txt", "-19-2-2first.txt"] },
    // -19-3-2first.txt is a byte-identical duplicate of -19-3-2.txt in the
    // mirror. The interpreter lists -19-3-2.txt, so keep it once and retain
    // the duplicate on disk without rereading the same 51 paragraphs twice.
    { name: "Waiting For You!", files: ["-19-3-1.txt", "-19-3-2.txt"] },
    { name: "Sunset Rider", files: ["-20-1-1.txt", "-20-1-2first.txt"] },
    { name: "Fate", files: ["-20-2-1.txt", "-20-2-2first.txt"] },
    {
      name: "End of the Moonlight",
      files: ["-20-3-1.txt", "-20-3-2first.txt", "-20-3-2end.txt"],
    },
  ];
  const minigames: { name: string; files: string[] }[] = [
    {
      name: "K2 - Ask to Wind",
      files: [
        "-19-2-4-point6737.txt", "-19-2-4-point6738.txt",
        "battleavg/-19-2-egg.txt",
      ],
    },
    {
      name: "M950A - Fallen Angel",
      files: [
        "-19-3-4-point6750.txt", "-19-3-4-point7023.txt",
        "battleavg/-19-3-egg.txt",
      ],
    },
    {
      name: "TMP - Virgin Force",
      files: [
        "-20-1-4-point6780.txt", "-20-1-4-point7026.txt",
        "battleavg/-20-1-egg.txt",
      ],
    },
    {
      name: "AEK-999 - Syriana",
      files: [
        "-20-2-4-point6819.txt", "-20-2-4-point7029.txt",
        "battleavg/-20-2-egg.txt",
      ],
    },
    {
      name: "Thunder - Oblivion",
      files: [
        "-20-3-4-point6845.txt", "-20-3-4-point6846.txt",
        "battleavg/-20-3-egg.txt",
      ],
    },
  ];
  PLAYLIST_STORY_OVERRIDES[gloryId] = [...main, ...minigames];
  const edges: [string, string][] = [];
  for (let index = 0; index + 1 < main.length; index += 1) {
    edges.push([main[index].files[0], main[index + 1].files[0]]);
  }
  PLAYLIST_TREES[gloryId] = {
    edges,
    nested: false,
    // Optional song stories are separate roots so the canonical route stays
    // exactly the six-stage main narrative and reaches End of the Moonlight.
    groups: [
      [main[0].files[0]],
      ...minigames.map((minigame) => [minigame.files[0]]),
    ],
  };
}

// EP. 10 Purgatory: raw campaign 10 has exactly 14 rows. Ids95-100 are the
// six Normal missions (sub1-6, no emergency flag): Departure Day, Toward the
// Frontlines, Into the Hinterland, Cleanup, On the Run, Desperate Breakout.
// Ids101-104 are Betrayal I-IV with their own sub1-4 and if_emergency:1, the
// Emergency track. Midnight ids90037-90040 The Battlefield without Her I-IV
// stay only in the separate Night Stage chapter. Interpreter main.10
// "Chapter 10" and live Elmo EP10 list 32 mirrored scripts in total. In the
// parent, Normal Cleanup and Emergency Betrayal II each have an interlude
// that the upstream catalog appended after the ending. The interpreter's
// ordered episode parts and the actual prose continuity put them between the
// start and end: 10-4-1 -> 10-4-4-Point5302 -> 10-4-2 (the interlude turns
// the repeater on and reactivates the military units that the following end
// script then observes fighting), and 10-2-1e -> 10-2-4e-Point5417 ->
// 10-2-2e (the Door/gift sequence continues into the memory point before the
// opening of 10-2-2e). Correct those two bundles explicitly, then pin the
// established unified reading rollover Normal -> Emergency.
{
  const purgatoryId = "main::EP. 10 Purgatory";
  PLAYLIST_STORY_OVERRIDES[purgatoryId] = [
    { name: "Departure Day", files: ["10-1-1.txt", "10-1-2.txt"] },
    { name: "Toward the Frontlines", files: ["10-2-1.txt", "10-2-2.txt"] },
    { name: "Into the Hinterland", files: ["10-3-1.txt", "10-3-2.txt"] },
    // Point5302 is mid-stage, not an afterword to stage 4-2.
    { name: "Cleanup", files: ["10-4-1.txt", "10-4-4-point5302.txt", "10-4-2.txt"] },
    { name: "On the Run", files: ["10-5-1.txt", "10-5-2.txt"] },
    { name: "Desperate Breakout", files: ["10-6-1.txt", "10-6-2.txt"] },
    { name: "Betrayal I", files: ["10-1-1e.txt", "10-1-2e.txt"] },
    // Point5417 is mid-stage, not an afterword to stage 2-2e.
    {
      name: "Betrayal II",
      files: ["10-2-1e.txt", "10-2-4e-point5417.txt", "10-2-2e.txt"],
    },
    { name: "Betrayal III", files: ["10-3-1e.txt", "10-3-2e.txt"] },
    { name: "Betrayal IV", files: ["10-4-1e.txt", "10-4-2e.txt"] },
  ];
  const normal = [
    "10-1-1.txt", "10-2-1.txt", "10-3-1.txt", "10-4-1.txt", "10-5-1.txt",
    "10-6-1.txt",
  ];
  const emergency = [
    "10-1-1e.txt", "10-2-1e.txt", "10-3-1e.txt", "10-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[purgatoryId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 11 The Hunt: raw campaign 11 has exactly ten rows and no Midnight or
// gameplay-only rows. Ids105-110 are six Normal missions (sub1-6, no flag):
// Torrent Breaker, Electronic Eye, Silent Pursuit, Prior to Destruction,
// House in the Street, Underworld. Ids111-114 are Strange Journey, Plan of
// Attack, Fishing in Troubled Waters, Great Escape, with their own sub1-4 and
// if_emergency:1. Interpreter main.11 "Chapter 11" has exactly those ten
// episodes. Four of them carry a mid-stage point interlude in explicit
// start -> point -> end order: Normal11-1 Torrent Breaker, Normal11-5 House
// in the Street, Emergency11-1 Strange Journey, Emergency11-4 Great Escape.
// The upstream catalog appended each point after its stage end. The scripts
// confirm the interpreter reading order: Torrent's control-panel briefing
// precedes the decryption that opens 11-1-2; House's memory-switch briefing
// precedes the hard-disk cleanup that opens 11-5-2; Strange Journey's
// disguise briefing precedes the successful virus planting that opens
// 11-1-2e; Great Escape's patrol/Fairy-relay briefing precedes the
// extermination-complete opening of 11-4-2e.
//
// Local mirrors contain one further EN/CN file, 11-10-4-point9292.txt. It is
// an alternate copy of Great Escape's point tip: CN bytes are identical to
// 11-4-4e-point9292.txt, EN has slightly different wording, and both have
// six paragraphs of the same gameplay tip. The interpreter omits it and its
// episode includes only 11-4-4e-Point9292. Elmo lists that official interlude
// inside Great Escape, then lists 11-10-4 as a separate raw-filename heading
// "Stage 10-4 -Point9292". There is no Stage10-4 mission in raw campaign 11.
// It is therefore not reread inside Great Escape or promoted to a node; it
// is retained on disk through RETAINED_UNREFERENCED_FILES in the generator.
// Correct the four bundles explicitly, then pin the established unified
// Normal -> Emergency reading rollover.
{
  const huntId = "main::EP. 11 The Hunt";
  PLAYLIST_STORY_OVERRIDES[huntId] = [
    {
      name: "Torrent Breaker",
      files: ["11-1-1.txt", "11-1-4-point9245.txt", "11-1-2.txt"],
    },
    { name: "Electronic Eye", files: ["11-2-1.txt", "11-2-2.txt"] },
    { name: "Silent Pursuit", files: ["11-3-1.txt", "11-3-2.txt"] },
    { name: "Prior to Destruction", files: ["11-4-1.txt", "11-4-2.txt"] },
    {
      name: "House in the Street",
      files: ["11-5-1.txt", "11-5-4-point9015.txt", "11-5-2.txt"],
    },
    { name: "Underworld", files: ["11-6-1.txt", "11-6-2.txt"] },
    {
      name: "Strange Journey",
      files: ["11-1-1e.txt", "11-1-4e-point9102.txt", "11-1-2e.txt"],
    },
    { name: "Plan of Attack", files: ["11-2-1e.txt", "11-2-2e.txt"] },
    {
      name: "Fishing in Troubled Waters",
      files: ["11-3-1e.txt", "11-3-2e.txt"],
    },
    {
      name: "Great Escape",
      files: ["11-4-1e.txt", "11-4-4e-point9292.txt", "11-4-2e.txt"],
    },
  ];
  const normal = [
    "11-1-1.txt", "11-2-1.txt", "11-3-1.txt", "11-4-1.txt", "11-5-1.txt",
    "11-6-1.txt",
  ];
  const emergency = [
    "11-1-1e.txt", "11-2-1e.txt", "11-3-1e.txt", "11-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[huntId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 12 Gasp: raw campaign 12 has exactly ten rows and no Midnight or
// gameplay-only rows. Ids115-120 are six Normal missions (sub1-6, no flag):
// Rein Buckle, Chasing Phantoms, The Philosophy of Killing, Smoke Signal,
// Ephemeral Memories, Goodbye Daybreak. Ids121-124 are Morning Conference
// I-IV with their own sub1-4 and if_emergency:1. Interpreter main.12
// "Chapter 12" has exactly those ten episodes. Its Normal12-1 lists four
// parts (12-1-1, Point90009, Point90005, 12-1-2) and Normal12-2 lists three
// (12-2-1, Point90087, 12-2-2). Live Elmo EP12 has 25 headings: the same ten
// official titles, including those three Normal point tips and two further
// Emergency Morning Conference I tips (12-1-1e-point90271 and point90278),
// all labelled as parts of their existing chapters. Those five point files
// are gameplay instructions in Chinese only: EN's public/stories has just
// the 20 core scripts, while CN/raw also carry the five points. They cannot
// be read in the EN-backed catalog without fabricating English text or
// missing-file references, and they are not separate story nodes. Keep the
// available EN bundles unchanged, leave CN/raw source files untouched, and
// explicitly pin the established unified reading rollover Normal -> Emergency.
{
  const gaspId = "main::EP. 12 Gasp";
  const normal = [
    "12-1-1.txt", "12-2-1.txt", "12-3-1.txt", "12-4-1.txt", "12-5-1.txt",
    "12-6-1.txt",
  ];
  const emergency = [
    "12-1-1e.txt", "12-2-1e.txt", "12-3-1e.txt", "12-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[gaspId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 13 The Oblivione: raw campaign 13 has exactly ten rows and no Midnight
// or gameplay-only modes. Ids125-130 are six Normal missions (sub1-6, no
// flag): Stay in Position, Confidential Document, Familiar Figure, Old
// Friend, Closing In, Coda. Ids131-134 are Immemorial I-IV with their own
// sub1-4 and if_emergency:1. Interpreter main.13 "Chapter 13" has ten
// episodes, each a core First/End or E pair using the 20 mirrored EN scripts.
// Live Elmo EP13 has 26 headings: those 20 core parts plus six Chinese-only
// gameplay-tip parts grouped under existing titles: Stay in Position owns
// 13-ext13-1-point91126; Confidential Document owns
// 13-ext13-3e-point91432; Old Friend owns 13-ext13-3-point91264; Closing In
// owns 13-ext13-5-point91320; Coda owns 13-ext13-6-point91347; and
// Immemorial I owns 13-ext13-1e-point91358. Familiar Figure and Immemorial
// II-IV have no extra. Filename numbers therefore do not track catalog
// order; only Elmo's title grouping identifies the owners. EN public/stories
// has just the core 20; CN/raw each have 26 (20 core + six ext tips). The
// interpreter references none of the six ext files. They are not separate
// story chapters, and the EN-backed catalog cannot read CN-only files
// without fabricated English or broken references. Keep the EN bundles and
// CN/raw files unchanged and pin the unified Normal -> Emergency rollover.
{
  const oblivioneId = "main::EP. 13 The Oblivione";
  const normal = [
    "13-1-1first.txt", "13-2-1first.txt", "13-3-1first.txt",
    "13-4-1first.txt", "13-5-1first.txt", "13-6-1first.txt",
  ];
  const emergency = [
    "13-1-1e.txt", "13-2-1e.txt", "13-3-1e.txt", "13-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[oblivioneId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 1 Night Stage: the four Midnight missions split out of EP1 parent are
// their own chapter. Raw campaign 1 if_emergency:3 rows ids90001-90004,
// sub1-4, are Petite Courrier I-IV; interpreter main.1 Chapter1 Midnight 1-1
// through 1-4 each own an ordered N-first/N-second pair; live Elmo lists
// those same four titles as Stage N-1/N-2 (Night) parts. EN, CN, and raw
// each have exactly the eight 1-N-Nn scripts, with no points or extras.
//
// Title note: raw mission table and Elmo spell the first title "Petite
// Courrier I" with double r, uniformly with II-IV. The saved playlist lists
// only the first as "Petite Courier I" (single r), and the existing verified
// PLAYLIST_NODE_RENAMES entry plus established tests deliberately preserve
// that playlist spelling. Do not silently rewrite it here; only the tree is
// pinned. All four catalog titles and bundles stay as already curated.
{
  const ep1NightId = "main::EP. 1 Night Stage";
  const order = [
    "1-1-1n.txt", "1-2-1n.txt", "1-3-1n.txt", "1-4-1n.txt",
  ];
  PLAYLIST_TREES[ep1NightId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// EP. 2-10 Night Stage chapters: each is already a separate chapter and its
// existing catalog titles/bundles come from the interpreter Midnight flows
// and raw campaign if_emergency:3 rows. Their four primary Midnight stages
// form one linear chain. Extra mapped points stay inside their existing host
// bundles (EP8 II; EP10 II and IV) and never become route steps; the EN
// catalog excludes CN/raw-only extras (EP9 II). Titles stay as curated.
// EP8 Night Stage II needs its existing three parts reordered: upstream put
// Point7123 after the end, while interpreter Midnight8-2 and the prose put
// it between: 8-2-1n ends with the mortar coordinates and mission briefing;
// Point7123 identifies the mortar and orders taking out surrounding
// facilities first; 8-2-2n opens "Combat concluded. All mortars have been
// disabled." Other Night bundles are already in their ordered form.
{
  const nightChains: Record<string, string[]> = {
    "main::EP. 2 Night Stage": [
      "2-1-1n.txt", "2-2-1n.txt", "2-3-1n.txt", "2-4-1n.txt",
    ],
    "main::EP. 3 Night Stage": [
      "3-1-1n.txt", "3-2-1n.txt", "3-3-1n.txt", "3-4-1n.txt",
    ],
    "main::EP. 4 Night Stage": [
      "4-1-1n.txt", "4-2-1n.txt", "4-3-1n.txt", "4-4-1n.txt",
    ],
    "main::EP. 5 Night Stage": [
      "5-1-1n.txt", "5-2-1n.txt", "5-3-1n.txt", "5-4-1n.txt",
    ],
    "main::EP. 6 Night Stage": [
      "6-1-1n.txt", "6-2-1n.txt", "6-3-1n.txt", "6-4-1n.txt",
    ],
    "main::EP. 7 Night Stage": [
      "7-1-1n.txt", "7-2-1n.txt", "7-3-1n.txt", "7-4-1n.txt",
    ],
    "main::EP. 8 Night Stage": [
      "8-1-1n.txt", "8-2-1n.txt", "8-3-1n.txt", "8-4-1n.txt",
    ],
    "main::EP. 9 Night Stage": [
      "9-1-1n.txt", "9-2-1n.txt", "9-3-1n.txt", "9-4-1n.txt",
    ],
    "main::EP. 10 Night Stage": [
      "10-1-1n.txt", "10-2-1n.txt", "10-3-1n.txt", "10-4-1n.txt",
    ],
  };
  for (const [id, order] of Object.entries(nightChains)) {
    PLAYLIST_TREES[id] = {
      edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
      groups: [[order[0]]],
    };
  }
  PLAYLIST_STORY_OVERRIDES["main::EP. 8 Night Stage"] = [
    {
      name: "Eagle and Jackdaw I",
      files: ["8-1-1n.txt", "8-1-2n.txt"],
    },
    {
      name: "Eagle and Jackdaw II",
      files: ["8-2-1n.txt", "8-2-4n-point7123.txt", "8-2-2n.txt"],
    },
    {
      name: "Eagle and Jackdaw III",
      files: ["8-3-1n.txt", "8-3-2n.txt"],
    },
    {
      name: "Eagle and Jackdaw IV",
      files: ["8-4-1n.txt", "8-4-2n.txt"],
    },
  ];
}

// Ghost in the Shell collab: live Elmo lists these 19 narrative chapters in
// exactly this order (then three non-story -64-ext gameplay notices that are
// absent from the mirrored narrative scripts). The interpreter's chapters I-X
// preserve every multi-part sequence, and the raw campaign rows interleave
// gameplay-only battle stages (Breakthrough, Exception, Wish, Judgement and
// Impediment, Stolen Dreams, Ceaseless Mockery) that have no local scripts.
// The playlist supplies the same 19 title names; one continuous linear run.
{
  const lookingGlassId = "colab::Through the Looking-Glass";
  const order = [
    "-64-1-0.txt", "-64-2-0.txt", "-64-3-0.txt", "-64-3-1.txt",
    "-64-3-2.txt", "-64-3-3.txt", "-64-3-4.txt", "-64-4-0.txt",
    "-64-5-1.txt", "-64-5-2.txt", "-64-6-0.txt", "-64-6-1.txt",
    "-64-7-1.txt", "-64-7-2.txt", "-64-8-1.txt", "-64-8-2.txt",
    "-64-9-1.txt", "-64-9-2.txt", "-64-10-0.txt",
  ];
  PLAYLIST_TREES[lookingGlassId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// White Day 2020: raw campaign -37 missions unlock strictly one after another
// (each next mission requires the previous mission's drop), and interpreter
// Episodes I-IX list the exact file bundles already present on the nine
// catalog nodes. Live Elmo exposes 23 AVG parts carrying those nine official
// titles. The tenth raw mission `The Photo Studio Mystery ∞` is an endless
// challenge with no story script and is not a node.
{
  const photoId = "event::The Photo Studio Mystery";
  const order = [
    "-37-1-1.txt", "-37-2-1.txt", "-37-3-1first.txt", "-37-4-1.txt",
    "-37-5-1first.txt", "-37-6-1.txt", "-37-7-1first.txt",
    "-37-8-1.txt", "-37-9-1.txt",
  ];
  PLAYLIST_TREES[photoId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// Halloween 2020: live Elmo has 14 AVG parts across the eight catalog nodes
// (Cold, Discourse, Reflection, Reminiscence, The Nameless, Trackless Tears,
// Evanescent Butterfly, Breaking the Cocoon). The interpreter side.4 lists
// the same files in four paired episodes; raw campaign -42 also contains
// gameplay-only Midnight Pursuit / No More Omens / Broken Echoes / Nighttime
// Carnival maps and EX repeats with no local story scripts. Playlist
// Memory Fragment 01-06 are video chapter headings with no separate local
// scripts (the six local mid-scene files already sit inside The Nameless).
{
  const butterflyId = "event::Butterfly in a Cocoon";
  const order = [
    "-42-1-1first.txt", "-42-1-2.txt", "-42-2-1first.txt", "-42-2-2.txt",
    "-42-3-1first.txt", "-42-3-8.txt", "-42-4-1first.txt", "-42-4-2.txt",
  ];
  PLAYLIST_TREES[butterflyId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// EP. 1 Awakening: the curated names already match the saved Chapter 1
// playlist, Elmo's Stage 1-1..6-2 Normal track and Stage 1-1..4-2 Emergency
// track, and the interpreter's "Chapter 1" episodes. Raw campaign 1 marks
// Advanced Training I-IV as if_emergency:1: they are their own mode track,
// not narrative sequels to Operation Uproot. The April Fools Always-404
// scripts are a local-only bonus lane (absent from raw missions, listed
// after the modes by Elmo). The chapter's established reading tree keeps
// each track internally ordered and rolls a completed track into the next:
// Normal -> Emergency -> bonus, with rollover bridges only between tracks.
// Midnight Petite Courrier I-IV stay in the separate "EP. 1 Night Stage"
// chapter and must not be pulled into this parent.
{
  const awakeningId = "main::EP. 1 Awakening";
  const normal = [
    "1-1-1.txt", "1-2-1.txt", "1-3-1.txt", "1-4-1.txt", "1-5-1.txt",
    "1-6-1.txt",
  ];
  const emergency = [
    "1-1-1e.txt", "1-2-1e.txt", "1-3-1e.txt", "1-4-1e.txt",
  ];
  const bonus = ["always-404-1-1-1.txt"];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[awakeningId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
      [emergency[emergency.length - 1], bonus[0]],
    ],
  };
}

// EP. 2 Echo: raw campaign 2 rows id15-20 are the six Normal missions (sub
// 1-6, no emergency flag) and id21-24 are Field Samples I-IV marked
// if_emergency:1 with their own sub 1-4 numbering. Interpreter main.2
// "Chapter 2" lists those Normal/Emergency stages separately alongside four
// Midnight episodes. The live Elmo EP 2 index has 28 parts carrying the same
// titles (12 Normal, 8 Emergency, 8 Night). Professional Help I-IV use the
// eight Midnight scripts and stay in the separate "EP. 2 Night Stage"
// chapter. This parent explicitly pins the established unified reading
// rollover: Normal -> Emergency, with each track internally ordered and only
// one connector between them. Capsule Mode I-III is a raw gameplay-only mode
// with no local narrative node.
{
  const echoId = "main::EP. 2 Echo";
  const normal = [
    "2-1-1.txt", "2-2-1.txt", "2-3-1.txt", "2-4-1.txt", "2-5-1.txt",
    "2-6-1.txt",
  ];
  const emergency = [
    "2-1-1e.txt", "2-2-1e.txt", "2-3-1e.txt", "2-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[echoId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 3 Silence: raw campaign 3 ids25-30 are six Normal stages (sub 1-6,
// no emergency flag) and ids31-34 are Data Retrieval I-IV with if_emergency:1
// and their own sub 1-4. Interpreter main.3 "Chapter 3" lists those modes
// separately alongside four Midnight episodes. Live Elmo EP 3 has 28 parts
// carrying the same official titles (12 Normal, 8 Emergency, 8 Night). The
// eight Midnight Anonymous Rescue scripts stay only in the separate
// "EP. 3 Night Stage" chapter. This pins the established unified reading
// rollover Normal -> Emergency, each track ordered internally with one
// connector. Data Mode I-III is raw gameplay-only with no local story node.
{
  const silenceId = "main::EP. 3 Silence";
  const normal = [
    "3-1-1.txt", "3-2-1.txt", "3-3-1.txt", "3-4-1.txt", "3-5-1.txt",
    "3-6-1.txt",
  ];
  const emergency = [
    "3-1-1e.txt", "3-2-1e.txt", "3-3-1e.txt", "3-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[silenceId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 4 Message: raw campaign 4 ids35-40 are the six Normal missions (sub
// 1-6, no emergency flag) and ids41-44 are Reminiscing I-IV with
// if_emergency:1 and their own sub 1-4. Interpreter main.4 "Chapter 4" lists
// Normal/Emergency/Midnight separately, and the live Elmo EP 4 index has 28
// parts carrying the same titles (12 Normal, 8 Emergency, 8 Night). The eight
// Midnight One-Week Teammates scripts remain only in the separate
// "EP. 4 Night Stage" chapter. This pins the established unified reading
// rollover Normal -> Emergency with one connector and internal track order.
// Neural Cloud Corridor I-III is raw gameplay-only, without local story nodes.
{
  const messageId = "main::EP. 4 Message";
  const normal = [
    "4-1-1.txt", "4-2-1.txt", "4-3-1.txt", "4-4-1.txt", "4-5-1.txt",
    "4-6-1.txt",
  ];
  const emergency = [
    "4-1-1e.txt", "4-2-1e.txt", "4-3-1e.txt", "4-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[messageId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 5 Kindling: raw campaign 5 ids45-50 are the six Normal missions (sub
// 1-6, no emergency flag) and ids51-54 are Solving the Mystery I-IV with
// if_emergency:1 and their own sub 1-4. Interpreter main.5 "Chapter 5" lists
// those Normal/Emergency stages separately alongside four Midnight episodes.
// The live Elmo EP 5 index has 28 parts with the same official titles (12
// Normal, 8 Emergency, 8 Night). The eight Midnight Peculiar Vendor scripts
// stay only in the separate "EP. 5 Night Stage" chapter. This pins the
// established unified reading rollover Normal -> Emergency with one
// connector and each track ordered internally. The raw if_emergency:2 rows
// for leveling/rarity/skill materials are gameplay instances without local
// story nodes.
{
  const kindlingId = "main::EP. 5 Kindling";
  const normal = [
    "5-1-1.txt", "5-2-1.txt", "5-3-1.txt", "5-4-1.txt", "5-5-1.txt",
    "5-6-1.txt",
  ];
  const emergency = [
    "5-1-1e.txt", "5-2-1e.txt", "5-3-1e.txt", "5-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[kindlingId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 6 Comet: raw campaign 6 ids55-60 are the six Normal missions (sub
// 1-6, no emergency flag) and ids61-64 are Final Wish I-IV with
// if_emergency:1 and their own sub 1-4. Interpreter main.6 "Chapter 6" lists
// Normal/Emergency/Midnight separately, and the live Elmo EP 6 index has 28
// parts with the same titles (12 Normal, 8 Emergency, 8 Night). The eight
// Midnight People in the Flask scripts remain only in the separate "EP. 6
// Night Stage" chapter. This pins the established unified reading rollover
// Normal -> Emergency with one connector and internal track order. The many
// raw if_emergency:2 rows are training dummies, boss/simulation variants, or
// blank/placeholder entries outside this narrative table and Elmo's 28 parts;
// none of the 28 local 6-* scripts belong to them, so they are not invented
// as story nodes.
{
  const cometId = "main::EP. 6 Comet";
  const normal = [
    "6-1-1.txt", "6-2-1.txt", "6-3-1.txt", "6-4-1.txt", "6-5-1.txt",
    "6-6-1.txt",
  ];
  const emergency = [
    "6-1-1e.txt", "6-2-1e.txt", "6-3-1e.txt", "6-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[cometId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 7 Partner: raw campaign 7 has 14 rows. Ids65-70 are the six Normal
// missions (sub 1-6, no emergency flag): New Job, Sabotage, Daily Patrols,
// Ambush, Cat and Mouse, Reunion. Ids71-74 are Retrieval I-IV with their own
// sub 1-4 numbering and if_emergency:1, the Emergency track. Interpreter
// main.7 "Chapter 7" lists Normal/Emergency/Midnight separately, and the live
// Elmo EP 7 index has 28 parts carrying the same titles (12 Normal, 8
// Emergency, 8 Night). The eight Midnight One-Sided Memory scripts remain
// only in the separate "EP. 7 Night Stage" chapter. This pins the established
// unified reading rollover Normal -> Emergency with one connector and each
// track ordered internally. The raw Midnight ids90025-90028 are for the
// separate Night chapter, never this parent.
{
  const partnerId = "main::EP. 7 Partner";
  const normal = [
    "7-1-1.txt", "7-2-1.txt", "7-3-1.txt", "7-4-1.txt", "7-5-1.txt",
    "7-6-1.txt",
  ];
  const emergency = [
    "7-1-1e.txt", "7-2-1e.txt", "7-3-1e.txt", "7-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[partnerId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// EP. 8 Spark: raw campaign 8 has 14 rows. Ids75-80 are the six Normal
// missions (sub 1-6, no emergency flag): Report Meeting, The Last Supper,
// Acceleration, Unwelcomed Guest, Shadow in the Sky, Mission. Ids81-84 are
// Parader I-IV with their own sub 1-4 numbering and if_emergency:1, the
// Emergency track. Interpreter main.8 "Chapter 8" lists Normal/Emergency/
// Midnight separately, including the Midnight 8-2 sequence with three parts
// (8-2-1n, 8-2-4n-point7123, 8-2-2n). The live Elmo EP 8 index has 29 parts
// carrying the same titles: 12 Normal, 8 Emergency, 9 Night. Those nine
// Midnight Eagle and Jackdaw scripts remain only in the separate "EP. 8
// Night Stage" chapter, whose second node bundles all three stages. This
// parent pins the established unified reading rollover Normal -> Emergency
// with one connector and each track ordered internally. There are no
// if_emergency:2 gameplay rows in campaign 8 and no Midnight script enters
// the parent.
{
  const sparkId = "main::EP. 8 Spark";
  const normal = [
    "8-1-1.txt", "8-2-1.txt", "8-3-1.txt", "8-4-1.txt", "8-5-1.txt",
    "8-6-1.txt",
  ];
  const emergency = [
    "8-1-1e.txt", "8-2-1e.txt", "8-3-1e.txt", "8-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[sparkId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}

// One Coin Short (event::One Coin Short): the saved playlist lists exactly
// the ten current catalog titles in one flat arrow order, including the
// quoted opening and closing chapters. Raw campaign -49 has the same ten
// rows ids10988-10997 in sub order 1-10 and all point at the ordinary
// if_emergency:-1 event mode. Interpreter side.6 lists six episodes whose
// primary files cover all ten local scripts: Wishes -> A Person's Struggle
// I/II -> Heavy Metal & Tender Wood I/II -> Buried Deception I/II -> Cherry
// Blossom Snowfall I/II -> When Fireworks Bloom. Live Elmo has 13 headings:
// those ten narrative chapters first, then a raw-only Point94780 notice and
// two EXT notices. Those three extra raw scripts are absent from both EN and
// CN mirrors, so they stay excluded rather than invented. One linear run.
{
  const oneCoinId = "event::One Coin Short";
  const order = [
    "-49-0-0.txt", "-49-1-1.txt", "-49-1-2.txt", "-49-2-1.txt",
    "-49-2-2.txt", "-49-3-1.txt", "-49-3-2.txt", "-49-4-1.txt",
    "-49-4-2.txt", "-49-5-1.txt",
  ];
  PLAYLIST_TREES[oneCoinId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// Freaky Pandemic (event::Freaky Pandemic): saved playlist lists the four
// current catalog titles in one linear order. Raw campaign -34 has exactly
// four rows ids10381-10384, sub1-4, ordinary event mode if_emergency:-1:
// Spoiled Staccato, Open Bag Surprise, Shelf Life, Preservative. Interpreter
// side.0 "Halloween 2019" has Episodes I-IV with the same four bundles;
// Episode IV alone carries two parts (-34-4-1First and -34-4-2End). Live
// Elmo has five headings carrying those four titles, with Preservative split
// into its Stage4-1 start and Stage4-2 end. All five local scripts exist in
// EN, CN, and raw with no extras. Titles/bundles need no changes.
{
  const freakyId = "event::Freaky Pandemic";
  const order = [
    "-34-1-1first.txt", "-34-2-1first.txt", "-34-3-1first.txt",
    "-34-4-1first.txt",
  ];
  PLAYLIST_TREES[freakyId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// A Snowy Night Capriccio (event::A Snowy Night Capriccio): saved playlist
// lists the four current titles in one linear order. Raw campaign -35 has
// exactly four rows ids10385-10388, sub1-4, ordinary event mode
// if_emergency:-1: Sangvis Orphan, Mission: Dinergate, X-Dinergates, Ode to
// Gifts. Interpreter side.1 "Christmas 2019" has Episodes I-IV, each with an
// ordered First/End pair matching the four catalog bundles. Live Elmo has
// eight headings for those four titles, each Stage N-1 start and N-2 end. All
// eight local scripts exist in EN, CN, and raw with no extras; no title or
// bundle needs changing.
{
  const snowyId = "event::A Snowy Night Capriccio";
  const order = [
    "-35-1-1first.txt", "-35-2-1first.txt", "-35-3-1first.txt",
    "-35-4-1first.txt",
  ];
  PLAYLIST_TREES[snowyId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// Far Side of the Sea (event::Far Side of the Sea): saved playlist lists the
// four current titles in one arrow order. Raw campaign -40 has exactly four
// rows ids10504-10507, sub1-4, ordinary event mode if_emergency:-1, and is a
// strict unlock chain: each later mission requires the previous mission's
// drop key (1050400:1 -> 1050500:1 -> 1050600:1). Interpreter side.3
// "Summer 2020: Far Side of the Sea" has Episodes I-IV each with an ordered
// First/End pair matching the four catalog bundles. Live Elmo has eight
// headings for those titles, each Stage N-1 start and N-2 end. All eight
// local scripts exist in EN, CN, and raw with no extras.
{
  const farSideId = "event::Far Side of the Sea";
  const order = [
    "-40-1-1first.txt", "-40-2-1first.txt", "-40-3-1first.txt",
    "-40-4-1first.txt",
  ];
  PLAYLIST_TREES[farSideId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// The Waves Wrangler (event::The Waves Wrangler): saved playlist has the
// four current titles in one arrow order. Raw campaign -47 has exactly four
// rows ids10780-10783, sub1-4, ordinary event mode if_emergency:-1, and a
// strict unlock chain via drops 1078000:1 -> 1078100:1 -> 1078200:1.
// Interpreter side.5 "Summer 2021: The Waves Wrangler" has Episodes I-IV.
// Tidal Bore, Pursuit, and Zero-Sum each own two ordered local parts.
// Episode II Undercurrent lists raw Skill-1/2/3 entries before WS-1;
// only the local -47-2-ws-1.txt exists in EN/CN (listed by Elmo as part of
// Undercurrent Stage2-WS1). The three raw -47-2-skill-* notices are absent
// from both mirrors, contain no paragraphs, and Elmo separates them as
// Campaign47 extras, so they remain excluded rather than fabricated. Live
// Elmo's book is titled Waves Wrangler and has nine narrative headings
// (Undercurrent's three parts plus three other pairs) and three raw Skill
// notices; the catalog chapter id and official node titles stay unchanged.
{
  const wavesId = "event::The Waves Wrangler";
  const order = [
    "-47-1-1.txt", "-47-2-1.txt", "-47-3-1.txt", "-47-4-1.txt",
  ];
  PLAYLIST_TREES[wavesId] = {
    edges: order.slice(1).map((file, index): [string, string] => [order[index], file]),
    groups: [[order[0]]],
  };
}

// EP. 9 Lost: raw campaign 9 has 14 rows. Ids85-90 are the six Normal
// missions (sub1-6, no emergency flag): Banquet after Dark, Probe, Forum,
// Double Search, Prelude, Breakthrough. Ids91-94 are Hawk and Hound I-IV with
// their own sub1-4 numbering and if_emergency:1, the Emergency track.
// Midnight ids90033-90036 are The Way Back is Paved with Light I-IV, which
// stay in the separate "EP. 9 Night Stage" chapter. Interpreter main.9
// "Chapter 9" has Normal/Emergency/Midnight 14 episodes separately. Live
// Elmo EP 9 has 29 parts carrying those titles: 12 Normal, 8 Emergency
// labelled for Hawk and Hound I-IV, and 9 Night parts. The ninth Night part
// is CN/raw-only 9-2-4n-point12571.txt for Night II and is absent from EN;
// it is a Night Stage part, never a parent node. The parent's 20 scripts are
// complete in both mirrors. This pins the established unified reading
// rollover Normal -> Emergency with one connector and internal track order.
{
  const lostId = "main::EP. 9 Lost";
  const normal = [
    "9-1-1.txt", "9-2-1.txt", "9-3-1.txt", "9-4-1.txt", "9-5-1.txt",
    "9-6-1.txt",
  ];
  const emergency = [
    "9-1-1e.txt", "9-2-1e.txt", "9-3-1e.txt", "9-4-1e.txt",
  ];
  const chain = (order: string[]): [string, string][] => order
    .slice(1)
    .map((file, index): [string, string] => [order[index], file]);
  PLAYLIST_TREES[lostId] = {
    nested: true,
    groups: [[normal[0]]],
    edges: [
      ...chain(normal),
      ...chain(emergency),
      [normal[normal.length - 1], emergency[0]],
    ],
  };
}
