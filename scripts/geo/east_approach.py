"""Estimate the two sides of the Jiang'an east forecourt.

Run with scripts/geo/requirements-photo.txt. Only numerical observations
are needed. Each panorama has a single camera origin, even at different
zoom levels. The stone arch and its canal axis tie the poses to the map.
"""
import json
from dataclasses import dataclass
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

from canal import camera, centre, rays, root
from wenxiang import arch_pose, gate, report

survey = json.loads((root/'data/east-approach-study.json').read_text())
marks = json.loads((root/'data/east-gate.json').read_text())['marks']
reference = np.array([*gate['centre'], 0.])
# Convert [right when looking in, toward city, up] to canal [U,V,Y].
basis = np.array([[0., -1., 0.], [1., 0., 0.], [0., 0., 1.]])
identity_view = camera([0., 0., 0.])


@dataclass
class View:
    position: np.ndarray
    turn: np.ndarray
    focal: float

    def ray(self, pixels):
        return rays(pixels, self.focal, self.turn)

    def plane(self, pixels, height):
        directions = self.ray(pixels)
        return self.position+directions*((height-self.position[2])/directions[:, 2:])

    def screen(self, points):
        q = (points-self.position) @ self.turn.T
        return centre+self.focal*q[:, :2]/q[:, 2:]


def overlaps(section):
    for key, raw in survey[section]['overlap'].items():
        a, b = key.split('-')
        all_pairs = np.asarray(raw)
        fit = np.arange(1, len(raw)+1) % 5 != 0
        yield a, b, all_pairs[fit], all_pairs[~fit]


def align(section, anchors, focal, initial):
    """Fit the field of view and distribute drift around closed loops.

    Each relative turn is a least-squares fit to rays on the unit sphere.
    The last step solves the network of constraints M_b = R_ab M_a with
    fixed reference views, then projects each basis to an orthogonal one.
    """
    links = list(overlaps(section))
    names = sorted({x for a, b, *_ in links for x in (a, b)}-set(anchors))

    def fit(z):
        focals = focal(z)
        err, turns = [], []
        for a, b, pts, _ in links:
            x = rays(pts[:, :2], focals[a], identity_view)
            y = rays(pts[:, 2:], focals[b], identity_view)
            r = Rotation.align_vectors(y, x)[0].as_matrix()
            err.extend((x @ r.T-y)*600.)
            turns.append(identity_view @ r @ identity_view.T)
        return np.ravel(err), turns

    z = least_squares(lambda x: fit(x)[0], initial, loss='soft_l1', f_scale=.45).x
    blocks, goals = [], []
    for (a, b, *_), r in zip(links, fit(z)[1]):
        matrix = np.zeros((3, len(names)*3))
        target = np.zeros((3, 3))
        for key, transform in [(a, r), (b, -np.eye(3))]:
            if key in anchors:
                target -= transform @ anchors[key]
            else:
                i = names.index(key)*3
                matrix[:, i:i+3] += transform
        blocks.extend(matrix)
        goals.extend(target)
    fitted, _, rank, _ = np.linalg.lstsq(blocks, goals, rcond=None)
    assert rank == len(names)*3
    turns = anchors.copy()
    for key, value in zip(names, fitted.reshape(-1, 3, 3)):
        u, _, vt = np.linalg.svd(value)
        turns[key] = u @ vt
        assert np.linalg.det(turns[key]) < 0
    focals = focal(z)
    errors = []
    for a, b, _, check in links:
        r = rays(check[:, :2], focals[a], turns[a]) @ turns[b].T
        pred = centre+focals[b]*r[:, :2]/r[:, 2:]
        errors.extend(np.linalg.norm(pred-check[:, 2:], axis=1))
    print(section, 'focal(s)', z.round(2), 'reserved', len(errors),
          'median/max px', np.round([np.median(errors), max(errors)], 2))
    assert max(errors) < 4.
    return turns, focals


