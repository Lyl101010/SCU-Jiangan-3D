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
    return deck_windows(lens, yy, xx, height)


def deck_windows(lens, yy, xx, height=.18):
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


def fields(groups, lens=None):
    """Compare visible insets with surrounding granite bands on each deck."""
    if lens is None:
        lens = PlazaLens('sun', 1000, 667)
    pitch = 379./118.
    for name, y, x in groups:
        def edge(level):
            q = lens.point(np.stack([x+.5, y+.5], -1), level)
            dx, dz = q[..., 0]+121.7, q[..., 2]-184.3
            u, v = (4*dx-dz)/np.sqrt(17.), (dx+4*dz)/np.sqrt(17.)
            a = abs((u+379.) % pitch - .5*pitch)
            b = abs((abs(v)-8.5+.5*pitch) % pitch - .5*pitch)
            return np.maximum(a, b)
        # Skip pixels where the classification depends on slab height.
        stone, inset = edge(.18), edge(.193)
        centre = np.maximum(stone, inset) < 1.06
        band = np.minimum(stone, inset) > 1.38
        yield name, y, x, centre, band


def joints(image, groups):
    with Image.open(image) as im:
        frame = np.asarray(im.convert('RGB'))
    out = []
    for name, y, x, centre, band in fields(groups):
        luma = frame[y, x] @ [.213, .715, .072]
        out.append(np.median(luma[centre])-np.median(luma[band]))
    return np.array(out)


def check_glints(image, result, ref):
    # Tolerate occlusion and exposure differences between the complete
    # campus and the unobstructed two-deck fixture. A low global error
    # can still hide a missing reflection on one of the two decks.
    error = np.mean(abs(result-ref), axis=0)
    if not np.all(error <= [22., 30., 3.2]):
        raise ValueError(f'{image}: large deck errors {error}')
    south, north = np.split(result[:, 2], 2)
    for side, bands, peak in [('south', south, 1), ('north', north, 3)]:
        target = ref[peak+(6 if side == 'north' else 0), 2]
        if np.argmax(bands) != peak or abs(bands[peak]-target) > 10:
            raise ValueError(f'{image}: unexpected {side} highlight {bands}')


def check_pair(images, results, groups):
    delta = np.mean(abs(results[0]-results[1]), axis=0)
    print('still / moving change', np.round(delta, 2))
    if not np.all(delta <= [6., 9., 2.]):
        raise ValueError('Large shift on entering or leaving motion')
    # Only use synthetic tile locations on the registered 3D fixture.
    # Camera alignment with the reference is not sub-tile accurate.
    for image in images:
        contrast = joints(image, groups)
        print(image.name, 'inset minus bands', np.round(contrast, 1))
        if not np.mean(abs(contrast)) >= 10:
            raise ValueError(f'{image}: indistinct tile pattern')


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
    parser.add_argument('--check', action='store_true',
                        help='Check overall exposure and both highlights')
    parser.add_argument('--fixture-pair', action='store_true',
                        help='Also check the still and moving plazaRing fixture pair')
    options = parser.parse_args()
    if options.fixture_pair and len(options.frame) != 2:
        parser.error('--fixture-pair requires exactly two bridge fixture frames')
    groups = masks(options.height)
    ref = REFERENCE
    if options.reference:
        ref = measure(options.reference, groups, not options.summary)
        if options.height == .18:
            np.testing.assert_allclose(ref, REFERENCE, atol=.061)
    elif options.height != .18:
        print('Comparing raised samples to the published granite datum')
    results = [measure(image, groups, not options.summary) for image in options.frame]
    for image, result in zip(options.frame, results):
        errors(image, result, ref)
        if options.check or options.fixture_pair:
            check_glints(image, result, ref)
    if options.fixture_pair:
        check_pair(options.frame, results, groups)
