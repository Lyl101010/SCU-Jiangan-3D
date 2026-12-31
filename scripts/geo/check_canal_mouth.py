"""Estimate an open connection from the round lawn to the west canal end.

The aerial projection is approximate. Preserve the mapped road polygons
when fitting the triangular planting beds. The optional height and spectral
checks compare broad clearings only. No image is required for the layout.
"""
import argparse
import json
from pathlib import Path

import numpy as np

from canal_garden import local
from fit_island_drive import (ROOT, basis, calibrate, fit, ground, origin,
                              project, study)

mouth = json.loads((ROOT/'data/canal-mouth.json').read_text())
slices = mouth['slices']
# Reuse the three 2026 campus windows already checked for the east annex.
scenes = json.loads((ROOT/'data/east-annex-study.json').read_text())['sentinel']
autumn = {k: v for k, v in scenes.items() if k.split('_')[2].startswith('2026')}
assert len(autumn) == 3


def transform(x, z):
    return np.array(local([x, z]))


def observed():
    edge = np.array([[x, y] for x, *ends in study['grassEdge'] for y in ends])
    h = calibrate(fit(list(range(len(ground))), report=False), edge)
    inverse = np.linalg.inv(h)

    def to_site(readings):
        p = project(inverse, np.asarray(readings)) @ basis + origin
        return np.array([local(xz) for xz in p])

    # Compare the visible pale end with the paved edge. A few pixels may
    # represent several metres. These are not ground control points.
    end = to_site(mouth['lightEnd'])
    print('pale end U,V (m)', end.round(2))
    print('angle to canal cross-section, U midpoint, length')
    bands = np.array([to_site(q) for q in mouth['strips']])
    delta = bands[:, 1]-bands[:, 0]
    angles = np.degrees(np.arctan2(delta[:, 0], delta[:, 1]))
    lengths = np.linalg.norm(delta, axis=1)
    print(np.c_[angles, bands[:, :, 0].mean(1), lengths].round(2))
    gap = bands[3, 0, 1]-bands[0, 1, 1]
    print('apparent mouth width (m)', round(gap, 2))
    assert 25 < gap < 36 and np.max(np.abs(angles)) < 6
    assert np.all(np.diff(lengths.reshape(2, 3), axis=1) < -4)
    return h


def region(u, v, name):
    a, b, c, d = slices[name]
    return (u > a) & (u < b) & (v > c) & (v < d)


def compare(cache, later, fetch):
    from itertools import product
    import check_footprint_canopy as cf

    if fetch:
        for directory in {cache, later}:
            directory.mkdir(parents=True, exist_ok=True)
    with cf.rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                    GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO',
                    GDAL_HTTP_MULTIRANGE='SERIAL'):
        high, x, z = cf.canopy(cache, fetch)
        samples = {k: cf.sentinel(cache, fetch, k, v) for k, v in cf.SUMMER.items()}
        samples.update({k: cf.sentinel(later, fetch, k, v) for k, v in autumn.items()})
    print('Sentinel-2, valid 10 m cells in order', *slices)
    rows, cols = np.mgrid[0:216, 0:316]
    u, v = transform(*cf.local(32648, 402425+cols*10, 3382335-rows*10))
    for key, (ndvi, _, valid) in samples.items():
        groups = [ndvi[region(u, v, name) & valid] for name in slices]
        print(key, [g.size for g in groups], np.round([np.median(g) for g in groups], 3))
        gap, _, left, right, grass, stone, trees = map(np.median, groups)
        assert stone < gap < min(left, right, grass, trees)
    # Sample the canopy map at the original and the two registered
    # offsets from FOOTPRINT_EVIDENCE. Perturb both directions by 3 cells.
    shifts = {(0, 0)} | {(3+i, k+j) for k in (6, 8) for i, j in product((-3, 0, 3), repeat=2)}
    ix = np.flatnonzero((x > -155) & (x < 185))
    iz = np.flatnonzero((z > -80) & (z < 240))
    u, v = transform(*np.meshgrid(x[ix], z[iz]))
    print('CHMv2 2019-08-16, share >= 5 m, min-max from', len(shifts), 'lookups')
    for name in slices:
        a, b = np.where(region(u, v, name))
        vals = [(high[iz[a]+j, ix[b]+i] >= 5).mean()*100 for i, j in shifts]
        print(name, len(a), np.round([min(vals), max(vals)], 2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='verify the canopy and optical windows')
    parser.add_argument('--later', type=Path, help='optional second directory for 2026 optical data')
    parser.add_argument('--fetch', action='store_true', help='retrieve missing windows into --cache')
    args = parser.parse_args()
    observed()
    if args.cache:
        compare(args.cache, args.later or args.cache, args.fetch)
    elif args.fetch or args.later:
        parser.error('specify --cache')


if __name__ == '__main__':
    main()
