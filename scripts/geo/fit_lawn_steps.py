"""Library lawn. Reuse three independent calibrations, two viewing directions.

No steps, shoreline or tree positions are used to calibrate the cameras.
Requires only committed data and the existing NumPy/SciPy environment.
"""
import json
import math
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

import fit_library_garden as garden
import fit_plaza as plaza

root = Path(__file__).resolve().parents[2]
study = json.loads((root / 'data/lawn-steps-study.json').read_text())
views = study['views']
norm = np.linalg.norm


def camera(photo):
    if photo == 'gis':
        c = garden.pose()
        to_world = np.array([garden.world(*q) for q in np.eye(3)]) - garden.world(0, 0, 0)
        f, r, d = garden.axes(c)
        return np.array(garden.world(*c[:3])), np.stack([r, d, f]) @ to_world, garden.center, c[3]
    p = plaza.fit(photo)
    w, h = views[photo]['size']
    assert list(plaza.cams[photo][3:]) == [w, h]
    return p[:3], plaza.basis(p), np.array([w, h]) / 2, h / (2 * math.tan(math.radians(p[3]) / 2))


cameras = {name: camera(name) for name in views}


def project(name, xyz):
    eye, axes, center, focal = cameras[name]
    delta = (np.asarray(xyz) - eye) @ axes.T
    return center + focal * delta[..., :2] / delta[..., 2, None]


def horizontal(name, xy, height):
    eye, axes, center, focal = cameras[name]
    ray = axes[2] + (np.asarray(xy) - center) @ axes[:2] / focal
    return (eye + (height - eye[1]) * ray / ray[..., 1, None])[..., [0, 2]]


def legacy():
    s = study['legacy']
    frame = plaza.axis(*s['xz'], *s['axis'])
    f, g = s['front']
    run, low, back = s['run'] * s['count'], s['base'], s['return']
    high = low + s['rise'] * s['count']
    return np.array([frame(-f, low, g), frame(0, low, 0), frame(run, high, -run),
                     frame(-f, low, -back), frame(run, high, -back)])


def report(title, xyz):
    print(title)
    scores = []
    for name, image in views.items():
        d = project(name, xyz) - image['xy']
        error = norm(d, axis=1)
        scores.append(error.mean())
        print(name, 'xy errors px', error.round(2), 'mean', round(scores[-1], 2),
              'mean abs horizontal,vertical', np.abs(d).mean(axis=0).round(2))
    return np.array(scores)


def fixed_height(height):
    # Balance the two stations and reduce the weight of the longer lens.
    # The three pictures have very different angular resolution.
    def points(q):
        return np.column_stack([q[0::2], height, q[1::2]])

    def residual(q):
        xyz = points(q)
        return np.concatenate([((project(k, xyz) - v['xy']) / cameras[k][-1] *
                                (1 if k == 'gis' else math.sqrt(.5))).ravel() for k, v in views.items()])

    q = least_squares(residual, legacy()[:, ::2].ravel(), x_scale='jac')
    assert q.success
    return points(q.x)


def main():
    a, b = (cameras[k][0] for k in ('1700', '35705'))
    print('Bridge station separation m', round(norm(a - b), 3))
    old = legacy()
    report('Single return, as of 53127b2', old)
    for name in cameras:
        ray = horizontal(name, views[name]['xy'][0], old[0, 1])
        print(name, 'outer edge at old height x,z', ray.round(2))
    for shift in [0, -.85]:
        pts = fixed_height(old[:, 1] + shift)
        report('Free points at elevation change ' + str(shift), pts)
        print('inferred x,z', pts[:, ::2].round(2).tolist())
    # If the three outlines were exact measurements, the inferred outer
    # walkway would have to be above the local water level (-2.10 m).
    def residual(x):
        return np.concatenate([project(k, x) - v['xy'][0] for k, v in views.items()])
    loose = least_squares(residual, old[0])
    assert loose.success
    print('Unconstrained exterior corner x,y,z', loose.x.round(2))


if __name__ == '__main__':
    main()
