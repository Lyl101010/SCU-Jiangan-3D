"""Estimate the two waterside elevations nearest the east arch.

The two camera origins are independent. Crops of a single panorama
only estimate focal length and angle. Coordinates in metres follow
canal.py. The numerical observations are archived without any imagery.
"""
import json
from math import atan, degrees
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from canal import axes, camera, campus, centre, orient, rays, root, study
from law import project, stops, zoom_view

data = json.loads((root / 'data/wenxiang-study.json').read_text())
gate = data['arch']
bridge = stops['culture']


def relative():
    """Match wide to wide and wide to zoom at the arch. Fit two
    focal lengths and four rotations. Rows of camera() are right,
    down, forward, so each basis is left-handed."""
    base = camera([0., 0., 0.])
    pairs = []
    for key, values in gate['overlaps'].items():
        i, j = map(int, key)
        pts = np.array(values)
        keep = (np.arange(len(pts))+1) % 4 > 0
        pairs.append((i, j, pts[keep], pts[~keep]))

    def solve(z):
        f = [z[0]]*2+[z[1]]*3
        poses = [base]
        errors, checks = [], []
        for i, j, train, check in pairs:
            assert j == len(poses)
            a = rays(train[:, :2], f[i], poses[i])
            b = rays(train[:, 2:], f[j], base)
            turn = Rotation.align_vectors(b, a)[0].as_matrix()
            poses.append(base @ turn)
            errors.extend((a @ turn.T - b)*600.)
            world = rays(check[:, :2], f[i], poses[i])
            p = world @ poses[j].T
            checks.extend(np.linalg.norm(centre+f[j]*p[:, :2]/p[:, 2:]-check[:, 2:], axis=1))
        return np.ravel(errors), np.array(poses) @ base.T, f, np.asarray(checks)

    z = least_squares(lambda v: solve(v)[0], [600., 920.], bounds=([350., 670.], [780., 1100.]),
                      loss='soft_l1', f_scale=.75).x
    _, turns, f, err = solve(z)
    print('arch focal pixels', z.round(2), 'reserved', len(err), 'mean/max px',
          np.round([err.mean(), err.max()], 2))
    assert len(err) == 24 and err.max() < 4
    return turns, f


def arch_pose():
    turns, f = relative()
    refs = json.loads((root / 'data/east-gate.json').read_text())['marks']
    pin = np.array([*gate['centre'], 0])
    assert np.linalg.norm(axes([513.88, -309.90])+[9, 0]-pin[:2]) < .001
    model = np.array([[v, -u, h] for key in gate['marks'] for u, h, v in [refs[int(key)][0]]])
    xy = np.array(list(gate['marks'].values()))

    def errors(p):
        proj = project(model-p[:3], np.r_[f[0], p[3:]])
        m = turns[4] @ camera(p[3:])
        direction = centre+f[4]*m[:2, 0]/m[2, 0]
        return proj-xy, direction-gate['axis']

    def target(z):
        err, horizon = errors(z)
        # The gate dimensions are inferred from a different image.
        # Weight the distant axis separately from the nearby arch.
        return np.r_[err.ravel(), 1.3*horizon, 6.*(z[2]-1.7)]

    p = least_squares(target, [25., 0., 1.65, 3.35, .02, .03],
                      loss='soft_l1', f_scale=2.6, x_scale='jac').x
    err, horizon = errors(p)
    err = np.linalg.norm(err, axis=1)
    print('arch position', np.round(p[:3]+pin, 2), 'gate marks', len(err),
          'median/max px', np.round([np.median(err), err.max()], 2), 'axis', horizon.round(2))
    assert np.median(err) < 6 and 1 < p[2] < 2.5
    return p[:3]+pin, turns @ camera(p[3:]), f


def stereo(origin, left, right):
    result = []
    for a, b in zip(left, right):
        t, u = np.linalg.lstsq(np.array([a, -b]).T, origin-bridge, rcond=None)[0]
        assert t > 0 and u > 0
        p, q = bridge+t*a, origin+u*b
        result.append(np.r_[(p+q)*.5, np.linalg.norm(p-q)])
    return np.array(result)


def report(name, m, f):
    a, pitch = np.arctan2(m[2, 1], m[2, 0]), np.arcsin(m[2, 2])
    roll = np.arctan2(m[0, 2], -m[1, 2])
    print(name, 'yaw/pitch/roll, vertical FOV', np.round(np.degrees([a, pitch, roll]), 3),
          round(2*degrees(atan(centre[1]/f)), 3))


def main():
    z = zoom_view('bridge', orient(study['culture']), data['bridge'])
    origin, turns, f = arch_pose()
    view = camera(z[1:])
    report('bridge', view, z[0])
    for i, name in enumerate(gate['frames']):
        report(name, turns[i], f[i])

    def here(points):
        return rays(points, z[0], view)

    def there(points, i):
        return rays(points, f[i], turns[i])

    row = data['columns']
    pairs = stereo(origin, here(row['double'][:5]), there(row['gateDouble'], 3))
    print('piers, UVH and closest distance', pairs.round(2))
    step = np.diff(pairs[:, 0])
    print('spacing mean/std', round(step.mean(), 2), round(step.std(), 2))
    assert 8 < step.mean() < 10 and pairs[:, 3].max() < 1.5

    lower = data['single']
    for name, i in [('outer', 2), ('wing', 1)]:
        common = stereo(origin, here([lower['eaves'][1]]), there([lower[name][0]], i))
        print('single eave tip', name, common.round(2))
        assert common[0, 3] < 3.5
        cap = stereo(origin, here(lower['glass']), there(lower[name][1:3], i))
        print('corners of glazed return', name, cap.round(2))
        assert cap[:, 3].max() < 1.5 and 7.5 < cap[0, 0]-cap[1, 0] < 10.5

    def on_plane(st, directions, v):
        return st+directions*((v-st[1])/directions[:, 1:2])

    for way, key in zip(data['ways'], ('double', 'single')):
        b = next(x for x in campus['buildings'] if x['id'] == way)
        print(way, 'footprint', axes(b['plan'][0])[1:3].round(2))
        points = on_plane(bridge, here(row[key]), -55.6)
        print('row on nominal plane', points[:, [0, 2]].round(2))
        eaves = data[key]['eaves']
        print('roof on nominal plane', on_plane(bridge, here(eaves), -53.5).round(2))
    print('tower', on_plane(bridge, here(data['double']['frame']), -56.35).round(2))
    print('second eave', on_plane(bridge, here(data['double']['lower']), -52.8).round(2))
    # The shadow line below the deep eaves and the foot are occluded
    # in places. A single nominal plane is only a test of the storey count.
    levels = on_plane(origin, there(lower['levels'], 2), -55.6)[:, 2]
    print('floor bands, lower wing', levels.round(2), 'intervals', -np.diff(levels).round(2))
    assert np.all((3 < -np.diff(levels)) & (-np.diff(levels) < 5.5))
    print('glass corner and door foot',
          on_plane(origin, there(lower['outer'][1:], 2), -56).round(2))


if __name__ == '__main__':
    main()
