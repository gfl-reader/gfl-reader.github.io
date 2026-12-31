# GFL1 Reader

A fan-made Girls' Frontline story reader built on [gfStory](https://github.com/gudzpoz/gfStory).

## Features

- English and Chinese story scripts with a language toggle, reading progress, resume and JSON backup/restore.
- Recommended reading order, chapter timelines, and an interactive stage-selection chart for every chapter.
- Native-style dialogue, portraits, camera/mask effects, ambient particles, PV/ED playback and Live2D shoot-panel scenes.
- Per-effect motion settings with a single "Disable animations" master toggle, plus audio master/BGM/SFX/Video volume sliders.
- Full-text search (separate English/Chinese Pagefind indexes), PWA offline reading, a Turnstile-protected Tololo like counter in the titlebar, and a standalone single-file viewer (`pnpm build-viewer`).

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
- uv
- nodejs
- pnpm
- libb2
- vgmstream

### Install dependencies

<details>
<summary>Arch Linux</summary>

```bash
sudo pacman -S git python python-uv ffmpeg pngquant imagemagick libb2 nodejs pnpm zip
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

Install uv:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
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

Install uv:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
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

The first `pnpm dev` run builds the static full-text search index if it is
missing or older than the story scripts; later runs reuse it. `pnpm dev` and
`pnpm build-only` default to the remote asset mirrors (`VITE_REMOTE_MEDIA=1`);
set `VITE_REMOTE_MEDIA=0` to use a local `public/images` + `public/audio` mirror.

## Checks

```bash
pnpm type-check
pnpm lint:check
pnpm exec vitest run test --exclude .scratch/**
pnpm build-only
```

`.scratch/` contains local research copies (including copied tests) and must be
excluded from Vitest. Generated catalogs and caches are refreshed with
`pnpm build-storyline-maps` (which also runs `pnpm build-chart-cache`),
`pnpm build-line-counts`, `pnpm build-index` and `pnpm build-covers`; keep
`src/assets/chapters.json` and `public/stories/chapters.json` byte-identical.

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
Stories, images and audio are mirrored into `public/` (see
[`ATTRIBUTION.md`](ATTRIBUTION.md) for where each part comes from), and the
workflow verifies, builds and publishes `dist/`.

The titlebar like counter is served by an API-only Cloudflare Worker in
`worker.js`, backed by the `likes` D1 database and Cloudflare Turnstile (the
static site is published by GitHub Pages, not Worker assets). To set it up:

```bash
npx wrangler login
npx wrangler d1 create likes
# Put the printed database_id in wrangler.toml, then:
npx wrangler d1 execute likes --remote --command "CREATE TABLE target_likes (target TEXT, voter TEXT, PRIMARY KEY (target, voter));"
npx wrangler deploy
npx wrangler secret put TURNSTILE_SECRET
```

Set the **Actions repository secret** `VITE_LIKE_API_BASE` to the Worker's
origin printed by `wrangler deploy` (for example
`https://gfstory.<account>.workers.dev`) and re-run the build workflow so the
counter can reach `/api/likes` and `/api/like`.

## Attribution

Self-hosted free fonts in `public/fonts/free/` (licences shipped alongside):

- [D-DIN](https://github.com/amcchord/datto-d-din) — SIL OFL 1.1
- [Barlow](https://github.com/google/fonts/tree/main/ofl/barlow) — SIL OFL 1.1
- [Liberation Sans Narrow](https://github.com/liberationfonts/liberation-sans-narrow) — GPL v2 with font embedding exception
- [Nunito Sans](https://github.com/google/fonts/tree/main/ofl/nunitosans) — SIL OFL 1.1
- [Tinos](https://github.com/googlefonts/tinos) — SIL OFL 1.1
- [Gelasio](https://github.com/google/fonts/tree/main/ofl/gelasio) — SIL OFL 1.1
- [TeX Gyre Heros](https://www.gust.org.pl/projects/e-foundry/tex-gyre/heros) — GUST Font License
- [Roboto Condensed](https://github.com/google/fonts/tree/main/ofl/robotocondensed) — SIL OFL 1.1
