"""Measure both bridge decks in the 1000 x 667 SCU 35705 camera.

The reference image is optional and stays outside the project. Compare
distributions over the deck. Shadows, people, rails and registration
errors can affect a region. These are output levels, not stone reflectance.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from plaza_lens import PlazaLens

# Distances measured west from the plaza end. Avoid averaging together the
# two specular highlights and avoid giving the nearest pixels more votes.
BANDS = ((4, 16), (18, 38), (42, 70), (72, 100), (105, 137), (138, 165))
# The reference medians, upper deciles and percentages with min RGB > 241,
# measured from the university image in the same windows. South then north.
REFERENCE = np.array([
    [212.6, 238.3, .1], [229., 252.9, 19.3], [225., 247., 6.2],
    [206.9, 240.5, .2], [190.7, 233.8, 0.], [191.7, 238.8, 1.8],
    [186.4, 200.8, 0.], [199.9, 216.6, 0.], [201.5, 244.1, 1.5],
    [215.8, 254., 33.2], [128.1, 191.7, .3], [173., 242.9, 3.3]
])


def masks(height=.18):
    # src/model/axialPlan.ts. Test pixel centres in a conservative window
    # around the bridge. Keep clear of both rail lines (3.2 and 13.8 m).
    lens = PlazaLens('sun', 1000, 667)
    yy, xx = np.mgrid[250:560, 0:451]
    q = lens.point(np.stack([xx+.5, yy+.5], -1), height)
    dx, dz = q[..., 0]+121.7, q[..., 2]-184.3
    distance = (dz-4*dx)/np.sqrt(17.)
    v = (dx+4*dz)/np.sqrt(17.)
    out = []
    for side, sign in (('south', 1), ('north', -1)):
        mid = (sign*v >= 5.2) & (sign*v < 12.8)
        for a, b in BANDS:
            keep = mid & (distance >= a) & (distance < b)
            if keep.sum() < 150:
                raise ValueError('Check lens, bridge plan and sampling bounds')
            out.append((f'{side} {a:3}-{b:3}', yy[keep], xx[keep]))
    return out


def measure(image, groups, verbose=True):
    with Image.open(image) as im:
        if im.size != (1000, 667):
            raise ValueError('Use the full 1000 x 667 sun view without controls')
        frame = np.asarray(im.convert('RGB'))
    if verbose:
        print(image.name, 'pixels, median RGB, luma p10/50/90, bright %')
    result = []
    for key, y, x in groups:
        p = frame[y, x]
        rgb = np.median(p, axis=0)
        levels = np.percentile(p @ [.213, .715, .072], [10, 50, 90])
        bright = 100*np.mean(p.min(1) > 241)
        result.append([levels[1], levels[2], bright])
        if verbose:
            print(key, len(p), np.round(np.r_[rgb, levels, bright], 1))
    return np.array(result)


def errors(image, result, ref):
    delta = abs(result-ref)
    print(image.name, 'MAE median / p90 / bright percentage points',
          np.round(np.mean(delta, axis=0), 2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='Local original, if available')
    parser.add_argument('--frame', nargs='+', type=Path, required=True,
                        help='One or more 1000 x 667 output PNGs')
    parser.add_argument('--height', type=float, choices=(.18, .193), default=.18,
                        help='Granite datum or top of an inlaid square')
    parser.add_argument('--summary', action='store_true')
    options = parser.parse_args()
    groups = masks(options.height)
    ref = REFERENCE
    if options.reference:
        ref = measure(options.reference, groups, not options.summary)
        if options.height == .18:
            np.testing.assert_allclose(ref, REFERENCE, atol=.061)
    elif options.height != .18:
        print('Comparing raised samples to the published granite datum')
    for image in options.frame:
        errors(image, measure(image, groups, not options.summary), ref)
