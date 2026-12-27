"""Check the rendered west skyline against the same image columns as west.json.

Works with both the isolated sky/city layers and the entire production
scene at the two original sizes. All RGB levels are sRGB display values.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from fit_west_skyline import VIEWS, sites

# Original photograph medians. Order is sky, upper wall, lower wall.
REFERENCE = {
    'day': [[213, 233, 248], [77.5, 129, 183], [73, 122, 181]],
    'golden': [[220, 225, 203], [155, 169, 159], [152.5, 166.5, 156]],
}


def measure(path, size, columns):
    with Image.open(path) as image:
        assert image.size == size, f'{path} must be {size}'
        rgb = np.asarray(image.convert('RGB'), float)
    x, y = columns.T
    # Stay away from the transition itself. Sample above and below the
    # observed roofline, without using the simulated building heights.
    return np.array([np.median(rgb[y+np.arange(a, b+1)[:, None], x], axis=(0, 1))
                     for a, b in [(-9, -5), (5, 10), (11, 16)]])


def contrast(rgb):
    return (rgb[0]-rgb[1]) @ [.2126, .7152, .0722]


def variation(path):
    """Adjacent-pixel luma change within the largest facade at native size."""
    with Image.open(path) as image:
        wall = np.asarray(image.crop((0, 198, 78, 213)).convert('RGB'), float)
    luma = wall @ [.2126, .7152, .0722]
    return [round(float(np.abs(np.diff(luma, axis=a)).mean()), 2) for a in (1, 0)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('view', choices=VIEWS)
    parser.add_argument('images', type=Path, nargs='+')
    parser.add_argument('--photos', type=Path)
    parser.add_argument('--baseline', type=Path, help='Require closer contrast and lower RGB wall error')
    args = parser.parse_args()
    _, samples, _ = sites()
    _, size, number, _ = VIEWS[args.view]
    columns = np.array([mark for _, _, entry in samples for mark in entry[args.view]])
    ref = np.array(REFERENCE[args.view])
    if args.photos:
        original = measure(args.photos / f'{number}-0.jpg', size, columns)
        np.testing.assert_array_equal(original, ref)
    print(f'Reference contrast: {contrast(ref):.1f} (sRGB on 0-255 scale)')
    if args.baseline:
        baseline = measure(args.baseline, size, columns)
    if args.photos and args.view == 'day':
        print('Reference horizontal / vertical change:', variation(args.photos / f'{number}-0.jpg'))
    for path in args.images:
        rgb = measure(path, size, columns)
        print(path.name, 'sky / wall / lower:', rgb.tolist(),
              f'contrast: {contrast(rgb):.1f}, mean wall error: {np.abs(rgb[1:]-ref[1:]).mean():.1f}')
        if args.view == 'day':
            print('Horizontal / vertical change:', variation(path))
        if args.baseline:
            assert abs(contrast(rgb)-contrast(ref)) < abs(contrast(baseline)-contrast(ref)), path
            assert np.abs(rgb[1:]-ref[1:]).mean() < np.abs(baseline[1:]-ref[1:]).mean(), path


if __name__ == '__main__':
    main()
