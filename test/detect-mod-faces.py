#!/usr/bin/env python3
"""Detect the visible face of every MOD doll sprite and write face anchors.

The home/reading-order cards align a MOD doll horizontally by a point on the
sprite that represents the face: the midpoint between the eyes (YuNet's first
two landmarks), averaged over several renderings of the sprite. The anchor is
stored as fractions of the sprite's width/height in
``src/data/mod-face-anchors.json`` and merged into ``src/data/mod-dolls.json``
by ``test/build-mod-dolls.ts``.

Requires OpenCV with ``cv2.FaceDetectorYN`` (opencv-contrib-python or the
opencv-python build that ships FaceDetectorYN) and Pillow. The YuNet model is
not vendored; download it from the OpenCV model zoo and pass its path:

    python test/detect-mod-faces.py --model .scratch/face_detection_yunet_2023mar.onnx

Model: https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx

The output is stored once and consumed at build time, so the Python detector
is not needed to build or run the site.
"""
from __future__ import annotations

import argparse
import json
import os
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOLLS = os.path.join(ROOT, 'src/data/mod-dolls.json')
CROPS = os.path.join(ROOT, 'src/data/cover-crops.json')
ANCHORS = os.path.join(ROOT, 'src/data/mod-face-anchors.json')
PUBLIC = os.path.join(ROOT, 'public')

MODEL = ''

# Coordinates below were read from 0.01-grid overlays of the sprites in a
# raster editor; they are the centre of the eyes / nose bridge.
MANUAL_ANCHORS = {
    # YuNet never detected this tilted, one-eye-visible face (its only hits are
    # on the hat feathers left and right of the head). Visible blue iris is at
    # x=0.488; the other eye sits at x~0.446; mouth/nose axis is x~0.471.
    '/images/m1873mod/pic_M1873Mod.png': {'x': 0.467, 'y': 0.250},
    # YuNet locks onto the goggles on her forehead. Visible blue iris is at
    # (0.472, 0.203); the winking eye is at (0.505, 0.199).
    '/images/m500mod/pic_M500Mod_D.png': {'x': 0.489, 'y': 0.200},
    # YuNet's eye midpoint is pulled right by hair; the golden iris centroids
    # are at (0.4906, 0.1032) and (0.5254, 0.1147).
    '/images/gepardm1/pic_GepardM1_MOD.png': {'x': 0.508, 'y': 0.109},
}

# Sprites where the highest-scoring detections are hands, hair, hats or legs.
# Pick the cluster nearest the visually confirmed eye midpoint instead.
NEAREST_EYES = {
    '/images/88typemod/pic_88typeMod.png': (0.505, 0.150),
    '/images/xm3/pic_xm3.png': (0.509, 0.128),
    '/images/m1895mod/pic_M1895Mod.png': (0.506, 0.226),
    '/images/ribeyrollesmod/ribeyrollesMOD2.png': (0.527, 0.157),
    '/images/ribeyrollesmod/pic_Ribeyrolles_mod3.png': (0.499, 0.096),
}


def variants(url: str):
    """Render the transparent sprite over several backgrounds/scales."""
    im = Image.open(os.path.join(PUBLIC, url.lstrip('/'))).convert('RGBA')
    out = []
    for bg, tag in [((110, 110, 120), 'g'), ((245, 245, 245), 'w'),
                    ((35, 35, 45), 'b'), ((200, 180, 165), 't')]:
        base = Image.new('RGBA', im.size, bg + (255,))
        comp = Image.alpha_composite(base, im).convert('RGB')
        cp = comp.copy()
        cp.thumbnail((1152, 1152), Image.LANCZOS)
        out.append((cv2.cvtColor(np.array(cp), cv2.COLOR_RGB2BGR), False))
        if tag == 'w':
            flip = cp.transpose(Image.FLIP_LEFT_RIGHT)
            out.append((cv2.cvtColor(np.array(flip), cv2.COLOR_RGB2BGR), True))
            enh = ImageEnhance.Contrast(cp).enhance(1.25)
            out.append((cv2.cvtColor(np.array(enh), cv2.COLOR_RGB2BGR), False))
    return out


