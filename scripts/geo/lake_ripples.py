"""Compare the structure of small ripples at the SCU 35780 lens.

This is a statistic of an image, not a measurement of geography or wind.
An edge-to-edge tilt is in image degrees, positive downwards to the right.
Use the same lens, aspect, weather and draw size for all comparisons.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from measure_lake import summer, levels


def ripple_stats(patch):
    """Directional derivatives of local luma after removing the long waves."""
    y = patch @ np.array([.2126, .7152, .0722])
    high = y - gaussian_filter(y, 1.8)
    dy, dx = np.gradient(high)
    twice = np.mean(2*dx*dy)
    diff = np.mean(dy**2 - dx**2)
    energy = np.mean(dx**2 + dy**2)
    slope = np.degrees(np.arctan2(-twice, diff))/2
    coherence = np.hypot(diff, twice)/max(1.e-8, energy)
    horizontal = np.mean(high[:, :-2]*high[:, 2:])/max(1.e-8, np.mean(high*high))
    # Include the broad contrast of shadows and the strength of ripples on
    # both axes. A single uniformly coloured patch has no meaningful angle.
    return [*levels(patch)[4:], slope, 100*coherence, 100*horizontal]


def inspect(path):
    with Image.open(path) as image:
        if image.size != (1000, 667):
            raise ValueError('Use a 1000 × 667 lakeSummer image')
        img = np.asarray(image.convert('RGB'), dtype=float)
    return np.array([ripple_stats(img[y0:y1, x0:x1]) for x0, y0, x1, y1 in summer.values()])


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path, help='local SCU 35780 photograph')
    parser.add_argument('render', type=Path, nargs='+')
    parser.add_argument('--summary', action='store_true')
    args = parser.parse_args()
    baseline = inspect(args.reference)
    print('Image   Broad Fine  dx  dy  tilt  coherence (%)  horizontal correlation (%)')
    for path in (args.reference, *args.render):
        now = inspect(path)
        gap = np.abs(now-baseline)
        # Orientations are modulo 180 degrees. Ignore the tilt for
        # weakly oriented reference patches such as deep tree shade.
        direction = baseline[:, 5] >= 30
        tilt = np.minimum(gap[:, 4], 180-gap[:, 4])
        avg = gap.mean(axis=0)
        avg[4] = tilt[direction].mean()
        print(path.name, 'MAE', np.round(avg, 2))
        if not args.summary:
            for name, row in zip(summer, now):
                print(name, np.round(row, 2))


if __name__ == '__main__':
    main()
