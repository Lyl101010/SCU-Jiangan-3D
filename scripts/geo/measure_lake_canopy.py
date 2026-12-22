"""Check the coverage of 60 foreground trees in two fitted lake cameras.

Inputs are transparent PNGs from tests/grove-view.mjs (banks) and
tests/lake-facades.mjs. The rectangles are diagnostics only. The renderer
does not know about the crops or the camera ids. Keep ground and foliage
behind the buildings out of this test.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# Regions deliberately exclude areas where one cannot separate the roof
# from the trees. The crown checks discourage simply clearing the shore.
views = {
    'lakeSummer': ('afternoon', [
        ('library gap', 427, 437, 464, 466, False),
        ('terrace', 554, 436, 614, 473, True),
        ('auditorium', 830, 446, 862, 473, True),
        ('meadow crowns', 476, 448, 511, 473, False),
        ('island crowns', 912, 449, 983, 475, False),
    ]),
    'lakeNorthBank': ('dusk', [
        ('clay bays', 538, 391, 627, 407, True),
        ('auditorium', 660, 390, 694, 400, True),
        ('meadow crowns', 458, 386, 494, 405, False),
        ('island crowns', 720, 391, 759, 407, False),
    ])
}


def silhouette(src):
    with Image.open(src) as im:
        if im.size != (1000, 667) or im.mode != 'RGBA':
            raise ValueError(f'Expected original transparent web capture in {src}')
        return np.array(im.getchannel('A')) >= 128


def coverage(buildings, trees, fast, check):
    for view, (sky, regions) in views.items():
        walls = silhouette(f'{buildings}-{view}@{sky}-default.png')
        stand = silhouette(f"{trees}-{view}-{'fast' if fast else 'full'}-summer.png")
        print(view, trees, 'moving' if fast else 'still')
        for label, x, y, r, b, wall in regions:
            mask = walls[y:b, x:r] if wall else np.ones((b-y, r-x), bool)
            if mask.sum() < .65 * mask.size:
                raise ValueError(f'Unexpected lens or building outline in {label}')
            n = (stand[y:b, x:r] & mask).sum()
            print(f'{label:<18} {n:4d} / {mask.sum():4d}   {100*n/mask.sum():5.1f}%')
            if check:
                fraction = n / mask.sum()
                if (wall and fraction > .15) or (label == 'library gap' and fraction > .33):
                    raise AssertionError(f'{view}: {label} obscured by near shore')
                if label.endswith('crowns') and fraction < .60:
                    raise AssertionError(f'{view}: missing {label}')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('buildings', type=Path, help='path prefix for lake-facades')
    parser.add_argument('trees', type=Path, nargs='+', help='path prefix for grove-view')
    parser.add_argument('--fast', action='store_true')
    parser.add_argument('--check', action='store_true', help='guard the openings and the remaining tree groups')
    args = parser.parse_args()
    for stem in args.trees:
        coverage(args.buildings, stem, args.fast, args.check)
