"""Check the East service POI, SCU Press diagrams, sightlines and Sentinel-2 grid.

See docs/EAST_SERVICE_LOCATION.md. Sampling the same field of view does not
establish either the occupancy or the height of the inferred shop building.
"""
import argparse
from itertools import combinations, product
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
import shapely as sh
from shapely import affinity

from extract import LAT0, LON0, ROOT, XK, ZK

# EPSG:32648. One autumn acquisition per year, all with surface-reflectance
# offsets already applied by the source. Hash B04, B08 and SCL in that order.
LEFT, TOP, RIGHT, BOTTOM = 403960, 3381860, 404320, 3381540
SCENES = {
    'S2A_48RVU_20181108_1_L2A': '62a346cccc3eafa0c45fe7a55fae1791504699fdb9b2c8f082ea93c685fe0167',
    'S2B_48RVU_20191029_1_L2A': 'f13af1b61fd648e80aeeb60531833e3f7c5f9d0a842987873cdd3185733c2d42',
    'S2A_48RVU_20201107_1_L2A': '7ecd9dee9e35f9e8e70c9093912c7faad94c2f2459ac50a07211018bd9bba558',
    'S2B_48RVU_20211117_1_L2A': '714bdf3f200ddf2a8154c5d89e1038045b20734f2eee6383c47948c483665b3b',
    'S2A_48RVU_20221127_0_L2A': '87e7912f98a9bc271dfe158dff3a111eefada8554879159192d4f22772571f11',
    'S2B_48RVU_20231127_0_L2A': 'f0220693b696f18f52c3092e010fa6cc3bc53817eb188ea95f457fb27b2d64b3',
    'S2A_48RVU_20241027_0_L2A': '263fe3ac4d0ac817b357c68e25dbbe47391f20348090ee5a84c45e8c9555ec73',
    'S2C_48RVU_20251201_0_L2A': 'ac66c8b8e521cb00c7adafcd917e2984108dc557b3a94de471a746e92f3b6b23',
    'S2C_48RVU_20261020_0_L2A': 'eec59d47d7e6d0ed280061f5992f3a77721553febb885b02dcea27c681eb3bdd',
}

# Sparse readings from the two SCU Press location diagrams. Pixel coordinates
# use the published image sizes. Do not use schematic maps to adjust geometry.
MARKERS = [('2018', (514, 170)), ('2019', (401.5, 187))]
CONTROLS = {
    'Shuiming': [
        ('r9454823', 19, (417, 315), (340, 258)),
        ('r9454823', 14, (464, 276), (381, 225)),
        ('r9454823', 9, (481, 301), (394, 245)),
        ('r9454823', 4, (434, 336), (355, 276)),
    ],
    'Wenxiang': [
        ('w604433535', 5, (491, 256), (403, 207)),
        ('w604433541', 3, (590, 176), (488, 142)),
    ],
    'Gym': [
        ('w573621755', 13, (568, 325), (472, 265)),
        ('w573621755', 14, (598, 303), (495, 248)),
        ('w573621755', 0, (586, 277), (481, 222)),
    ],
    'Canal': [
        ('w604526845', 0, (522, 296), (426, 239)),
        ('w604526845', 1, (595, 234), (492, 188)),
        ('w604526845', 2, (591, 229), (489, 183)),
        ('w604526845', 3, (516, 289), (423, 236)),
    ],
}


def check_maps(plans, site, three):
    dining = sh.Polygon(plans['w914373394'])
    print('Year, landmarks, pixel RMS and max, marker X/Z, metres from site, East Three, dining')
    for index, (year, marker) in enumerate(MARKERS):
        for size in range(len(CONTROLS), 1, -1):
            for groups in combinations(CONTROLS, size):
                rows = [row for group in groups for row in CONTROLS[group]]
                world = np.array([(*plans[key][corner], 1) for key, corner, *_ in rows])
                pixels = np.array([row[2 + index] for row in rows])
                transform, _, rank, _ = np.linalg.lstsq(world, pixels, rcond=None)
                if rank != 3:
                    raise ValueError(f'Underdetermined landmarks: {groups}')
                residual = np.linalg.norm(world @ transform - pixels, axis=1)
                rms = np.sqrt(np.mean(residual ** 2))
                centre = sh.Point(np.linalg.solve(transform[:2].T, marker - transform[2]))
                distances = [centre.distance(p) for p in (site, three, dining)]
                print(year, '+'.join(groups), f'{rms:.2f}', f'{max(residual):.2f}',
                      f'{centre.x:.1f}', f'{centre.y:.1f}', *(f'{d:.1f}' for d in distances))


def check_sightlines(layout, plans, site, point):
    # Test an envelope of street viewpoints, not a recovered camera pose.
    road = next(w for w in layout['ways'] if w['id'] == 'w484339151')
    a, b = np.array(road['path'][-2:])
    dx, dz = b - a
    normal = np.array([-dz, dx]) / np.linalg.norm(b - a)
    main = sh.Polygon(plans['w604433995'][2:6])
    targets = [*site.exterior.coords[:-1], point.coords[0]]
    lengths, elevations = [], []
    for fraction, offset in product(np.linspace(0, 1, 5), [-3, 0, 3]):
        eye = a + fraction * (b - a) + offset * normal
        for target in targets:
            line = sh.LineString([eye, target])
            section = main.intersection(line)
            lengths.append(section.length)
            if section.length:
                ratio = sh.Point(eye).distance(section) / line.length
                elevations.append(1.90 + (10.91 - 1.90) * ratio)
    print('Lines crossing East Three, total, min/max intersection, max entry height',
          len(elevations), len(lengths), min(lengths), max(lengths), max(elevations, default=None))


