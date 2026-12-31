"""Measure the dark ground by the tree wells east of the Long Bridge.

Use the 1000 x 667 sun view (golden), or provide the original SCU 35705
for comparison. No reference photo is needed to evaluate local renders.
These are display-code values in one composition, not surface reflectance.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from fit_forecourt_trees import world
from plaza_lens import PlazaLens, VIEWS


# In metres along/across the bridge, between the two closest ring centres.
# Avoid the tree silhouettes, their rims, the planters and the u boundaries.
SECTIONS = [(5.3, 9.1), (3., 5.3), (-3., .4), (-8., -4.)]
INNER = (15.85, 17.45)
SQUARE = (19.35, 22.25)
SIZE = (1000, 667)


def ground():
    lens = PlazaLens('sun', *SIZE)
    y, x = np.mgrid[460:667, 260:690]
    plane = lens.point(np.stack((x+.5, y+.5), axis=-1), .099)
    dx, dz = plane[..., 0]+121.7, plane[..., 2]-184.3
    return (x, y, (dx-.25*dz)/np.sqrt(1.0625), (dz+.25*dx)/np.sqrt(1.0625))


def stats(image, coords):
    x, y, u, v = coords
    with Image.open(image) as frame:
        if frame.size != SIZE:
            raise ValueError(f'Use {SIZE} sun, got {frame.size} in {image}')
        rgb = np.asarray(frame.convert('RGB'))[y, x]
    luma = rgb @ [.2126, .7152, .0722]
    fine = np.abs(luma-gaussian_filter(luma, 1.2))
    for low, high in SECTIONS:
        cross = (low <= v) & (v < high)
        core = cross & (INNER[0] <= u) & (u < INNER[1])
        outer = cross & (SQUARE[0] <= u) & (u < SQUARE[1])
        dark = np.median(luma[core])
        broad = np.median(luma[outer])
        yield (dark, broad, dark / max(broad, 1.), np.median(fine[core]),
               np.median(fine[outer]))


def walk_lens(slide=False):
    # Match tests/plazaRing.mjs. Translating the camera does not rotate it.
    VIEWS['treeCourse'] = (world(16.35, 1.749, 6.50), world(17.04, .099, 10.26), 62.)
    lens = PlazaLens('treeCourse', 1056, 676)
    if slide:
        lens.eye[0] += .18
    return lens


def read(path, size):
    with Image.open(path) as frame:
        if frame.size != size:
            raise ValueError(f'{path.name}: use {size}')
        return np.asarray(frame.convert('RGB'))


def bounds(path, baseline, lens, size):
    """Intersect all changed pixel rays with the solid, top and edges."""
    changed = np.any(read(path, size) != read(baseline, size), axis=2)
    y, x = np.nonzero(changed)
    if x.size == 0:
        raise AssertionError(f'{path.name}: expected visible changes')
    rays = lens.direction(np.column_stack((x+.5, y+.5)))
    local = np.array([[4., 0., 1.], [0., np.sqrt(17), 0.],
                      [-1., 0., 4.]]) / np.sqrt(17)
    eye = (lens.eye - [-121.7, 0., 184.3]) @ local
    direction = rays @ local
    # Allow 2 mm for rounded world and vertex coordinates.
    lo = ([15.378, .031, -63.112]-eye)/direction
    hi = ([18.872, .101, 31.082]-eye)/direction
    first = np.maximum(np.minimum(lo, hi).max(axis=1), 0.)
    last = np.maximum(lo, hi).min(axis=1)
    if np.any(first > last):
        raise AssertionError(f'{path.name}: {np.sum(first > last)} changes off the walk')
    print(path.name, x.size, 'changed pixels, all on the walk')


def follow(path, slide=False):
    """Read a fixed patch on the ground before and after the side step."""
    lens = walk_lens(slide)
    v, u = np.mgrid[8.65:10.19:.009, 15.73:18.52:.009]
    q = np.column_stack((u.ravel(), v.ravel()))
    basis = np.array([[4., -1.], [1., 4.]])/np.sqrt(17)
    ground = [-121.7, 184.3] + q @ basis
    p = np.insert(ground, 1, .099, axis=1)
    x, y = (lens.project(p-lens.eye)-.5).T
    w, h = 1056, 676
    if min(x.min(), y.min(), w-1-x.max(), h-1-y.max()) < 0:
        raise ValueError('Sample outside camera')
    frame = read(path, (w, h))
    light = frame @ [.2126, .7152, .0722]
    return map_coordinates(light, (y, x), order=1)


def compare(a, b, *, slide=False, check=False):
    delta = np.abs(a-b)
    corr = np.corrcoef(a, b)[0, 1]
    print('  medians %.2f / %.2f  mean abs %.2f  p95 %.2f  correlation %.4f' %
          (np.median(a), np.median(b), delta.mean(), np.percentile(delta, 95), corr))
    if check:
        if not np.isfinite(corr) or corr < (.91 if slide else .80):
            raise AssertionError('pattern shifted or disappeared')
        if delta.mean() > (4 if slide else 11):
            raise AssertionError('tone mismatch')


def study(series, baseline, check, weather, beds=False):
    coords = ground()
    for mode in ('still', 'moving'):
        label = f'Wide-golden-{mode}.png'
        path = Path(series+label)
        if baseline:
            bounds(path, Path(baseline+label), PlazaLens('sun', *SIZE), SIZE)
            if beds:
                nearby = f'Beds-afternoon-{mode}.png'
                size = (1056, 676)
                bounds(Path(series+nearby), Path(baseline+nearby),
                       PlazaLens('bridgeBeds', *size), size)
        ratio, detail = np.median(list(stats(path, coords)), axis=0)[[2, 3]]
        print(mode, 'relative brightness %.3f, local detail %.2f' % (ratio, detail))
        if check and not (.53 < ratio < .85 and 3. < detail < 12.):
            raise AssertionError('ground too dark, light, blurred or busy')
    for sky in weather:
        samples = []
        for mode in ('still', 'moving'):
            label = f'Eye-{sky}-{mode}'
            path = Path(series+label+'.png')
            if baseline and sky in ('sunny', 'golden'):
                bounds(path, Path(baseline+label+'.png'), walk_lens(), (1056, 676))
            samples.append(follow(path))
            if sky == 'sunny':
                print(mode, 'after 0.18 m')
                shifted = follow(Path(series+label+'-slide.png'), True)
                compare(samples[-1], shifted, slide=True, check=check)
        print(sky, 'still / moving')
        compare(*samples, check=check)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='*', type=Path)
    parser.add_argument('--series', help='image prefix, e.g. artifacts/row')
    parser.add_argument('--baseline', help='previous release with the same cameras')
    parser.add_argument('--weather', default='sunny,golden')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--beds', action='store_true',
                        help='check the afternoon bridgeBeds view against the baseline')
    args = parser.parse_args()
    if not args.series and (not args.images or args.baseline or args.check):
        parser.error('Supply photographic inputs, or --series for render checks')
    if args.beds and not (args.series and args.baseline):
        parser.error('--beds requires both --series and --baseline')
    if args.series:
        study(args.series, args.baseline, args.check, args.weather.split(','), args.beds)
    coords = ground()
    for file in args.images:
        values = list(stats(file, coords))
        print(file.name, 'ring row / plaza / ratio / fine row / fine plaza')
        for section, line in zip(SECTIONS, values):
            print(section, np.round(line, 3))
        print('median', np.round(np.median(values, axis=0), 3))


if __name__ == '__main__':
    main()
