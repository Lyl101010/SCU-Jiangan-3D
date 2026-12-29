"""Check the four water auditorium piers against SCU 35749 at 1000 x 667.

Run npm test to write the current pier marks and tests/lake-facades.mjs
to render hallGlass@dawn (optionally --moving). Only that exact view is
compared by default. --bridge uses bridgeRail, a nearby second camera.
--photo measures the separate hand-read axes in a local reference image.
"""
from argparse import ArgumentParser
from pathlib import Path
import json
import re

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
STUDY = json.loads((ROOT/'data/qiming-hall-study.json').read_text(encoding='utf-8'))['dawnSupports']


def unit(a):
    return a / np.linalg.norm(a)


def columns(name):
    marks = json.loads((ROOT/'artifacts/qiming-markers.json').read_text())
    source = (ROOT/'src/core/views.ts').read_text(encoding='utf-8')
    source = source.split('export const views:Record<string,View>={', 1)[1].split('export const portraits:', 1)[0]
    match = re.search(r'(?m)^\s*' + name + r':\{eye:(\[[^]]+\]),aim:(\[[^]]+\]),fov:([\d.]+)\}', source)
    if not match:
        raise ValueError(f'Check {name} angle / shift in src/core/views.ts')
    eye, aim, fov = [np.array(json.loads(x)) for x in match.groups()]
    centre = np.array(STUDY['viewport'])/2
    focal = centre[1]/np.tan(np.deg2rad(fov/2))
    axis = unit(aim-eye)
    right = unit(np.cross(axis, [0, 1, 0]))
    down = np.cross(axis, right)

    def on_screen(p):
        delta = p-eye
        return centre+focal*np.array([right, down]) @ delta/(axis @ delta)

    # The inclined lower slab meets the columns just below the cap
    # landmarks in tests/qiming.ts. Approximate width at mid-height.
    for i in [2, 1, 4, 3]:
        start = np.array(marks[f'cap{i}']) - [0, .095, 0]
        end = np.array(marks[f'column{i}'])
        delta = (start+end)*.5-eye
        depth = axis @ delta
        radius = .67*focal/depth*np.hypot(1, right @ delta/depth)
        yield (*on_screen(start), *on_screen(end), radius)


def measure(path, axes):
    with Image.open(path) as image:
        if image.size != tuple(STUDY['viewport']):
            raise ValueError(f'Wrong frame size {image.size}')
        pixels = np.asarray(image.convert('RGBA'), dtype=float)
    rows = []
    for x, y, x1, y1, r in axes:
        yy, xx = np.mgrid[int(y):int(y1)+2, int(min(x, x1)-r-1):int(max(x, x1)+r+2)]
        down = (yy+.5-y)/(y1-y)
        side = (xx+.5-(x+down*(x1-x)))/r
        strip = pixels[yy, xx]
        parts = []
        for top, bottom in STUDY['bands']:
            patches = []
            for left, right in STUDY['sides']:
                p = strip[(down >= top) & (down < bottom) & (side >= left) & (side < right)]
                visible = p[p[:, 3] > 128, :3]
                if len(visible) < max(20, .94*len(p)):
                    raise ValueError(f'{path} lost part of a pillar')
                patches.append(visible.mean(axis=0))
            parts.append(patches)
        rows.append(parts)
    return np.array(rows)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='+', type=Path)
    lens = parser.add_mutually_exclusive_group()
    lens.add_argument('--photo', action='store_true')
    lens.add_argument('--bridge', action='store_true')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    view = 'bridgeRail' if args.bridge else 'hallGlass'
    axes = STUDY['axes'] if args.photo else list(columns(view))
    for path in args.images:
        rgb = measure(path, axes)
        errors = np.abs(rgb-np.array(STUDY['rgb']))
        edge = rgb[:, 0, 2, 0]-rgb[:, 0, 1, 0]
        shade = rgb[:, 1, 1, 1]
        print(path.name, 'mean RGB difference', round(errors.mean(), 2),
              'top edge red increase', *np.round(edge).astype(int),
              'central green', *np.round(shade).astype(int))
        if args.check:
            if args.photo and errors.max() > .051:
                raise ValueError('Photo no longer matches the stored samples')
            if edge.min() < 29 or shade[0] < max(shade[1:])+25:
                raise ValueError('The narrow reflection or the lighter shore-side column is missing')
            if errors.mean() > (16 if args.bridge else 12):
                raise ValueError('Check the sun direction, column shadow and water bounce')


if __name__ == '__main__':
    main()
