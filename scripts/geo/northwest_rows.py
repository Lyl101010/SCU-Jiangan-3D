"""Compare roof colours at original 10 m cell centres, without resampling.

Usage: python scripts/geo/northwest_rows.py /private/S2/*.tif
Use EPSG:32648 RGB TCI files or unresampled campus crops from Earth Search.
Sources, dates, attribution, and limits are in docs/NORTHWEST_LABS.md.
"""
import argparse
import itertools
import json
from pathlib import Path

import numpy as np
import pyproj
import rasterio as rio
import shapely as sh

from extract import LAT0, LON0, ROOT, XK, ZK


def sample(file, plans):
    transform = pyproj.Transformer.from_crs(32648, 4326, always_xy=True)
    with rio.open(file) as src:
        if src.crs.to_epsg() != 32648 or src.res != (10, 10) or src.count != 3 or src.dtypes[0] != 'uint8':
            raise ValueError(f'Expected a 10 m TCI image in UTM zone 48N: {file}')
        # A generous margin keeps the outer comparison rings inside the window.
        e, n = transform.transform(LON0 - 616/XK, LAT0 + 398/ZK, direction='INVERSE')
        row, col = src.index(e, n)
        window = rio.windows.Window(col-9, row-9, 18, 18)
        rgb = src.read(window=window, masked=True)
        if rgb.shape != (3, 18, 18) or np.ma.getmaskarray(rgb).any():
            raise ValueError(f'Missing data around the two rows in {file}')
        i, j = np.indices(rgb.shape[1:])
        east, north = src.window_transform(window) * (j+.5, i+.5)
        lon, lat = transform.transform(east, north)
        x, z = (lon-LON0)*XK, (LAT0-lat)*ZK

    def median(shape, dx=0, dz=0):
        cells = sh.contains_xy(shape, x-dx, z-dz)
        return cells.sum(), np.median(rgb.data[:, cells], axis=1)

    print(file.name)
    for key, shape in plans.items():
        count, centre = median(shape)
        outer = shape.buffer(16).difference(shape.buffer(3))
        others, reference = median(outer)
        print(key, 'inside', count, *centre, 'outside', others, *reference)
    # Move the two footprints together. A 3 m registration shift may add
    # or remove one row of pixels on these very narrow buildings.
    shifts = itertools.product((-3, 0, 3), repeat=2)
    differences = []
    for dx, dz in shifts:
        north, south = [median(shape, dx, dz)[1] for shape in plans.values()]
        differences.append(south - north)
    print('South minus north, RGB medians (9 shifts), min', *np.min(differences, axis=0),
          'max', *np.max(differences, axis=0))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', type=Path, nargs='+')
    data = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    rings = {b['id']: b['plan'] for b in data['buildings']}
    plans = {k: sh.Polygon(rings[k][0], rings[k][1:]) for k in ('w599535946', 'w599535947')}
    for path in parser.parse_args().images:
        sample(path, plans)
