"""Daylight at Knowledge Square, independent of the visitor interface.

Reuse the strip measurements from check_plaza_inlays.py and the eight
fixed foreground patches from measure_pavers.py. The SCU 1702, 34851 and
aerial originals are optional local inputs and are never copied. Render
checks use a broad range because the photographs have different exposure,
shadow coverage, sun angles and colour balance.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from check_plaza_inlays import measure, Y
from measure_pavers import SAMPLES


def teaching(path):
    """Medians of eight 60 x 15 pixel windows. Spread is p90 minus p10."""
    with Image.open(path) as frame:
        if frame.size != (1024, 682):
            raise ValueError(f'{path} must use the wide 34851 viewpoint')
        rgb = np.asarray(frame.convert('RGB'), float)
    values = []
    for x, y in SAMPLES:
        patch = rgb[y-7:y+8, x-30:x+30]
        light = patch @ Y
        p10, p90 = np.percentile(light, [10, 90])
        values.append([np.median(light), p90-p10, *np.median(patch, axis=(0, 1))])
    return np.median(values, axis=0)


def paving(path, view):
    _, rows = measure(path, view)
    return np.median(rows, axis=0)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--sources', nargs=3, type=Path, metavar=('FRONT', 'TEACHING', 'AERIAL'))
    p.add_argument('--front', nargs='+', type=Path, help='1024 x 682 library')
    p.add_argument('--qiming', nargs='+', type=Path, help='1024 x 682 Qiming A')
    p.add_argument('--home', nargs='+', type=Path, help='1280 x 800 home')
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    if not any((args.front, args.qiming, args.home)) and (args.check or not args.sources):
        p.error('Pass one or more views to check')
    if args.sources:
        a, b, c = args.sources
        for path, row, measured in (
                (a, paving(a, 'source')[:3], [73.5, 110.6, .521]),
                (b, teaching(b), [75.86, 22.69, 89.5, 73.5, 58.]),
                (c, paving(c, 'source')[:3], [100.7, 152.4, .564])):
            print('reference', path.name, np.round(row, 3))
            np.testing.assert_allclose(row, measured, atol=.051, rtol=0)
    for view, paths in (('front', args.front), ('home', args.home)):
        for path in paths or ():
            base, pale, ratio, *rgb = paving(path, view)
            print(path.name, 'brick %.1f, strip %.1f, contrast %.1f%%' %
                  (base, pale, 100*ratio), 'RGB', np.round(rgb, 1))
            if args.check and not (70 < base < 112 and 109 < pale < 170 and .4 < ratio < .6):
                raise ValueError(f'{path} check daylight pavers and stone strips')
    for path in args.qiming or ():
        base, spread, r, g, b = teaching(path)
        print(path.name, 'brick %.1f, spread %.1f' % (base, spread),
              'RGB', np.round([r, g, b], 1))
        if args.check and not (65 < base < 113 and r > g > b and 8 < spread < 45):
            raise ValueError(f'{path} check brick colour and seams')


if __name__ == '__main__':
    main()
