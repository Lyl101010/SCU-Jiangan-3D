"""A vegetation index for Jiang'an's urban context, aligned to the campus grid.

The repository stores one derived channel for each site, never an aerial
photograph. Upstream mode reads the nine declared windows and checks the
central crop against the smaller source used for the campus.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as sh

from extract import ROOT
from vegetation import (
    META, SOURCE, OUTPUT, FOLDER, FILE, BANDS, window, reproject, grid_centres, band_index,
)

INFO = json.loads((FOLDER / 'ring.json').read_bytes())
AREA = dict(SOURCE, **INFO['input'])
GRID = INFO['output']
PIXELS = FOLDER / GRID['name']
CROP = (slice(87, 293), slice(106, 414))


def build(directory):
    assert INFO['attribution'] == META['attribution']
    stack = []
    for scene in META['scenes']:
        wide = dict(scene, sha256=INFO['sha256'][scene['id']])
        values = []
        for band in ('B04', 'B08', 'SCL'):
            _, step = BANDS[band]
            a = window(wide, band, directory, AREA)
            i = (AREA['north'] - SOURCE['north']) // step
            j = (SOURCE['west'] - AREA['west']) // step
            part = a[i:i+SOURCE['heightMetres']//step, j:j+SOURCE['widthMetres']//step]
            assert hashlib.sha256(part.tobytes()).hexdigest() == scene['sha256'][band]
            values.append(a)
        stack.append(band_index(wide, *values, source=AREA))
    stack = np.stack(stack)
    counts = np.bincount(np.isfinite(stack).sum(axis=0).ravel(), minlength=4)
    assert counts.tolist() == [0, 1776, 5388, 209916]
    print('UTM cells with 0, 1, 2 or 3 usable observations:', counts.tolist())
    values = reproject(np.nanmedian(stack, axis=0), AREA, GRID)
    assert np.isfinite(values).all()
    return np.rint(255 * np.clip((values - .15) / .70, 0, 1)).astype('u1')


def restored():
    image = np.array(Image.open(PIXELS))
    assert image.shape == (380, 520) and not image[CROP].any()
    image[CROP] = np.asarray(Image.open(FILE))
    assert hashlib.sha256(image.tobytes()).hexdigest() == GRID['sha256Restored']
    return image


def verify(image):
    assert GRID['step'] == OUTPUT['step'] == 10
    assert image.shape == (GRID['height'], GRID['width'])
    assert hashlib.sha256(image.tobytes()).hexdigest() == GRID['sha256Restored']
    assert hashlib.sha256(image[CROP].tobytes()).hexdigest() == OUTPUT['sha256Pixels']
    x, z = grid_centres(GRID)
    for a, b in zip((x, z), grid_centres()):
        assert np.array_equal(a[CROP], b)
    data = json.loads((ROOT / 'public/data/context.json').read_bytes())
    zones = {
        'buildings': sh.union_all([sh.Polygon(r) for _, r in data['buildings']]).buffer(-6),
        'green spaces': sh.union_all([sh.Polygon(r) for r in data['woods']]).buffer(-6),
        'water': sh.union_all([sh.Polygon(r[0], r[1:]) for r in data['water']]).buffer(-7)
    }
    medians = {}
    for name, region in zones.items():
        sh.prepare(region)
        subset = image[sh.contains_xy(region, x, z)]
        assert len(subset) > 100
        medians[name] = float(np.median(subset))
        print(name, len(subset), 'cells, median', medians[name])
    assert medians['green spaces'] > max(medians['buildings'], medians['water']) + 65


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--windows', type=Path, help='Read previously extracted .npy arrays')
    mode.add_argument('--upstream', action='store_true', help='Read the pinned COG windows')
    mode.add_argument('--check', action='store_true', help='Check derived weights offline (default)')
    parser.add_argument('--write', action='store_true', help='Replace the outer weights after verification')
    args = parser.parse_args()
    if args.write and not (args.windows or args.upstream):
        parser.error('--write requires a verified source')
    if args.windows or args.upstream:
        image = build(args.windows)
        verify(image)
        if args.write:
            clean = image.copy()
            clean[CROP] = 0
            Image.fromarray(clean).save(PIXELS, optimize=True)
        assert np.array_equal(image, restored())
    else:
        verify(restored())
    print('Verified all 197600 cells including 63448 shared with the campus.')


if __name__ == '__main__':
    main()
