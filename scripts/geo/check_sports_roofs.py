"""Compare the two sports roofs on native Sentinel-2 sample centres.

Inputs are public L2A GeoTIFFs, granule metadata and the existing relative
model, not photographs or report figures. The bright portion of a pool
roof need not coincide with its eaves. This check does not edit any geometry.
See docs/ARENA.md for scene IDs, names, controls and interpretation.
"""
import argparse
import json
from itertools import product
from math import cos, radians, sin, tan
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import Window
from scipy.optimize import least_squares
from scipy.special import ndtr

from extract import LAT0, LON0, ROOT, XK, ZK
from fit_aquatic import adopted, world

GYM = json.loads((ROOT/'data/arena-roof.json').read_text())
GX, GZ = GYM['centre']
CX, _, CZ = world(np.zeros(3))
C, _, NEG_S = world(np.array([1., 0., 0.]))-world(np.zeros(3))
S = -NEG_S
WINDOW = (404260, 3381610, 44, 42)
LOCAL = Transformer.from_crs(4326, 32648, always_xy=True)


def image(path, bands):
    """Use an exact window in tile 48RVU, also valid for the archived campus crops."""
    left, top, width, height = WINDOW
    with rasterio.open(path) as ds:
        t = ds.transform
        if ds.crs.to_epsg() != 32648 or (t.a, t.b, t.d, t.e) != (10, 0, 0, -10):
            raise ValueError('Expected native 10 m north-up UTM 48N data')
        col, row = ~t * (left, top)
        if abs(col-round(col))+abs(row-round(row)) > 1e-6:
            raise ValueError('Grid origin does not match tile 48RVU')
        w = Window(round(col), round(row), width, height)
        data = ds.read(bands, window=w, masked=True)
        if data.shape[-2:] != (height, width) or np.ma.getmaskarray(data).any():
            raise ValueError(f'Missing sports area samples in {path}')
        return np.asarray(data, dtype=float)


def centres():
    left, top, width, height = WINDOW
    rows, cols = np.indices((height, width))
    lon, lat = LOCAL.transform(left+10*(cols+.5), top-10*(rows+.5), direction='INVERSE')
    return (lon-LON0)*XK, (LAT0-lat)*ZK


def in_pool(dx, dz):
    return C*dx-S*dz, S*dx+C*dz


def incidence(root, band, x, z):
    """Local view parallax per metre of height, see docs/ROOF_EVIDENCE.md."""
    geo = root.find('.//Geoposition')
    mx, my = LOCAL.transform(LON0+x/XK, LAT0-z/ZK)
    col = mx - float(geo.findtext('ULX'))
    row = float(geo.findtext('ULY')) - my

    def at(axis):
        rows = [np.fromstring(r.text, sep=' ') for r in axis.findall('Values_List/VALUES')]
        a = col / float(axis.findtext('COL_STEP'))
        b = row / float(axis.findtext('ROW_STEP'))
        i, j = int(a), int(b)
        quad = np.array(rows)[j:j+2, i:i+2]
        return np.array([1-b+j, b-j]) @ quad @ np.array([1-a+i, a-i])

    found = []
    for detector in root.findall('.//Viewing_Incidence_Angles_Grids'):
        if detector.get('bandId') != {'red': '3', 'nir': '7'}[band]:
            continue
        t, a = (radians(at(detector.find(axis))) for axis in ('Zenith', 'Azimuth'))
        if np.isfinite(t+a):
            found.append(np.array([-sin(a), cos(a)])*tan(t))
    if len(found) != 1:
        raise ValueError(f'Expected one complete detector grid, got {len(found)}')
    return found[0]


def hall_edges(x, z, ray):
    """Signed distances to the nearest triangular edge and approximate elliptical rim."""
    c, s = cos(GYM['yaw']), sin(GYM['yaw'])
    vertices = np.array([[GX+c*u+s*v, GZ-s*u+c*v]+h*ray for u, h, v in GYM['tips']])
    edges = np.roll(vertices, -1, axis=0)-vertices
    inward = np.stack([-edges[:, 1], edges[:, 0]], axis=1)
    inward /= np.linalg.norm(inward, axis=1)[:, None]
    inward *= np.sign(inward[0]@(vertices[2]-vertices[0]))
    triangle = np.min((x[:, None]-vertices[:, 0])*inward[:, 0] +
                      (z[:, None]-vertices[:, 1])*inward[:, 1], axis=1)
    dx, dz = x-GX-15*ray[0], z-GZ-15*ray[1]
    rx, rz = GYM['radii']
    ellipse = (1-np.hypot((dx*c-dz*s)/rx, (dx*s+dz*c)/rz))*np.sqrt(rx*rz)
    return triangle, ellipse