def detect_one(url: str, model: str):
    det = cv2.FaceDetectorYN.create(model, '', (320, 320), 0.12, 0.3, 500)
    rows = []
    for vi, (bgr, flip) in enumerate(variants(url)):
        h, w = bgr.shape[:2]
        det.setInputSize((w, h))
        _, faces = det.detect(bgr)
        if faces is None:
            continue
        for f in faces:
            x, y, fw, fh = map(float, f[:4])
            lm = f[4:14].astype(float).reshape(5, 2)
            if flip:
                lm[:, 0] = w - lm[:, 0]
            bx = (1 - (x + fw / 2) / w) if flip else (x + fw / 2) / w
            rows.append({
                'bx': round(bx, 4), 'by': round((y + fh / 2) / h, 4),
                'w': round(fw / w, 4), 'h': round(fh / h, 4),
                'score': round(float(f[-1]), 4),
                'eyes': [[round(float(px) / w, 4), round(float(py) / h, 4)] for px, py in lm[:2]],
                'label': f'v{vi}',
            })
    return url, rows


def cluster(rows):
    """Group the same face found across backgrounds/flips/contrast variants."""
    rows = sorted([r for r in rows if r['w'] >= 0.015], key=lambda r: -r['score'])
    groups = []
    for p in rows:
        for g in groups:
            ref = g[0]
            if (abs(p['bx'] - ref['bx']) < 0.03 and abs(p['by'] - ref['by']) < 0.03
                    and 0.45 < (p['w'] / ref['w']) < 2.2):
                g.append(p)
                break
        else:
            groups.append([p])
    out = []
    for g in groups:
        n = len(g)
        eyes_x = [(p['eyes'][0][0] + p['eyes'][1][0]) / 2 for p in g]
        eyes_y = [(p['eyes'][0][1] + p['eyes'][1][1]) / 2 for p in g]
        out.append({
            'bx': round(sum(p['bx'] for p in g) / n, 4), 'by': round(sum(p['by'] for p in g) / n, 4),
            'w': round(sum(p['w'] for p in g) / n, 4), 'h': round(sum(p['h'] for p in g) / n, 4),
            'x': round(sum(eyes_x) / n, 4), 'y': round(sum(eyes_y) / n, 4),
            'labels': len({p['label'] for p in g}), 'score': round(sum(p['score'] for p in g), 2),
        })
    out.sort(key=lambda g: -g['score'])
    return out


def main():
    global MODEL
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default=os.environ.get('YUNET_MODEL', ''))
    parser.add_argument('--workers', type=int, default=min(8, os.cpu_count() or 1))
    args = parser.parse_args()
    if not args.model or not os.path.exists(args.model):
        raise SystemExit('Pass --model /path/to/face_detection_yunet_2023mar.onnx (see docstring).')
    MODEL = os.path.abspath(args.model)

    dolls = json.load(open(DOLLS, encoding='utf-8'))
    urls = sorted({s['url'] for d in dolls.values() for s in d['sprites']})
    # Keep the variant label alongside each row for the cluster consistency count.
    from functools import partial

    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        raw = {}
        for url, rows in pool.map(partial(detect_one, model=MODEL), urls):
            raw[url] = rows

    anchors = {}
    stats = {'yunet': 0, 'manual': 0}
    for url in urls:
        if url in MANUAL_ANCHORS:
            anchors[url] = {**MANUAL_ANCHORS[url], 'source': 'manual'}
            stats['manual'] += 1
            continue
        groups = cluster(raw[url])
        if not groups:
            raise SystemExit(f'No face detected for {url}; add a manual anchor.')
        if url in NEAREST_EYES:
            tx, ty = NEAREST_EYES[url]
            chosen = min(groups, key=lambda g: (g['x'] - tx) ** 2 + (g['y'] - ty) ** 2)
            if abs(chosen['x'] - tx) > 0.03 or abs(chosen['y'] - ty) > 0.03:
                raise SystemExit(f'Expected face cluster missing for {url}: {chosen}')
        else:
            chosen = groups[0]
        anchors[url] = {'x': chosen['x'], 'y': chosen['y'], 'source': 'yunet'}
        stats['yunet'] += 1

    with open(ANCHORS, 'w', encoding='utf-8') as fh:
        json.dump(anchors, fh, indent=2, ensure_ascii=False)
        fh.write('\n')
    print(f'wrote {len(anchors)} face anchors ({stats["yunet"]} YuNet, {stats["manual"]} manual) to {os.path.relpath(ANCHORS, ROOT)}')


if __name__ == '__main__':
    main()
