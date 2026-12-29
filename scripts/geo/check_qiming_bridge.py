"""Reproject SCU 35321 on the existing Qiming A and bridge geometry.

Run npm test first. scipy and numpy suffice here. Only the building and
two line traces enter the fit. The windows, reflected landmarks and row
of lamp tops are independent checks. No source photo is distributed.
"""
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]


def read(name):
    return json.loads((ROOT / name).read_text())


photo = read('data/qiming-bridge-study.json')
model = read('artifacts/qiming-markers.json')
bridge = read('artifacts/qiming-bridge.json')
size = np.array(photo['viewport'])
origin, end = np.array(bridge['axis'])
along = end - origin
outward = np.cross(along, [0., 1., 0.])
assert np.isclose(np.linalg.norm(along), 1.)


def axes(camera):
    # Heading from +Z towards +X. Image coordinates have positive Y down.
    yaw, pitch, _, roll = np.radians(camera[3:])
    front = np.array([np.sin(yaw)*np.cos(pitch), np.sin(pitch),
                      np.cos(yaw)*np.cos(pitch)])
    right = np.array([-np.cos(yaw), 0., np.sin(yaw)])
    up = np.cross(right, front)
    return np.stack([right*np.cos(roll) + up*np.sin(roll),
                     right*np.sin(roll) - up*np.cos(roll), front], axis=1)


def image(camera, vectors):
    q = vectors @ axes(camera)
    return size/2 + q[..., :2]/q[..., 2:] * size[1]/2 / np.tan(np.radians(camera[5]/2))


def project(camera, points):
    return image(camera, np.asarray(points) - camera[:3])


def location(camera):
    return np.stack([along, outward]) @ (camera[:3] - origin)


def residual(camera, group='marks'):
    measured = photo[group]
    points = np.array([model[k] for k in measured])
    if group == 'reflections':
        points[:, 1] = 2*bridge['lakeLevel'] - points[:, 1]
    return project(camera, points) - np.array(list(measured.values()))


def edge_error(camera):
    # A trace constrains the height at each measured x, not a known
    # distance along the bridge. Either line may extend behind the camera.
    parts = []
    for k in ('rail', 'curb'):
        a, b = project(camera, bridge[k])
        x, y = np.array(photo[k]).T
        parts.append(a[1] + (x-a[0])*(b[1]-a[1])/(b[0]-a[0]) - y)
    return np.concatenate(parts)


def fit(edges=True, station=None, height=None):
    def errors(c):
        out = residual(c).ravel()
        if edges:
            out = np.r_[out, .8*edge_error(c), 3*c[6]]
        if station is not None:
            out = np.r_[out, 100*(location(c)[0]-station)]
        if height is not None:
            out = np.r_[out, 1000*(c[1]-height)]
        return out

    eye = origin - 245*along + 15.96*outward + [0, .97, 0]
    result = least_squares(errors, np.r_[eye, 88., .5, 32.5, 0.], x_scale='jac',
                           loss='soft_l1', f_scale=3. if edges else 4.)
    if not result.success:
        raise RuntimeError(result.message)
    return result.x


def window_errors(camera):
    holes = np.array(bridge['reveals'])
    # The full rectangle includes perspective. Compare its projected
    # physical centre and its screen-aligned bounding width and height.
    centre = project(camera, holes.mean(axis=1))
    lengths = np.ptp(project(camera, holes), axis=1)
    return np.column_stack((centre, lengths)) - np.array(photo['slots'])


def convergence():
    # Assume one regular spacing. P(i) = V - B / (i+C), where i is the
    # sequence number of each visible lamp, not an ID in the current model.
    lamps = np.array(photo['lamps'])
    i = np.arange(len(lamps))[:, None]

    def loss(p):
        return (p[:2] - p[2:4]/(i + p[4]) - lamps).ravel()

    result = least_squares(loss, [245., 464., 220., 670., 2.2],
                           loss='soft_l1', x_scale='jac')
    assert result.success
    lines = np.array([np.polyfit(*np.array(photo[k]).T, 1) for k in ('rail', 'curb')])
    x = (lines[1, 1]-lines[0, 1])/(lines[0, 0]-lines[1, 0])
    return result.x[:2], np.array([x, np.polyval(lines[0], x)])


def report(c, label):
    print(label, 'station, offset', location(c).round(2))
    print('eye', c[:3].round(5), 'aim', (c[:3]+180*axes(c)[:, 2]).round(5),
          'fov, roll', c[5:].round(5))
    for k in ('marks', 'reflections'):
        delta = residual(c, k)
        e = np.linalg.norm(delta, axis=1)
        worst = e.argmax()
        print(k, len(e), 'mean/max px', np.round([e.mean(), e.max()], 2),
              list(photo[k])[worst], 'dx,dy', delta[worst].round(2))
    print('bridge vertical RMS px', round(np.sqrt(np.mean(edge_error(c)**2)), 2))
    openings = window_errors(c)
    print('side windows', len(openings), 'mean centre distance px',
          round(np.linalg.norm(openings[:, :2], axis=1).mean(), 2),
          'mean absolute width/height error px', np.abs(openings[:, 2:]).mean(axis=0).round(2))


if __name__ == '__main__':
    report(fit(edges=False), 'building only')
    camera = fit()
    report(camera, 'building + rail + curb')
    lamps, lines = convergence()
    print('vanishing points for lamp tops, lines, model',
          lamps.round(2), lines.round(2), image(camera, along).round(2))
    report(fit(station=-254), 'alternative further west')
    report(fit(height=1.46), 'alternative within orbit height range')
