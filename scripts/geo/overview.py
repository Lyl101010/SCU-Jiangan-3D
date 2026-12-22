"""Fit the whole campus for each family of screen shapes.

Rows are authored choices of width/height, azimuth from +Z towards +X,
elevation, orbit radius, horizontal and vertical padding, screen centre.
Camera positions, aim and vertical field of view are computed. The original
wide guide photo at 1.6 is kept as a separate, fixed reference.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / 'src/core/overview.ts'
FRAMES = [
    (.390, 94, 81, 2750, .052, .159, .489, .463),
    (.460, 94, 78, 2540, .051, .162, .490, .441),
    (.570, 94, 64, 2510, .061, .205, .480, .417),
    (.667, 94, 53, 2590, .055, .168, .480, .450),
    (.750, 93, 48, 2600, .057, .150, .475, .470),
    (.804, 76, 51, 2530, .066, .148, .482, .472),
    (.860, 57, 61, 2450, .070, .149, .480, .472),
    (.927, 39, 71, 2360, .071, .130, .486, .475),
    (1.00, 21, 72, 2390, .070, .120, .484, .484),
    (1.15, 15, 67, 2370, .070, .120, .485, .490),
    (1.33, 15, 61, 2290, .070, .120, .487, .491),
    (1.456, 16, 53, 2240, .070, .120, .490, .493),
    (1.536, 17, 48, 2260, .070, .118, .490, .509),
]


def samples():
    data = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    boundary = next(p['plan'][0] for p in data['areas'] if p['layer'] == 'campus')
    points = [[x, 0., z] for x, z in boundary]
    for building in data['buildings']:
        points.extend([x, y, z] for x, z in building['plan'][0]
                      for y in (0, building['height']))
    return np.asarray(points)


def fit(points, ratio, azimuth, elevation, distance, mx, my, cx, cy):
    a, p = np.deg2rad([azimuth, elevation])
    horizontal = np.array([math.sin(a), 0., math.cos(a)])
    direction = horizontal * math.cos(p) + [0, math.sin(p), 0]
    right = np.array([math.cos(a), 0., -math.sin(a)])
    plane = np.column_stack((right, np.cross(direction, right)))
    target = np.zeros(3)
    # Project onto the plane through the current target and move along
    # the ground until the bounding box fits inside the reserved margins.
    for _ in range(8):
        delta = points - target
        scale = distance / (distance - delta @ direction)
        projected = (delta @ plane) * scale[:, None]
        lo, hi = projected.min(0), projected.max(0)
        w, h = hi - lo
        height = max(w / (1 - 2 * mx) / ratio, h / (1 - 2 * my))
        x, y = .5 * (lo + hi)
        target += (x - (cx - .5) * ratio * height) * right
        target -= (y + (cy - .5) * height) / math.sin(p) * horizontal
    eye = np.rint(target + distance * direction).astype(int)
    target = np.rint(target).astype(int)
    fov = math.degrees(2 * math.atan(.5 * height / distance))
    return [ratio, *eye, target[0], target[2], round(fov, 2)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    points = samples()
    rows = [fit(points, *frame) for frame in FRAMES]
    table = ''.join('  [' + ','.join(map(str, row)) + '],\n' for row in rows)
    text = TARGET.read_text()
    begin = text.index('// fitted poses\n') + len('// fitted poses\n')
    end = text.index('  // Original', begin)
    if args.write:
        TARGET.write_text(text[:begin] + table + text[end:])
    else:
        assert text[begin:end] == table, 'rebuild the overview table with --write'
    print(len(points), 'perimeter and height samples,', len(rows), 'fitted poses')


if __name__ == '__main__':
    main()
