"""Summarise visible water in SCU 1700 (bridgePhoto) and 35780 (lakeSummer).

Use only locally supplied images. No photography or pixel array is exported.
Contrast is a screen-space cue, not a physical measure of reflectance or wind.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

# Patches common to both images. Avoid railings, trees, lamps, the ramp
# and the browser's mini-map. Coordinates include the UI in the render.
patches = {
    'south-far': (9, 355, 92, 397),
    'south-mid': (9, 401, 102, 454),
    'south-close': (9, 457, 169, 518),
    'south-near': (219, 593, 260, 654),
    'north-far': (510, 341, 709, 381),
    'north-mid': (589, 389, 709, 439),
    'north-close': (675, 449, 794, 487),
    'north-near': (803, 496, 893, 540),
}

# SCU 35780 looks across the lake. Keep clear of the bank, mini-map,
# view controls, help button and the bottom navigation strip.
summer = {
    'grove': (226, 505, 385, 546),
    'opening': (405, 505, 538, 546),
    'qiming': (569, 506, 822, 546),
    'hall': (837, 507, 912, 546),
    'centre': (228, 551, 897, 577),
    'left': (227, 584, 288, 636),
    'right': (708, 588, 918, 635),
    'front': (278, 654, 909, 666),
}
views = {
    'bridgePhoto': ((1024, 682), patches),
    'lakeSummer': ((1000, 667), summer),
}


def levels(crop):
    luma = crop @ np.array([.2126, .7152, .0722])
    y, x = np.mgrid[:crop.shape[0], :crop.shape[1]]
    axes = np.stack([x, y, np.ones_like(y)], axis=-1)
    # Remove an affine trend before comparing broad patches of colour.
    fit = np.linalg.lstsq(axes.reshape(-1, 3), luma.ravel(), rcond=None)[0]
    residual = luma - axes @ fit
    broad = gaussian_filter(residual, 3.5).std()
    fine = (residual - gaussian_filter(residual, 1.1)).std()
    dy = np.diff(residual, axis=0).std()
    dx = np.diff(residual, axis=1).std()
    return [*crop.mean(axis=(0, 1)), luma.mean(), broad, fine, dx, dy]


def evaluate(path, view='bridgePhoto'):
    (w, h), regions = views[view]
    with Image.open(path) as image:
        if image.size != (w, h):
            raise ValueError(f'Expected a {w} x {h} {view} frame')
        img = np.array(image.convert('RGB'), dtype=float)
    return np.array([levels(img[y0:y1, x0:x1]) for x0, y0, x1, y1 in regions.values()])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--view', choices=views, default='bridgePhoto')
    parser.add_argument('images', nargs='+', type=Path)
    args = parser.parse_args()
    regions = views[args.view][1]
    first = None
    for path in args.images:
        print(path.name)
        current = evaluate(path, args.view)
        print('   patch           R       G       B       Y   broad    fine      dx      dy')
        for key, values in zip([*regions, 'mean'], [*current, current.mean(axis=0)]):
            print(f'{key:12}', *[f'{x:7.2f}' for x in values])
        if first is None:
            first = current
        else:
            print('mean abs gap', *[f'{x:7.2f}' for x in np.abs(current-first).mean(axis=0)])


if __name__ == '__main__':
    main()
