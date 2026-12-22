"""Summarise visible water in 1024 x 682 SCU 1700 / bridgePhoto views.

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


def evaluate(path):
    img = np.array(Image.open(path).convert('RGB'), dtype=float)
    if img.shape != (682, 1024, 3):
        raise ValueError('Expected a 1024 x 682 bridgePhoto frame')
    return np.array([levels(img[y0:y1, x0:x1]) for x0, y0, x1, y1 in patches.values()])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='+', type=Path)
    args = parser.parse_args()
    first = None
    for path in args.images:
        print(path.name)
        current = evaluate(path)
        print('   patch           R       G       B       Y   broad    fine      dx      dy')
        for key, values in zip([*patches, 'mean'], [*current, current.mean(axis=0)]):
            print(f'{key:12}', *[f'{x:7.2f}' for x in values])
        if first is None:
            first = current
        else:
            print('mean abs gap', *[f'{x:7.2f}' for x in np.abs(current-first).mean(axis=0)])


if __name__ == '__main__':
    main()
