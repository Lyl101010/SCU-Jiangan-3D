"""Reconstruct the Hanya marker from hand-read, public photographs.

Fit the College camera without using the tower. Intersect its horizontal
bearing with SCU 1700. Use two facade spans for the plan and the west
elevation for the height. SCU 35705 is a separate check, not a third
baseline: that photographer stood very close to the SCU 1700 station.
See docs/HANYA.md. No source photographs are required.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
DATA = json.loads((ROOT / 'data/hanya-tower.json').read_text())


def axes(p):
    yaw, pitch, roll = p[3:6]
    front = np.array([np.cos(pitch)*np.cos(yaw), np.sin(pitch),
                      np.cos(pitch)*np.sin(yaw)])
    right = np.array([-np.sin(yaw), 0, np.cos(yaw)])
    up = np.cross(right, front)
    return (front, right*np.cos(roll)+up*np.sin(roll),
            up*np.cos(roll)-right*np.sin(roll))


class College:
    centre = np.array([290., 157.5])

    def __init__(self, p):
        self.eye, self.focal = p[:3], p[6]
        self.front, self.right, self.up = axes(p)
        self.roll = p[5]

    def project(self, vector):
        xy = np.stack([vector @ self.right, -(vector @ self.up)], -1)
        return self.centre + xy*self.focal/(vector @ self.front)[..., None]

    def direction(self, pixel):
        x, y = (pixel-self.centre)/self.focal
        return self.front+(x*self.right-y*self.up)

    def preset(self):
        return dict(eye=self.eye.round(4).tolist(),
                    aim=(self.eye+125*self.front).round(4).tolist(),
                    fov=round(float(np.rad2deg(2*np.arctan(157.5/self.focal))), 4),
                    roll=round(float(np.rad2deg(self.roll)), 4))


def fit(controls):
    def cost(p):
        camera = College(p)
        error = camera.project(controls[:, :3]-camera.eye)-controls[:, 3:5]
        # Broad priors on level and focal length, no tower observations.
        return np.r_[(error/controls[:, 5:]).ravel(), p[5]/.021, (p[6]-487.)/210.]

    result = least_squares(cost, [-695, 20, 231, -.41, -.1, 0., 461.],
                           x_scale='jac', loss='soft_l1',
                           bounds=([-1050, 5, 110, -1.4, -.7, -.15, 132],
                                   [-623, 55, 500, .55, .12, .15, 1560]))
    if not result.success:
        raise ValueError(result.message)
    return College(result.x)


def fit_roof(controls):
    # The free camera fits the distant walls but is nearly eight metres
    # back from the parapet. The first image also shows the road at the
    # photographer's feet. Test a camera just inside the same roof edge.
    campus = json.loads((ROOT / 'public/data/layout.json').read_text())
    building = next(b for b in campus['buildings'] if b['id'] == 'w599571304')
    a, b = np.array(building['plan'][0], float)[4:6]

    def pose(v):
        x, z = a+(b-a)*v[0]+np.array([-.50, .13])
        return College(np.r_[x, v[1], z, v[2:]])

    def cost(v):
        camera = pose(v)
        error = camera.project(controls[:, :3]-camera.eye)-controls[:, 3:5]
        return np.r_[(error/controls[:, 5:]).ravel(), v[4]/.021, (v[5]-487)/210.,
                     (v[1]-building['height']-1.90)/.45]

    result = least_squares(cost, [.2, 22., -.48, -.1, .012, 307],
                           x_scale='jac', loss='soft_l1',
                           bounds=([.02, 18., -1.4, -.7, -.15, 132],
                                   [.98, 32., 0., .2, .15, 1300]))
    if not result.success:
        raise ValueError(result.message)
    return pose(result.x)


def observations(camera, name):
    column, row, width = DATA[name]
    return camera.direction(np.array([column, row])), width


def intersect(first, second, a, b):
    # Intersect the two bearings in plan. Vertical discrepancy is
    # reported below, not forced into the horizontal fit.
    matrix = np.stack([a, -b], axis=1)[[0, 2]]
    t = np.linalg.solve(matrix, (second.eye-first.eye)[[0, 2]])
    if np.any(t <= 0):
        raise ValueError('Point behind the camera')
    return first.eye+a*t[0], second.eye+b*t[1]


def rate(camera, point):
    # Local pixel change for one metre along each of X, Y and Z.
    origin = point-camera.eye
    return camera.project(origin+np.eye(3))-camera.project(origin)


def estimate(west, day):
    a, width = observations(west, 'college')
    b, other = observations(day, 'bridgePhoto')
    pt, check = intersect(west, day, a, b)
    u, v = rate(west, pt), rate(day, pt)
    outline = np.abs(np.stack([u[:, 0], v[:, 0]])[:, [0, 2]])
    span, depth = np.linalg.solve(outline, [width, other])
    # The level of each gallery is itself an estimate. These checks
    # share one image and cannot be treated as independent measurements.
    heights = [level+(row-DATA['college'][1])/abs(u[1, 1])
               for level, row in DATA['walkways']]
    return np.array([pt[0], pt[2], span, depth, pt[1], *heights, check[1]])


def silhouette(camera, spec):
    x, z, width, depth, y = (spec[k] for k in ('x', 'z', 'span', 'depth', 'height'))
    corners = np.array([[x+i*width, y, z+j*depth] for i in (-.5, .5) for j in (-.5, .5)])
    image = camera.project(corners-camera.eye)
    low, high = image[:, 0].min(), image[:, 0].max()
    return np.array([.5*(low+high), image[:, 1].min(), high-low])


def rendered_crown(path):
    # The isolated view uses a uniform background. Only the tower rises
    # into the first four occupied rows in these three specific cameras.
    from PIL import Image
    with Image.open(path) as image:
        rgb = np.asarray(image.convert('RGB'), int)
    foreground = np.abs(rgb-rgb[0, 0]).max(axis=2) > 20
    rows = np.flatnonzero(foreground.any(axis=1))
    if not len(rows):
        raise ValueError(f'Empty rendering {path}')
    top = rows[0]
    columns = np.flatnonzero(foreground[top:top+4].sum(axis=0) >= 2)
    if not len(columns):
        raise ValueError(f'Missing silhouette {path}')
    a, b = columns[0], columns[-1]+1
    return np.array([.5*(a+b), top, b-a])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--roof', action='store_true',
                        help='also check the west camera at the dormitory parapet')
    parser.add_argument('--render', type=Path,
                        help='Prefix for the isolated tests/artView.mjs frames')
    args = parser.parse_args()
    controls = np.array(DATA['west'])
    west = fit(controls)
    day = PlazaLens('bridgePhoto', 1024, 682)
    sun = PlazaLens('sun', 1000, 667)
    delta = west.project(controls[:, :3]-west.eye)-controls[:, 3:5]
    print('College camera', west.preset())
    print('Control point RMS (px)', round(np.sqrt(np.mean(np.sum(delta**2, axis=1))), 2))
    estimate0 = estimate(west, day)
    print('Plan X/Z, span/depth, west height, two gallery heights, day height (m)')
    print('Fit', np.round(estimate0, 2))
    omitted = np.array([estimate(fit(np.delete(controls, i, axis=0)), day)
                        for i in range(len(controls))])
    print('Omit one corner, min / max', np.round([omitted.min(0), omitted.max(0)], 2))
    for k in (.94, 1.06):
        varied = controls.copy()
        varied[varied[:, 1] > 1, 1] *= k
        print('Roof scale', k, np.round(estimate(fit(varied), day), 2))
    # At the adopted plan centre, report the implied height in the
    # withheld frame and the actual projected corners for every camera.
    xz = np.array([DATA['model'][k] for k in ('x', 'z')])
    ray, _ = observations(sun, 'sun')
    d = ray[[0, 2]]
    t = (xz-sun.eye[[0, 2]])@d/(d@d)
    print('35705 vertical estimate (m)', round((sun.eye+ray*t)[1], 2))
    frames = [('college', 'artCollegePhoto', west), ('bridgePhoto', 'bridgePhoto', day),
              ('sun', 'sun', sun)]
    if args.roof:
        roof = fit_roof(controls)
        print('Roof camera', roof.preset())
        delta = roof.project(controls[:, :3]-roof.eye)-controls[:, 3:5]
        rms = np.sqrt(np.mean(np.sum(delta**2, axis=1)))
        print('Roof RMS (px)', round(rms, 2), 'Fit', np.round(estimate(roof, day), 2))
        if args.check and rms > 5.1:
            raise ValueError('Roof camera no longer matches the College view')
        frames.append(('college', 'artCollegeRoof', roof))
    for name, shot, lens in frames:
        old, new = (silhouette(lens, DATA[key]) for key in ('old', 'model'))
        target = np.array(DATA[name])
        print(name, 'centre/top/width', np.round(old, 2), '->', np.round(new, 2),
              'observed', target, 'difference', np.round(new-target, 2))
        if args.render:
            for mode in ('near', 'far', 'moving'):
                path = args.render.with_name(f'{args.render.name}-{shot}-{mode}.png')
                observed = rendered_crown(path)
                print(' ', mode, observed)
                np.testing.assert_allclose(observed, new, rtol=0, atol=1.55)
        if args.check:
            if np.linalg.norm(new-target) >= np.linalg.norm(old-target):
                raise ValueError(f'{name}: no overall improvement')
            if abs(new[2]-target[2]) > 2:
                raise ValueError(f'{name}: projected width mismatch')
    if args.check:
        fitted = np.r_[estimate0[:4], estimate0[4:7].mean()]
        actual = [DATA['model'][k] for k in ('x', 'z', 'span', 'depth', 'height')]
        np.testing.assert_allclose(actual, fitted, rtol=0, atol=.1)


if __name__ == '__main__':
    main()
