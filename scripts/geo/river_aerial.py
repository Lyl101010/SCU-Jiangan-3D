"""Measure visible water in an existing 3D campus overview photo.

Use the original browser PNG (not the WebP copy) and the corresponding
camera metadata from guide-photos.mjs. The RGB test is for sunny weather.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as sh

from extract import ROOT


def check(png, level=0.):
    meta = json.loads(png.with_suffix('.json').read_bytes())
    assert meta['weather'] == 'sunny' and meta['name'] == 'overview'
    assert meta['camera'] == [505, 1640, 1540]
    assert hashlib.sha256(png.read_bytes()).hexdigest() == meta['png']
    w, h = meta['width'], meta['height']
    image = np.asarray(Image.open(png).convert('RGB'))
    assert image.shape == (h, w, 3)
    x, y, z = meta['camera']
    aim = np.array([-18, 0, 0], dtype=float)
    forward = aim - meta['camera']
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, [0, 1, 0])
    right /= np.linalg.norm(right)
    up = np.cross(right, forward)
    focal = h / (2 * math.tan(math.radians(45) / 2))
    a = (np.arange(w) + .5 - w/2) / focal
    b = (h/2 - np.arange(h) - .5)[:, None] / focal
    dx, dy, dz = [f + a*u + b*v for f, u, v in zip(forward, right, up)]
    # The optional --level=.018 reproduces the pre-inset overlay.
    t = (level-y)/dy
    px, pz = x+dx*t, z+dz*t
    data = json.loads((ROOT/'public/data/context.json').read_bytes())
    roads = sh.union_all([sh.LineString(p).buffer(.5*width+4, quad_segs=2)
                          for width, p in data['roads']])
    coverage = []
    for i in (0, 6):
        # Pull the sample away from tree silhouettes and anti-aliased edges.
        ring = data['water'][i]
        water = sh.Polygon(ring[0], ring[1:]).buffer(-6).difference(roads)
        sh.prepare(water)
        valid = sh.contains_xy(water, px, pz)
        valid[int(h*.932):, :round(w*.36)] = False  # Attribution
        r, g, blue = image[valid].astype(int).T
        assert r.size > 800
        appears_blue = (blue > r+19) & (blue >= g-5)
        coverage.append(appears_blue.mean())
        print(png.stem, i, appears_blue.sum(), '/', r.size, f'{100*coverage[-1]:.2f}%')
    return coverage


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', type=Path, nargs='+')
    parser.add_argument('--require', type=float, default=0, help='Minimum visible fraction, 0..1')
    parser.add_argument('--level', type=float, default=0., help='Water elevation in metres')
    args = parser.parse_args()
    values = [min(check(p, args.level)) for p in args.images]
    assert min(values) >= args.require
