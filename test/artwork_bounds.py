"""Locate real artwork inside baked dark/transparent padding.

Story backgrounds and cover cards are drawn with object-fit: cover, so baked
letterbox bars become visible whenever the viewport aspect differs from the
artwork. The reader zooms/pans to the artwork rectangle recorded by the two
analyzers that call this helper, so both use the same black-border detection
and stay consistent for the same image.

Run from the repository root with Pillow + numpy available.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

# Padding is transparent or a flat dark matte colour (usually black, but some
# images use a dark grey/olive value). Detect that colour from the corners and
# treat pixels close to it as blank, tolerating resampling noise near the art
# edge. A row/column counts as artwork only when at least 0.5% of its pixels
# clear that matte, and it must persist for several rows/columns so thin
# bright frame lines inside the padding are ignored.
PADDING_TOLERANCE = 16
DARK_CORNER_MAX = 24
CONTENT_PIXEL_SHARE = 0.005
MIN_CONTENT_RUN = 4
MIN_PADDING_SHARE = 0.01
MIN_WIDTH_SHARE = 0.6
MIN_HEIGHT_SHARE = 0.3


def _runs(mask: np.ndarray) -> list[tuple[int, int]]:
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


def _content_span(content: np.ndarray) -> tuple[int, int] | None:
    significant = [
        run for run in _runs(content >= CONTENT_PIXEL_SHARE)
        if run[1] - run[0] >= MIN_CONTENT_RUN
    ]
    if not significant:
        return None
    return significant[0][0], significant[-1][1]


def _inset_span(span: tuple[int, int], length: int) -> tuple[int, int]:
    start, end = span
    # Only trim when padding exists on both sides. A dark edge on just one
    # side is usually part of the painting (vignette / night scene), not a bar.
    if start > 0 and end < length and (start + (length - end)) / length >= MIN_PADDING_SHARE:
        return start, end
    return 0, length


def _padding_color(pixels: np.ndarray) -> np.ndarray:
    height, width = pixels.shape[:2]
    rgb = pixels[:, :, :3]
    alpha = pixels[:, :, 3]
    corners = ((0, 0), (0, width - 1), (height - 1, 0), (height - 1, width - 1))
    candidates = [
        rgb[y, x].astype(np.int16)
        for y, x in corners
        if alpha[y, x] > 16 and int(rgb[y, x].max()) <= DARK_CORNER_MAX
    ]
    if not candidates:
        return np.zeros(3, dtype=np.int16)
    reference = candidates[0]
    if any(int(np.abs(candidate - reference).max()) > PADDING_TOLERANCE for candidate in candidates):
        return np.zeros(3, dtype=np.int16)
    return np.median(np.stack(candidates), axis=0).astype(np.int16)


def measure_artwork_bounds(path: Path) -> tuple[int, int, int, int, int, int] | None:
    """Return (width, height, left, top, right, bottom) of real artwork."""
    image = Image.open(path).convert("RGBA")
    width, height = image.size
    pixels = np.asarray(image)
    rgb = pixels[:, :, :3]
    alpha = pixels[:, :, 3]
    padding = _padding_color(pixels)
    # Solid padding is fully opaque; transparent padding is also blank.
    blank = (alpha <= 16) | (
        np.abs(rgb.astype(np.int16) - padding).max(axis=2) <= PADDING_TOLERANCE
    )
    rows = _content_span(1.0 - blank.mean(axis=1))
    cols = _content_span(1.0 - blank.mean(axis=0))
    if rows is None or cols is None:
        return None
    top, bottom = _inset_span(rows, height)
    left, right = _inset_span(cols, width)
    # Title cards, logos and spotlight vignettes can be mostly dark on
    # purpose. Only treat a large artwork rectangle as letterbox padding.
    if (right - left) / width < MIN_WIDTH_SHARE or (bottom - top) / height < MIN_HEIGHT_SHARE:
        return None
    return width, height, left, top, right, bottom
