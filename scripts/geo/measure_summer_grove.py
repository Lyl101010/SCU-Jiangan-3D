"""Colour study of the five groups visible from the summer lake.

The left column of each pair is a manually selected patch in SCU 35780,
the right column is inside the corresponding modelled crown. Coordinates
differ because the camera and geometry are approximate. Inputs stay local.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

# End coordinates are exclusive. The last three areas are context checks.
regions = {
    'east': ((68, 417, 124, 466), (63, 410, 128, 456)),
    'west': ((177, 421, 242, 467), (168, 412, 235, 457)),
    'broad1': ((284, 448, 303, 462), (265, 446, 284, 460)),
    'broad2': ((339, 440, 373, 462), (324, 437, 359, 458)),
    'broad3': ((394, 450, 418, 465), (377, 449, 401, 464)),
    'glass': ((291, 397, 346, 425), (292, 397, 346, 417)),
    'lawn': ((262, 482, 389, 491), (262, 482, 389, 491)),
    'qiming': ((688, 456, 808, 477), (686, 456, 804, 477)),
}


def measure(path, photo=False):
    with Image.open(path) as source:
        if source.size != (1000, 667):
            raise ValueError('Use the full 1000 x 667 lakeSummer view')
        image = np.asarray(source.convert('RGB'), dtype=float)
    results = []
    for pair in regions.values():
        x, y, right, bottom = pair[0 if photo else 1]
        rgb = image[y:bottom, x:right]
        luma = rgb @ np.array([.2126, .7152, .0722])
        # Screen-colour diagnostic only. Do not infer tree species.
        green = np.mean(rgb[:, :, 1]-rgb[:, :, 2] > 20)
        results.append([*rgb.mean(axis=(0, 1)), luma.mean(),
                        *np.percentile(luma, (18, 82)), 100*green])
    return np.asarray(results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('photo', type=Path)
    parser.add_argument('screens', nargs='+', type=Path)
    args = parser.parse_args()
    reference = measure(args.photo, True)
    for path in [args.photo, *args.screens]:
        print(path.name)
        print('patch        R      G      B      Y    P18    P82  G−B>20 %')
        values = reference if path == args.photo else measure(path)
        for label, row in zip(regions.keys(), values):
            print(f'{label:7s}', *(f'{v:6.1f}' for v in row))
        if path != args.photo:
            gap = np.abs(values[:5, :3] - reference[:5, :3]).mean()
            print(f'Five crown patches, absolute RGB gap {gap:.2f}')


if __name__ == '__main__':
    main()
