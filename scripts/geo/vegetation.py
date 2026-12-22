"""Check or reconstruct the 10 m vegetation weights for Jiang'an campus.

The default check uses only the derived PNG, source metadata and campus map.
An explicit --upstream reads nine small windows. No raw imagery is published.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
from pyproj import Transformer
import shapely as sh
from shapely import affinity

from extract import DATA, LON0, LAT0, XK, ZK


FOLDER = DATA / 'vegetation'
META = json.loads((FOLDER / 'sources.json').read_bytes())
SOURCE, OUTPUT = META['input'], META['output']
FILE = FOLDER / OUTPUT['name']
BANDS = {'B04': ('red', 10), 'B08': ('nir', 10), 'SCL': ('scl', 20),
         'B03': ('B03', 10), 'B11': ('B11', 20)}


def grid_centres(output=OUTPUT):
    x = output['west'] + (np.arange(output['width']) + .5) * output['step']
    z = output['north'] + (np.arange(output['height']) + .5) * output['step']
    return np.meshgrid(x, z)


def fetch_window(url, resolution, source=SOURCE):
    import os
    import ssl
    # Respect the host CA bundle before importing Rasterio. Some wheels
    # otherwise configure their own certifi bundle and ignore SSL_CERT_FILE.
    ca = ssl.get_default_verify_paths().cafile
    if ca:
        os.environ.setdefault('GDAL_CURL_CA_BUNDLE', ca)
    import rasterio as rio
    from rasterio.windows import Window

    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',
                 CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_TIMEOUT='45'):
        with rio.open(url) as src:
            assert src.crs.to_string() == source['projection']
            assert src.count == 1 and src.res == (resolution, resolution)
            row, col = src.index(source['west'], source['north'])
            window = Window(col, row, source['widthMetres'] // resolution,
                            source['heightMetres'] // resolution)
            transform = src.window_transform(window)
            assert transform.c == source['west'] and transform.f == source['north']
            assert transform.a == -transform.e == resolution
            assert transform.b == transform.d == 0
            return src.read(1, window=window)


def window(scene, band, directory, source=SOURCE):
    suffix, resolution = BANDS[band]
    if directory is not None:
        path = directory / f"{scene['id']}_{suffix}.npy"
        arr = np.load(path, allow_pickle=False)
    else:
        arr = fetch_window(scene['path'] + band + '.tif', resolution, source)
    assert arr.shape == (source['heightMetres'] // resolution, source['widthMetres'] // resolution)
    arr = arr.astype('u1' if band == 'SCL' else '<u2', copy=False)
    if hashlib.sha256(arr.tobytes()).hexdigest() != scene['sha256'][band]:
        raise ValueError(f"Review changed source window before use: {scene['id']} {band}")
    return arr


def ndvi(scene, directory, source=SOURCE):
    values = [window(scene, band, directory, source) for band in ('B04', 'B08', 'SCL')]
    return band_index(scene, *values, source=source)


def band_index(scene, red, nir, scl, source=SOURCE):
    # These specific COGs have the BOA offset already applied. The red versus
    # cached TCI fit and sample range were cross-checked. See VEGETATION.md.
    assert scene['earthsearch:boa_offset_applied'] and scene['redTCICorrelation'] > .999
    red, nir = red.astype(np.float64), nir.astype(np.float64)
    valid = np.isin(scl, source['validSCL']).repeat(2, axis=0).repeat(2, axis=1)
    valid &= (red > 0) & (nir > 0)
    values = np.full(red.shape, np.nan)
    np.divide(nir - red, nir + red, where=valid, out=values)
    return values


def reproject(grid, source=SOURCE, output=OUTPUT):
    # The projected UTM rows are slightly rotated relative to the campus.
    # Transform each output pixel centre instead of assuming a common north.
    x, z = grid_centres(output)
    transform = Transformer.from_crs(4326, source['projection'], always_xy=True)
    easting, northing = transform.transform(LON0 + x / XK, LAT0 - z / ZK)
    col = (easting - source['west']) / 10 - .5
    row = (source['north'] - northing) / 10 - .5
    assert col.min() >= 0 and col.max() < grid.shape[1] - 1
    assert row.min() >= 0 and row.max() < grid.shape[0] - 1
    j, i = np.floor(col).astype(int), np.floor(row).astype(int)
    dx, dz = col - j, row - i
    return ((1 - dx) * (1 - dz) * grid[i, j] + dx * (1 - dz) * grid[i, j + 1]
            + (1 - dx) * dz * grid[i + 1, j] + dx * dz * grid[i + 1, j + 1])


def build(directory):
    stack = np.stack([ndvi(scene, directory) for scene in META['scenes']])
    counts = np.bincount(np.isfinite(stack).sum(axis=0).ravel(), minlength=4)
    assert counts.tolist() == [0, 772, 1956, 65528]
    print('Source pixels with 0, 1, 2 or 3 valid observations:', counts.tolist())
    values = reproject(np.nanmedian(stack, axis=0))
    assert np.isfinite(values).all()
    return np.rint(255 * np.clip((values - .15) / .70, 0, 1)).astype(np.uint8)


def check(values):
    assert OUTPUT['local'] == dict(lon0=LON0, lat0=LAT0, xk=XK, zk=ZK, x='east', z='south')
    assert values.shape == (206, 308) and values.dtype == np.uint8
    assert hashlib.sha256(values.tobytes()).hexdigest() == OUTPUT['sha256Pixels']
    x, z = grid_centres()
    assert x[0, 0] == -1535 and x[-1, -1] == 1535
    assert z[0, 0] == -1025 and z[-1, -1] == 1025

    features = json.loads((DATA / 'campus.geojson').read_bytes())['features']
    groups = {name: [] for name in ('wood', 'grass', 'park', 'water', 'roofs', 'lake')}
    for f in features:
        t = f['properties']
        g = affinity.affine_transform(sh.geometry.shape(f['geometry']),
                                     [XK, 0, 0, -ZK, -LON0 * XK, LAT0 * ZK])
        if t.get('natural') == 'wood' or t.get('landuse') == 'forest':
            groups['wood'].append(g)
        elif t.get('landuse') == 'grass':
            groups['grass'].append(g)
        elif t.get('leisure') == 'park':
            groups['park'].append(g)
        elif t['layerName'] == 'building':
            groups['roofs'].append(g)
        elif t['layerName'] == 'water':
            groups['water'].append(g)
            if f['id'] == 'r9454822':
                groups['lake'].append(g)
    medians = {}
    exclude = sh.union_all(groups['wood'] + groups['water'])
    for name, inset in [('wood', 5), ('grass', 0), ('park', 0), ('roofs', 8), ('lake', 15)]:
        area = sh.union_all(groups[name]).buffer(-inset)
        if name in ('grass', 'park'):
            area = area.difference(exclude)
        subset = values[sh.contains_xy(area, x, z)]
        medians[name] = int(np.median(subset))
        print(f"{name}: {len(subset)} cells, median weight {medians[name]}/255")
    for kind in ('grass', 'park'):
        assert medians['wood'] > medians[kind] > medians['roofs']
    assert medians['wood'] >= 190 and medians['lake'] <= 8


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Offline snapshot and alignment checks')
    mode.add_argument('--windows', type=Path, help='Directory of previously extracted NumPy windows')
    mode.add_argument('--upstream', action='store_true', help='Read the pinned remote COG windows')
    parser.add_argument('--write', action='store_true', help='Replace the PNG after a verified rebuild')
    args = parser.parse_args()
    if args.write and not (args.upstream or args.windows):
        parser.error('--write requires --windows DIRECTORY or --upstream')
    if args.upstream or args.windows:
        regenerated = build(args.windows)
        check(regenerated)
        if args.write:
            Image.fromarray(regenerated).save(FILE, compress_level=9)
        else:
            with Image.open(FILE) as image:
                assert image.mode == 'L' and image.tobytes() == regenerated.tobytes()
        print('Verified all nine source windows and the derived pixels.')
    else:
        with Image.open(FILE) as image:
            assert image.mode == 'L'
            check(np.asarray(image))
        print('Verified the local vegetation map.')


if __name__ == '__main__':
    main()
