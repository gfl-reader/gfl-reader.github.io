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
      "name": "Imminent Collapse",
      "files": [
        "-14-1-1.txt",
        "-14-1-4-point4968.txt",
        "-14-1-2first.txt"
      ]
    },
    {
      "name": "Curiosity Killed the Cat",
      "files": [
        "-14-2-1.txt",
        "-14-2-2first.txt"
      ]
    },
    {
      "name": "Kiana Strikes",
      "files": [
        "-14-3-1.txt",
        "-14-3-2first.txt"
      ]
    },
    {
      "name": "Do Not Enter",
      "files": [
        "-14-4-1.txt",
        "-14-4-2first.txt",
        "-14-4-2end.txt"
      ]
    },
    {
      "name": "Ominous Thunder",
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
      "name": "I Only Hope That One Day…",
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
