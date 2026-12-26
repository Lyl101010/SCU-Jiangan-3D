"""Read-only historical canopy/footprint sensitivity check. See docs/FOOTPRINT_EVIDENCE.md."""
import argparse
from hashlib import sha256
from itertools import product
import json
from math import cos, radians, sin, tan
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from pyproj import Transformer
import rasterio as rio
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, map_coordinates
import shapely as sh
from shapely import affinity

from extract import LAT0, LON0, ROOT, XK, ZK

CHM = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3'
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/48/R'
TILE = '1320300311'
DATE_HASH = 'bd9beb43ab23a73e89a61c9a1eff17c554b39edf0f2e098118a15a9058829125'
CANOPY_HASH = 'ceae960cb75da74c5ef423d176be39d3a0e36cf3da16e1415c339f3ce292f871'
# Hash the C-order B04, B08, SCL arrays in that order. Sun angles in degrees
# from the matching Earth Search STAC item's view:sun_azimuth and view:sun_elevation.
SUMMER = {
    'S2A_48RVU_20190815_1_L2A': 'f4fe5184eb1bb8a3420a3b33ffbc306f9819efac8622bea62a4964ebeb8c3130',
    'S2B_48RUU_20190823_1_L2A': '0ed39a687ad5c17d5a53876f328206e9d348555f6bcf3ceb92539e1ed05fd06b',
}
WINTER = {
    'S2B_48RVU_20200107_1_L2A': '378e5192f036c29a22bb13e09900e31e36de8f2f3003b6c9e1f662b5a5cb373e',
    'S2B_48RVU_20210111_1_L2A': 'c85b3af08009a345beb954482650144022b147d3060d43cdf762f8e593fdb5db',
    'S2A_48RVU_20230106_0_L2A': 'f5fb6ddbfd790e93220d0ffe365ef106a6870304df148e1a536c1eacc2fbf4ea',
}
ANGLES = [(158.123015460985, 34.0855738117344), (157.341062209431, 34.5544945661078),
          (158.270346116657, 34.0350336443196)]
TARGETS = ('e-east-services', 'e-east-annex', 'w599537884', 'w599652563', 'w599535946', 'w599535947')
TOWERS = ('w923118807', 'w923118700', 'w956998276', 'w956998274', 'w956998275')


def verify(payload, digest, label):
    if sha256(payload).hexdigest() != digest:
        raise ValueError(f'{label}: SHA-256 mismatch, recheck the dataset before comparing')


def local(epsg, east, north):
    lon, lat = Transformer.from_crs(epsg, 4326, always_xy=True).transform(east, north)
    return (lon - LON0) * XK, (LAT0 - lat) * ZK


def canopy(cache, fetch):
    dates = cache / 'chm2meta.geojson'
    if fetch and not dates.exists():
        with urlopen(f'{CHM}/metadata/{TILE}.geojson', timeout=60) as response:
            raw = response.read()
        verify(raw, DATE_HASH, dates)
        dates.write_bytes(raw)
    raw = dates.read_bytes()
    verify(raw, DATE_HASH, dates)
    path = cache / 'chm2.tif'
    if fetch and not path.exists():
        win = Window(26010, 20075, 1400, 1084)
        with rio.open(f'{CHM}/chm/{TILE}.tif') as src:
            raster = src.read(1, window=win)
            verify(raster.tobytes(), CANOPY_HASH, path)
            with rio.open(path, 'w', driver='GTiff', height=win.height, width=win.width,
                          count=1, crs=src.crs, transform=src.window_transform(win),
                          dtype=raster.dtype, compress='deflate') as out:
                out.write(raster, 1)
    with rio.open(path) as src:
        raster = src.read(1)
        verify(raster.tobytes(), CANOPY_HASH, path)
        a = src.transform
        expected = (1.1943285669559, 0, 11576113.238219544, 0, -1.1943285669559, 3576513.634363303)
        if (src.crs.to_epsg() != 3857 or raster.shape != (1084, 1400)
                or not np.allclose(a[:6], expected, rtol=0, atol=1e-7)):
            raise ValueError('CHMv2 window grid changed')
        extent = sh.box(*Transformer.from_crs(3857, 4326, always_xy=True).transform_bounds(*src.bounds))
        east = a.c + a.a * (np.arange(src.width) + 0.5)
        north = a.f + a.e * (np.arange(src.height) + 0.5)
    coverage = [sh.geometry.shape(f['geometry']) for f in json.loads(raw)['features']
                if f['properties']['acq_date'] == '2019-08-16']
    if not sh.union_all(coverage).covers(extent):
        raise ValueError('CHMv2 window not fully covered by 2019-08-16 acquisition')
    x, _ = local(3857, east, np.full_like(east, north.mean()))
    _, z = local(3857, np.full_like(north, east.mean()), north)
    print('CHMv2 2019-08-16, center bounds X/Z and steps (m)',
          np.round([x[0], x[-1], z[0], z[-1], np.diff(x).mean(), np.diff(z).mean()], 4))
    return raster, x, z


