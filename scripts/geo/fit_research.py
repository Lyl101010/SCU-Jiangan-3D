"""Reproduce the 1920 x 600 research-building photo study in docs/RESEARCH.md.

The fit uses the pre-study geometry for the upper windows and two roof
corners. Reuse that pose when testing changes. No photograph is needed.
Run from any directory with the dependencies in requirements-photo.txt.
"""
import json
from pathlib import Path
import re

import numpy as np
from scipy.optimize import least_squares
from plaza_lens import PlazaLens, VIEWS

ROOT = Path(__file__).resolve().parents[2]
photo = json.loads((ROOT / 'data/research-elevation.json').read_text(encoding='utf-8'))
layout = json.loads((ROOT / 'public/data/layout.json').read_text(encoding='utf-8'))
buildings = {b['id']: b for b in layout['buildings']}
SW, SE = np.array(buildings[photo['building']]['plan'][0][:2])
WING = np.array(buildings[photo['wing']]['plan'][0])
WIDTH = np.linalg.norm(SE-SW)
U = np.array([SE[0]-SW[0], 0., SE[1]-SW[1]]) / WIDTH
V = np.array([-U[2], 0., U[0]])
Y = np.array([0., 1., 0.])
SIZE = np.array(photo['size'])


def point(x, y, z=0):
    return np.array([SW[0], 0., SW[1]]) + U*x + Y*y + V*z


def pose(params):
    x, y, z, yaw, tilt, focal, roll, dx, dy = params
    eye = point(x, y, z)
    front = U*np.sin(np.radians(yaw))-V*np.cos(np.radians(yaw))+Y*np.tan(np.radians(tilt))
    return eye, eye+front*z, np.degrees(2*np.arctan(SIZE[1]*.5/focal)), roll, [dx, dy]/SIZE


def model():
    """Fixed input from af2d6f3. Pixel scales only express reading uncertainty."""
    labels, points, marks, weights = [], [], [], []

    def record(group, position, pixel=None, sigma=1.):
        labels.append(group)
        points.append(position)
        marks.append(photo[group] if pixel is None else pixel)
        weights.append(sigma)

    for i, row in enumerate(photo['bays']):
        for j, pixel in enumerate(row):
            if pixel is None:
                continue
            use = i in photo['controlRows'] and j in photo['controlColumns']
            group = 'control' if use else 'upper' if i < 6 else 'lower'
            step = WIDTH/9.123 if i < 6 else 19.42/3.83
            record(group, point(step*(.14+j), 46.2-4.62*i-.425, .265), pixel)
    record('towerFront', point(-.25, 46.277, .31), sigma=1.6)
    record('towerRear', point(-.25, 46.277, -48.54), sigma=4)
    record('rearSlot', point(-.25, 46.277, -26.86))
    record('soffit', point(19.42, 18.48))
    record('balconyLeft', point(19.42, 9.24, .26))
    record('balconyRight', point(27.32, 9.24, .26))
    record('return', point(27.32, 18.4, -2.60))
    x, z = WING[2]
    record('wingTop', [x, 14.077, z])
    record('wingGlass', [x-.69, 13., z+.21])
    return np.array(labels), np.array(points), np.array(marks), np.array(weights)


def camera(view):
    VIEWS['researchPhoto'] = view
    return PlazaLens('researchPhoto', *SIZE)


def residual(lens, xyz, marks):
    return lens.project(xyz-lens.eye)-marks


def fit(scene, crop=200):
    labels, xyz, marks, weights = scene
    mask = np.isin(labels, ['control', 'towerFront', 'towerRear'])
    # Local horizontal position, eye level, distance, yaw, pitch, focal in
    # px, roll and offset of image centre. The banner is a crop. The eye
    # height prior and weak regularisation reduce ambiguities of a planar fit.
    start = [-19., 1.7, 159., 9., 3., 1920., 1., 0., 75.]
    scale = [36., .25, 72., 16., 5., 1100., 1.5, crop, 120.]

    def objective(t):
        error = residual(camera(pose(t)), xyz[mask], marks[mask])
        return np.r_[(error/weights[mask, None]).ravel(), (t-start)/scale]

    result = least_squares(objective, start, xtol=1.e-12, bounds=(
        [-77, -15, 45, -30, -17, 580, -5, -380, -490],
        [1, 28, 500, 29, 23, 5700, 5, 380, 500]))
    if not result.success:
        raise RuntimeError(result.message)
    return pose(result.x)


def constrained(scene, eye):
    """Refit the optical terms with a fixed viewpoint in a bank opening."""
    labels, xyz, marks, weights = scene
    mask = np.isin(labels, ['control', 'towerFront', 'towerRear'])
    displacement = np.array(eye) - point(0., 0.)
    start = np.array([displacement@U, eye[1], displacement@V, 4., 6.9, 2360., 1., -160., 35.])

    def objective(t):
        error = residual(camera(pose(np.r_[start[:3], t])), xyz[mask], marks[mask])
        prior = (t-[9., 3., 1920., 1., 0., 75.])/[16., 5., 1100., 1.5, 200., 120.]
        return np.r_[(error/weights[mask, None]).ravel(), prior]

    values = least_squares(objective, start[3:], xtol=1.e-12,
                           bounds=([-30, -17, 580, -5, -380, -490], [29, 23, 5700, 5, 380, 500]))
    return pose(np.r_[start[:3], values.x])


def preset():
    content = (ROOT / 'src/core/views.ts').read_text(encoding='utf-8')
    match = re.search(r'^\s*researchPhoto:\{eye:(\[[^]]+\]),aim:(\[[^]]+\]),fov:([.\d]+),'
                      r'roll:([-.\d]+),shift:\[([-.\d]+),([-.\d]+)\]\}', content, re.M)
    if not match:
        raise ValueError('Missing wide researchPhoto preset')
    eye, aim, fov, roll, dx, dy = match.groups()
    return json.loads(eye), json.loads(aim), float(fov), float(roll), [float(dx), float(dy)]


def main():
    scene = model()
    labels, xyz, marks, _ = scene
    initial = fit(scene)
    print('Original fit:', *(np.round(t, 7).tolist() for t in initial))
    fitted = constrained(scene, photo['clearEye'])
    print('Fit:', *(np.round(t, 7).tolist() for t in fitted))
    actual = camera(preset())
    error = residual(actual, xyz, marks)
    np.testing.assert_allclose(error, residual(camera(fitted), xyz, marks), atol=.025)
    for key in dict.fromkeys(labels):
        d = error[labels == key]
        length = np.linalg.norm(d, axis=1)
        print(f'{key:14s} {len(d):2d}  RMS {np.sqrt(np.mean(length**2)):6.2f}  '
              f'max {length.max():6.2f}  mean dx,dv {d[:,0].mean():6.2f} {d[:,1].mean():6.2f}')
    for group, n, limit in [('upper', 36, 3.5), ('lower', 8, 4.5)]:
        a = np.linalg.norm(error[labels == group], axis=1)
        assert len(a) == n and a.max() < limit
    for width in [.1, 42, 105, 200]:
        alt = camera(fit(scene, width))
        w = residual(alt, xyz, marks)[labels == 'wingTop'][0]
        print('x crop prior (px)', width, 'eye (m)', alt.eye.round(2), 'west offset (px)', w.round(1))


if __name__ == '__main__':
    main()
