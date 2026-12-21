#!/usr/bin/env python3
"""Detect the visible face of every Skin Stories artwork and write face anchors.

For each transparent skin sprite referenced by ``src/data/skin-covers.json``
this records the midpoint between the eyes (fractions of the sprite's square
canvas), the visible opaque bounds of the artwork, and how the anchor was
obtained. StoryCard uses the anchor to put every face on the same vertical
line and the bounds to scale each full-body artwork to a common height.

Requires OpenCV with ``cv2.FaceDetectorYN`` (opencv-contrib-python), numpy and
Pillow. The YuNet model is not vendored; download it from the OpenCV model zoo
and pass its path:

    python test/detect-skin-faces.py --model .scratch/face_detection_yunet_2023mar.onnx

Model: https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx

Most anchors come from YuNet detections averaged over seven renderings of the
sprite (four flat backgrounds over which the transparent PNG is composited,
one horizontal flip, two contrast boosts). Full-body anime art also trips the
detector on teddy bears, skull ornaments, sleeves, rifles, visors and legs, so
the handful of cases below were reviewed against 0.01-grid crops. Manual
anchors are the visible eye midpoint (the midpoint of the two irises, or of the
open eye and the winking lash when one eye is closed); for item 121 the anchor
was re-detected by YuNet on an enlarged head crop and checked on the grid.
"""
from __future__ import annotations

import argparse
import json
import os
from concurrent.futures import ProcessPoolExecutor
from functools import partial

import cv2
import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKINS = os.path.join(ROOT, 'src/data/skin-covers.json')
OUTPUT = os.path.join(ROOT, 'src/data/skin-face-anchors.json')
PUBLIC = os.path.join(ROOT, 'public')

# Sprites whose top-scoring cluster is not the face (teddy bear, skull hat
# ornament, rifle, etc.). Select the YuNet cluster whose eye midpoint is
# nearest this visually confirmed point instead.
NEAREST_EYES = {
    # Top clusters hit the rose on her hand/hip instead of her face.
    '/images/aps/pic_APS_4306.png': (0.5020, 0.1854),
    # Top clusters hit the blue creature/ring at left; the girl's face is the
    # second-high-score cluster at upper right of the fruit arrangement.
    '/images/spp1/pic_SPP1_4207.png': (0.4948, 0.1444),
    # Top clusters hit the pumpkin bucket; her face is the second cluster.
    '/images/mk23/pic_Mk23_8.png': (0.4467, 0.1754),
    # Top cluster hits the statue/veil face; the bride's own face is here.
    '/images/m1014/pic_M1014_4305.png': (0.4270, 0.1429),
    # Top clusters hit boots/lantern; her face is the cluster at the eyes.
    '/images/mdr/pic_MDR_2603.png': (0.6654, 0.2604),
    # Top clusters hit the lantern cart; her face is the cluster at the eyes.
    '/images/mg36/pic_MG36_4205.png': (0.5448, 0.1111),
}

# Hand-read anchors for masked/occluded faces or sprites where every YuNet
# cluster landed on props. Coordinates are the review-verified eye midpoint.
MANUAL = {
    # YuNet found the teddy bear's face; blue iris centroid (0.5330,0.2072)
    # plus winking eye (0.4803,0.2340) read from the grid.
    '/images/m1873/pic_M1873_301.png': (0.5067, 0.2206, 0.085, 'manual'),
    # YuNet hit the sleeve; blue iris centroids (0.5184,0.2015)/(0.5791,0.1808).
    '/images/m1873/pic_M1873_2105.png': (0.5488, 0.1912, 0.095, 'manual'),
    # Top cluster hit the skull ornament on the Santa hat; golden irises read
    # from a 0.01 grid.
    '/images/m14/pic_M14_303.png': (0.5165, 0.1726, 0.105, 'manual'),
    # Full helmet mask with no visible human face; anchor is the centre of the
    # golden mask/face opening (YuNet hit the visor glare).
    '/images/famashalloween/pic_FAMAS_2604.png': (0.5290, 0.1400, 0.090, 'manual'),
    # YuNet hit the rifle; blue iris centroids (0.4754,0.1423)/(0.5185,0.1572).
    '/images/z62/pic_Z62_3507.png': (0.4970, 0.1498, 0.095, 'manual'),
    # YuNet hit the glowing cookie and bow; teal iris centroids
    # (0.4689,0.2919)/(0.5199,0.3190) sit lower on the tilted face.
    '/images/g36/pic_G36_2806.png': (0.4944, 0.3055, 0.110, 'manual'),
    # Close-up cat girl; full-sprite YuNet boxes land on the held box prop.
    '/images/idw/pic_IDW_2108.png': (0.5355, 0.1213, 0.130, 'manual'),
    # Full scan hit the fur hood; teal iris centroids
    # (0.5199,0.1138)/(0.5554,0.1223).
    '/images/mg5/pic_MG5_309.png': (0.5377, 0.1181, 0.120, 'manual'),
    # Full scan hit the hat ornament; purple iris centroids
    # (0.4785,0.2112)/(0.5310,0.1997), winking profile.
    '/images/sr3mp/pic_SR3MP_807.png': (0.5048, 0.2055, 0.120, 'manual'),
    # Full scan split the pink glasses/makeup into eye-sized boxes;
    # eye midpoint read from a 0.01 grid.
    '/images/ameli/pic_Ameli_2409.png': (0.5285, 0.2135, 0.125, 'manual'),
    # Full scan hit the fur collar; teal iris centroids
    # (0.5280,0.1218)/(0.5704,0.1221) on the enlarged head crop.
    '/images/sat8/pic_SAT8_1802.png': (0.5492, 0.1220, 0.090, 'manual'),
    # Profile with one eye visible under a cloth/hair cover; anchor is the
    # visible face centre from the grid (eye at 0.481,0.189, nose/mouth axis
    # around 0.49).
    '/images/cetme556/pic_CETME556_3809.png': (0.4860, 0.1970, 0.090, 'manual'),
    # Two brides in the artwork; top score was the foreground bride but its
    # eye midpoint was pulled right, so use the enlarged-head YuNet pass.
    '/images/gepardm1/pic_GepardM1_3107.png': (0.5338, 0.1180, 0.085, 'yunet-crop'),
}