def sentinel(cache, fetch, tag, digest):
    _, tile, date, *_ = tag.split('_')
    prefix = f'{S2}/{tile[3:]}/{date[:4]}/{int(date[4:6])}/{tag}'
    arrays = []
    for name, band, size in [('red', 'B04', 10), ('nir', 'B08', 10), ('scl', 'SCL', 20)]:
        path = cache / f'{tag}_{name}.npy'
        if fetch and not path.exists():
            with rio.open(f'{prefix}/{band}.tif') as src:
                row, col = src.index(402420, 3382340)
                win = Window(col, row, 3160 // size, 2160 // size)
                grid = rio.Affine(size, 0, 402420, 0, -size, 3382340)
                if src.crs.to_epsg() != 32648 or src.window_transform(win) != grid:
                    raise ValueError(f'{tag} {band} grid changed')
                np.save(path, src.read(1, window=win))
        a = np.load(path, allow_pickle=False)
        if a.shape != (2160 // size, 3160 // size):
            raise ValueError(f'{tag} {band} window changed')
        arrays.append(a)
    verify(b''.join(a.tobytes() for a in arrays), digest, tag)
    red, nir, scl = arrays
    valid = np.isin(scl, [4, 5, 6]).repeat(2, 0).repeat(2, 1)
    ndvi = (nir.astype('float32') - red) / np.maximum(nir.astype('float32') + red, 1)
    return ndvi, nir, valid


def offsets(canopy_grid, coarse_grid, summer, campus):
    h, x, z = canopy_grid
    xx, zz = coarse_grid
    inside = (sh.contains_xy(campus, xx, zz) & (xx > x[0] + 30) & (xx < x[-1] - 30)
              & (zz > z[0] + 30) & (zz < z[-1] - 30))
    regions = {'all': inside, 'E': inside & (xx > 0) & (zz < -300),
               'NW': inside & (xx < -160) & (zz < -300)}
    weights = {}
    for tag, (ndvi, _, valid) in summer.items():
        for name, region in regions.items():
            mask = region & valid
            values = ndvi[mask] - ndvi[mask].mean()
            weights[tag, name] = (mask[inside], values / np.linalg.norm(values))
    smooth = gaussian_filter((h >= 5).astype('float32'), 5.5)
    cols = (xx[inside] - x[0]) / np.diff(x).mean()
    rows = (zz[inside] - z[0]) / np.diff(z).mean()
    shifts = np.arange(-16, 17)
    scores = {k: [] for k in weights}
    for dz in shifts:
        coords = np.stack(np.broadcast_arrays(rows + dz, cols + shifts[:, None]))
        samples = map_coordinates(smooth, coords, order=1)
        for key, (mask, w) in weights.items():
            y = samples[:, mask]
            y -= y.mean(axis=1, keepdims=True)
            scores[key].append(y @ w / np.linalg.norm(y, axis=1))
    found = [(0, 0)]
    for (tag, name), values in scores.items():
        r = np.array(values)
        j, i = np.unravel_index(r.argmax(), r.shape)
        print(tag, name, weights[tag, name][0].sum(), 'r raw/best', np.round([r[16, 16], r[j, i]], 4),
              'lookup (col,row)', shifts[i], shifts[j])
        if name == 'all':
            found.append((int(shifts[i]), int(shifts[j])))
    return found


def report(canopy_grid, coarse_grid, summer, plans, shifts):
    h, x, z = canopy_grid
    trials = [(i + dx, j + dz) for i, j in shifts[1:] for dx, dz in product([-3, 0, 3], repeat=2)]

    def fraction(g, cases):
        west, north, east, south = g.bounds
        c, r = np.meshgrid(np.flatnonzero((x >= west) & (x <= east)),
                           np.flatnonzero((z >= north) & (z <= south)))
        mask = sh.contains_xy(g, x[c], z[r])
        cols, rows = c[mask], r[mask]
        if not len(rows) or min(cols.min(), rows.min(), len(x)-cols.max(), len(z)-rows.max()) < 20:
            raise ValueError('Sample near or beyond CHMv2 window edge')
        return len(rows), np.array([100 * np.mean(h[rows + j, cols + i] >= 5) for i, j in cases])

    for key in TARGETS:
        g = plans[key]
        n, main = fraction(g, shifts)
        _, jitter = fraction(g, trials)
        _, outer = fraction(g.buffer(6) - g, shifts)
        mask = sh.contains_xy(g, *coarse_grid)
        print(key, n, 'raw/A/B %', main.round(1), 'range', jitter.round(1).min(), jitter.round(1).max(),
              'outer 6m %', outer.round(1), 'NDVI n/median',
              [(int((mask & ok).sum()), round(float(np.median(nd[mask & ok])), 3))
               for nd, _, ok in summer.values()])
    for key, side in zip(TOWERS, (3, 3, 7)):
        g = plans[key]
        a, b = g.exterior.coords[side:side + 2]
        v = np.subtract(b, a)
        normal = np.array([-v[1], v[0]]) / np.linalg.norm(v)
        if g.contains(sh.Point(np.add(a, b) / 2 + 0.5 * normal)):
            normal *= -1
        strip = sh.Polygon([a, b, b + 10 * normal, a + 10 * normal]) - g
        n, rates = fraction(strip, shifts)
        print(key, 'side', side, a, b, 'strip 10m', n, rates.round(1))
    saplings = json.loads((ROOT / 'data/east-court.json').read_bytes())['saplings']
    for east, south, height, _ in saplings:
        c, r = np.argmin(abs(x - east)), np.argmin(abs(z - south))
        peaks = [int(h[r+j-2:r+j+3, c+i-2:c+i+3].max()) for i, j in shifts]
        print('sapling X/Z/model/moving peaks', east, south, height, peaks)


def winter_test(coarse_grid, winter, plans):
    def sweep(g, offset):
        coords = list(g.exterior.coords)
        pieces = [g, affinity.translate(g, *offset)]
        for a, b in zip(coords, coords[1:]):
            pieces.append(sh.Polygon([a, b, b + offset, a + offset]))
        return sh.union_all(pieces)

    sun = [np.array([-sin(radians(a)), cos(radians(a))]) / tan(radians(e)) for a, e in ANGLES]
    built = sh.union_all([plans[k] for k in (*TOWERS, 'w914373394')]).buffer(5)
    for key in TOWERS:
        g = plans[key]
        zone = (sh.intersection_all([sweep(g, 50 * v) for v in sun]) - built).buffer(-2)
        zone -= sh.union_all([sweep(plans[k], 54 * v) for k in TOWERS if k != key for v in sun]).buffer(2)
        for label, geom in [('shadow', zone), ('outer15m', g.buffer(15) - g)]:
            mask = sh.contains_xy(geom, *coarse_grid)
            print(key, label, 'winter n/median B08',
                  [(int((mask & ok).sum()), float(np.median(nir[mask & ok])))
                   for _, nir, ok in winter.values()])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / 'artifacts/footprint-canopy')
    parser.add_argument('--fetch', action='store_true', help='Fetch missing public windows anonymously')
    args = parser.parse_args()
    if args.fetch:
        args.cache.mkdir(exist_ok=True, parents=True)
    layout = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    plans = {b['id']: sh.Polygon(b['plan'][0], b['plan'][1:]) for b in layout['buildings']}
    boundary = next(a['plan'] for a in layout['areas'] if a['layer'] == 'campus')
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                 GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO', GDAL_HTTP_MULTIRANGE='SERIAL'):
        fine = canopy(args.cache, args.fetch)
        summer = {k: sentinel(args.cache, args.fetch, k, v) for k, v in SUMMER.items()}
        winter = {k: sentinel(args.cache, args.fetch, k, v) for k, v in WINTER.items()}
    rows, cols = np.mgrid[0:216, 0:316]
    coarse = local(32648, 402425 + cols * 10, 3382335 - rows * 10)
    shifts = offsets(fine, coarse, summer, sh.Polygon(boundary[0], boundary[1:]))
    report(fine, coarse, summer, plans, shifts)
    winter_test(coarse, winter, plans)


if __name__ == '__main__':
    main()
