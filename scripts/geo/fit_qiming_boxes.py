"""Compare two placements for the pale objects beside Qiming A.

Run npm test first for the built end-wall markers. Camera A is the
existing SCU 34851 lens. Camera B is fitted only to the same wall in
the SCU teaching tour. Use horizontal bounds for the row. The coloured
end, height and the rail are separate observations, not fit points.
No reference image is needed or redistributed.
"""
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares

from fit_wing_roofs import entrance_camera, entrance_image
from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
LABELS = ('corner', 'rear', 'rearDrop', 'inset', 'lowInset', 'low')
# 1610 x 1080 panorama, lower edges partly hidden by a hedge.
CORNERS = np.array([[1218, 447], [1137, 424], [1144, 483],
                    [1181, 493], [1190, 584], [1232, 584]])
BOUNDS = np.array([[295.5, 371], [1228, 1273]])
CYAN = np.array([302, 1271])
VIEW = PlazaLens('qiming', 1024, 682)


def markers():
    data = json.loads((ROOT / 'artifacts/qiming-markers.json').read_text())
    return np.array([data[name] for name in LABELS])


def other_camera(xyz, height):
    seed = entrance_camera(10).x
    seed[2] -= 10

    def errors(pose):
        delta = entrance_image(pose, xyz) - CORNERS
        return np.r_[delta.ravel(), 40 * (pose[1] - height)]

    fit = least_squares(errors, seed, x_scale='jac')
    assert fit.success
    return fit.x, fit.fun[:-1].reshape(-1, 2)


def wall(xyz):
    origin = xyz[1] * [1., 0., 1.]
    axis = xyz[0] - xyz[1]
    axis = axis / np.linalg.norm(axis)
    normal = np.cross(axis, [0, 1, 0])
    if normal @ (VIEW.eye - origin) < 0:
        normal *= -1

    def point(s, d, h):
        return origin + np.outer(s, axis) + np.outer(d, normal) + np.outer(h, [0, 1, 0])

    return point


def shape(point, params, across=True):
    s, d, length, width = params
    u = np.array([-1, -1, 1, 1]) * width / 2
    v = np.array([-1, 1, 1, -1]) * length / 2
    if not across:
        u, v = v, u
    corners = point(s + u, d + v, 2.)
    ends = point([s, s], [d + length / 2, d - length / 2], 1.62) if across else (
        point([s - length / 2, s + length / 2], [d, d], 1.62))
    return np.vstack((corners, ends))


def projected(pose, points):
    return np.stack((VIEW.project(points - VIEW.eye), entrance_image(pose, points)))


def fit_row(point, pose, width, across=True):
    def errors(p):
        uv = projected(pose, shape(point, [*p, width], across))
        xs = uv[:, :4, 0]
        return (np.c_[xs.min(axis=1), xs.max(axis=1)] - BOUNDS).ravel()

    fit = least_squares(errors, [19., 4., 5.], bounds=([5., -4., 2.], [26., 15., 16.]))
    assert fit.success
    params = [*fit.x, width]
    pts = shape(point, params, across)
    delta = projected(pose, pts)[:, 4:, 0] - CYAN[:, None]
    # Give each hypothesis its better end. Never choose per photograph.
    best = np.argmin(np.linalg.norm(delta, axis=0))
    return np.array(params), fit.fun, delta[:, best]


def report():
    xyz = markers()
    point = wall(xyz)
    for height in (1.7, 1.25, 2.):
        pose, residual = other_camera(xyz, height)
        print('Eye', height, 'RMS coordinate px', np.sqrt((residual**2).mean()).round(2))
        if height == 1.7:
            print('Panorama position, focal and angles', np.round(pose, 3))
        for across in (True, False):
            widths = (.8, 1.2, 1.4, 1.6, 2.) if height == 1.7 else (1.4,)
            for width in widths:
                params, error, cyan = fit_row(point, pose, width, across)
                print('Outward' if across else 'Along', 's d L W', params.round(2),
                      'bounds px', error.round(1), 'end px', cyan.round(1))
                if across:
                    assert max(abs(error)) < 5 and max(abs(cyan)) < 6
                else:
                    assert max(abs(cyan)) > 20


if __name__ == '__main__':
    report()
