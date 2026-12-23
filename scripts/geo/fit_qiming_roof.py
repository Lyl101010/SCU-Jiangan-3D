"""Cross-check Qiming A roof estimates without bundling photographs.

Pixel locations are sparse readings from two ground views and one panorama.
Only the wall fits the cameras. Aerial corners locate the roof parts, then
the first ground photo constrains their upper edges. The older summer view
is a holdout for the parts, with its own known building corners.
"""
from math import atan, atan2, degrees, radians, tan
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares
from fit_library_garden import axes
from fit_qiming import axis, features, origin, side, world

data = Path(__file__).resolve().parents[2] / 'data'
study = json.loads((data/'qiming-roof-study.json').read_text())
north, summer, air = (study[k] for k in 'abg')
summer_wall = json.loads((data/'library-grove-study.json').read_text())['summer']['marks']
marks = features([5.65, .42, 15.89, -1.38, 15.075, 7.517, 17.165, 4.653,
                  142.284, 155.485, 10.806, 14.343])
marks['backEnd'] = [136.48, 26.04, -25.8]


def local(x, y, z):
    u, v = np.array([axis, side]) @ ([x, z]-origin)
    return np.array([u, y, v])


def initial(eye, target, fov, height, roll=0):
    p = local(*eye)
    x, y, z = local(*target)-p
    return np.r_[p, height*.5/tan(radians(fov)*.5), atan2(z, x),
                 atan2(y, np.hypot(x, z)), radians(roll)]


def basis(c):
    a, r, d = axes(c[:6])
    u, v = np.cos(c[6]), np.sin(c[6])
    return a, r*u-d*v, d*u+r*v


def pixels(c, pts, size):
    delta = np.reshape(pts, (-1, 3))-c[:3]
    a, r, d = basis(c)
    return np.array(size)*.5+c[3]*(delta @ np.stack([r, d], axis=1))/(delta @ a)[:, None]


def hit(c, xy, size, dim, plane):
    a, r, d = basis(c)
    offset = np.reshape(xy, (-1, 2))-np.array(size)*.5
    ray = a+(offset @ np.stack([r, d]))/c[3]
    return c[:3]+ray*(plane-c[dim])/ray[:, dim, None]


def full(xy):
    return np.array(xy)/air['affine'][2]+air['affine'][:2]


def fit(label, seed, sigma, size, controls, weight, piers=()):
    positions = np.array([marks[k] for k in controls])
    observations = np.array(list(controls.values()))
    cols = [[5.65+i*(136.48-5.65)/37.5, 22.97, .042] for i, _ in piers]

    def loss(c):
        err = (pixels(c, positions, size)-observations).ravel()
        if cols:
            err = np.r_[err, (pixels(c, cols, size)[:, 0]-np.array(piers)[:, 1])*.53]
        return np.r_[err, (c-seed)/np.array(sigma)*weight]

    c = least_squares(loss, seed, x_scale=sigma, loss='soft_l1', f_scale=weight).x
    res = np.linalg.norm(pixels(c, positions, size)-observations, axis=1)
    print(label, len(res), 'wall mean/max px', round(res.mean(), 2), round(res.max(), 2))
    if cols:
        dx = abs(pixels(c, cols, size)[:, 0]-np.array(piers)[:, 1])
        print('pier x mean/max', np.round([dx.mean(), dx.max()], 2))
    return c


def cameras():
    na = initial([-422.062, 1.286, -218.712], [-246.911, 26.727, 23.517], 40.26337, 5511)
    sb = initial([-366.968, 1.634, 13.641], [-193.490, 43.749, 103.817], 52.77854, 667, .45996)
    a = fit('40421', na, [5, 1, 25, 310, .01, .002, .009],
            north['size'], north['points'], 2, north['piers'])
    b = fit('35780', sb, [14, 1, 14, 50, .03, .03, .02], summer['size'],
            {k: v for k, v in summer_wall.items() if k in marks}, 1)
    # Same panorama position as the library view is a weak prior only.
    g0 = np.r_[local(-181.376, 98.87, 197.516), 985., -1.85, -.72, 0.]
    g = fit('campus', g0, [8, 8, 8, 128, .25, .25, .012], air['image'],
            {k: full(v) for k, v in air['controls'].items()}, 3)
    for c, h in [(a, 5511), (b, 667), (g, 848)]:
        print('eye', world(c[:3]).round(3), 'aim', world(c[:3]+basis(c)[0]*100).round(3),
              'fov/roll', round(degrees(2*atan(h*.5/c[3])), 5), round(degrees(c[6]), 5))
    return a, b, g


