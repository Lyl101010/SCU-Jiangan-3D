"""Compare 2020 height predictions to Jiang'an footprints. Never writes scene data.

Supply the three original files in a directory outside the repository.
Sources, attribution, limitations and usage are in docs/HEIGHTS.md.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import itertools
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import pyproj
import rasterio as rio
import shapely as sh
from shapely.geometry import shape

from extract import BBOX, LAT0, LON0, ROOT, XK, ZK

# MD5 values from the publishers' manifests. These identify the study inputs.
CNBH = {
    'CNBH10m_X103Y31.tif': 'b3544ac9e92104bc4c559f51f72cd170',
    'CNBH10m_X105Y31.tif': 'f4ffe49f7650da81e11fa03bef306f95',
}
GLO = '2181_103.75_30.0_105.0_31.25_sichuanCN.zip'
DIGEST = '358c1c567bca02f16f66472348f92991'
BOUNDS = tuple(map(float, BBOX.split(',')))


def check_file(root, name, digest):
    path = root / name
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'md5').hexdigest() != digest:
            raise ValueError(f'Unexpected version of {name}. Check the DOI and the download.')
    return path


def pixel_centers(root, bounds=BOUNDS):
    grid = {}
    duplicates = 0
    w, s, e, n = bounds
    convert = pyproj.Transformer.from_crs(32648, 4326, always_xy=True)
    metres = convert.transform_bounds(*bounds, direction='INVERSE')
    for name, md5 in CNBH.items():
        with rio.open(check_file(root, name, md5)) as src:
            if src.crs.to_epsg() != 32648 or src.res != (10, 10):
                raise ValueError(f'Unexpected grid in {name}')
            # Allow one extra pixel on all sides before the exact lon/lat cut.
            win = rio.windows.from_bounds(*metres, transform=src.transform)
            padded = rio.windows.Window(math.floor(win.col_off)-1, math.floor(win.row_off)-1,
                                        math.ceil(win.width)+3, math.ceil(win.height)+3)
            extent = rio.windows.Window(0, 0, src.width, src.height)
            if not rio.windows.intersect(padded, extent):
                continue
            win = padded.intersection(extent)
            values = src.read(1, window=win, masked=True).filled(0)
            rows, cols = np.where(np.isfinite(values) & (values > 0))
            east, north = rio.transform.xy(src.window_transform(win), rows, cols)
            lon, lat = convert.transform(east, north)
            keep = (lon >= w) & (lon <= e) & (lat >= s) & (lat <= n)
            for i in np.flatnonzero(keep):
                key = east[i], north[i]
                value = (lon[i]-LON0)*XK, (LAT0-lat[i])*ZK, float(values[rows[i], cols[i]])
                if key in grid:
                    duplicates += 1
                    if grid[key] != value:
                        raise ValueError(f'Different values for one pixel at {key}')
                grid[key] = value
    print(f'CNBH {len(grid)} positive centers. {duplicates} repeated centers removed.', file=sys.stderr)
    return np.asarray(list(grid.values())).T


def footprints(root, bounds=BOUNDS):
    path = check_file(root, GLO, DIGEST)
    # Only intersecting features leave GDAL. This release is in WGS 84.
    raw = subprocess.check_output([
        'ogr2ogr', '-f', 'GeoJSON', '-spat', *map(str, bounds), '/vsistdout/',
        '/vsizip/' + str(path.resolve()),
    ])
    rows = json.loads(raw)['features']
    polygons = np.array([shape(f['geometry']) for f in rows])
    polygons = sh.transform(polygons, lambda a: (a-[LON0, LAT0])*[XK, -ZK])
    print(f"3D-GloBFP {len(rows)} outlines in the study window.", file=sys.stderr)
    return sh.make_valid(polygons), [f['properties']['Height'] for f in rows]


def compare_grid(poly, x, z, heights):
    w, s, e, n = poly.bounds
    mask = (x >= w-3) & (x <= e+3) & (z >= s-3) & (z <= n+3)
    x, z, heights = x[mask], z[mask], heights[mask]
    medians, counts = [], []
    for i, j in itertools.product((-3, 0, 3), repeat=2):
        sample = heights[sh.contains_xy(poly, x-i, z-j)]
        counts.append(sample.size)
        median = round(float(np.median(sample)), 2) if sample.size else None
        if median is not None:
            medians.append(median)
        if i == j == 0:
            count, center = sample.size, median
    return (count, center, min(counts), max(counts), len(medians),
            min(medians, default=None), max(medians, default=None))


def compare_shape(poly, index, shapes, elevations):
    best, height = 0, None
    for k in index.query(poly, predicate='intersects'):
        overlap = poly.intersection(shapes[k]).area
        ratio = overlap / (poly.area + shapes[k].area - overlap)
        if ratio > best:
            best = ratio
            height = elevations[k]
    # Store the best overlap even on a miss, but discard the height in
    # that case. No nearest centroid fallback or cross-wing averaging.
    return round(best, 5), round(height, 2) if best >= .7 and height and height > 0 else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    root = parser.parse_args().folder
    grid = pixel_centers(root)
    shapes, elevations = footprints(root)
    index = sh.STRtree(shapes)
    buildings = json.loads((ROOT/'public/data/layout.json').read_text())['buildings']
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['id', 'name', 'model_m', 'centers', 'median_m', 'min_n', 'max_n',
                     'usable_offsets', 'min_median_m', 'max_median_m', 'max_iou', 'bfp_m'])
    for b in buildings:
        poly = sh.Polygon(b['plan'][0], b['plan'][1:])
        if not poly.is_valid:
            raise ValueError(f"Invalid scene footprint {b['id']}")
        writer.writerow([b['id'], b['name'], b['height'], *compare_grid(poly, *grid),
                         *compare_shape(poly, index, shapes, elevations)])


if __name__ == '__main__':
    main()
