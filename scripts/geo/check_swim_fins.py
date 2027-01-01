"""Read back narrow strips on the upper curtain wall of the swimming hall.

Use full-size photographs or renders with the two existing calibrations.
The mask spans the whole region, including vanes, frames and glass. It
does not identify individual pixels in the photograph as glazing.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from fit_aquatic import ROOT, project, references
from measure_sports import pool_samples


def regions(ref):
    def project_region(pts):
        mask = Image.new('1', tuple(ref['viewport']))
        uv = project(np.array(ref['camera']), ref, pts)
        ImageDraw.Draw(mask).polygon(list(map(tuple, uv)), fill=1)
        return np.asarray(mask, bool)

    def front(a, b, c, d):
        return project_region([(a, c, 26.41), (a, d, 26.41), (b, d, 26.41), (b, c, 26.41)])

    def side(a, b, c, d):
        return project_region([(-34.2, c, a), (-34.2, d, a), (-34.2, d, b), (-34.2, c, b)])

    # Re-use the large regions, then check short runs with and without
    # the notches. Heights above the apron in the photo calibration.
    return {
        **{k: v for k, v in pool_samples(ref).items() if k in ['near', 'mid', 'far', 'west']},
        'corner': front(-33.94, -31.14, 8.1, 15.16),
        'cornerTop': front(-33.94, -30.73, 13.74, 15.12),
        'cornerHood': front(-33.84, -24.19, 15.51, 15.92),
        'slot1': front(-30.51, -20.66, 9.37, 10.44),
        'slot2': front(-30.51, -23.53, 12.72, 13.57),
        'highWall': front(-30.51, -22.61, 13.88, 15.24),
        'mainWall': front(-29.27, -23.3, 10.72, 12.77),
        'mainSlot': front(-19.91, -11.84, 9.12, 10.46),
        'endWall': front(-19.91, -11.84, 10.87, 12.71),
        'cheek': side(19.51, 25.94, 8.54, 12.18),
        'westPlain': side(-11.32, 14.01, 12.06, 14.47),
    }


def report(ref, path):
    if ref:
        dims = tuple(ref['viewport'])
        masks = regions(ref)
    else:
        # swimWalkStreet, a web view. This checks head-on reflections
        # independently of the two calibrated corner photographs.
        dims = (1068, 712)
        masks = {}
        for name, a, b in [('central', 369, 706), ('upper', 43, 1025)]:
            mask = np.zeros(dims[::-1], bool)
            mask[84:221, a:b] = True
            masks[name] = mask
    with Image.open(path) as raw:
        if abs(raw.width / raw.height - dims[0] / dims[1]) > .004:
            raise ValueError(f'{path} must be the full photograph or calibrated view')
        im = np.asarray(raw.convert('RGB').resize(dims, Image.Resampling.LANCZOS), float)
    print(path.name, 'samples / Y10, Y50, Y90 / percent above 192 / median RGB')
    for name, mask in masks.items():
        rgb = im[mask]
        y = rgb @ [.2126, .7152, .0722]
        print(name, len(y), np.percentile(y, [10, 50, 90]).round(1),
              round(100 * (y > 192).mean(), 2), np.median(rgb, axis=0).round(1))
    if ref is references['summer']:
        # Small patches just inside the six candidate sash corners.
        # Use a blue/neutral threshold to exclude warm oxide highlights.
        data = json.loads((ROOT / 'data/aquatic-windows.json').read_text())
        tips = np.asarray(data['distant']) * dims / data['size']
        yy, xx = np.indices(im.shape[:2])
        high = (im @ [.2126, .7152, .0722] > 190) & (im[:, :, 2] - im[:, :, 0] > -12)
        print('distant glints', [int(np.count_nonzero(
            high & (abs(xx - x + 3) < 6) & (abs(yy - y + 3) < 6))) for x, y in tips])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('view', choices=('summer', 'opening', 'walk'))
    parser.add_argument('images', type=Path, nargs='+')
    args = parser.parse_args()
    for path in args.images:
        report(references.get(args.view), path)
