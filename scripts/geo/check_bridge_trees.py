"""Compare visible greenery along the two shores in SCU 1700.

Read the 1024 by 682 production frame without UI. Optional standalone
trees from grove-view.mjs --bridge-frame have transparent backgrounds.
The renderer does not receive any photo or image-space mask.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# Half-open rectangles on the fitted bridgePhoto lens, starting at
# upper left. The last four windows are controls outside the main belt.
regions = {
    'bank': (479, 257, 599, 289),
    'west': (602, 249, 766, 286),
    'bend': (771, 248, 913, 277),
    'north': (922, 246, 993, 273),
    'south': (3, 259, 85, 292),
    'island': (321, 275, 456, 333),
    'near': (107, 310, 143, 360),
    'grass': (785, 363, 875, 399),
    'span': (312, 222, 992, 310),
}
# Manually registered windows, measured RGB and luma percentiles,
# horizontal adjacent-pixel difference and green coverage in SCU 1700.
reference = np.array([
    [68, 98, 65, 37, 89, 148, 21.7, 76],
    [65, 95, 58, 41, 87, 145, 19.7, 75],
    [61, 89, 57, 39, 81, 136, 18.1, 78],
    [81, 113, 81, 60, 104, 134, 13.1, 94],
    [70, 98, 67, 46, 90, 126, 14.8, 63],
    [75, 112, 56, 43, 101, 147, 18.4, 89],
    [89, 122, 63, 62, 110, 149, 16.7, 92],
    [149, 167, 62, 134, 156, 170, 8.3, 93],
    [67, 100, 66, 44, 90, 139, 16.9, 61],
])


def measure(path, trees=False):
    with Image.open(path) as im:
        if im.size != (1024, 682):
            raise ValueError('Use bridgePhoto at 1024 × 682 without controls')
        rgba = np.asarray(im.convert('RGBA'), dtype=float)
    if not trees and rgba[:, :, 3].min() != 255:
        raise ValueError('Transparent image: use --trees')
    out = []
    for name, (x0, y0, x1, y1) in regions.items():
        patch = rgba[y0:y1, x0:x1]
        r, g, b, a = patch.transpose(2, 0, 1)
        green = (a > 128) & (g > 1.02*r) & (g > 1.08*b) & (g > 28)
        pairs = green[:, :-1] & green[:, 1:]
        if green.sum() < 10 or not pairs.any():
            if not trees or name != 'grass':
                raise ValueError(f'Too little visible foliage in {name}')
            out.append([np.nan]*8)
            continue
        rgb = patch[:, :, :3]
        y = rgb @ [.2126, .7152, .0722]
        step = np.abs(np.diff(y, axis=1))[pairs].mean()
        out.append([*np.median(rgb[green], axis=0), *np.percentile(y[green], [10, 50, 90]),
                    step, green.mean()*100])
    return np.array(out)


def main():
    args = ArgumentParser(description=__doc__)
    args.add_argument('images', type=Path, nargs='+')
    args.add_argument('--trees', action='store_true')
    args.add_argument('--reference', type=Path)
    args.add_argument('--compact', action='store_true')
    args.add_argument('--check', action='store_true',
                      help='Check a sunny summer bridgePhoto frame against the four west-shore windows')
    opt = args.parse_args()
    ref = reference
    if opt.reference:
        ref = measure(opt.reference)
        np.testing.assert_allclose(ref, reference, atol=.51, rtol=0)
    for path in opt.images:
        values = measure(path, opt.trees)
        error = np.abs(values[:4] - ref[:4])
        print(path.name, 'median luma', np.round(values[:4, 4], 1),
              'mean absolute luma error', round(error[:, 4].mean(), 2),
              'RGB error', round(error[:, :3].mean(), 2))
        if opt.check:
            # The fitted viewpoint is stable. Tolerate small differences
            # in antialiasing and tree occlusion between render paths.
            if (error[:, 4].mean() > 9 or error[:, 4].max() > 16
                    or error[:, :3].mean() > 10 or values[:4, 7].min() < 50):
                raise AssertionError(f'{path.name}: inspect west-bank colour and canopy coverage')
        if not opt.compact:
            print('window       R     G     B   p10   p50   p90  step   %')
            for name, row in zip(regions, values):
                print(f'{name:<8}', ' '.join(f'{x:5.1f}' for x in row))


if __name__ == '__main__':
    main()
