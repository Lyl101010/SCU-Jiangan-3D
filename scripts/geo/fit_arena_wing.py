"""Intersect sight lines above the arena from two unrelated SCU panoramas.

Hold the plaza solution fixed. Rebuild the canal station without consulting
the arena: orient against the water and the verticals, position with the east
wing and both banks. The image centre and axes follow the two original studies.
"""
import io
import json
from contextlib import redirect_stdout
from itertools import product
from math import acos, degrees

import numpy as np

import canal
import fit_arena as hall
from pinhole import orientation

study = json.loads((canal.root/'data/arena-wing.json').read_text())
xyz0 = hall.world([0, 0, 0])
# right, up and out in the coordinate system of the arena.
basis = np.array([hall.world(row) - xyz0 for row in np.eye(3)])


def canal_camera():
    station = canal.study['culture']
    i, xy, _ = next(row for row in station['directionChecks'] if row[2] == 'eastWing')
    east = next(b for b in canal.campus['buildings'] if b['id'] == 'w604433538')
    x, z = canal.axes(east['plan'][0][1])
    with redirect_stdout(io.StringIO()):
        calibration = canal.orient(station)
        views = canal.cameras(calibration)
        direction = canal.rays(xy, calibration[0], views[i])
        # Solve along and across separately, including the slight taper.
        u = 400.
        for _ in range(8):
            eye, v = canal.bank_scale(calibration, u)
            u = x - direction[0]*(z-v)/direction[1]
    e, s = np.array([u, v]) @ canal.rotation.T + canal.origin
    # The upper tread and pedestrian deck both lie near +7 cm.
    centre = np.array([e, eye+.07, s])
    # The canal solver expresses rays as U, V, Y. Here we need X, Y, Z.
    axes = np.column_stack([views[0][:, :2] @ canal.rotation.T, views[0][:, 2]])
    return centre, axes[:, [0, 2, 1]], float(calibration[0]), canal.centre


def plaza_camera():
    cam, _, _ = hall.fit()
    return (hall.world(cam[:3]), orientation(cam).T @ basis, float(cam[3]),
            np.array(hall.ref['viewport'])/2)


def ray(photo, xy):
    _, axes, f, middle = photo
    return canal.unit(np.r_[np.array(xy)-middle, f] @ axes)


def intersect(photos, pixels):
    a, b = photos
    va, vb = [ray(cam, xy) for cam, xy in zip(photos, pixels, strict=True)]
    dist, reach = np.linalg.solve(np.column_stack([va, -vb])[[0, 2]], (b[0]-a[0])[[0, 2]])
    assert min(dist, reach) > 0
    p, q = a[0]+va*dist, b[0]+vb*reach
    return (p+q)*.5, [p[1], q[1]], degrees(acos(va @ vb))


def project(photo, pts):
    eye, axes, f, middle = photo
    d = (np.array(pts)-eye) @ axes.T
    return d[..., :2]*f/d[..., 2:] + middle


def line_offsets(photo, pair, pixels):
    a, b = project(photo, pair)
    dx, dy = canal.unit(b-a)
    return (np.asarray(pixels)-a) @ [-dy, dx]


def roof(photos):
    """Fit the visible profile, keeping the remote edge close to the map.

    No observations of the remote corners themselves are available. Keep
    the south footprint fixed, allow only a transverse shift at the east
    corner, and use the height of the ring as a prior at both distant tips.
    """
    from scipy.optimize import least_squares

    b = next(b for b in canal.campus['buildings'] if b['id'] == 'w573621755')
    src = np.asarray(b['plan'][0])
    local = (src-xyz0[[0, 2]]) @ basis[::2, ::2].T
    south = local[local[:, 0].argmax()]
    east = local[local[:, 1].argmin()]
    near = intersect(photos, study['matches']['tip'])[0]
    print('from map to tip', np.round(near[[0, 2]] - src[local[:, 0].argmin()], 2))

    def residuals(x):
        hs, he, thickness, dx = x
        s = hall.world([south[0], hs, south[1]])
        e = hall.world([east[0]+dx, he, east[1]])
        depth = np.array([0, thickness, 0])
        segments = {'cap': [near, s], 'bottom': [near-depth, s-depth],
                    'rearTop': [near, e], 'rearUnder': [near-depth, e-depth]}
        for key, segment in segments.items():
            for view, pixels in zip(photos, study['edges'][key], strict=True):
                if pixels:
                    yield line_offsets(view, segment, pixels)

    def loss(x):
        hs, he, thickness, dx = x
        # Approximate priors. One pixel in the objective equals a shift of
        # 1.6 m at either end, .20 m in panel depth or 1 m across the east wing.
        return np.concatenate([*residuals(x), [(hs-20)/1.6, (he-20)/1.6,
                                               (thickness-2.36)/.20, dx]])

    result = least_squares(loss, [20., 20., 2.36, 0.])
    offsets = np.abs(np.concatenate(list(residuals(result.x))))
    print('south Y, east Y, thickness, transverse change', result.x.round(3))
    print(len(offsets), 'line samples, mean/max abs px',
          np.round([np.mean(offsets), np.max(offsets)], 2))



def stairs():
    """Four outside landings, four visible noses, four opposite landings.

    Assume all front edges are on the same vertical plane. A family of
    similar stairs gives the same photograph. Retain the existing depth.
    """
    from scipy.optimize import least_squares

    cam, _, _ = hall.fit()
    src = study['stairs']
    observed = np.array([src[key] for key in ('outside', 'start', 'end')])

    def offsets(x, v):
        start, width, run, first, rise = x
        corners = [(0, start), (0, start+width), (1, start+width+run)]
        points = np.array([[[u, first+(i*2+j)*rise, v] for i in range(4)]
                           for j, u in corners])
        return (hall.project(cam, points)-observed).ravel()

    for depth in [src['front'], src['front']+4]:
        result = least_squares(offsets, [-45, 1.18, 3.7, 2.56, 2.05], args=(depth,))
        dev = np.linalg.norm(result.fun.reshape(-1, 2), axis=1)
        print('stair front', depth, 'u, width, run, first, rise', result.x.round(3),
              'mean/max px', np.round([dev.mean(), dev.max()], 2))


def sensitivity(photos):
    """A stress check, not a confidence interval or survey uncertainty."""
    a, b = photos
    tip = study['matches']['tip']
    cases = []
    for sx, sy, tx, ty, du, dh in product((-1, 1), repeat=6):
        offset = np.array([du*2, 0]) @ canal.rotation.T
        other = (b[0]+np.r_[offset[0], dh*.4, offset[1]], *b[1:])
        xy = np.asarray(tip) + np.array([[sx, sy], [tx, ty]])*2
        centre, _, _ = intersect([a, other], xy)
        cases.append(centre)
    return np.array([np.min(cases, axis=0), np.max(cases, axis=0)])


if __name__ == '__main__':
    views = [plaza_camera(), canal_camera()]
    for label, pair in study['matches'].items():
        point, y, angle = intersect(views, pair)
        local = (point-xyz0) @ basis.T
        print(label, 'world', point.round(2), 'local', local.round(2),
              'heights', np.round(y, 2), 'angle', round(angle, 2))
    stairs()
    roof(views)
    print('tip sensitivity', sensitivity(views).round(2))
    eye, axes, focal, _ = views[1]
    print('canal calibration', json.dumps({'eye': eye.round(6).tolist(),
          'axes': axes.round(8).tolist(), 'focal': round(focal, 6)}))
