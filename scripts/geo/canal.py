"""Reconstruct the two campus promenade stations from numeric observations.

Run with scripts/geo/requirements-photo.txt. Camera coordinates use right,
down, forward. The site basis is U toward the arch, V toward the gym, Y up.
All images within one station are rotations of the same panorama. They
constrain directions, never a metric distance by triangulation.
"""
from math import atan, cos, degrees, sin
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/canal-study.json').read_text())
campus = json.loads((root/'public/data/layout.json').read_text())
centre = np.array(study['viewport']) / 2
origin = study['anchor']['axisOrigin']
slope = study['anchor']['axisSlope']
rotation = np.array([[1, -slope], [slope, 1]]) / np.hypot(1, slope)


def axes(points):
    return (np.asarray(points) - origin) @ rotation


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


street = next(w for w in campus['ways'] if w['id'] == study['road'])
way = axes(street['path'])
ab = next((b - a for a, b in zip(way, way[1:]) if min(a[1], b[1]) < 0 < max(a[1], b[1])))
along = unit(ab)*np.sign(ab[1])
across = np.array([along[1], -along[0]])
directions = {'vertical': [0., 0., 1.], 'u': [1., 0., 0.], 'road': [*along, 0.]}


def camera(pose):
    a, p, roll = pose
    aim = np.array([cos(a)*cos(p), sin(a)*cos(p), sin(p)])
    side = np.array([-sin(a), cos(a), 0.])
    down = np.cross(side, aim)
    return np.array([side*cos(roll) - down*sin(roll), side*sin(roll) + down*cos(roll), aim])


def cameras(z):
    return np.array([camera(p) for p in z[1:].reshape(-1, 3)])


def rays(points, focal, view):
    xy = (np.asarray(points) - centre) / focal
    uvw = np.concatenate([xy, np.ones((*xy.shape[:-1], 1))], -1)
    return unit(uvw @ view)


def orient(station):
    """Relative rotation from overlaps. Level the result using parallel lines."""
    first = np.radians([[a, p, 0.] for a, p in station['initial']])
    initial = np.r_[380., first.ravel()]
    segments = station['lines']
    ids = [m[0] for m in segments]
    dirs = np.array([directions[m[1]] for m in segments])
    ends = np.array([m[2:] for m in segments]).reshape(-1, 2, 2) - centre
    delta = ends[:, 0] - ends[:, 1]
    mid = ends.mean(1)
    pairs = [(int(key[0]), int(key[1]), row) for key, row in station['rays'].items()]

    def lines(z, views):
        # Use directions rather than vanishing points at unbounded distances.
        v = np.einsum('ni,nji->nj', dirs, views[ids])
        edge = unit(v[:, :2]*z[0] - mid*v[:, 2:])
        return edge[:, 1]*delta[:, 0] - edge[:, 0]*delta[:, 1]

    def overlap(z, views):
        diffs = []
        for i, j, row in pairs:
            x = np.array(row['control'])
            diffs.append(rays(x[:, :2], z[0], views[i]) - rays(x[:, 2:], z[0], views[j]))
        return 370*np.concatenate(diffs)

    def residual(z):
        views = cameras(z)
        return np.r_[overlap(z, views).ravel(), .25*lines(z, views)]

    bounds = (np.r_[270, first.ravel() - .43], np.r_[650, first.ravel() + .43])
    z = least_squares(residual, initial, bounds=bounds, x_scale='jac',
                      loss='soft_l1', f_scale=.67).x
    views = cameras(z)
    distances = []
    for i, j, row in pairs:
        x = np.array(row['check'])
        d = rays(x[:, :2], z[0], views[i]) @ views[j].T
        assert np.all(d[:, 2] > 0)
        dest = centre + z[0]*d[:, :2]/d[:, 2:]
        distances.extend(np.linalg.norm(dest - x[:, 2:], axis=-1))
    print(station['scene'], 'focal px', round(z[0], 2),
          'vertical field', round(degrees(2*atan(centre[1]/z[0])), 2))
    print('orientation, degrees (U to V, pitch, roll)')
    print(np.round(np.degrees(z[1:].reshape(-1, 3)), 3))
    print('median line discrepancy', round(np.median(abs(lines(z, views))), 2), 'px')
    print(len(overlap(z, views)), 'control,', len(distances), 'reserved, mean/max px',
          np.round([np.mean(distances), max(distances)], 2))
    assert np.median(distances) < 2.5
    return z


