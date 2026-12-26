"""Compare the western lane with Freeman Joe's July 2008 view from West 2.

Fit only five upper corners, two feet and three low parapet corners.
The short near wall on the left appears stepped relative to OpenStreetMap.
Its two offsets are nuisance parameters *only* in this study. Surveyed
elevations and the maker's exact camera calibration are unavailable.
The source photograph is not required and is not included.
"""
import json
from math import atan, atan2, degrees, radians, tan
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from pinhole import orientation

root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/west-lane-study.json').read_text())
mapdata = json.loads((root/'public/data/layout.json').read_text())
plans = {b['id']: np.array(b['plan'][0]) for b in mapdata['buildings']}
plan = [plans[pid] for pid in study['buildings']]
size = np.array(study['size'])
x2, j2 = study['window']
w1, w2 = plans[x2][j2:j2+2]
normal = (w2-w1)[::-1]*[-1, 1]/np.linalg.norm(w2-w1)


def frame(k, j):
    a, b = np.take(plan[k], [j, j+1], axis=0, mode='wrap')
    u = (b-a)/np.linalg.norm(b-a)
    return a, u, u[::-1]*[-1, 1]


def axes(c):
    m = orientation(c)
    a, b = np.cos(c[6]), np.sin(c[6])
    return np.array([a*m[:, 0]-b*m[:, 1], a*m[:, 1]+b*m[:, 0], m[:, 2]]).T


def pixels(c, xyz):
    cam = (np.atleast_2d(xyz)-c[:3])@axes(c)
    return cam[:, :2]/cam[:, 2:]*c[3]+size/2


def rays(c, uv):
    xy = (np.atleast_2d(uv)-size/2)/c[3]
    return xy@axes(c)[:, :2].T+axes(c)[:, 2]


def ground(c, uv, y=.075):
    d = rays(c, uv)
    return c[:3]+d*((y-c[1])/d[:, 1:2])


def elevation(c, uv, k, j, z=0):
    p, u, n = frame(k, j)
    d = rays(c, uv)
    cam = c[[0, 2]]-p
    delta = d*((z-n@cam)/(d[:, ::2]@n))[:, None]
    return np.c_[(cam+delta[:, ::2])@u, c[1]+delta[:, 1]]


def gap(c):
    return (c[[0, 2]]-w1)@normal


def corner(c, k, j):
    p = plan[k][j]
    if k == 1:
        return p+c[7]*frame(1, 4)[2]+(j == 4)*c[8]*frame(1, 3)[2]
    return p


def err(c):
    out = []
    for field in ('eaves', 'feet', 'low'):
        for k, j, x, y in study[field]:
            X, Z = corner(c, k, j)
            Y = 20.1 if field == 'eaves' else .075 if field == 'feet' else c[8+k]
            out.append(pixels(c, [X, Y, Z])[0]-[x, y])
    return np.asarray(out)


def fit(camera=1.25, px=1180, skip=()):
    # Eye, image scale, yaw, pitch, roll, two offsets, two roof elevations.
    seed = np.r_[-818, 9., 628., px, -.53, -.1, 0, 0, 0, 4.36, 7.28]
    sigma = np.r_[14, 1.6, 12, 75, .25, .13, .019, 1.45, .93, .42, .61]

    def residual(c):
        keep = np.delete(err(c), list(skip), axis=0)
        return np.r_[keep.ravel()/6, (gap(c)-camera)/.83, (c-seed)/sigma]

    return least_squares(residual, seed, loss='soft_l1', x_scale=sigma).x


def initial():
    v = study['baseline']
    x, y, z = np.subtract(v['aim'], v['eye'])
    return np.r_[v['eye'], size[1]/2/tan(radians(v['fov']/2)), atan2(x, -z),
                 atan2(y, np.hypot(x, z)), 0, 0, 0, 4.67, 7.59]


def columns(c, stepped=False):
    """Invert the rays independently on each of the three upper walls."""
    for w in study['windows']:
        k, j = w['block'], w['edge']
        for i, col in enumerate(w['centres']):
            data = np.array(col)
            xy = data[:, :2]
            depth = .12
            if stepped:
                depth += .46 if j == 5 and i < 2 else .36 if j == 7 and i > 0 else 0
            positions = elevation(c, xy, k, j, depth)
            sizes = []
            for m, axis in enumerate(([1, 0], [0, -1])):
                half = data[:, 2:]*axis*.5
                plus = elevation(c, xy+half, k, j, depth)
                minus = elevation(c, xy-half, k, j, depth)
                sizes.append(np.median(plus[:, m]-minus[:, m]))
            yield (k, j, i), positions, np.array(sizes)


def baseline_windows(c):
    """Project the unchanged 2026-12-26 f4e19bb window layout."""
    errors = []
    for w in study['windows']:
        k, j = w['block'], w['edge']
        p, u, n = frame(k, j)
        span = np.linalg.norm(plan[k][(j+1) % len(plan[k])]-p)/len(w['centres'])
        for i, col in enumerate(w['centres']):
            x, z = p+u*span*(i+.5)+n*.135
            for a, b in enumerate(col):
                uv = pixels(c, [x, (5.55-a)*19.25/6, z])
                errors.append(np.linalg.norm(uv[0]-b[:2]))
    return np.asarray(errors)


def metrics(d):
    return '%.2f / %.2f' % (np.mean(d), np.max(d))


if __name__ == '__main__':
    c = fit()
    target = c[:3]+axes(c)[:, 2]*54
    print('eye', c[:3].round(6), 'aim', target.round(6), 'wall gap', round(gap(c), 2))
    print('fov %.6f roll %.6f' % (2*degrees(atan(size[1]/2/c[3])), degrees(c[6])))
    print('West 6 offsets, parapets in m', c[7:].round(3))
    raw = c.copy()
    raw[7:9] = 0
    for label, cam in [('old', initial()), ('fitted', c), ('without offsets', raw)]:
        print(label, 'corners mean/max px', metrics(np.linalg.norm(err(cam), axis=1)),
              '47 existing windows', metrics(baseline_windows(cam)))
    unseen = [np.linalg.norm(err(fit(skip=[i]))[i]) for i in range(len(err(c)))]
    print('omitted corner mean/max px', metrics(unseen))
    print('building, edge, column / centre x / vertical spacing / width height (m)')
    for key, p, wh in columns(c):
        print(key, round(p[:, 0].mean(), 3), round(-np.diff(p[:, 1]).mean(), 3), wh.round(3))
    print('Upper projecting walls at assumed depths, x and pitch')
    for (k, j, i), p, wh in columns(c, stepped=True):
        if (j == 5 and i < 2) or (j == 7 and i > 0):
            print(k, j, i, round(p[:, 0].mean(), 3), round(-np.diff(p[:, 1]).mean(), 3))
    for k, j, z, uv in [(0, 5, -4., [[351, 44], [440, 38]]),
                        (3, 7, -4.5, [[925, 40], [1019, 38]]),
                        (3, 7, -3.64, [[809, 180], [808, 232], [810, 284], [812, 335], [814, 391]])]:
        print('Roof and balcony reference edges at assumed depths', k, j, z, elevation(c, uv, k, j, z).round(2))
    for name, uv, y in [('paving', study['lane'], .075), ('seats', study['seats'], .55)]:
        print(name, ground(c, np.reshape(uv, (-1, 2)), y)[:, ::2].round(2))
