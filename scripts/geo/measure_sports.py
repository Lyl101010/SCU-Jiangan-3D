"""Compare fixed facade regions with locally held SCU reference photographs.

Pass the reference and any number of same-view renders. No source image,
texture, or generated comparison sheet is written to the project.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import fit_aquatic as swim
import fit_arena as gym


def hall_samples():
    x, y = np.meshgrid(np.arange(1040), np.arange(696))

    def box(a, b, c, d):
        return (x > a) & (x < c) & (y > b) & (y < d)

    # Track the centre of the middle column as it slopes in the
    # panorama. Keep clear of the dark side returns and joint strips.
    post = gym.ref['posts']
    levels = ['roof', 'clerestory', 'upper', 'balcony', 'lintel', 'base']
    cols, rows = np.transpose([post[k][2] for k in levels])
    centre = np.abs(x - np.interp(y, rows, cols)) < 2.4

    def axis(a, b):
        return centre & (y > a) & (y < b)

    return {
        'postRoof': axis(229, 265),
        'postAir': axis(280, 314),
        'postBay': axis(332, 369),
        'postFoot': axis(418, 455),
        'eastLeaf': box(650, 420, 722, 455),
        'upper': box(447, 244, 540, 282),
        'lower': box(449, 328, 532, 347),
        'column': box(570, 226, 578, 322),
        'pier': box(56, 285, 120, 418),
        'plinth': box(25, 426, 103, 452),
        'fascia': (x > 220) & (x < 320) & (y > 200+.239*x) & (y < 207+.22*x),
        'soffit': (x > 231) & (x < 322) & (y > 222+.23*x) & (y < 198+.39*x),
        'rim': box(594, 160, 718, 174),
        'vent': box(523, 271, 561, 292),
        'balcony': box(510, 349, 560, 377),
        'door': box(492, 419, 551, 455),
    }

def pool_samples(ref):
    def region(*pts):
        pts = swim.project(np.array(ref['camera']), ref, pts)
        mask = Image.new('1', tuple(ref['viewport']))
        ImageDraw.Draw(mask).polygon([tuple(q) for q in pts], fill=1)
        return np.asarray(mask, dtype=bool)

    def front(x1, x2, y1, y2, plane):
        return region((x1, y1, plane), (x1, y2, plane),
                      (x2, y2, plane), (x2, y1, plane))

    def side(v1, v2, y1, y2, plane):
        return region((plane, y1, v1), (plane, y2, v1),
                      (plane, y2, v2), (plane, y1, v2))

    # The longitudinal strips stay clear of the lettering, canopy,
    # entrance arch, lower plantings and lamp. Examine the returns
    # separately as the aspect changes the blade/glass ratio.
    return {
        'hood': region((-35.8, 17.68, 29.44), (-33.6, 16.35, 26.91),
                       (9, 16.35, 26.91), (9, 17.68, 29.44)),
        'west': side(-16, 10, 8.5, 14.5, -34.81),
        'near': front(-31, -19, 8.1, 15.2, 27.06),
        'mid': front(-18.5, 1.5, 8.6, 14.6, 27.06),
        'far': front(2, 21, 9.2, 14.5, 27.06),
        'rail': front(-34, -14, 6.42, 7.23, 29.15),
        'apron': front(-32, -12, 5.08, 6.15, 29.87),
        'eaves': side(1, 21, 5.16, 6.16, -39.2),
        'pier': front(-35.91, -35.08, .52, 4.15, 28.42),
        # Inspect the west return separately. The first metre of the
        # soffit in front of the columns gets light from two sides.
        'soffit': region((-38.7, 4.84, 29.42), (-36.21, 4.84, 29.42),
                         (-36.21, 4.84, 25.18), (-38.7, 4.84, 25.18)),
        'inner': side(24.4, 27.6, 1.45, 3.68, -29.68),
        'return': side(27.38, 28.26, .48, 4.13, -36.04),
        'second': front(-35.90, -35.09, .56, 4.03, 18.69),
        'fifth': front(-35.90, -35.09, .56, 4.03, -10.5),
        'ground': region((-38.79, .018, 29.41), (-36.11, .018, 29.41),
                         (-36.11, .018, 24.44), (-38.79, .018, 24.44)),
        'lower': front(-28.5, -9, 1.6, 4.17, 29.38),
        'entrance': front(-2.25, 6, 1.2, 3.29, 29.87)
    }


def garden_samples():
    # Same 1080 x 396 crop as the "summerGarden" camera. Keep the masks
    # fixed over successive layouts, even where the first one has no tree.
    x, y = np.meshgrid(np.arange(1080), np.arange(396))

    def box(a, b, c, d):
        return (x >= a) & (x < c) & (y >= b) & (y < d)

    return {
        'sprout': box(137, 116, 323, 211),
        'plum': box(168, 236, 230, 299),
        'low': box(70, 316, 185, 342),
        'flowers': box(320, 317, 458, 343),
        'clip': box(493, 94, 607, 169),
        'fringe': box(486, 171, 622, 212),
        'brown': box(531, 241, 577, 273),
        'leaves': box(605, 255, 648, 284),
        'window': box(416, 166, 454, 232),
        'frame': box(380, 125, 395, 252),
        'passage': box(789, 176, 834, 219),
        'east': box(948, 145, 1001, 191)
    }


def measures(path, size, masks, crop=None):
    with Image.open(path) as raw:
        if crop and list(raw.size) == crop['size']:
            u, v = crop['origin']
            raw = raw.crop((u, v, u+round(size[0]/crop['factor']), v+round(size[1]/crop['factor'])))
        if abs((raw.width/raw.height)/(size[0]/size[1])-1) > .004:
            raise ValueError(f'{path} must be the full photograph')
        image = raw.convert('RGBA').resize(size, Image.Resampling.LANCZOS)
        pix = np.asarray(image, dtype=float)
    for k, mask in masks.items():
        roi = pix[mask]
        rgb = roi[:, :3]
        valid = roi[:, 3] >= 250
        if not valid.any():
            raise ValueError(f'Empty mask {k} in {path}')
        rgb = rgb[valid]
        y = rgb @ [.2126, .7152, .0722]
        r, g, b = rgb.T
        red = (r-g > 16) & (r-b > 12)
        blue = (b-r > 12) & (b-g > 3)
        print(k, len(rgb), np.median(rgb, axis=0).round().astype(int),
              'L', np.round(np.percentile(y, [10, 50, 90])).astype(int),
              'red/blue', np.round([red.mean(), blue.mean()], 3),
              'covered', round(valid.mean(), 3))
        if crop:
            green = (g-b > 6) & (g-r > -5) & (g < 175)
            print('green', k, round(green.mean(), 3))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('view', choices=('gym', 'summer', 'opening', 'garden'))
    parser.add_argument('images', type=Path, nargs='+')
    args = parser.parse_args()
    crop = None
    if args.view == 'garden':
        crop = json.loads((swim.ROOT/'data/aquatic-plants.json').read_text())['summer']
        size, masks = tuple(crop['output']), garden_samples()
    elif args.view == 'gym':
        size, masks = gym.ref['viewport'], hall_samples()
    else:
        view = swim.references[args.view]
        size, masks = view['viewport'], pool_samples(view)
    for path in args.images:
        print(path.name)
        measures(path, size, masks, crop)