def stations():
    station, absolute, scale = arch_pose()
    position = (station-reference) @ basis.T
    fixed = survey['arch']['base']
    anchors = {key: absolute[i] @ basis.T for key, i in fixed.items()}

    def inner_focal(z):
        names = {name for a, b, *_ in overlaps('arch') for name in (a, b)}
        return {name: (scale[fixed[name]] if name in fixed else
                z[0] if name in survey['arch']['zoom'] else scale[0]) for name in names}

    directions, f = align('arch', anchors, inner_focal, [830.])
    inner = {key: View(position, m, f[key]) for key, m in directions.items()}
    bands = survey['entrance']['bands']

    def outside_focal(z):
        return {key: z[i] for i, group in enumerate(bands) for key in group}

    turns, g = align('entrance', {'faceClose': identity_view}, outside_focal,
                     [380., 550., 380., 850., 920.])
    control = survey['archCorners']
    xyz = np.asarray([marks[int(k)][0] for k in control])[:, [0, 2, 1]]
    xy = np.array(list(control.values()))
    pairs = survey['balls']['pairs']
    inside = np.array([a for a, b in pairs])
    keep = np.array([b is not None for a, b in pairs])
    outside = np.array([b for a, b in pairs if b])

    def external(s, name):
        return View(s[:3], turns[name] @ identity_view.T @ camera(s[3:6]) @ basis.T, g[name])

    def score(s):
        face = external(s, 'faceClose')
        balls = inner['out'].plane(inside, s[6])
        # The row sits above road level. Fit the apparent common height
        # instead of imposing the same pavement grade at both stations.
        return (face.screen(xyz)-xy, face.screen(balls[keep])-outside, balls)

    def loss(s):
        arch_error, row_error, balls = score(s)
        return np.r_[arch_error.ravel(), 1.2*row_error.ravel(),
                     (s[:3]-[.5, 77., 1.86])*[.27, .04, 1.6],
                     8.*(s[6]-.11), 3.*np.diff(balls[:, 1])]

    s = least_squares(loss, [.0, 76., 2., 3.28, .01, .02, .16],
                      loss='soft_l1', f_scale=1.36, x_scale='jac').x
    arch_error, row_error, balls = score(s)
    print('stations in arch coordinates', position.round(3), s[:3].round(3))
    for name, residual in [('arch', arch_error), ('spheres', row_error)]:
        values = np.linalg.norm(residual, axis=1)
        print(name, len(values), 'median/max px', np.round([np.median(values), max(values)], 2))
        assert np.median(values) < 3. and max(values) < 6.
    print('spheres', balls.round(2))
    outer = {key: external(s, key) for key in turns}
    return inner, outer


def match(a, b, pairs):
    result = []
    for x, y in pairs:
        p, q = a.ray([x])[0], b.ray([y])[0]
        t, u = np.linalg.lstsq(np.array([p, -q]).T, b.position-a.position, rcond=None)[0]
        assert t > 0 and u > 0
        left, right = a.position+p*t, b.position+q*u
        result.append(np.r_[(left+right)*.5, np.linalg.norm(left-right)])
    return np.asarray(result)


def check():
    inner, outer = stations()
    roof = survey['roof']
    a, b = roof['frames']
    points = match(inner[a], outer[b], roof['pairs'])
    print('roof u v height ray gap, m', points.round(2))
    assert points[:, 3].max() < .25 and np.ptp(points[:, 2]) < .24
    # The sightline between two trunks is the useful check. A tree tip
    # need not be directly above its root, especially in the widest view.
    plan = json.loads((root/'data/arch-garden.json').read_text())
    roots = np.asarray(plan['wells'])[:, :3]
    for target, count, bound in [('feet', 24, 9.), ('tips', 3, 26.)]:
        errors = []
        for name, row in survey['garden'][target].items():
            view = inner.get(name) or outer[name]
            points = roots[[i for i, *_ in row]]
            if target == 'feet':
                points[:, 2] = .295
            errors.extend(np.linalg.norm(view.screen(points)-np.asarray(row)[:, 1:], axis=1))
        print(target, len(errors), 'median/max px', np.round([np.median(errors), max(errors)], 2))
        assert len(errors) == count and max(errors) < bound
    for name in ['frame', 'outside', 'faceClose', 'return', 'wxGable']:
        view = inner.get(name) or outer[name]
        report(name, view.turn @ basis, view.focal)


if __name__ == '__main__':
    check()
