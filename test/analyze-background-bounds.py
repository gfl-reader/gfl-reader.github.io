"""Measure the renderable artwork bounds of every story background.

Many GFL story backgrounds are square CGs with baked-in dark letterbox
padding. The reader uses object-fit: cover, so a viewport whose aspect ratio is
not exactly 16:9 can expose those bars. This records the artwork rectangle
(ignoring thin decorative frame lines inside the padding) so StoryScene can
zoom/pan the background just enough to keep only real artwork visible.

Run from the repository root with Pillow + numpy available:
    python test/analyze-background-bounds.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BACKGROUNDS = ROOT / "public/images/background"
OUTPUT = ROOT / "src/data/background-safe-bounds.json"
ENERGY_THRESHOLD = 24.0
MIN_CONTENT_RUN = 4


def runs(mask: np.ndarray) -> list[tuple[int, int]]:
    result: list[tuple[int, int]] = []
    start: int | None = None
    for index, active in enumerate(mask):
        if active and start is None:
            start = index
        elif not active and start is not None:
            result.append((start, index))
            start = None
    if start is not None:
        result.append((start, len(mask)))
    return result


def content_span(energy: np.ndarray) -> tuple[int, int] | None:
    # Frame lines in padding can be bright for 1-3 rows; real artwork persists.
    significant = [run for run in runs(energy > ENERGY_THRESHOLD) if run[1] - run[0] >= MIN_CONTENT_RUN]
    if not significant:
        return None
    return significant[0][0], significant[-1][1]


def inset_span(span: tuple[int, int], length: int) -> tuple[int, int]:
    start, end = span
    # Only trim when dark padding exists on both sides. A dark edge on just one
    # side is usually part of the painting (vignette / night scene), not a bar.
    if start > 0 and end < length and (start + (length - end)) / length >= 0.01:
        return start, end
    return 0, length


def main() -> None:
    result: dict[str, dict[str, float]] = {}
    for path in sorted(BACKGROUNDS.iterdir()):
        if not path.is_file() or path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            continue
        try:
            image = Image.open(path).convert("RGBA")
        except (OSError, ValueError):
            # A few placeholder files in the mirror are not decodable images.
            continue
        width, height = image.size
        pixels = np.asarray(image)
        rgb = pixels[:, :, :3].astype(np.float32)
        alpha = pixels[:, :, 3].astype(np.float32)
        luminance = rgb.mean(axis=2) * (alpha / 255.0)
        row_energy = luminance.mean(axis=1) + luminance.std(axis=1)
        col_energy = luminance.mean(axis=0) + luminance.std(axis=0)
        rows = content_span(row_energy)
        cols = content_span(col_energy)
        if rows is None or cols is None:
            continue
        top, bottom = inset_span(rows, height)
        left, right = inset_span(cols, width)
        if left == 0 and top == 0 and right == width and bottom == height:
            continue
        # Title cards, logos and spotlight vignettes can be mostly black on
        # purpose. Only treat a large artwork rectangle as letterbox padding.
        if (right - left) / width < 0.6 or (bottom - top) / height < 0.3:
            continue
        result[path.name] = {
            "left": round(left / width, 5),
            "top": round(top / height, 5),
            "right": round(right / width, 5),
            "bottom": round(bottom / height, 5),
        }
    OUTPUT.write_text(json.dumps(result, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
    print(f"wrote artwork bounds for {len(result)} padded backgrounds to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
