"""Bake vegetation, direct sunlight and contact with the ground beyond campus.

The inputs are the archived vegetation indices and the exact simplified
extrusions used by the optional neighbouring district. No colour imagery.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import Affine
from shapely import contains_xy
from scipy.ndimage import gaussian_filter, zoom
from shapely.geometry import Polygon

from extract import ROOT
from context_green import restored

DATA = ROOT / 'public/data'
FILE = DATA / 'district.webp'
STEP = 2
SIZE = (1900, 2600)  # 2 m calculation grid, 4 m saved grid
# Both local Z and the vegetation rows increase to the SOUTH.
# A northing transform here would silently mirror just the vector layers.
TRANSFORM = Affine(STEP, 0., -2600., 0., STEP, -1900.)


def scan(polygons):
    return rasterize(polygons, out_shape=SIZE, transform=TRANSFORM, dtype='uint8',
                     default_value=1).astype('f4')


def silhouettes(city):
    # Project occupied roofs and side faces parallel to the daylight
    # vector from twilight.ts. Keep indented blocks and courtyards.
    for h, ring in city['buildings']:
        shadow = [(x-1.03*h, z-.21*h) for x, z in ring]
        yield Polygon(shadow)
        for i, a in enumerate(ring):
            if abs((ring[i-1][0]-a[0])*.21-(ring[i-1][1]-a[1])*1.03) > 1e-6:
                yield Polygon([a, ring[i-1], shadow[i-1], shadow[i]])


def mean4(a):
    return a.reshape(SIZE[0]//2, 2, SIZE[1]//2, 2).mean((1, 3))


def fields():
    scene = json.loads((DATA / 'layout.json').read_bytes())
    city = json.loads((DATA / 'context.json').read_bytes())
    campus = next(p['plan'] for p in scene['areas'] if p['layer'] == 'campus')
    # Extend exclusion across the kerb so interpolation stays off campus.
    mask = scan([Polygon(campus[0], campus[1:]).buffer(9)]) > .5
    green = zoom(restored().astype('f4')/255, 5, order=1, grid_mode=True, mode='nearest')
    solid = scan(Polygon(ring) for h, ring in city['buildings'])
    shadow = np.maximum(solid, scan(silhouettes(city)))
    area = ((shadow-solid)*(~mask)).sum()*STEP**2
    # Soft contact at house walls. Do not multiply the existing campus bake.
    ambient = 1.-.48*gaussian_filter(solid, 2.34)
    direct = 1.-.55*gaussian_filter(shadow, .58)
    rgb = np.stack([mean4(x) for x in (green, direct, ambient)], axis=-1)
    rgb[mean4(mask.astype('f4')) > .25] = 0.
    print('Outside projected shadow (m²)', round(float(area)), 'shells', len(city['buildings']))
    assert 4e5 < area < 6e6
    return np.rint(255*np.clip(rgb, 0, 1)).astype('u1')


def check(values, path):
    image = np.asarray(Image.open(path).convert('RGB'))
    assert image.shape == (950, 1300, 3)
    delta = np.abs(values.astype(float)-image)
    print('WebP bytes', path.stat().st_size, 'mean and p95 channel errors',
          np.round(delta.mean((0,1)), 2), np.round(np.percentile(delta, 95, axis=(0,1)), 2))
    assert np.max(delta.mean((0,1))) < 9
    # Independent of rasterio. Check every 4 m pixel centre with the
    # same world orientation as TextureLoader (u=x, v=-z, flipY=true).
    scene = json.loads((DATA / 'layout.json').read_bytes())
    campus = next(p['plan'] for p in scene['areas'] if p['layer'] == 'campus')
    x, z = np.arange(-2598, 2600, 4)[None, :], np.arange(-1898, 1900, 4)[:, None]
    site = Polygon(campus[0], campus[1:])
    protected = contains_xy(site.buffer(9), x, z)
    covered = image[:, :, 2] <= 98
    leaks = int(np.sum(protected & ~covered))
    extra = int(np.sum(~protected & covered))
    print('Protected centres, leaks, extras', int(protected.sum()), leaks, extra)
    assert leaks == 0 and extra < 450
    assert not np.any(covered & ~contains_xy(site.buffer(13), x, z))
    # Test the shaded cores of the external buildings as well. A symmetric
    # footprint or a point at the origin would miss a north/south inversion.
    city = json.loads((DATA / 'context.json').read_bytes())
    cores = [Polygon(r).buffer(-5.) for _, r in city['buildings']]
    samples = np.asarray([p.representative_point().coords[0] for p in cores if not p.is_empty])
    samples = samples[~contains_xy(site.buffer(17), *samples.T)]
    cols, rows = ((samples + [2600., 1900.]) // 4).astype(int).T
    sunlight = image[rows, cols, 1]
    print('Shadow samples, mean sunlight', len(rows), round(float(sunlight.mean()), 2))
    assert len(rows) > 1200 and sunlight.mean() < 139
    assert image[475, 650].max() < 12
    assert np.mean(image[:, :, 2] > 115) > .75


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--quality', type=int, default=73)
    parser.add_argument('--out', type=Path, default=FILE)
    args = parser.parse_args()
    values = fields()
    if args.write:
        Image.fromarray(values).save(args.out, quality=args.quality, method=6)
    check(values, args.out)


if __name__ == '__main__':
    main()
