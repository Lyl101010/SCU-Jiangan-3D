"""Compare the Jiang'an bridge lamps and solve one extra close-up of the hall.

All inputs are small sets of hand-identified marks. No photograph is
downloaded or needed. Coordinates on the bridge are (u, height, v), with
height relative to the deck. Retain the original theatre-only camera.
"""
import json
from math import atan, atan2, degrees, radians, sqrt, tan
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from fit_qiming import features, references, world
from pinhole import orientation
from qiming_position import registration

data = Path(__file__).resolve().parents[2] / 'data'
marks = json.loads((data / 'bridge-rail.json').read_text())
cameras = json.loads((data / 'bridge-garden.json').read_text())['cameras']
close = references['hallGlass']
center = np.array(close['viewport']) / 2
# The four theatre corners and both ends of the four column axes.
shape = features([5.65, .41, 15.88, -1.38, 15.075, 7.517, 17.165, 4.653,
                  142.284, 155.485, 10.806, 14.343])
hall = np.array([world(shape[k]) for k in close['marks']]) - [0, 0, registration["north"]]
image = np.array(list(close['marks'].values()))


def deck(u, h, v):
    return [-121.7 + (4*u+v)/sqrt(17), .18+h, 184.3 + (4*v-u)/sqrt(17)]


def project(camera, points, mid=center):
    p = (np.array(points) - camera[:3]) @ orientation(camera)
    return mid + camera[3] * p[:, :2] / p[:, 2:]


def oblique(params, spans=False):
    """Compare tip centres, or the top-to-base span to reduce pose error."""
    height, pitch, start, offset = params
    result = []
    for key, (eye, aim, fov, width, pixels) in cameras.items():
        d = np.subtract(aim, eye)
        d /= np.linalg.norm(d)
        cam = np.r_[eye, pixels/2/tan(radians(fov/2)), atan2(d[0], -d[2]), np.arcsin(d[1])]
        for side, label in [(-1, 'north'), (1, 'south')]:
            tops = np.array(marks['tops'][key][label])
            feet = np.array(marks['feet'][key][label])
            count = len(feet) if spans else len(tops)

            def row(h):
                pts = [deck(start-i*pitch, h, side*offset) for i in range(count)]
                return project(cam, pts, np.array([width, pixels])/2)

            errors = row(height) - tops[:count]
            if spans:
                errors = (errors - (row(0)-feet))[:, 1]
            result.extend(errors.ravel())
    return np.array(result)


def solve(fun, guess, scale=1.):
    fit = least_squares(fun, guess, loss='soft_l1', f_scale=scale)
    assert fit.success
    return fit.x


def study(index, height):
    """The pole may belong to either of two bays. Fit each separately."""
    u = -.24 - 13.4*index
    pole = [deck(u, y, 13.54) for y in (height, height-.218*(height-.17), 1.275, .17)]

    def camera(q):
        return np.r_[deck(*q[:3]), q[3:]]

    def residual(q):
        cam = camera(q)
        result = [(project(cam, hall)-image).ravel(),
                  (project(cam, pole)-marks['close']['lamp']).ravel()]
        # Rail post spacings in the photo are unknown. Fit just the two
        # continuous receiving lines. The post centres are separate checks.
        for name, h in [('grip', 1.275), ('stone', .17)]:
            g = np.array(marks['close'][name])
            line = project(cam, [deck(s, h, 13.67) for s in [-10, -115]])
            coefficients = np.polyfit(line[:, 0], line[:, 1], 1)
            result.append(np.polyval(coefficients, g[:, 0])-g[:, 1])
        return np.concatenate([*result, [(q[1]-1.64)*20]])

    # The tip is isolated on sky. The bottom and rail are partly
    # obscured, and using a robust loss alone can reject the whole lamp.
    def weighted(q):
        d = residual(q)
        d[24:26] *= 2.5
        return d

    fit = least_squares(weighted, [u+11, 1.68, 7.1, 960, -2.596, .11], x_scale="jac")
    assert fit.success
    q = fit.x
    cam = camera(q)
    d = residual(q)
    print('mast', index+1, 'mean hall, pole, line errors (px)',
          round(np.linalg.norm(d[:24].reshape(-1, 2), axis=1).mean(), 3),
          round(np.linalg.norm(d[24:32].reshape(-1, 2), axis=1).mean(), 3),
          round(np.abs(d[32:-1]).mean(), 3))
    print('eye, aim, fov', cam[:3].round(4), (cam[:3]+90*orientation(cam)[:, 2]).round(4),
          round(degrees(2*atan(center[1]/cam[3])), 5))


if __name__ == '__main__':
    estimated = solve(lambda x: oblique([*x, 13.38]), [5.59, 13.4, -.24])
    print('Top centres, robust height, pitch, first u (m)', estimated.round(3))
    print('Top to base, robust height (m)',
          solve(lambda h: oblique([h[0], 13.4, -.24, 13.67], True), [6.]).round(3))
    for h, offset in [(5.59, 13.38), (5.59, 13.67), (5.90, 13.67), (5.90, 13.54)]:
        x = [h, 13.4, -.24, offset]
        tips = oblique(x).reshape(-1, 2)
        spans = oblique(x, True)
        print('height and offset', h, offset, 'top RMS, span median absolute (px)',
              round(np.sqrt(np.sum(tips**2, axis=1).mean()), 3),
              round(np.median(np.abs(spans)), 3))
    for k in [4, 5]:
        study(k, 5.90)
