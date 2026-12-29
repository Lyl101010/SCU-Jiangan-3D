"""Recheck the two tall stands in the summer lakeside view.

Use the complete 1000 × 667 picture at lakeSummer@afternoon. A dark
yellow-green pixel is a proxy for leaf coverage and may include nearby
shrubs. Compare the body of each stand relative to its own first sustained foliage.
No foliage cutout or photograph is stored.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# Fixed regions between the two openings, from ground estimates made
# before looking at the leaf density. Exclude the painted feet.
REGIONS = {
    'east': ((54, 128, 470), (45, 127, 463)),
    'west': ((165, 248, 470), (155, 238, 463)),
}


def estimate(path, photo=False, spread=0):
    with Image.open(path) as im:
        if im.size != (1000, 667):
            raise ValueError('Expected 1000 × 667 full view')
        pixel = np.asarray(im.convert('RGB'), dtype=float)
    r, g, b = pixel.transpose(2, 0, 1)
    light = .2126*r+.7152*g+.0722*b
    leaves = (g > b+15+spread) & (g > r-1+.4*spread) & (light < 165-spread)
    result = {}
    for name, pair in REGIONS.items():
        x, end, base = pair[0 if photo else 1]
        stand = leaves[340:base, x:end]
        # Five rows reject single flecks of yellow stone on the library.
        coverage_rows = np.convolve(stand.mean(axis=1), np.ones(5)/5, 'same')
        rows = np.flatnonzero(coverage_rows > .13)
        if not rows.size:
            raise ValueError(f'{path}: no green crown in {name}')
        top = 340+rows[0]
        edges = np.rint(top + (base-top)*np.array([.06, .26, .56, .79, 1])).astype(int)
        coverage = [100*leaves[a:b, x:end].mean() for a, b in zip(edges, edges[1:])]
        result[name] = top, coverage
    return result


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('photo', type=Path)
    parser.add_argument('model', type=Path, nargs='+')
    parser.add_argument('--sensitivity', action='store_true')
    opt = parser.parse_args()
    for spread in ([-5, 0, 5] if opt.sensitivity else [0]):
        print('Threshold change', spread, 'first sustained row | top, upper, lower and skirt coverage (%)')
        for path in [opt.photo, *opt.model]:
            a = estimate(path, path == opt.photo, spread)
            for name, (top, amounts) in a.items():
                print(path.name, name, top, np.round(amounts, 1))
