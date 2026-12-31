"""Compare actual foreground foliage in the two fixed bridge-row views.

Run tests/grove-view.mjs with group 'row' at sun/golden and library/sunny.
These transparent frames isolate only the eight model trees. Use the upper
and side limits, not the bottom edge (a far trunk may be subpixel).
"""
import argparse

import numpy as np
from PIL import Image
from scipy.ndimage import label, find_objects

from fit_forecourt_trees import STUDY, ROOT


def measure(path, lens):
    item = STUDY[lens]
    with Image.open(path) as image:
        assert image.size == tuple(item['size']) and image.mode == 'RGBA', path
        mask = np.asarray(image.getchannel('A')) > 127
    parts, _ = label(mask, np.ones((3, 3), int))
    counts = np.bincount(parts.ravel())
    boxes = []
    for i, (rows, cols) in enumerate(find_objects(parts), start=1):
        if counts[i] >= 32:
            boxes.append([cols.start, rows.start, cols.stop, rows.stop])
    # For the reference azimuth the nearest crown is on the left.
    marks = [m for m in item['marks'] if m]
    if len(boxes) != len(marks):
        raise ValueError(f"{path.name}: expected {len(marks)} separate crowns, got {boxes}")
    measured = np.asarray(sorted(boxes, reverse=True))
    goal = np.asarray(marks)
    delta = measured[:, [1, 0, 2]] - goal[:, [2, 3, 4]]
    print(path.name, 'visible', int(mask.sum()), 'top, left, right MAE',
          np.abs(delta).mean(axis=0).round(2), 'max', np.abs(delta).max(axis=0))
    return mask, delta


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag', nargs='+', help='grove-view output prefix in artifacts/')
    parser.add_argument('--all', action='store_true', help='show signed per-crown errors')
    args = parser.parse_args()
    for tag in args.tag:
        for lens, view in [('sun', 'sun'), ('front', 'library')]:
            masks = []
            for state in ('full', 'fast'):
                mask, delta = measure(ROOT/'artifacts'/f'{tag}-{view}-{state}-summer.png', lens)
                if args.all:
                    print('signed residuals', delta.tolist())
                masks.append(mask)
            a, b = masks
            print('intersection / union, %', round(100*(a & b).sum()/(a | b).sum(), 2))


if __name__ == '__main__':
    main()
