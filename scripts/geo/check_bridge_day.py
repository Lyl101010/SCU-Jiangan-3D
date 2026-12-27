"""Compare the light and colour of the two decks in the SCU 1700 camera.

Use the same six bands as the sunset check. Photographs stay outside the
repository. Camera fit, exposure and pedestrians in the frame affect the
numbers. Use the inlay masks only on the model, not individual photo tiles.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from check_bridge_glints import deck_windows, fields
from plaza_lens import PlazaLens


def camera():
    lens = PlazaLens('bridgePhoto', 1024, 682)
    yy, xx = np.mgrid[190:682, 0:1024]
    return lens, deck_windows(lens, yy, xx)


def measure(path, groups, verbose=False):
    with Image.open(path) as im:
        if im.size != (1024, 682):
            raise ValueError('Use the full 1024 x 682 bridgePhoto view without controls')
        pixels = np.asarray(im.convert('RGB'), float)
    out = []
    for name, y, x in groups:
        p = pixels[y, x]
        luma = p @ [.2126, .7152, .0722]
        colour = np.median(p[:, 2] - p[:, 0])
        mid, high = np.percentile(luma, [50, 90])
        out.append([mid, high, colour])
        if verbose:
            print(name, len(y), np.round(np.r_[np.median(p, axis=0), mid, high, colour], 1))
    return np.array(out), pixels


# SCU 1700. Per band, record median luma, upper decile and median B-R.
# These are display levels, not linear reflectance or measured sun colour.
REFERENCE = np.array([
    [218.5, 229.6, 11], [217.5, 228.2, 13], [219.2, 228.1, 17],
    [218.1, 227.1, 19], [211.5, 223.0, 23], [213.5, 225.6, 22],
    [215.6, 227.4, 11], [214.3, 227.2, 12], [216.1, 227.9, 17],
    [216.5, 228.2, 15], [206.4, 221.9, 15], [204.8, 221.6, 13],
])


def joints(frame, lens, groups):
    # Two nearest bands per deck. Beyond 38 m a band may be narrower
    # than a pixel. Check the sign of the contrast and report both sides.
    near = [groups[i] for i in (0, 1, 6, 7)]
    out = []
    for name, y, x, centre, band in fields(near, lens):
        if min(np.sum(centre), np.sum(band)) < 250:
            raise ValueError(f'Check inset masks for {name}')
        luma = frame[y, x] @ [.2126, .7152, .0722]
        out.append(np.median(luma[band]) - np.median(luma[centre]))
    return np.array(out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='Local 1700, if available')
    parser.add_argument('--frame', nargs='+', type=Path, required=True)
    parser.add_argument('--verbose', action='store_true')
    parser.add_argument('--check', action='store_true',
                        help='Check exposure, colour and visible light granite bands')
    parser.add_argument('--fixture-pair', action='store_true',
                        help='Compare moving and stationary versions of the same fixture')
    args = parser.parse_args()
    if args.fixture_pair and len(args.frame) != 2:
        parser.error('--fixture-pair requires two frames')
    lens, groups = camera()
    if args.reference:
        sample, _ = measure(args.reference, groups, args.verbose)
        np.testing.assert_allclose(sample, REFERENCE, atol=.051, rtol=0)
    measured = []
    for path in args.frame:
        values, frame = measure(path, groups, args.verbose)
        error = np.mean(abs(values-REFERENCE), axis=0)
        gap = joints(frame, lens, groups)
        print(path.name, 'MAE luma p50/p90 and B-R', np.round(error, 2),
              'near granite minus inset', np.round(gap, 1))
        measured.append(values)
        if args.check or args.fixture_pair:
            # Tolerate shadows and people in the campus view, but require a
            # clear improvement over the initial 18 / 18 / 29 level errors.
            if not np.all(error < [10, 13, 16]):
                raise ValueError(f'{path}: deck too dark, too bright or too warm')
            if not np.all((gap > 6) & (gap < 22)):
                raise ValueError(f'{path}: check inset-to-band contrast on both decks')
    if args.fixture_pair:
        change = abs(measured[0]-measured[1])
        print('Maximum across 12 regions while switching', np.round(change.max(0), 2))
        if not np.all(change < [5, 10, 6]):
            raise ValueError('Moving and stationary bridge materials disagree')