def variants(url: str):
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
            enh = ImageEnhance.Contrast(cp).enhance(1.6)
            out.append((cv2.cvtColor(np.array(enh), cv2.COLOR_RGB2BGR), False))
    return out


def detect_one(url: str, model: str):
    det = cv2.FaceDetectorYN.create(model, '', (320, 320), 0.10, 0.3, 500)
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
            rows.append({
                'bx': round((1 - (x + fw / 2) / w) if flip else (x + fw / 2) / w, 4),
                'by': round((y + fh / 2) / h, 4),
                'w': round(fw / w, 4), 'h': round(fh / h, 4), 'score': round(float(f[-1]), 4),
                'ex': round(float(lm[0][0] + lm[1][0]) / 2 / w, 4),
                'ey': round(float(lm[0][1] + lm[1][1]) / 2 / h, 4),
                'label': f'v{vi}',
            })
    return url, rows


def cluster(rows):
    """Group detections of the same face across backgrounds/flips/contrast."""
    rows = sorted([r for r in rows if r['w'] >= 0.012], key=lambda r: -r['score'])
    groups = []
    for p in rows:
        for g in groups:
            ref = g[0]
            if (abs(p['bx'] - ref['bx']) < 0.025 and abs(p['by'] - ref['by']) < 0.025
                    and 0.45 < (p['w'] / ref['w']) < 2.2):
                g.append(p)
                break
        else:
            groups.append([p])
    out = []
    for g in groups:
        n = len(g)
        out.append({
            'bx': sum(p['bx'] for p in g) / n, 'by': sum(p['by'] for p in g) / n,
            'w': sum(p['w'] for p in g) / n, 'h': sum(p['h'] for p in g) / n,
            'x': round(sum(p['ex'] for p in g) / n, 4), 'y': round(sum(p['ey'] for p in g) / n, 4),
            'score': sum(p['score'] for p in g), 'n': n,
            'labels': len({p['label'] for p in g}),
        })
    out.sort(key=lambda g: -g['score'])
    return out


def figure_bounds(url: str):
    """Visible opaque bounds [x0,y0,x1,y1] as fractions of the square canvas."""
    alpha = np.array(Image.open(os.path.join(PUBLIC, url.lstrip('/'))).convert('RGBA'))[..., 3]
    h, w = alpha.shape
    ys, xs = np.where(alpha > 16)
    return [round(float(xs.min()) / w, 4), round(float(ys.min()) / h, 4),
            round(float(xs.max() + 1) / w, 4), round(float(ys.max() + 1) / h, 4)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default=os.environ.get('YUNET_MODEL', ''))
    parser.add_argument('--workers', type=int, default=min(8, os.cpu_count() or 1))
    args = parser.parse_args()
    if not args.model or not os.path.exists(args.model):
        raise SystemExit('Pass --model /path/to/face_detection_yunet_2023mar.onnx (see docstring).')
    model = os.path.abspath(args.model)

    skins = json.load(open(SKINS, encoding='utf-8'))
    urls = [v['url'] for v in skins.values()]
    raw = {}
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for url, rows in pool.map(partial(detect_one, model=model), urls):
            raw[url] = rows

    out = {}
    stats = {'yunet': 0, 'manual': 0, 'yunet-crop': 0}
    for url in urls:
        figure = figure_bounds(url)
        if url in MANUAL:
            x, y, face_w, source = MANUAL[url]
        else:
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
            x, y, face_w, source = chosen['x'], chosen['y'], chosen['w'], 'yunet'
        stats[source] += 1
        out[url] = {
            'x': x, 'y': y, 'faceW': round(face_w, 4), 'source': source, 'figure': figure,
        }

    with open(OUTPUT, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, indent=2, ensure_ascii=False)
        fh.write('\n')
    print(f'wrote {len(out)} skin face anchors to {os.path.relpath(OUTPUT, ROOT)}')
    print('sources:', stats)


if __name__ == '__main__':
    main()
