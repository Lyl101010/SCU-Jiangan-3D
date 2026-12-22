"""Read back nighttime road lighting from 390 x 844 overview screenshots.

Run on tests/views.mjs or tests/weather.mjs PNG files in the same pose.
Values are luma of displayed RGB bytes, not photometric measurements.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as sh

from overview import ROOT, FRAMES, fit, samples

W, H = 390, 844


def pixel_centres():
    # This phone lies between the second and third fitted poses.
    a, b = [np.array(fit(samples(), *row)) for row in FRAMES[1:3]]
    assert a[0] <= W / H <= b[0]
    _, x, y, z, cx, cz, fov = a + (b-a) * (W/H-a[0]) / (b[0]-a[0])
    forward = np.array([cx-x, -y, cz-z])
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, [0, 1, 0])
    right /= np.linalg.norm(right)
    up = np.cross(right, forward)
    focal = H / (2 * math.tan(math.radians(fov)/2))
    i, j = np.meshgrid(np.arange(W)+.5, np.arange(H)+.5)
    a = (i-W/2)/focal
    b = (H/2-j)/focal
    dx, dy, dz = [f + a*u + b*v for f, u, v in zip(forward, right, up)]
    px, pz = x-y*dx/dy, z-y*dz/dy
    # Exclude the top bar, bottom controls, map and compass area.
    return px, pz, (j>85) & (j<646) & ((i<322) | (j<516))


def masks():
    site = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    city = json.loads((ROOT / 'public/data/context.json').read_bytes())
    campus = next(p['plan'] for p in site['areas'] if p['layer'] == 'campus')
    x, z, visible = pixel_centres()

    def inside(g):
        sh.prepare(g)
        return sh.contains_xy(g, x, z) & visible

    boundary = sh.Polygon(campus[0], campus[1:])
    outer = ~inside(boundary.buffer(42))
    strips = [sh.LineString(p).buffer(w/2, quad_segs=2) for w, p in city['roads']]
    major = sh.union_all([g for g, (w, _) in zip(strips, city['roads']) if w >= 10])
    minor = sh.union_all([g for g, (w, _) in zip(strips, city['roads']) if 5 <= w < 10])
    river = sh.union_all([sh.Polygon(p[0], p[1:]) for p in city['water']])
    return {
        'major': inside(major.buffer(-1)) & outer,
        'minor': inside(minor.buffer(-.4).difference(major.buffer(18))) & outer,
        'water': inside(river.buffer(-10).difference(sh.union_all(strips).buffer(20))) & outer,
        'campus': inside(boundary.buffer(-24)),
    }


def check(files, compare):
    subsets = masks()
    values = []
    for file in files:
        image = np.asarray(Image.open(file).convert('RGB'), dtype=float)
        assert image.shape == (H, W, 3)
        y = image @ [.2126, .7152, .0722]
        row = {}
        print(file)
        for name, mask in subsets.items():
            ticks = y[mask]
            assert ticks.size > 180
            row[name] = ticks
            print(name, ticks.size, 'p10, p50, p90', np.percentile(ticks, [10, 50, 90]).round(2))
        values.append(row)
    if compare:
        before, after = values
        hist = {k: np.abs(after[k]-before[k]) for k in after}
        print('mean absolute changes', {k: round(float(v.mean()), 2) for k, v in hist.items()})
        assert np.median(after['major']) > np.median(after['minor']) > np.median(after['water'])
        assert np.median(after['major']) > np.median(before['major']) + 10
        assert hist['campus'].mean() < .5 and hist['water'].mean() < 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('png', nargs='+', type=Path)
    parser.add_argument('--compare', action='store_true')
    args = parser.parse_args()
    check(args.png, args.compare)
