# Asset sources and attribution

All game content (story scripts, backgrounds, sprites, CG images, music and
sound effects) belongs to MICA Team / Sunborn and is used here for a
non-commercial fan-made story reader. This project is not affiliated with or
endorsed by MICA Team or Sunborn. If you are a rights holder and want something
removed, please open an issue.

The files under `public/stories`, `public/stories-cn`, `public/images` and
`public/audio` were mirrored from these community deployments, preferring the
original project and the most up-to-date fork where they differ:

| Content | Source | Notes |
| --- | --- | --- |
| English stories and assets | <https://gfstory-o3o.pages.dev> (moh / yutsuku's fork of gfStory-en) | Most recent English data, including chapters 15.7–15.9. Used as the primary source. |
| English stories and assets (fallback) | <https://gfstory-en.pages.dev> (shiropantsu's gfStory-en) | Used only when the primary source lacks a file. |
| Chinese stories | <https://gfstory.pages.dev> (gudzpoz's original gfStory) | Original upstream project. |

The English chapter index was merged from yutsuku's deployment; chapters
15.7 (Roche Limit), 15.8 (Virtual Pair) and 15.9 (Quantum Fluctuation) were
restored as main chapters using the names recorded in the
[gfl-cutscene-interpreter](https://github.com/amaryllisworks/gfl-cutscene-interpreter)
database.

Chapter cover images under `public/covers` were downloaded from the
[IOP Wiki](https://iopwiki.com/wiki) (CC BY-SA unless otherwise noted); each is
an official login wallpaper or promotional artwork. Cover choices and crops for
chapters without an official cover are configured in `src/data/`.

Upstream code and translations:

- [gudzpoz/gfStory](https://github.com/gudzpoz/gfStory) (original project)
- [shiropantsu/gfStory-en](https://github.com/shiropantsu/gfStory-en) (English translation)
- [yutsuku/gfStory-en](https://github.com/yutsuku/gfStory-en) (English fork, current data)
- [mnpqraven/gfStory-en](https://github.com/mnpqraven/gfStory-en) (English fork, build and viewer improvements)
