"""Compare the three footprints south of Qizhi Road with two SCU diagrams.

All readings and imagery are historical. Do not use these differences as a
survey, a claim about current land use, or a substitute for facade evidence.
"""
import argparse
from itertools import product
import json
from pathlib import Path

import numpy as np
import rasterio as rio
import shapely as sh
from shapely import affinity

from check_footprint_canopy import local, ROOT, sentinel


def control_points(key, sheet, buildings, roads):
    points = []
    for mark in sheet['marks']:
        if key == 'cn':
            index, x, y = mark
            position = buildings[sheet['building']][0][index]
        else:
            road, index, x, y = mark
            position = roads[road][index]
        assert 0 <= x < sheet['crop'][2] and 0 <= y < sheet['crop'][3]
        points.append((*position, x, y))
    measures = np.array(points)
    return measures[:, :2], measures[:, 2:]


def drawing(key, sheet, plans, points):
    world, pixels = points
    design = np.c_[world, np.ones(len(world))]
    trials, rejected = [], []
    for omit in [-1, *range(len(world))]:
        keep = np.arange(len(world)) != omit
        controls = design[keep]
        # Three near-collinear road intersections cannot constrain a rotation
        # or shear off that road. Check triangle area before fitting.
        span = np.ptp(controls[:, :2], axis=0).max()
        if len(controls) == 3 and abs(np.linalg.det(controls)) < .04 * span ** 2:
            rejected.append(omit)
            continue
        affine = np.linalg.lstsq(controls, pixels[keep], rcond=None)[0]
        inverse = np.linalg.inv(affine[:2])
        residuals = np.linalg.norm((design @ affine - pixels) @ inverse, axis=1)
        result = [residuals.max()]
        for i, vertices in enumerate(sheet['roofs']):
            roof = sh.Polygon((np.array(vertices) - affine[2]) @ inverse)
            if not roof.is_valid or not roof.area:
                raise ValueError('Invalid roof polygon')
            areas = np.array([roof.intersection(g).area for g in plans])
            if np.argmax(areas) != i+1 or areas[i+1] <= 0 or areas[0] > 0:
                raise ValueError(f'{key} roof {i}, control {omit}, overlap {areas}')
            result += [roof.distance(plans[0]), areas[i+1]/plans[i+1].area]
        trials.append(result)
    a = np.array(trials)
    print(key, 'trials', len(a), 'excluded control indices', rejected)
    print('  max control residual m (including held out), west and east gaps m / fraction covered')
    for name, values in [('full', a[0]), ('min', a.min(axis=0)), ('max', a.max(axis=0))]:
        print(' ', name, values.round(3))


def vegetation(source, footprint, caches, fetch):
    east = 402420+(np.arange(316)+.5)*10
    north = 3382340-(np.arange(216)+.5)*10
    x, z = local(32648, *np.meshgrid(east, north))
    around = footprint.buffer(18).difference(footprint.buffer(6))
    offsets = list(product((-3, 0, 3), repeat=2))
    masks = [(sh.contains_xy(affinity.translate(footprint, u, v), x, z),
              sh.contains_xy(affinity.translate(around, u, v), x, z))
             for u, v in offsets]
    inside = masks[4][0]
    print('Unshifted cell centres', np.c_[x[inside], z[inside]].round(1).tolist())
    print('date / valid counts / NDVI inside, around / annulus minus centre for nine shifts, min and max')
    for tag, digest in source.items():
        folder = next((c for c in caches if (c/f'{tag}_red.npy').is_file()), caches[0])
        ndvi, _, valid = sentinel(folder, fetch, tag, digest)
        values, counts = [], []
        for pair in masks:
            sampled = [ndvi[m & valid] for m in pair]
            sizes = [len(a) for a in sampled]
            if min(sizes) < 1:
                raise ValueError(f'{tag} has empty or invalid cells')
            counts.append(sizes)
            values.append([np.median(a) for a in sampled])
        delta = np.diff(values, axis=1)
        print(tag.split('_')[2], *counts[4], np.round(values[4], 3),
              np.round([delta.min(), delta.max()], 3))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, action='append', help='May be passed more than once')
    parser.add_argument('--fetch', action='store_true', help='Download missing public raster windows')
    parser.add_argument('--maps-only', action='store_true')
    args = parser.parse_args()
    data = json.loads((ROOT/'public/data/layout.json').read_text())
    source = json.loads((ROOT/'data/east-annex-study.json').read_text())
    buildings = {b['id']: b['plan'] for b in data['buildings']}
    roads = {r['id']: r['path'] for r in data['ways']}
    plans = [sh.Polygon(buildings[k][0], buildings[k][1:]) for k in source['targets']]
    print('Polygon areas', np.round([g.area for g in plans], 2))
    print('Gap between annex and smaller west roof', round(plans[0].distance(plans[1]), 2))
    for key in ('cn', 'en'):
        sheet = source[key]
        drawing(key, sheet, plans, control_points(key, sheet, buildings, roads))
    if not args.maps_only:
        caches = args.cache or [ROOT/'artifacts/footprint-canopy']
        if args.fetch:
            caches[0].mkdir(parents=True, exist_ok=True)
        with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                     GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO', GDAL_HTTP_MULTIRANGE='SERIAL'):
            vegetation(source['sentinel'], plans[0], caches, args.fetch)


if __name__ == '__main__':
    main()
