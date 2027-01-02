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

from artwork_bounds import measure_artwork_bounds

ROOT = Path(__file__).resolve().parent.parent
BACKGROUNDS = ROOT / "public/images/background"
OUTPUT = ROOT / "src/data/background-safe-bounds.json"


def main() -> None:
    result: dict[str, dict[str, float]] = {}
    for path in sorted(BACKGROUNDS.iterdir()):
        if not path.is_file() or path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            continue
        try:
            measured = measure_artwork_bounds(path)
        except (OSError, ValueError):
            # A few placeholder files in the mirror are not decodable images.
            continue
        if measured is None:
            continue
        width, height, left, top, right, bottom = measured
        if left == 0 and top == 0 and right == width and bottom == height:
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
