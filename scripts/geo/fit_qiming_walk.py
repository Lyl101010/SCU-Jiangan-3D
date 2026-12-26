"""Compare the autumn photograph looking along Qiming A with the
opposite B-to-A panorama. Only sparse pixel observations are needed.
The two bridge sites and heights are model estimates, not controls from
surveying equipment. Reproject the tree feet independently at grade.
"""
from pathlib import Path
from math import degrees, atan
import json
import numpy as np
from scipy.optimize import least_squares
import fit_hall_entry as hall
from fit_qiming_roof import pixels, basis, hit
from fit_qiming import origin, axis, side

root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/qiming-walk-study.json').read_text())
north = json.loads((root/'data/qiming-position.json').read_text())['north']
size = study['size']
a_origin = origin-[0., north]
plane = np.array([axis, side])


def full(info, xy):
    u, v, scale = info['crop']
    return np.array([u, v])+np.array(xy)/scale


def fit(shift=0):
    points, marks, errors = [], [], []
    for b in study['bridges']:
        u, v = b['site']
        for y, x, t, sd in b['marks']:
            points.append([u, y+(shift if y>8 else 0), v])
            marks.append([x, t])
            errors.append(sd)
    seed, sigma = np.array(study['seed']), np.array(study['sigma'])

    def delta(c):
        return pixels(c, points, size)-marks

    def cost(c):
        return np.r_[(delta(c)/np.array(errors)[:, None]).ravel(), (c-seed)/sigma]

    c = least_squares(cost, seed, x_scale=sigma).x
    return c, np.linalg.norm(delta(c), axis=1)


def on_wall(c, marks):
    a, r, d = basis(c)
    rays = a+((np.array(marks)-np.array(size)*.5)@np.stack([r, d]))/c[3]
    n = np.array([.01925, 0., 1.])
    wall = np.array([9.08, 0., -23.13])
    return c[:3]+rays*((wall-c[:3])@n/(rays@n))[:, None]


def ground_line(c, marks, level=.079):
    pts = hit(c, marks, size, 1, level)[:, ::2]
    # Farther back, a one-pixel change can mean multiple metres along
    # the path. Only the lateral alignment is stable enough to use.
    line = np.polyfit(pts[:, 0], pts[:, 1], 1)
    residual = pts[:, 1]-np.polyval(line, pts[:, 0])
    return line, np.abs(residual)


def top_height(c, size, feet, tops, y=.079):
    base = hit(c, feet, size, 1, y)
    a, r, d = basis(c)
    ray = a+((np.array(tops)-np.array(size)*.5)@np.stack([r, d]))/c[3]
    unit = ray[:, ::2]
    t = ((base[:, ::2]-c[[0, 2]])*unit).sum(axis=1)/(unit**2).sum(axis=1)
    return c[1]+t*ray[:, 1]


def opposite():
    c = hall.camera(hall.fit(), 1)
    info = study['hall']
    t = np.array([7.71, -24.74])/np.hypot(7.71, 24.74)
    rows = np.array([t, t[::-1]*[-1, 1]])
    foot = full(info, info['trunks']+[info['lamp'], info['hydrant']]+info['ends'])
    pts = hit(c, foot, hall.size, 1, .079)[:, ::2]@rows+[178.36, -27.24]
    top = hall.full(hall.views[1], [info['crown']])
    return pts, top_height(c, hall.size, foot[:1], top)[0]


def scenery(q):
    x, z = a_origin+q[::2]@plane
    return np.round([x, q[1], z], 6).tolist()


def report():
    cam, err = fit()
    print('Camera', cam.round(6).tolist(), 'mean / peak px', err.mean().round(2), err.max().round(2))
    print('Eye', scenery(cam[:3]), 'aim', scenery(cam[:3]+basis(cam)[0]*95))
    print('FOV', round(degrees(2*atan(size[1]*.5/cam[3])), 6), 'roll', round(degrees(cam[6]), 6))
    walk = study['walk']
    feet = full(walk, walk['trunks'])
    lamps = np.array(walk['lights'])
    lo, hi = full(walk, lamps[:, :2]), full(walk, lamps[:, [0, 2]])
    for label, xy in [('roots', feet), ('lights', lo)]:
        line, e = ground_line(cam, xy)
        print(label, 'slope, origin', line.round(5).tolist(), 'mean / peak m', e.mean().round(2), e.max().round(2))
    print('Lamp tops', top_height(cam, size, lo, hi).round(2).tolist())
    opposite_pts, height = opposite()
    print('B feet, lamp, hydrant, bed', opposite_pts.round(2).tolist(), 'first tree', round(height, 2))
    for dy in [-.28, 0., .28]:
        c, _ = fit(dy)
        line, _ = ground_line(c, feet)
        xyz = opposite_pts[0]
        print('Bridge', dy, 'tree offset at B', round(xyz[1]-np.polyval(line, xyz[0]), 2))
    wall = study['wall']
    print('Bands', on_wall(cam, wall['bands'])[:, 1].round(2).tolist())
    print('Red returns', on_wall(cam, wall['red'])[:, 0].round(2).tolist())


if __name__ == '__main__':
    report()