def corners(piece):
    x, z, y, width, depth, drop = piece
    return np.array([[x, y, z], [x, y-drop, z-depth],
                     [x+width, y-drop, z-depth], [x+width, y, z]])


def envelope(c, ref, pts):
    # Ground camera sees a silhouette. A rear corner may extend
    # horizontally beyond the front; height is from the upper edge.
    p = pixels(c, pts, ref['size'])
    return np.array([min(p[:, 0]), p[0, 1], max(p[:, 0]), p[3, 1]])


def estimate(a, g):
    def loss(t):
        pieces = unpack(t)
        q = np.array([corners(p) for p in pieces])
        err = pixels(g, q, air['image'])-full(air['cores']+air['panels']).reshape(-1, 2)
        # A coarse point in this oblique view spans several decimetres.
        e = [err.ravel()/4.6]
        for i, obs in zip([0, 1, 2, 3, 6, 7], north['cores']+north['strips']):
            e.append((envelope(a, north, q[i])-obs)/[6, 2, 6, 2])
        return np.concatenate(e)

    seed = [31, -13, 29.4, 4, 9.6, 60.7, -1.5, 29., 4, 8.75,
            130.5, -2, 29., 4, 8.75, 70.3, -19.5, 27.4, 2.85, 1.1,
            96.5, -1.35, 27.2, 3.1, 1.1, 1.72]
    return unpack(least_squares(loss, seed, loss='soft_l1').x)


def unpack(t):
    # Widths use a common pitch, with separate lengths, slopes and
    # intervening spaces for the two rows. Slope drops are approximate.
    pieces = [list(t[i:i+5])+[0] for i in [0, 5, 10]]
    for base, counts, drop in [(15, air['divisions'][:3], .87), (20, air['divisions'][3:], .62)]:
        x, z, y, depth, gap = t[base:base+5]
        for n in counts:
            w = n*t[-1]
            pieces.append([x, z, y, w, depth, drop])
            x += w+gap
    return np.array(pieces)


def assess(a, b, g, pieces):
    q = np.array([corners(p) for p in pieces])
    err = pixels(g, q, air['image'])-full(air['cores']+air['panels']).reshape(-1, 2)
    dist = np.linalg.norm(err, axis=1)
    print('roof air', len(dist), 'corners mean/max px', np.round([dist.mean(), dist.max()], 2))
    for c, ref, ids in [(a, north, [0, 1, 2, 3, 6, 7]), (b, summer, [0, 1, 2, 6, 7])]:
        delta = np.array([envelope(c, ref, q[i]) for i in ids])-np.array(ref['cores']+ref['strips'])
        print(ref['name'], 'bounds absolute difference mean/max by axis',
              np.round([abs(delta).reshape(-1, 2).mean(axis=0), abs(delta).reshape(-1, 2).max(axis=0)], 2))


def model():
    roof = json.loads((data/'qiming-roof.json').read_text())
    parts = [p+[0] for p in roof['rooms']]
    for row in roof['rows']:
        w = row['pitch']*row['count']
        for i in range(row['groups']):
            parts.append([row['x']+i*(w+row['gap']), row['z'], row['top'],
                          w, row['depth'], row['drop']])
    return np.array(parts)


def small_parts(a, g):
    for k, h in [('line', 25.72), ('break', 25.72), ('spots', 27), ('coverA', 29.4),
                 ('dome', 29.83), ('poles', 25.72), ('feet', 25.72)]:
        print(k, hit(g, full(air[k]), air['image'], 1, h)[:, [0, 2]].round(2).tolist())
    for base, tip, other in zip(full(air['poles']), full(air['tips']), north['poles']):
        z = hit(g, base, air['image'], 1, 25.72)[0, 2]
        print('pole air/north', hit(g, tip, air['image'], 2, z).round(2)[0],
              hit(a, other, north['size'], 2, z).round(2)[0])
    print('cap', hit(a, north['round'], north['size'], 2, -11.3).round(2))


if __name__ == '__main__':
    a, b, g = cameras()
    pieces = estimate(a, g)
    print('x z y width depth drop\n', pieces.round(2))
    rounded = model()
    print("max rounding error", np.round(np.max(abs(rounded-pieces)), 3))
    assess(a, b, g, rounded)
    small_parts(a, g)