def read_bands(cache, tag, fetch):
    import rasterio as rio
    from check_footprint_canopy import S2, verify

    path = cache / f'{tag}.npz'
    if fetch and not path.exists():
        _, tile, date, *_ = tag.split('_')
        prefix = f'{S2}/{tile[3:]}/{date[:4]}/{int(date[4:6])}/{tag}'
        bands = {}
        cache.mkdir(parents=True, exist_ok=True)
        for name, band, step in [('red', 'B04', 10), ('nir', 'B08', 10), ('scl', 'SCL', 20)]:
            with TemporaryDirectory(dir=cache) as tmp:
                target = Path(tmp) / 'window.tif'
                subprocess.run(['gdal_translate', '-q', '--config', 'GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR',
                                '--config', 'GDAL_HTTP_TIMEOUT', '30', '-projwin', str(LEFT), str(TOP),
                                str(RIGHT), str(BOTTOM), f'/vsicurl/{prefix}/{band}.tif', str(target)],
                               check=True)
                with rio.open(target) as src:
                    grid = rio.Affine(step, 0, LEFT, 0, -step, TOP)
                    if src.crs.to_epsg() != 32648 or src.transform != grid:
                        raise ValueError(f'{tag} {band} grid changed')
                    bands[name] = src.read(1)
        verify(b''.join(v.tobytes() for v in bands.values()), SCENES[tag], tag)
        np.savez(path, **bands)
    with np.load(path, allow_pickle=False) as data:
        red, nir, scl = (data[key] for key in ('red', 'nir', 'scl'))
    verify(red.tobytes() + nir.tobytes() + scl.tobytes(), SCENES[tag], tag)
    valid = np.isin(scl, [4, 5, 6]).repeat(2, 0).repeat(2, 1)
    red = red.astype(float)
    return (nir - red) / np.maximum(nir + red, 1), valid


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / 'artifacts/east-service')
    parser.add_argument('--fetch', action='store_true')
    parser.add_argument('--maps-only', action='store_true', help='Skip satellite data')
    args = parser.parse_args()

    features = json.loads((ROOT / 'data/geo/campus.geojson').read_bytes())['features']
    node = next(f for f in features if f['id'] == 'n8855606972')
    lon, lat = node['geometry']['coordinates']
    point = sh.Point((lon - LON0) * XK, (LAT0 - lat) * ZK)
    layout = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    plans = {f['id']: f['plan'][0] for f in [*layout['areas'], *layout['buildings']]}
    site, one, three = (sh.Polygon(plans[key]) for key in ('e-east-services', 'w573626727', 'w604433995'))
    print('Node name and type', node['properties']['name'], node['properties']['shop'])
    print('POI X/Z, area, inside, clearance to outline',
          point.x, point.y, site.area, site.contains(point), point.distance(site.exterior))
    for name, geom in [('one', one), ('three', three)]:
        print('distance to', name, 'from footprint and POI', site.distance(geom), point.distance(geom))

    check_maps(plans, site, three)
    check_sightlines(layout, plans, site, point)
    if args.maps_only:
        return

    from check_footprint_canopy import local

    east = np.arange(LEFT, RIGHT, 10)
    north = np.arange(TOP, BOTTOM, -10)
    x, z = local(32648, *np.meshgrid(east + 5, north - 5))
    site_cells = sh.contains_xy(site, x, z)
    # Use true projected corners, not an axis-aligned square in the local frame.
    u, v = local(32648, *np.meshgrid(np.append(east, RIGHT), np.append(north, BOTTOM)))
    for i, j in np.argwhere(site_cells):
        cell = sh.Polygon([(u[a, b], v[a, b]) for a, b in
                          [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]])
        print('Cell centre X/Z, POI distance, fraction inside',
              x[i, j], z[i, j], point.distance(sh.Point(x[i, j], z[i, j])),
              cell.intersection(site).area / cell.area)

    masks = [sh.contains_xy(affinity.translate(site, dx, dz), x, z)
             for dx, dz in product([-3, 0, 3], repeat=2)]
    reference = sh.contains_xy(one, x, z)
    print('Scene, NDVI at site centres, site median, shift min/max, East One median (valid cells)')
    for tag in SCENES:
        ndvi, ok = read_bands(args.cache, tag, args.fetch)
        if not np.all(ok[site_cells]) or not all(np.any(ok & mask) for mask in [*masks, reference]):
            raise ValueError(f'{tag} missing reference pixels')
        shifted = [np.median(ndvi[mask & ok]) for mask in masks]
        print(tag, np.round(ndvi[site_cells], 3), f'{np.median(ndvi[site_cells]):.3f}',
              f'{min(shifted):.3f}', f'{max(shifted):.3f}',
              f'{np.median(ndvi[reference & ok]):.3f}', int((reference & ok).sum()))


if __name__ == '__main__':
    main()
