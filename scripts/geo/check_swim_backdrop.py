"""Reproject the arts centre into the two public pool photographs.

The geometric check needs no downloaded images. Optionally supply individual
unresampled, three-band Sentinel-2 TCI GeoTIFFs with --tci. The two small
sample regions match docs/ROOF_EVIDENCE.md. See docs/ARENA.md for sources.
"""
import argparse
from itertools import product
from math import cos, radians, sin
from pathlib import Path

import numpy as np

from fit_aquatic import axes, project, references, world

# From src/model/artsCenter.ts. The chosen corner of the west tower
# is on the south-west facing wall. Y is relative to the common scene.
YAW = radians(37)
EDGE = (-20.6, -25.6)
HEIGHTS = (55.35, 49, 40, 28, 18)


def art_xz(u, v):
    return (576 + u*cos(YAW) + v*sin(YAW),
            -245 - u*sin(YAW) + v*cos(YAW))


def pool_local(points):
    # Invert the very same transform used in the facade fit.
    origin = world(np.zeros(3))
    basis = np.stack([world(v) - origin for v in np.eye(3)])
    return (points - origin) @ basis.T


def clear_of_pool(eye, target):
    # If the ray misses even this larger prism, the main roof and
    # walls cannot explain the missing background. Trees are separate.
    extent = np.array([39.3, 18.1, 29.90])
    lower = np.array([-39.3, -.10, -29.90])
    direction = target - eye
    start, stop = 0., 1.
    for a, d, lo, hi in zip(eye, direction, lower, extent):
        if abs(d) < 1e-10:
            if a < lo or a > hi:
                return True
            continue
        left, right = sorted(((lo-a)/d, (hi-a)/d))
        start = max(start, left)
        stop = min(stop, right)
    return start > stop


def check_views():
    x, z = art_xz(*EDGE)
    points = np.array([[x, y, z] for y in HEIGHTS])
    local = pool_local(points)
    np.testing.assert_allclose(np.array([world(p) for p in local]), points, atol=1e-7, rtol=0)
    print('West tower reference X/Z (m)', round(x, 2), round(z, 2))
    for name, view in references.items():
        camera = np.array(view['camera'])
        width, height = view['viewport']
        dep = (local-camera[:3]) @ axes(camera)
        assert np.all(dep[:, 2] > 0)
        pixels = project(camera, view, local)
        print(name, width, height, 'pool eye', world(camera).round(3))
        for y, xy, pt in zip(HEIGHTS, pixels, local):
            assert 0 <= xy[0] < width and 0 <= xy[1] < height
            print(y, xy.round(1), 'misses pool prism', clear_of_pool(camera[:3], pt))


def compare_tci(path):
    import rasterio as rio
    from pyproj import Transformer
    from extract import LAT0, LON0, XK, ZK
    grid = Transformer.from_crs(32648, 4326, always_xy=True)
    with rio.open(path) as src:
        if (src.crs.to_epsg() != 32648 or src.count != 3 or src.res != (10, 10)
                or src.dtypes != ('uint8',)*3):
            raise ValueError('Expected RGB TCI at native 10 m resolution, EPSG:32648')
        x, z = art_xz(0, -70)
        east, north = grid.transform(LON0+x/XK, LAT0-z/ZK, direction='INVERSE')
        row, col = src.index(east, north)
        window = rio.windows.Window(col-7, row-7, 15, 15)
        rgb = src.read(window=window, masked=True)
        if rgb.shape != (3, 15, 15) or np.any(rgb.mask):
            raise ValueError('Missing or incomplete TCI window')
        rows, cols = np.indices(rgb.shape[1:])
        e, n = src.window_transform(window) * (cols+.5, rows+.5)
        lon, lat = grid.transform(e, n)
        dx, dz = (lon-LON0)*XK-576, (LAT0-lat)*ZK+245
        u = dx*cos(YAW) - dz*sin(YAW)
        v = dx*sin(YAW) + dz*cos(YAW)
    brightness = rgb.data.mean(axis=0)
    diffs = []
    for offset_u, offset_v in product((-3, 0, 3), repeat=2):
        band = abs(v-offset_v+70) <= 10
        north = band & (u-offset_u >= 9) & (u-offset_u <= 40)
        west = band & (u-offset_u >= -40) & (u-offset_u <= -15)
        if not offset_u and not offset_v:
            assert (north.sum(), west.sum()) == (6, 5)
            a, b = brightness[north].mean(), brightness[west].mean()
        diffs.append(brightness[west].mean() - brightness[north].mean())
    print(path.stem, 'north/west RGB means, difference and range',
          np.round([a, b, b-a, min(diffs), max(diffs)], 1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tci', nargs='+', type=Path, default=[])
    args = parser.parse_args()
    check_views()
    for path in args.tci:
        compare_tci(path)
