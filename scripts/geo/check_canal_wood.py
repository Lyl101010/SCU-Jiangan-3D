"""Compare canopy cover near the west canal with the site's own crowns.

Shapely operations and the sampling grid use local metres. Include --cache
to check the historical CHMv2 and five Sentinel-2 windows from the nearby
entrance study. These observations are not surveys of individual trees.
"""
import argparse
from itertools import product
import json
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as sh

from canal_garden import point, root


def areas():
    layout = json.loads((root/'public/data/layout.json').read_text())

    def polygon(ident):
        ring, *holes = next(a['plan'] for a in layout['areas'] if a['id'] == ident)
        return sh.Polygon(ring, holes)

    wood = polygon('w953475816')
    grass = polygon('w953475815')
    # Isolate a patch of grass between the ring road and the woods.
    window = sh.Polygon([point(u, v) for u, v in
                         [(-149, 49), (-48, 49), (-48, 132), (-149, 132)]])
    inner = wood.buffer(-7)
    west = inner.intersection(sh.Polygon([point(u, v) for u, v in
                                          [(-120, 22), (20, 22), (20, 155), (-120, 155)]]))
    return {'wood': wood, 'core': inner, 'west': west,
            'verge': grass.intersection(window).difference(wood.buffer(3))}


def cover(trees, x, z):
    # Orthographic estimate using the distant top quads with no wind,
    # special pruning, perspective, texture filtering or close-up branches.
    alpha = np.asarray(Image.open(root/'public/data/crowns.webp').getchannel('A'))
    tile = alpha.shape[1]//4
    assert alpha.shape == (2*tile, 4*tile)
    span = [.965, .965, .433, 1.15, .78, .965]
    out = np.zeros((len(z), len(x)), dtype=bool)
    for a, b, h, k in trees:
        if h < 5 or abs(a-x.mean()) > .5*np.ptp(x)+25 or abs(b-z.mean()) > .5*np.ptp(z)+25:
            continue
        w = h*span[k]
        c = np.flatnonzero(abs(x-a) < w/2)
        r = np.flatnonzero(abs(z-b) < w/2)
        i = ((.5+(x[c]-a)/w)*tile).astype(int)+k%4*tile
        j = ((.5+(z[r]-b)/w)*tile).astype(int)+k//4*tile
        out[np.ix_(r, c)] |= alpha[np.ix_(j, i)] >= .32*255
    return out


def estimate(trees, zones):
    a, b, c, d = sh.union_all(list(zones.values())).bounds
    x = np.arange(np.floor(a)+.25, np.ceil(c), .5)
    z = np.arange(np.floor(b)+.25, np.ceil(d), .5)
    mask = cover(trees, x, z)
    for name, area in zones.items():
        inside = sh.contains_xy(area, *np.asarray(trees)[:, :2].T)
        cells = sh.contains_xy(area, x[None, :], z[:, None])
        print(name, 'm² %.2f' % area.area, 'stems', inside.sum(),
              'model cover %.2f%%' % (100*mask[cells].mean()))


def compare(zones, cache, later, fetch):
    import check_footprint_canopy as cf
    from check_canal_mouth import autumn

    if fetch:
        for folder in {cache, later}:
            folder.mkdir(parents=True, exist_ok=True)
    with cf.rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                    GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO',
                    GDAL_HTTP_MULTIRANGE='SERIAL'):
        h, x, z = cf.canopy(cache, fetch)
        samples = {k: cf.sentinel(cache, fetch, k, v) for k, v in cf.SUMMER.items()}
        samples.update({k: cf.sentinel(later, fetch, k, v) for k, v in autumn.items()})
    shifts = {(0, 0)} | {(3+i, k+j) for k in (6, 8) for i, j in product((-3, 0, 3), repeat=2)}
    print('CHMv2 2019-08-16 share >=5 m, median height,', len(shifts), 'lookups')
    for name, area in zones.items():
        r, c = np.where(sh.contains_xy(area, x[None, :], z[:, None]))
        values = np.array([h[r+j, c+i] for i, j in shifts])
        pct = (values >= 5).mean(axis=1)*100
        median = np.median(values, axis=1)
        print(name, c.size, '%.2f%%..%.2f%%' % (pct.min(), pct.max()),
              '%.1f..%.1f m' % (median.min(), median.max()))
    rows, cols = np.mgrid[0:216, 0:316]
    x, z = cf.local(32648, 402425+cols*10, 3382335-rows*10)
    print('Sentinel-2, valid 10 m cells and median NDVI in order', *zones)
    for key, (ndvi, _, valid) in samples.items():
        groups = [ndvi[sh.contains_xy(area, x, z) & valid] for area in zones.values()]
        print(key, [g.size for g in groups], np.round([np.median(g) for g in groups], 3))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--trees', type=Path, default=root/'public/data/canopy.json')
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--later', type=Path)
    parser.add_argument('--fetch', action='store_true')
    args = parser.parse_args()
    zones = areas()
    estimate(json.loads(args.trees.read_text()), zones)
    if args.cache:
        compare(zones, args.cache, args.later or args.cache, args.fetch)
    elif args.fetch or args.later:
        parser.error('specify --cache')