def floor(z, image, points, height):
    """Intersect a plane below the camera. Return relative U,V in metres."""
    r = rays(points, z[0], cameras(z)[image])
    assert np.all(r[..., 2] < 0)
    return -height*r[..., :2]/r[..., 2:]


def row_axes(angle):
    return np.array([cos(angle), -sin(angle), 0.]), np.array([-sin(angle), -cos(angle), 0.])


def blocks(z, eye=1.60):
    """A common step and block size on the western edge of the east crossing."""
    obs = np.array(study['culture']['corners'])
    image, number, side, back, top = obs[:, :5].T
    controls = image != 3
    views = cameras(z)

    def discrepancy(k):
        angle, offset, step, edge, width, depth, height = k
        row, outward = row_axes(angle)
        points = ((offset + number*step + side*width*.5)[:, None]*row +
                  (edge + back*depth)[:, None]*outward +
                  (height*top - eye)[:, None]*np.array([0., 0., 1.]))
        q = np.einsum('ni,nji->nj', points, views[image.astype(int)])
        return centre + z[0]*q[:, :2]/q[:, 2:] - obs[:, 5:]

    guess = [.65, -.2, 1.9, 1.72, .64, .64, .45]
    k = least_squares(lambda x: discrepancy(x)[controls].ravel(), guess, x_scale='jac',
                      loss='soft_l1', f_scale=2.5).x
    err = np.linalg.norm(discrepancy(k), axis=1)
    for mask in (controls, ~controls):
        print(mask.sum(), 'corners, median/mean/max px',
              np.round([np.median(err[mask]), np.mean(err[mask]), max(err[mask])], 2))
    assert np.mean(err[~controls]) < 10
    side = row_axes(k[0])[1][:2]
    opposite = np.hstack([floor(z, i, xy, eye) @ side
                          for i, xy in study['culture']['edges']])
    print('width from other edge', (k[3] + k[5] - opposite).round(3))
    print('row angle', round(degrees(k[0]), 3),
          'tangent offset, pitch, cross offset, width, depth, height', k[1:].round(3))
    return k


def bank_scale(z, station_u=None):
    """Assume the long polygon edges mark the highest tread. Explore below."""
    poly = next(a['plan'][0] for a in campus['areas'] if a['id'] == study['anchor']['east'])
    if station_u is None:
        station_u = study['culture']['stationU']
    sides = []
    coord = axes(poly)
    for a, b in zip(coord, np.roll(coord, -1, axis=0)):
        if abs(b[0] - a[0]) < 30:
            continue
        weight = (station_u - a[0])/(b[0] - a[0])
        sides.append(a[1] + (b[1] - a[1])*weight)
    near, far = sorted(sides)
    sections = {-1: [], 1: []}
    for view, points, side in study['culture']['banks']:
        sections[side].append(side*floor(z, view, points, 1)[:, 1])
    gym, law = (np.mean(sections[side], 0) for side in (1, -1))
    distances = gym + law
    eye = (far - near)/distances[0]
    bias = far - eye*gym[0]
    print('banks', np.round(sides, 2), 'amplification factors', distances.round(3))
    print('estimated camera height, transverse offset', np.round([eye, bias], 2))
    for rise in (.12, .16, .19):
        levels = eye + np.arange(3)*rise
        print('riser', rise, 'tread insets', np.round(-np.diff(distances*levels)/2, 2))
    return eye, bias


def calendar_error(q, z, eye, angle, side):
    """Fit four folded calendar shapes. Try both orders of the near feet."""
    station1, station2, mid, edge, width, length, h = q
    observations = []
    views = cameras(z)
    for i, s, group, pixels in study['culture']['calendars']:
        anchor = np.array([(station1, station2)[group], mid + s*edge, -eye])
        short = side*np.array([cos(angle), s*sin(angle), 0.])*width*.5
        long = np.array([-sin(angle), s*cos(angle), 0.])*length
        peak = np.array([0., 0., h])
        points = anchor + np.array([short, -short, long+short, peak, long+peak])
        xyz = points @ views[i].T
        projected = centre + z[0]*xyz[:, :2]/xyz[:, 2:]
        observations.extend(projected - pixels)
    return np.array(observations)


