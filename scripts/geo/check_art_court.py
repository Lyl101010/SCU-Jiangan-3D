"""Compare the overcast Arts College stair in the registered 522 x 520 view.

The polygons are manual selections on SCU College of Arts image 4.
Each reference tuple is the rounded mean sRGB colour and spread
of the average of the three channels, not a crop. Use --photo to repeat the reference measurement.
This diagnostic deliberately reports the residual for every surface.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

AREAS = {
    'wall': [(113, 193), (325, 284), (325, 322), (278, 371), (245, 375), (150, 470), (103, 476)],
    'base': [(98, 94), (282, 208), (282, 232), (120, 171)],
    'plaster': [(405, 456), (435, 406), (462, 370), (462, 464), (389, 489)],
    'lower': [(240, 416), (330, 422), (328, 494), (176, 481)],
    'upper': [(351, 330), (422, 330), (401, 371), (299, 377)],
    'front': [(108, 448), (131, 455), (128, 478), (108, 478)],
    'slit': [(5, 315), (53, 315), (51, 444), (4, 452)],
    'beam': [(231, 87), (278, 77), (292, 77), (295, 58), (230, 73)],
    'railing': [(400, 250), (472, 247), (464, 262), (400, 265)],
    'opening': [(231, 112), (283, 103), (287, 146), (232, 151)],
}
REFERENCE = {
    'wall': (128, 129, 130, 10), 'base': (134, 139, 144, 3),
    'plaster': (125, 129, 133, 5), 'lower': (93, 95, 93, 22),
    'upper': (117, 118, 114, 21), 'front': (118, 120, 122, 8),
    'slit': (35, 39, 40, 5), 'beam': (193, 193, 193, 1),
    'railing': (66, 74, 82, 25), 'opening': (82, 83, 81, 11)
}


def measure(path):
    with Image.open(path) as image:
        if image.size != (522, 520):
            raise ValueError('Use the original 522 x 520 view')
        rgb = np.asarray(image.convert('RGB'), float)
    rows = []
    for polygon in AREAS.values():
        mask = Image.new('1', (522, 520))
        ImageDraw.Draw(mask).polygon(polygon, fill=1)
        samples = rgb[np.asarray(mask, bool)]
        rows.append(np.r_[samples.mean(axis=0), samples.mean(axis=1).std()])
    return np.array(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames', type=Path, nargs='+')
    parser.add_argument('--photo', type=Path)
    parser.add_argument('--check', action='store_true',
                        help='check the final frame only')
    args = parser.parse_args()
    goal = np.asarray([REFERENCE[k] for k in AREAS])
    if args.photo:
        np.testing.assert_allclose(measure(args.photo), goal, atol=.51, rtol=0.)
    for path in args.frames:
        observed = measure(path)
        delta = abs(observed-goal)
        for key, value, err in zip(AREAS, observed, delta):
            print(key, 'RGB, spread', value.round(1), 'RGB abs.', round(err[:3].mean(), 2))
        print(path, 'mean error per region RGB, spread', round(delta[:, :3].mean(), 3),
              round(delta[:, 3].mean(), 3))
    if args.check:
        if delta[:, :3].mean() > 9:
            raise ValueError('Check the courtyard finish and camera')
        for name in ('base', 'plaster', 'wall', 'lower', 'upper'):
            if delta[list(AREAS).index(name), :3].mean() > 12:
                raise ValueError('Check '+name)


if __name__ == '__main__':
    main()
