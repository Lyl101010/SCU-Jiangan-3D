"""Infer the three elevated Qiming connectors from existing camera fits.

Use the wing eaves for camera control. The four observations per roof are
two corners and two points along the unobstructed edges. The latter only
constrain line direction. Compare the campus diagram and street view
separately. The approximations are not a structural survey.
"""
import contextlib
import io
import json

import numpy as np
from scipy.optimize import least_squares

from check_qiming_position import pairs, study as diagram
from fit_wing_roofs import (camera, campus, hall_view, hit, local, pixels, reference,
                            root, size, wide_view)
from fit_wing_entry import fit as facade_fit, cam

notes = json.loads((root/"data/wing-bridges-study.json").read_text())
norm = np.linalg.norm


def frame(k):
    key = 'w60443654'+str('ADCB'.index(k))
    row = next(b['plan'][0] for b in campus['buildings'] if b['id'] == key)
    return np.array([local(x, 0, z)[::2] for x, z in row])


def relative(points, line):
    a = line[1]-line[0]
    return (points-line[0]) @ np.array([a, [-a[1], a[0]]]).T/norm(a)


def observations(crop):
    return np.array(crop["edge"])*crop["width"][0]/crop["width"][1]+crop["corner"]


def map_points(k):
    # Reuse the calibration of the previous study. Both observations
    # derive from one map crop, displayed at two different zoom levels.
    x, y = [np.vstack(p) for p in zip(*(pairs(key) for key in 'DCB'))]
    a, b = [(z-z.mean(0)) @ [1, 1j] for z in (x, y)]
    f = (np.conj(a) @ b)/(np.conj(a) @ a)
    inv = np.linalg.inv([[f.real, f.imag], [-f.imag, f.real]])
    uv = np.array(notes["map"][k])*diagram['display'][0]/notes['map']['size'][0]
    pts = (uv-y.mean(0)) @ inv+x.mean(0)
    return np.array([local(x, 0, z)[::2] for x, z in pts])


def along(wing, offset, slope, width):
    """Intersect parallel edges with the corresponding two walls."""
    a, b = frame(wing)[:2]
    axis = (b-a)/norm(b-a)
    x, z = frame('A')[[6, 7] if wing == 'B' else [7, 8]]
    direction = np.array([-slope, 1])
    base = b-offset*axis + np.array([[-.5], [.5]])*width*axis
    lengths = np.linalg.solve(np.stack([direction, x-z], axis=1), (x-base).T)[0]
    return np.vstack([base, base+lengths[:, None]*direction])


def distance(pts, start, end):
    delta = end-start
    normal = delta[..., ::-1]*[-1, 1]/norm(delta, axis=-1)[..., None]
    return np.sum((pts-start)*normal, axis=-1)


def cameras():
    with contextlib.redirect_stdout(io.StringIO()):
        front = camera(reference()[0])
        b = hall_view(wide_view(front))
    return {"D": front, "C": front, "B": b}


def fit(views):
    def cost(x):
        height, slope, width = x[:3]
        error = []
        for k, offset in zip("DCB", x[3:]):
            roof = along(k, offset, slope, width)
            pts = pixels(views[k], np.insert(roof, 1, height, axis=1), size)
            uv = observations(notes["aerial"][k])
            error.extend((pts[:2]-uv[:2]).ravel())
            error.extend(distance(uv[2:], pts[:2], pts[2:]))
        return np.array(error)
    x0 = [12.1, .39, 3.6, 2.4, 2.15, 2.4]
    result = least_squares(cost, x0, x_scale="jac", loss="soft_l1", f_scale=2)
    assert result.success
    print("Aerial only, elevation / slope / width / offsets", result.x.round(3))
    print("Aerial residuals, pixels", result.fun.reshape(3, -1).round(2).tolist())
    return result.x


def ground_check(roof):
    # The lower railing and cladding may be a little inboard of the
    # edge. Do not use this view to rotate the plan of the bridge.
    view = cam(facade_fit()[0], 0)
    s = notes['street']
    xz = relative(roof[[1, 3]], frame("B")[2:4])
    def project(y):
        return pixels(view, np.insert(xz, 1, y, axis=1), size)
    def full(points):
        return np.array(points)*s['width'][0]/s['width'][1]+s['offset']
    for part in ('top', 'edge', 'rail', 'lip', 'soffit'):
        obs = full(s[part])
        fit = least_squares(lambda y: distance(obs, *project(y[0])), [10.])
        print("Street level", part, round(fit.x[0], 2), "mean px", round(abs(fit.fun).mean(), 2))
    for j, level in enumerate([11.95, 8.72]):
        uv = full(np.array(s["posts"])[:, j])
        p = hit(view, uv, size, 1, level)
        print("Post spacing at", level, round(norm(p[1]-p[0]), 2))


def report():
    views = cameras()
    h, slope, width, *offsets = fit(views)
    for k, offset in zip('DCB', offsets):
        uv = observations(notes["aerial"][k])[:2]
        side = frame(k)[:2]
        low, high = (relative(hit(views[k], uv, size, 1, y)[:, ::2], side)[:, 1] for y in (8, 12))
        roof = along(k, offset, slope, width)
        ends = roof.reshape(2, 2, 2).mean(1)
        marks = map_points(k).reshape(2, 2, 2).mean(1)[::-1]
        print(k, "wall heights", np.round(8+4*low/(low-high), 2), "span", round(norm(ends[1]-ends[0]), 2))
        print("  centres", ends.round(2).tolist(), "distance from plan", norm(ends-marks, axis=1).round(2))
        if k == 'B':
            ground_check(roof)


if __name__ == '__main__':
    report()
