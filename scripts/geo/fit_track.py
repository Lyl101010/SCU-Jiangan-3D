"""Fit a low camera to the eastern straight of Jiang'an's western track.

Columns and rows list a coordinate, the first lane border (zero for the
inner line), then measured paint centres on successive borders. Only use
the white marks in the fit. Report the yellow row separately. The unknown
camera height and size of a lane are both expressed in lane widths.
"""
import json
from math import atan, cos, degrees, sin
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from shapely.geometry import Polygon
from pinhole import orientation


root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/track-turn.json').read_text())
centre = np.array(study['viewport'])/2
marks = np.array([
    (x, y, k) for x, first, *values in study['columns']
    for k, y in enumerate(values, first)
] + [
    (x, y, k) for y, first, *values in study['rows']
    for k, x in enumerate(values, first)
])
dashes = np.array(study['dashes'])


def axes(p):
    s, c = sin(p[6]), cos(p[6])
    return orientation(p) @ [[c, s, 0], [-s, c, 0], [0, 0, 1]]


def ground(p, x, y):
    dx, height, z, focal, _, _, _, radius = p
    rays = np.stack([x-centre[0], y-centre[1], 0*x+focal], axis=-1) @ axes(p).T
    return [radius+dx, z] - height*rays[:, [0, 2]]/rays[:, 1, None]


def residual(p, readings, straight=False):
    # Normal distance to the curve in the source image. The pixel gradient
    # avoids overweighting a near mark just because it projects larger.
    x, y, number = readings.T

    def at(u, v):
        a, b = ground(p, x+u, y+v).T
        r = a if straight else np.hypot(a, np.maximum(0, b))
        return r - p[7] - number

    length = 5*np.hypot(at(.1, 0)-at(-.1, 0), at(0, .1)-at(0, -.1))
    return at(0, 0)/length


def solve(ratio, dashed):
    def errs(q):
        p = np.r_[q, ratio] if ratio is not None else q
        main = residual(p, marks)
        return np.r_[main, residual(p, dashes, True)] if dashed else main

    start = [6.68, 1.02, 6.7, 570, -.49, .107, .006]
    if ratio is None:
        start.append(31)
    answer = least_squares(errs, start, x_scale='jac', loss='soft_l1')
    assert answer.success
    return np.r_[answer.x, ratio] if ratio is not None else answer.x


def describe(p):
    a, b = abs(residual(p, marks)), abs(residual(p, dashes, True))
    x, z = ground(p, *np.array(study['yellow']).T).T
    print('radius/lane %.3f, continuous %.3f/%.3f, dashed %.3f/%.3f, yellow %.3f +/− %.3f'
          % (p[7], a.mean(), a.max(), b.mean(), b.max(), z.mean(), z.std()))
    print('  yellow centres from lane edge', (x-p[7]-np.arange(1, len(x)+1)).round(3))


def view(p):
    lane = study['lane']*study['scale']
    eye = np.array([(p[7]+p[0])*lane, p[1]*lane+study['paintHeight'],
                    p[2]*lane+study['straightHalf']*study['scale']])
    c, s = cos(study['yaw']), sin(study['yaw'])
    rotation = np.array([[c, s], [-s, c]])
    site = np.array(study['centre'])

    def world(pos):
        x, z = site + rotation @ pos[[0, 2]]
        return np.array([x, pos[1], z])

    print('eye', world(eye).round(6), 'aim', world(eye+32*axes(p)[:, 2]).round(6),
          'fov %.6f roll %.6f' % (degrees(2*atan(centre[1]/p[3])), degrees(p[6])))
    data = json.loads((root/'public/data/layout.json').read_text())
    plan = next(a['plan'][0] for a in data['areas'] if a['id'] == 'w599640325')
    parcel = Polygon((np.asarray(plan)-site) @ rotation)
    for scale in [1., study['scale']]:
        edge = study['straightHalf']*scale
        outer = (study['radius']+8*study['lane'])*scale
        angles = np.linspace(0, np.pi, 361)
        side = np.column_stack([np.cos(angles)*outer, np.sin(angles)*outer+edge])
        oval = Polygon(np.vstack((side, -side)))
        print('scale', scale, 'area outside %.3f m², clearance %.3f m'
              % (oval.difference(parcel).area, parcel.boundary.distance(oval)))


if __name__ == '__main__':
    print('samples', len(marks), len(dashes), len(study['yellow']))
    for r in [36.63/.99, None, study['radius']/study['lane']]:
        for use_dashes in [False, True]:
            fit = solve(r, use_dashes)
            print('joint' if use_dashes else 'continuous only', end=' ')
            describe(fit)
    view(fit)