def shift_hall(x, z, signal, ray, blur):
    """Register the neighbour's roof by red excess in the same acquisition."""
    zone = np.hypot(x-GX, z-GZ) < 85
    x, z, data = x[zone], z[zone], signal[zone]

    def residual(p):
        dx, dz, ground, top, bottom = p
        triangle, ellipse = hall_edges(x-dx, z-dz, ray)
        wing, ring = ndtr(triangle/blur), ndtr(ellipse/blur)
        return wing*top+(1-wing)*(ring*bottom+(1-ring)*ground)-data

    fit = least_squares(residual, [0, 0, 10, 105, 85], loss='soft_l1', f_scale=14,
                        bounds=([-30, -30, -20, 35, 30], [30, 30, 55, 200, 180]))
    if not fit.success or fit.active_mask[:2].any():
        raise ValueError('Gym translation unconstrained')
    return fit.x[:2]


def fit_patch(x, z, samples, ray, blur, extent, height, *, fixed=False, slope=False):
    """Fit native samples to a rectangle with soft edges, no resampled imagery."""
    u, v = in_pool(x-CX, z-CZ)
    zone = (abs(u) < adopted[0]+extent) & (abs(v) < adopted[1]+extent)
    xx, zz = x[zone]-CX-height*ray[0], z[zone]-CZ-height*ray[1]
    data = samples[zone]

    def residual(p):
        dx, dz, ground, top = p[:4]
        turn, w, d = (0, *adopted[:2]) if fixed else p[4:7]
        a, b = in_pool(xx-dx, zz-dz)
        ca, sa = cos(radians(turn)), sin(radians(turn))
        au = ndtr((w-abs(ca*a-sa*b))/blur)
        av = ndtr((d-abs(sa*a+ca*b))/blur)
        if slope:
            ground = ground+p[-2]*xx+p[-1]*zz
        return ground+(top-ground)*au*av-data

    guess = [0., 0., *np.percentile(data, [15, 90])]
    lo, hi = [-28, -28, 0, 2500], [28, 28, 3800, 6000]
    if not fixed:
        guess.extend([0, *adopted[:2]])
        lo.extend([-15, 24, 18])
        hi.extend([15, 47, 40])
    if slope:
        guess.extend([0, 0])
        lo.extend([-15, -15])
        hi.extend([15, 15])
    fit = least_squares(residual, guess, bounds=(lo, hi), loss='soft_l1', f_scale=150)
    if not fit.success or fit.active_mask[:2].any():
        raise ValueError('Pool translation unconstrained')
    # A bound on the rectangle also warns against over-interpreting the fit.
    if not fixed and fit.active_mask[4:7].any():
        raise ValueError('Rectangle reached shape bounds')
    return fit.x, np.median(abs(fit.fun))


def inspect(x, z, data, view, hall, blur=5.5, extent=23, height=18, slope=False):
    args = (x, z, data, view, blur, extent, height)
    p, mad = fit_patch(*args, slope=slope)
    q, frozen = fit_patch(*args, fixed=True, slope=slope)
    delta = p[:2]-hall
    return np.array([*p[:2], *delta, *in_pool(*delta), p[4], 2*p[5], 2*p[6],
                     mad, *in_pool(*(q[:2]-hall)), frozen])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--tci', type=Path, nargs='+', required=True,
                    help='SceneID.tif, next to SceneID_red.tif and SceneID_nir.tif')
    ap.add_argument('--metadata', type=Path, required=True, help='Directory of SceneID.xml')
    ap.add_argument('--sensitivity', action='store_true')
    args = ap.parse_args()
    x, z = centres()
    np.set_printoptions(suppress=True, linewidth=150)
    print('metres, degrees and native band values')
    print('pool: x z | relative: x z u v | yaw width depth | median abs residual'
          ' | fixed: u v residual')
    fits, variations = [], []
    for tci in sorted(args.tci):
        if not tci.stem.endswith('_L2A'):
            raise ValueError(f'Expected a scene ID for {tci}')
        root = ET.parse(args.metadata/(tci.stem+'.xml')).getroot()
        red, green = image(tci, [1, 2])
        gview = incidence(root, 'red', GX, GZ)
        halls = {b: shift_hall(x, z, red-green, gview, b)
                 for b in ((4., 5.5, 7.) if args.sensitivity else (5.5,))}
        print(tci.stem, 'hall x,z', halls[5.5].round(2))
        for band in ('red', 'nir'):
            data = image(tci.with_name(tci.stem+'_'+band+'.tif'), 1)
            view = incidence(root, band, CX, CZ)
            row = inspect(x, z, data, view, halls[5.5])
            print(band, row.round(2))
            fits.append(row)
            if args.sensitivity:
                for b, margin, h, tilted in product(halls, (15, 28), (14, 22), (False, True)):
                    variations.append(inspect(x, z, data, view, halls[b], b, margin, h, tilted))
    for name, rows in (('base', fits), ('sensitivity', variations)):
        if rows:
            print(name, len(rows), 'min, median, max')
            print(np.percentile(rows, [0, 50, 100], axis=0).round(2))


if __name__ == '__main__':
    main()
