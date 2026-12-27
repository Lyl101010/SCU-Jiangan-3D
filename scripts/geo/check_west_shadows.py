"""Screen the western roofline against historical winter shadows.

This is a sensitivity check on uncalibrated 10 m brightness samples, not
a height estimator. The satellite pixels never enter the model or the site.
Contains modified Copernicus Sentinel data 2019, 2020, 2021 and 2023.
"""
import argparse
from itertools import product
from pathlib import Path

import numpy as np
import rasterio as rio
from rasterio.windows import Window
import shapely as sh
from shapely import affinity

from check_footprint_canopy import S2, ANGLES, SUMMER, WINTER, local, verify
from fit_west_skyline import sites

# SHA-256 of B08, B04 and SCL in C order, before expanding SCL.
HASHES = {
    'S2A_48RVU_20190815_1_L2A': 'a27898d5a6246c47fde5c57b2ffd5e74b2a39ed1dfe9d502ae3c1f2e0aaa7954',
    'S2B_48RUU_20190823_1_L2A': '7ab846b1f35e334cd51b36182c41ad5b4ced30c667cc0ae0daa4d52b5ae987c9',
    'S2B_48RVU_20200107_1_L2A': '97ce12567719faa405cba355175fbcbc8fa1d194004f13a0869bcbcd509d8cbe',
    'S2B_48RVU_20210111_1_L2A': '4bbc89f8f8eecdd71feef782aa5c65ab6ef5ad34745bae0374198fe9a2b0011c',
    'S2A_48RVU_20230106_0_L2A': '61e590f66f92fe262cdf8f0edc4afd07efdaafa0aa29513f7ac3d74e8675e8db',
}


def read(cache, tag, fetch):
    _, tile, date, *_ = tag.split('_')
    prefix = f'{S2}/{tile[3:]}/{date[:4]}/{int(date[4:6])}/{tag}'
    bands, missing = [], {}
    # The 20 m SCL grid has one additional 10 m row at each end.
    for band, size, north, height in [('B08', 10, 3380950, 560),
                                      ('B04', 10, 3380950, 560),
                                      ('SCL', 20, 3380960, 580)]:
        path = cache / f'{tag}_{band}.npy'
        if fetch and not path.exists():
            with rio.open(f'{prefix}/{band}.tif') as src:
                row, col = src.index(401800, north)
                win = Window(col, row, 820//size, height//size)
                assert src.crs.to_epsg() == 32648
                assert src.window_transform(win) == rio.Affine(size, 0, 401800, 0, -size, north)
                data = src.read(1, window=win)
                missing[path] = data
        else:
            data = np.load(path, allow_pickle=False)
        assert data.shape == (height//size, 820//size)
        bands.append(data)
    verify(b''.join(b.tobytes() for b in bands), HASHES[tag], tag)
    for path, data in missing.items():
        np.save(path, data)
    nir, red, scl = bands
    return nir.astype(float), red.astype(float), scl.repeat(2, 0).repeat(2, 1)[1:-1]


def project(poly, offset):
    corners = np.array(poly.exterior.coords)
    pieces = [poly, affinity.translate(poly, *offset)]
    for a, b in zip(corners, corners[1:]):
        pieces.append(sh.Polygon([a, b, b+offset, a+offset]))
    return sh.union_all(pieces)


def apparent_height(key, blocks, shapes, targets, angle, points):
    """Height to first cast a shadow on this centre, excluding nearby shadows."""
    az, elev = np.deg2rad(angle)
    step = np.array([-np.sin(az), np.cos(az)])/np.tan(elev)  # X east, Z south
    target = shapes[key]
    sweep = project(target, step*90)
    nearby = np.flatnonzero(sh.dwithin(shapes, sweep, 190))
    others = [target]
    for i in nearby:
        if i != key:
            # Use an independent upper estimate for each other candidate.
            upper = 66 if i in targets else blocks[i][0]+6
            others.append(project(shapes[i], step*upper))
    guard = sh.union_all(others).buffer(3)
    x, z = points.T
    keep = sh.contains_xy(sweep, x, z) & ~sh.contains_xy(guard, x, z)
    centres = points[keep]
    path = sh.linestrings(np.stack((centres, centres-step*90), axis=1))
    contact = sh.intersection(path, target)
    out = np.full(len(points), np.inf)
    out[keep] = sh.distance(sh.points(centres), contact)/np.linalg.norm(step)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--fetch', action='store_true', help='Read just the windows from the original COGs')
    args = parser.parse_args()
    if args.fetch:
        args.cache.mkdir(parents=True, exist_ok=True)
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='36',
                 GDAL_HTTP_CONNECTTIMEOUT='10', GDAL_PAM_ENABLED='NO', GDAL_HTTP_MULTIRANGE='SERIAL'):
        stack = [read(args.cache, t, args.fetch) for t in [*SUMMER, *WINTER]]
    assert len(WINTER) == len(ANGLES) and len(SUMMER) == 2
    good = np.logical_and.reduce([np.isin(a[2], [4, 5]) for a in stack])
    ratios = []
    for band in (0, 1):
        summer = np.mean([a[band][good] for a in stack[:2]], axis=0)
        assert (summer > 0).all()
        ratios.append(np.array([a[band][good]/summer for a in stack[2:]]))
    east, north = np.meshgrid(401805+10*np.arange(82), 3380945-10*np.arange(56))
    grid = np.column_stack(local(32648, east[good], north[good]))
    # ±3 m is a sensitivity test, not additional independent observations.
    shifts = [(0, 0)]+[s for s in product((-3, 0, 3), repeat=2) if s != (0, 0)]
    points = np.vstack([grid+s for s in shifts])
    blocks, samples, _ = sites()
    shapes = np.array([sh.Polygon(ring) for _, ring in blocks])
    targets = [i for i, _, _ in samples]
    for key in targets:
        heights = np.array([apparent_height(key, blocks, shapes, targets, a, points)
                            for a in ANGLES]).reshape(len(ANGLES), len(shifts), -1)
        low, high = heights.min(0), heights.max(0)
        print(key, 'height band, native centres, shifted count range, winter/summer NIR and red')
        for start, end in [(6, 30), (30, 42), (42, 55), (55, 70), (70, 90)]:
            keep = (low >= start) & (high < end)
            counts = keep.sum(axis=1)
            summary = [np.median(r[:, keep[0]], axis=1).round(2) for r in ratios] if counts[0] else []
            print(start, end, counts[0], (int(counts.min()), int(counts.max())), *summary)


if __name__ == '__main__':
    main()
