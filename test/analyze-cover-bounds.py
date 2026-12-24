"""Measure the renderable region of every possible cover image.

Square story CGs are often padded with solid black top/bottom bars. The reader
uses object-fit: cover, so on narrow phone cards those bars would enter the
visible crop when the saved object-position is honoured literally. This script
records the normalized safe bounds of each cover (the visible artwork without
padding), which StoryCard uses to clamp the crop for the current card size.

Promo PNGs with a decorative bright frame are listed explicitly below: their
frame is real image content, so brightness alone cannot identify the interior.

Run from the repository root with Pillow available:
    python test/analyze-cover-bounds.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "src/data/cover-safe-bounds.json"

# Interior artwork inside bright decorative frames (pixel rectangle in the
# original 888x512 promo PNGs), normalized to [left, top, right, bottom].
SAFE_INTERIOR = {
    "/covers/ep-10-5-singularity.png": (16, 17, 869, 497),
    "/covers/ep-8-5-deep-dive.png": (16, 17, 869, 497),
    # Dual Randomness has an irregular black poster border with registration
    # marks touching all four edges, so brightness alone cannot locate it.
    # This is the measured artwork band along the left/top montage: sustained
    # artwork is present through x=1331 between y=71 and y=447. Clamping to
    # this band keeps the default x=0, zoom=1.10 crop off the black margin on
    # taller/narrower cards (where it otherwise zooms to fit the vertical band).
    "/covers/ep-13-25-dual-randomness.png": (0, 71, 1332, 448),
}


def cover_urls() -> set[str]:
    urls: set[str] = set()
    for name in ("cover-choices.json", "iop-covers.json"):
        data = json.loads((ROOT / "src/data" / name).read_text(encoding="utf-8"))
        urls.update(value for value in data.values() if isinstance(value, str))
    generated = json.loads((ROOT / "src/assets/chapter-images.json").read_text(encoding="utf-8"))
    urls.update(value for value in generated.values() if isinstance(value, str))
    candidates = json.loads((ROOT / "src/data/chapter-cover-candidates.json").read_text(encoding="utf-8"))
    for values in candidates.values():
        if values:
            urls.add(values[0]["url"])
    return urls


def content_bounds(path: Path) -> tuple[int, int, int, int] | None:
    image = Image.open(path).convert("RGBA")
    width, height = image.size
    pixels = np.asarray(image)
    rgb = pixels[:, :, :3]
    alpha = pixels[:, :, 3]
    # Solid black padding is fully opaque; transparent padding is also blank.
    visible = (alpha > 16) & (rgb.max(axis=2) > 4)
    rows = np.where(visible.mean(axis=1) > 0.0002)[0]
    cols = np.where(visible.mean(axis=0) > 0.0002)[0]
    if len(rows) == 0 or len(cols) == 0:
        return None
    return int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1


def main() -> None:
    result: dict[str, dict[str, float]] = {}
    for url in sorted(cover_urls()):
        if not url.startswith("/"):
            continue
        path = ROOT / "public" / url.lstrip("/")
        if not path.exists():
            continue
        image = Image.open(path)
        width, height = image.size
        if url in SAFE_INTERIOR:
            left, top, right, bottom = SAFE_INTERIOR[url]
        else:
            bounds = content_bounds(path)
            if bounds is None:
                continue
            left, top, right, bottom = bounds
        if left == 0 and top == 0 and right == width and bottom == height:
            continue
        result[url] = {
            "left": round(left / width, 5),
            "top": round(top / height, 5),
            "right": round(right / width, 5),
            "bottom": round(bottom / height, 5),
        }
    OUTPUT.write_text(json.dumps(result, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
    print(f"wrote safe bounds for {len(result)} padded/framed covers to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
