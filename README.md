# gfStory-en

A Girls's Frontline cutscene simulator.

## How to build

## NixOS

- jump into the development shell with `nix develop` or `direnv allow`
- `just build` builds everything

## Others

Build dependencies:

- python
- ffmpeg
- zip
- pngquant
- imagemagick
- pdm
- nodejs
- pnpm
- libb2
- vgmstream

### Install dependencies

<details>
<summary>Arch Linux</summary>

```bash
sudo pacman -S git python python-pdm ffmpeg pngquant imagemagick libb2 nodejs pnpm zip
```

Install vgmstream:

Either install the `vgmstream-git` package from AUR or use the following command to install a precompiled binary in `~/.local/bin`.

```bash
mkdir -p ~/.local/bin && wget -qO- https://github.com/vgmstream/vgmstream-releases/releases/download/nightly/vgmstream-linux-cli.tar.gz | tar zxf - -C ~/.local/bin
```

Don't forget to add `~/.local/bin` to your `$PATH` if you use this method.
</details>

<details>
<summary>Ubuntu</summary>

```bash
sudo apt install git python3 python3-venv ffmpeg pngquant imagemagick libb2-1 nodejs libfuse2 zip
```

Install pdm:

```bash
wget -qO- https://pdm-project.org/install-pdm.py | python3 -
```

Install pnpm:

```bash
wget -qO- https://get.pnpm.io/install.sh | sh -
```

Install magick:

Ubuntu based distros ship an ancient version of imagemagick that does not include `magick`, a "new" command line utility required by the image unpacker script. Fortunately, there's a standalone appimage of magick that we can use.

```bash
wget https://imagemagick.org/archive/binaries/magick -P ~/.local/bin
chmod +x ~/.local/bin/magick
```

Install vgmstream:

```bash
wget -qO- https://github.com/vgmstream/vgmstream-releases/releases/download/nightly/vgmstream-linux-cli.tar.gz | tar zxf - -C ~/.local/bin
```

Restart your terminal and make sure that `~/.local/bin` is in your `$PATH`.
</details>

<details>
<summary>Fedora</summary>

```bash
sudo dnf install git python ffmpeg pngquant ImageMagick libb2 nodejs pnpm zip
```

Install pdm:

```bash
wget -qO- https://pdm-project.org/install-pdm.py | python3 -
```

Install vgmstream:

```bash
wget -qO- https://github.com/vgmstream/vgmstream-releases/releases/download/nightly/vgmstream-linux-cli.tar.gz | tar zxf - -C ~/.local/bin
```

Restart your terminal and make sure that `~/.local/bin` is in your `$PATH`.
</details>

### Build

To build the site, run `build.sh` in the root of the repository.
> **Note**
> If the game has been updated since the last time you ran the script, delete the `output` directory in `unpack/downloader/` to download the new client assets.

```bash
./build.sh
```

## How to run gfStory-en locally

Run the following command in the root of the repository to test your newly built site.

```bash
pnpm dev
```

Alternatively, you can use Python's built-in web server.

```bash
python -m http.server -d dist
```

## Deployment

The site is deployed to GitHub Pages by `.github/workflows/build.yml`:

- pushes to `main` build the site and publish `dist/` with the official
  GitHub Pages actions;
- pull requests only run the checks (lint, type check, unit tests) and the
  build;
- the production URL is <https://gfl-reader.github.io/>, from the
  `gfl-reader/gfl-reader.github.io` repository.

The repository's Pages settings must use **GitHub Actions** as their source.
The workflow needs no secrets: stories, images and audio are mirrored into
`public/` (see [`ATTRIBUTION.md`](ATTRIBUTION.md) for where each part comes
from), and the workflow verifies, builds and publishes `dist/`.

## Reading experience

- **Reading order home page** (`simulator.html`) - a chapter-card timeline
  organised into four arcs (Sangvis Ferri, KCCO, Berlin, Frankfurt) with the
  neural-upgrade stories in their recommended places. Story library tabs along
  the top switch between the reading order and every other chapter category.
  The order ends with a link to the GFL2 reader on ogas.app.
- **Reading progress** is stored on-device (IndexedDB with a synchronous
  `localStorage` mirror and a persistent-storage request). Chapters show read
  or in-progress markers and can be marked read/unread by hand. Reopening the
  site offers to resume the chapter you last had open.
- **Reader controls**: a hide-text box button, a wider desktop text box that
  can be resized by dragging its top edge (double-click resets), fullscreen,
  a compact timeline for the current chapter (hover or drag on mobile to skim
  sections, with read/unread tracking when jumping), and a mobile landscape
  lock that falls back to a rotated layout on Safari.
- **Automatic progression**: linear chapters advance to the next section
  automatically; at a branch you are offered the unread branches, and after a
  dead end the reader offers to go back to the choice.
- **Bilingual stories**: switch between English and Chinese with the EN / 中
  buttons on the home page or in the story library menu.
- **Audio preloading**: every audio file referenced by the loaded story is
  warmed in the background to avoid mobile stutter when music or sound effects
  start.

## Continuous integration and tests

- `pnpm type-check` - `vue-tsc`
- `pnpm lint:check` - ESLint (use LF line endings)
- `pnpm exec vitest run` - unit tests. Some suites (`gf-stories`, `gf-graph`)
  need the full unpacked `public/stories` dataset, which is present in the
  mirrored data.
- `pnpm build-cover-candidates` - scans the mirrored stories and writes
  `src/data/chapter-cover-candidates.json` (BG/CG candidates per chapter).

## Choosing covers

During development, open `/covers.html` (linked from the About section of the
home page) to audit every chapter's cover. The page shows the current cover
with X/Y/zoom crop sliders and all candidate images (CGs first, then the
backgrounds most used by the chapter). For chapters without an official
promotional cover, pick one of the candidates; for the rest adjust the crop.
The page saves a draft in `localStorage` and exports JSON. Paste `choices`
into `src/data/cover-choices.json` and `crops` into
`src/data/cover-crops.json` to make them permanent. Promotional covers come
from IOP Wiki (`src/data/iop-covers.json`, `public/covers/`).

## Continuum Turbulence analysis

`docs/continuum-turbulence-analysis.md` contains an evidence-backed audit of
duplicated content in the English Continuum Turbulence scripts, route
divergences, and recommendations for de-duplication and explicit choice boxes.

