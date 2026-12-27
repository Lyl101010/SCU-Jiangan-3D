"""Check the East service POI, SCU schematics, sightlines and vegetation.

See docs/EAST_SERVICE_LOCATION.md. Sampling the same field of view does not
establish either the occupancy or the height of the independent footprint.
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

# SCU's oblique schematic, 1610 x 1080 viewport. Ground corners rather than
# roof outlines. OSM POI, independent outline and low wing are all held out.
GIS_CORNERS = {
    '1': [('w573626727', 2, 1032, 379), ('w573626727', 3, 1121, 386.5)],
    '2': [('w573626705', 2, 1002, 415), ('w573626705', 3, 1111, 423)],
    '3': [('w604433995', 4, 988, 452.5), ('w604433995', 5, 1100, 463)],
    # More distant controls from docs/EAST_SEVEN.md for sensitivity only.
    '6': [('w956998276', 4, 1132, 262.5), ('w956998276', 5, 1175, 266.5),
          ('w956998276', 6, 1176, 296.5)],
    '7': [('w956998275', 2, 1011, 280.5), ('w956998275', 3, 1042, 282.5),
          ('w956998275', 4, 1052, 255.5), ('w956998275', 5, 1103, 259.5)],
}
TIP = np.array([1142.5, 389.])
# The second view zooms the same cart and nearby walls, not a second survey.
ZOOM_TIP = (935, 129)
ZOOM_SECTIONS = {
    'path': [(931, 157), (945, 157), (904, 226), (919, 226), (888, 267), (904, 267)],
    'path (south)': [(883, 279), (899, 279)],
    'light paving 1': [(900, 279), (916, 279)],
    'trees 1': [(917, 279), (929, 279)],
    'light paving 2': [(930, 279), (944, 279)],
    'trees 2': [(945, 279), (959, 279)],
    'light paving 3': [(960, 279), (977, 279)],
    'road edge': [(979, 279)],
    'south of rows': [(900, 294), (950, 294), (900, 310), (900, 327)],
}


def unzoom(pixels):
    return (np.asarray(pixels) + [1350, 650]) / 2


def wall_frame(plans):
    origin, end = np.asarray(plans['w604433995'])[[0, 7]]
    along = (end - origin) / np.linalg.norm(end - origin)
    # As in src/core/eastThirdPlan.ts. Street is on the positive v side.
    return origin, np.column_stack([along, [along[1], -along[0]]])


def check_gis(plans, site, point, three, road):
    origin, basis = wall_frame(plans)
    corners = (np.asarray(site.exterior.coords[:-1]) - origin) @ basis
    print('POI wall u/v', ((np.array(point.coords[0]) - origin) @ basis).round(3),
          'site min/max u/v', corners.min(0).round(2), corners.max(0).round(2))
    path = (np.asarray(road['path']) - origin) @ basis
    # Compare the mapped drive to the south section of the schematic.
    for start, end in zip(path, path[1:]):
        if min(start[0], end[0]) <= 95 < max(start[0], end[0]):
            slope = (end[1] - start[1]) / (end[0] - start[0])
            centre = start[1] + slope*(95 - start[0])
            edge = centre - road['width'] * np.hypot(1, slope)/2
            print('Street at u=95, centre v and near edge v', np.round([centre, edge], 2))
            break
    else:
        raise ValueError('No street segment at the south section')
    print('GIS groups, pixel RMS/max, held-out wing corner error (px), '
          'cart u/v, X/Z, distances to wing, site, POI (m)')
    samples = []
    for keys in ('123', '12', '13', '23', '12367'):
        rows = [row for key in keys for row in GIS_CORNERS[key]]
        world = np.asarray([plans[k][i] for k, i, _, _ in rows])
        pixels = np.array([row[2:] for row in rows])
        design = np.column_stack([(world - origin) @ basis, np.ones(len(rows))])
        mat, _, rank, _ = np.linalg.lstsq(design, pixels, rcond=None)
        if rank < 3:
            raise ValueError(f'Underdetermined GIS controls: {keys}')
        inverse = np.linalg.inv(mat[:2])
        residual = np.linalg.norm(design @ mat - pixels, axis=1)
        tip = (np.asarray(plans['w604433995'][7]) - origin) @ basis
        held = np.linalg.norm(tip @ mat[:2] + mat[2] - unzoom((875, 278)))
        uv = (TIP - mat[2]) @ inverse
        loc = origin + basis @ uv
        marks = [sh.Point(loc).distance(g) for g in (three, site, point)]
        print(keys, f'{np.sqrt(np.mean(residual**2)):.2f}', f'{max(residual):.2f}', f'{held:.2f}',
              uv.round(2), loc.round(2), np.round(marks, 2))
        for delta in product([-2, 0, 2], repeat=2):
            test = (TIP + delta - mat[2]) @ inverse
            p = sh.Point(origin + basis @ test)
            samples.append([*test, p.distance(three), p.distance(site), p.distance(point)])
        if keys == '123':
            print('Row vector [u,v,1] @ matrix -> pixels', mat.round(5))
            print('Wide and zoom cart centres in u/v',
                  ((np.array([[1142.5, 374.5], unzoom([935, 114.5])]) - mat[2]) @ inverse).round(2))
            print('Zoom cart tip u/v', ((unzoom(ZOOM_TIP) - mat[2]) @ inverse).round(2))
            print('Zoom reference sections in u/v')
            for label, points in ZOOM_SECTIONS.items():
                values = (unzoom(points) - mat[2]) @ inverse
                print(label, ' '.join(f'({u:.1f},{v:.1f})' for u, v in values))
    print('GIS fits x 3 x 3 offsets, extrema of u/v and distances to wing, site, POI',
          len(samples), np.round(np.min(samples, 0), 2), np.round(np.max(samples, 0), 2))


# Equal definitions for the 2019 CHMv2 and 2026 vegetation comparison.
# The last break rounds the 101.81 m wall to the nearest metre.
SEGMENTS = ((0, 40), (40, 70), (70, 102))


def street_zones(u, v):
    return [(u >= lo) & (u < hi) & (v >= 8) & (v < 28) for lo, hi in SEGMENTS]


def check_canopy(plans, cache, fetch):
    from PIL import Image
    import rasterio as rio
    from check_footprint_canopy import canopy

    origin, basis = wall_frame(plans)
    with Image.open(ROOT / 'data/geo/vegetation/weights.png') as image:
        if image.size != (308, 206) or image.mode != 'L':
            raise ValueError('Check docs/VEGETATION.md for the new vegetation grid')
        grid = np.array(image)
    row, col = np.indices(grid.shape)
    u, v = ((np.column_stack([10 * col.ravel() - 1535, 10 * row.ravel() - 1025]) - origin) @ basis).T
    print('2026 vegetation weights, count and median in north, middle, south',
          [(int(m.sum()), float(np.median(grid.ravel()[m]))) for m in street_zones(u, v)])
    if fetch:
        cache.mkdir(exist_ok=True, parents=True)
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                 GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO'):
        heights, x, z = canopy(cache, fetch)
    # Work on native cell centres. A lookup offset moves only the sampled
    # canopy grid. It never shifts the buildings or the source sightlines.
    rect = np.array(list(product([0, 102], [0, 34]))) @ basis.T + origin
    cols = np.flatnonzero((x >= rect[:, 0].min()) & (x <= rect[:, 0].max()))
    rows = np.flatnonzero((z >= rect[:, 1].min()) & (z <= rect[:, 1].max()))
    c, r = np.meshgrid(cols, rows)
    u, v = ((np.column_stack([x[c].ravel(), z[r].ravel()]) - origin) @ basis).T
    keep = (u >= 0) & (u < 102) & (v >= 0) & (v < 34)
    c, r = c.ravel()[keep], r.ravel()[keep]
    u, v = u[keep], v[keep]
    bands = v.astype(int)
    count = np.bincount(bands, minlength=34)
    if np.any(count == 0) or c.max() + 7 >= len(x) or r.max() + 11 >= len(z):
        raise ValueError('Wall profile outside the checked CHMv2 window')
    zones = street_zones(u, v)

    def profile(dx, dz):
        h = heights[r + dz, c + dx]
        mean = np.bincount(bands, weights=h) / count
        smoothed = np.convolve(mean, np.ones(3)/3, mode='valid')
        maxima = np.flatnonzero((smoothed[:-2] < smoothed[1:-1]) &
                                (smoothed[1:-1] >= smoothed[2:])) + 1
        if len(maxima) < 2:
            raise ValueError(f'No two local peaks at lookup offset {(dx, dz)}')
        i, j = sorted(maxima[np.argsort(smoothed[maxima])[-2:]])
        return [i + 1.5, j + 1.5, j - i, *(float(np.mean(h[m])) for m in zones)]

    print('2019 CHMv2 cells per zone', [int(m.sum()) for m in zones])
    print('Offset east/south, two strongest smoothed peaks (v), gap, mean heights by zone (m)')
    # See docs/FOOTPRINT_EVIDENCE.md for the whole-window and east-only offsets.
    for dx, dz in ((0, 0), (3, 6), (3, 8), (4, 8)):
        print(dx, dz, np.round(profile(dx, dz), 3))
    trials = [profile(x0 + dx, z0 + dz) for x0, z0 in ((3, 6), (4, 8))
              for dx, dz in product([-3, 0, 3], repeat=2)]
    print('18 lookup perturbations, min/max', np.round(np.min(trials, 0), 3),
          np.round(np.max(trials, 0), 3))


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
    parser.add_argument('--canopy-cache', type=Path,
                        help='Also check 2019 canopy and 2026 vegetation using this CHMv2 cache')
    args = parser.parse_args()
    if args.maps_only and args.canopy_cache:
        parser.error('--maps-only excludes the optional canopy check')

    features = json.loads((ROOT / 'data/geo/campus.geojson').read_bytes())['features']
    node = next(f for f in features if f['id'] == 'n8855606972')
    lon, lat = node['geometry']['coordinates']
    point = sh.Point((lon - LON0) * XK, (LAT0 - lat) * ZK)
    layout = json.loads((ROOT / 'public/data/layout.json').read_bytes())
    plans = {f['id']: f['plan'][0] for f in [*layout['areas'], *layout['buildings']]}
    site, one, three = (sh.Polygon(plans[key]) for key in ('e-east-services', 'w573626727', 'w604433995'))
    tags = node['properties']
    print('Node name, type, version and date', tags['name'], tags['shop'],
          tags['osmVersion'], tags['osmUpdated'])
    print('POI X/Z, area, inside, clearance to outline',
          point.x, point.y, site.area, site.contains(point), point.distance(site.exterior))
    for name, geom in [('one', one), ('three', three)]:
        print('distance to', name, 'from footprint and POI', site.distance(geom), point.distance(geom))

    road = next(w for w in layout['ways'] if w['id'] == 'w573626553')
    check_gis(plans, site, point, three, road)
    check_maps(plans, site, three)
    check_sightlines(layout, plans, site, point)
    if args.maps_only:
        return

    from check_footprint_canopy import local

    east = np.arange(LEFT, RIGHT, 10)
    north = np.arange(TOP, BOTTOM, -10)
    x, z = local(32648, *np.meshgrid(east + 5, north - 5))
    site_cells = sh.contains_xy(site, x, z)
    origin, basis = wall_frame(plans)
    uv = (np.stack([x, z], axis=-1) - origin) @ basis
    zones = street_zones(uv[..., 0], uv[..., 1])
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
    print('Scene, NDVI at site centres, site median, shift min/max, East One median '
          '(valid cells), street N/M/S medians (valid cells)')
    for tag in SCENES:
        ndvi, ok = read_bands(args.cache, tag, args.fetch)
        if not np.all(ok[site_cells]) or not all(np.any(ok & mask) for mask in [*masks, reference]):
            raise ValueError(f'{tag} missing reference pixels')
        shifted = [np.median(ndvi[mask & ok]) for mask in masks]
        street = [f'{np.median(ndvi[m & ok]):.3f} ({int((m & ok).sum())})' if np.any(m & ok)
                  else 'NA (0)' for m in zones]
        print(tag, np.round(ndvi[site_cells], 3), f'{np.median(ndvi[site_cells]):.3f}',
              f'{min(shifted):.3f}', f'{max(shifted):.3f}',
              f'{np.median(ndvi[reference & ok]):.3f}', int((reference & ok).sum()), *street)
    if args.canopy_cache:
        check_canopy(plans, args.canopy_cache, args.fetch)


if __name__ == '__main__':
    main()