def calendars(z, eye):
    def fit(angle, side):
        def residual(x):
            return calendar_error(x, z, eye, angle, side).ravel()
        bounds = ([-25, -55, -5, 6, .4, 2, .4], [-1, -8, 5, 28, 5, 16, 3])
        result = least_squares(residual, [-11, -27, -1, 12, 2, 8, 1.3], bounds=bounds,
                               x_scale='jac', loss='soft_l1', f_scale=2)
        errors = np.linalg.norm(result.fun.reshape(-1, 2), axis=1)
        return np.mean(errors), np.max(errors), result.x
    tests = [fit(0, 1), fit(0, -1)]
    parallel = [fit(a, s) for a in (np.pi/2, -np.pi/2) for s in (-1, 1)]
    best = min(tests, key=lambda t: t[0])
    print('calendar mean px, across vs along', np.round([best[0], min(t[0] for t in parallel)], 2))
    print('max across', round(best[1], 2), 'offsets and size', np.round(best[2], 2))
    assert best[0] < 5


def road_edge(z):
    """Use distance to the kerb and centre line to check scale alternatives."""
    p = study['waterside']
    distances = []
    for i, pixels in p['paving']:
        distances.append(-floor(z, i, pixels, 1) @ across)
    line = np.mean(distances, axis=0)
    off = np.vstack([floor(z, i, xy, 1) for i, xy in p['parapet']])
    kerb, yellow = line[0], line[2]
    wall = np.median(off @ across)
    height_from_road = street['width']*.5/(yellow - kerb)
    at_deck = 15./(yellow + wall)
    print('road cues in eye heights', line.round(2), 'planter', round(wall, 2))
    print('eye from generic road width vs bridge edge', round(height_from_road, 2), round(at_deck, 2))
    print('planters in road frame, 1.3 m effective eye')
    print((off @ np.array([across, along]).T*1.3).round(2))


def verify_anchor(z, name, centre_uv):
    """Project directions onto mapped wall planes, without using ridge heights."""
    corners = {'arena': ('w573621755', 0), 'eastWing': ('w604433538', 1),
               'lawCorner': ('w604433535', 7), 'lawEntrance': ('w604433535', 6)}
    eye_u, eye_v = centre_uv
    for i, xy, label in study[name]['directionChecks']:
        r = rays(xy, z[0], cameras(z)[i])
        if label == 'arch':
            point = axes([513.88, -309.90]) + [9, 0]
            toward = unit(point - centre_uv)
            error = np.arccos(np.clip(toward @ unit(r[:2]), -1, 1))
            print('arch bearing difference', round(degrees(error), 2), 'deg')
        else:
            key, index = corners[label]
            b = next(item for item in campus['buildings'] if item['id'] == key)
            x, v = axes(b['plan'][0][index])
            u = x - r[0]*(v - eye_v)/r[1]
            print(label, 'candidate station U', round(u, 2), 'delta', round(u-eye_u, 2))


def axial():
    """1D perspective division. Measure only along the water axis."""
    p = study['aerial']
    cross = (way[0] @ across)/across[0]
    results = []
    for y0 in p['originY']:
        # The high aerial view and both ground panoramas are independent.
        for u, y in [(study['culture']['stationU'], p['eastCentreY']), (578.3, p['archPoolY'])]:
            x = np.array([0, cross, u])
            r = np.array([y0, p['roadY'], y])
            a, b, d = np.linalg.solve(np.stack([x, np.ones(3), -x*r], 1), r)
            # y = (a*u+b)/(d*u+1)
            marks = np.array([p['westCentreY'], *p['westDividersY'], *p['eastDividersY']])
            results.append((b-marks)/(marks*d-a))
    values = np.array(results)
    print('western crossing then transverse lines')
    print('sensitivity minima', values.min(0).round(1))
    print('sensitivity maxima', values.max(0).round(1))
    assert p['westEdgeY'][0] > p['westEdgeY'][1] and p['eastEdgeY'][0] < p['eastEdgeY'][1]


if __name__ == '__main__':
    c = orient(study['culture'])
    k = blocks(c)
    h, v = bank_scale(c)
    print('rescaled row offset, step, edge, sizes', (k[1:]*h/1.6).round(3))
    calendars(c, h)
    verify_anchor(c, 'culture', [study['culture']['stationU'], v])
    w = orient(study['waterside'])
    road_edge(w)
    verify_anchor(w, 'waterside', [255., -1.2])
    axial()
