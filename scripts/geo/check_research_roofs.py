"""Check the height sensitivity of the two north-west research roofs.

Usage: python scripts/geo/check_research_roofs.py TIFF_DIR XML_DIR
Inputs are the native B04 and B08 L2A GeoTIFFs and granule angle metadata,
named as in docs/RESEARCH.md. No image export or automated geometry edit.
Contains modified Copernicus Sentinel data 2026.
"""
import argparse
from functools import lru_cache
import json
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np
import rasterio
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, map_coordinates
import shapely as sh

from check_sports_roofs import incidence, LOCAL
from extract import LAT0, LON0, ROOT, XK, ZK

PAIRS = [('S2A_48RVU_20260505_0_L2A', 'S2B_48RVU_20260505_1_L2A'),
         ('S2A_48RVU_20260724_1_L2A', 'S2B_48RVU_20260724_0_L2A')]
HEIGHTS = np.arange(-5, 75)
# Stay on the native 10 m grid. Padding is also used for the broad blur.
E, N = LOCAL.transform(LON0-876/XK, LAT0+420/ZK)
LEFT, TOP = round(E/10)*10-220, round(N/10)*10+220
SIDE = 44


@lru_cache(maxsize=None)
def source(tiffs, xml, label, band):
    with rasterio.open(tiffs / f'{label}_{band}.tif') as ds:
        t = ds.transform
        if ds.crs.to_epsg() != 32648 or (t.a, t.b, t.d, t.e) != (10, 0, 0, -10):
            raise ValueError('Expected native UTM 48N at 10 m')
        col, row = ~t * (LEFT, TOP)
        if abs(round(col)-col)+abs(round(row)-row) > 1e-6:
            raise ValueError('Unexpected grid origin')
        data = ds.read(1, window=Window(round(col), round(row), SIDE, SIDE), masked=True)
        if data.shape != (SIDE, SIDE) or np.ma.getmaskarray(data).any():
            raise ValueError(f'Missing samples for {label} {band}')
    values = np.array(data, dtype=float)
    angles = ET.parse(xml / f'{label}.xml').getroot()
    direction = incidence(angles, band, -876, -420)
    return values-gaussian_filter(values, 1.6), direction


def compare(mask, x, z, tiffs, xml):
    scores = []
    for a, b in PAIRS:
        for band in ('red', 'nir'):
            views = []
            for label in (a, b):
                signal, (dx, dz) = source(tiffs, xml, label, band)
                # Test the same physical footprint in two oblique views.
                sx = x[mask]+dx*HEIGHTS[:, None]
                sz = z[mask]+dz*HEIGHTS[:, None]
                e, n = LOCAL.transform(LON0+sx/XK, LAT0-sz/ZK)
                coords = [(TOP-n)/10-.5, (e-LEFT)/10-.5]
                sample = map_coordinates(signal, coords, order=3)
                views.append((sample-sample.mean(axis=1, keepdims=True)) /
                             np.maximum(15., sample.std(axis=1, keepdims=True)))
            scores.append(np.mean(views[0]*views[1], axis=1))
    score = np.array(scores).mean(axis=0)
    return [int(HEIGHTS[s.argmax()]) for s in scores], int(HEIGHTS[score.argmax()]), score.max()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tiffs', type=Path)
    parser.add_argument('metadata', type=Path)
    args = parser.parse_args()
    layout = json.loads((ROOT/'public/data/layout.json').read_text(encoding='utf-8'))
    plans = {b['id']: b['plan'][0] for b in layout['buildings']}
    rows, cols = np.indices((SIDE, SIDE))
    lon, lat = LOCAL.transform(LEFT+10*(cols+.5), TOP-10*(rows+.5), direction='INVERSE')
    x, z = (lon-LON0)*XK, (LAT0-lat)*ZK
    for key in ('e-nw-research', 'w914372357'):
        polygon = sh.Polygon(plans[key])
        for margin in (-5, -3, 0, 3, 6):
            mask = sh.contains_xy(polygon.buffer(margin), x, z)
            individual, best, peak = compare(mask, x, z, args.tiffs, args.metadata)
            print(key, margin, int(mask.sum()), individual, best, round(float(peak), 3))


if __name__ == '__main__':
    main()
