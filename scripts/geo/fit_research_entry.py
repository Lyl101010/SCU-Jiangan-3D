"""Fit the shared stone courses, mullions and reflected canopy edge.

All lengths are local metres, relative to the top step at the glass.
The scale is tied to the existing front, not measured at the building.
"""
import json
from pathlib import Path
import re

import numpy as np
from scipy.optimize import least_squares
from plaza_lens import PlazaLens, VIEWS
from fit_research import point

ROOT = Path(__file__).resolve().parents[2]
DATA = json.loads((ROOT / 'data/research-porch.json').read_text(encoding='utf-8'))['photos']


def camera(photo, p):
    x, y, z, yaw, tilt, f, roll = p
    eye = np.array([x, y, z])
    target = [x+z*np.tan(np.deg2rad(yaw)), y+z*np.tan(np.deg2rad(tilt)), 0.]
    width, height = photo['size']
    fov = np.rad2deg(2*np.arctan(height*.5/f))
    VIEWS['entry'] = eye, target, fov, roll
    return PlazaLens('entry', width, height)


def measurements(photo, p, shape, subset='all'):
    pitch, width, plaque, height, offset, course, drop, bar, transom, depth,center = shape
    lens = camera(photo, p)
    names, xyz, marks, sigma = [], [], [], []

    def add(name, x, y, z, u, v, weight=1.5):
        names.append(name)
        xyz.append([x, y, z])
        marks.append([u, v])
        sigma.append(weight)

    # Keep one course of stone and three mullions out of the fit.
    for i, x, y, X, Y in photo['pillar']:
        if subset != 'all' and (i==2 and len(photo['pillar'])>2) != (subset == 'held'):
            continue
        add('stone', -width*.5, height-i*course, offset, x, y)
        add('stone', width*.5, height-i*course, offset, X, Y)
    if subset != 'held':
        u, v, U, V = photo['plaque']
        add('plaque', -plaque*.5, height-drop, offset+.025, u, v, 2.5)
        add('plaque', plaque*.5, height-drop, offset+.025, U, V, 2.5)
    for i, u, v in photo['mullions']:
        if subset != 'all' and (i in (-3,-1,2)) != (subset == 'held'):
            continue
        add('mullion', center+i*pitch, bar, 0., u, v, 2.)

    difference = lens.project(np.array(xyz)-lens.eye)-marks
    errors = dict()
    groups = np.array(names)
    for name in dict.fromkeys(names):
        indices = groups == name
        errors[name] = difference[indices].ravel(), np.repeat(np.array(sigma)[indices], 2)
    # Reflection of a horizontal front edge is a horizontal line
    # behind the glass, as far behind it as the real edge is in front.
    for name, Y, Z, weight in [('ceiling', height, 0., 3.), ('imageBeam', height, -offset, 6.),
                               ('sky', height, -depth, 3.), ('upper', transom, 0., 4.),
                               ('foot', 0., 0., 10.)]:
        if not photo[name]:
            continue
        left, right = lens.project(np.array([[-5., Y, Z], [5., Y, Z]])-lens.eye)
        uv = np.array(photo[name])
        if subset != 'all':
            i = np.arange(len(uv))
            choose = (i==1) | ((name == 'sky') & (i==2))
            uv = uv[choose if subset == 'held' else ~choose]
            if not len(uv):
                continue
        slope = (right[1]-left[1])/(right[0]-left[0])
        delta = left[1]+slope*(uv[:, 0]-left[0])-uv[:, 1]
        errors[name] = delta, np.full(len(delta), weight)
    return errors


# Scale comes from the existing 4.12 m underside and 0.56 m landing.
# The lever arm of a camera is poorly constrained by one facade.
# Retain weak priors on the lens poses and the remaining dimensions.
SHAPE = [.84, .875, .438, 3.56, 1.52, .61, .9, 1.35, 2.8, 3.01, 0.]
FAR = [1.3, 1.1, 11., -7., 2., 904., 1.]
NEAR = [.4, 1.55, 6., -4., 2., 1180., 0.]
SCALE = [.085, .11, .075, .002, .68, .073, .136, .147, .26, .58, .35]
PRIOR = [1.76, .36, 4., 14., 6., 360., 2.]


def fit():
    start = np.array(SHAPE+FAR+NEAR)
    scale = np.array(SCALE+PRIOR+PRIOR)

    def objective(t):
        out = [(t-start)/scale]
        for photo, p in zip(DATA, t[11:].reshape(2, 7)):
            errors = measurements(photo, p, t[:11], 'fit')
            out.extend(a/s for a, s in errors.values())
        return np.concatenate(out)

    lower = [.5, .51, .22, 3., .1, .25, .45, .87, 2., 1.2, -.95]
    limit = [-9., .45, 3., -40., -24., 300., -8.]
    result = least_squares(objective, start, bounds=(lower+limit+limit, np.inf))
    if not result.success:
        raise RuntimeError(result.message)
    return result.x


def check():
    t = fit()
    plan = json.loads((ROOT/'data/research-entry.json').read_text(encoding='utf-8'))
    keys = 'pitch pillar plaque height offset course drop sill transom depth shift'.split()
    shape = [plan[k] for k in keys]
    np.testing.assert_allclose(t[:11], shape, atol=.003)
    print('fit in metres', dict(zip(keys, t[:11].round(4).tolist())))
    views = (ROOT/'src/core/views.ts').read_text(encoding='utf-8')

    def world(row):
        x, y, z = row
        return point(plan['centre']+x, plan['step']+y, plan['glass']+z)

    for photo, p, name in zip(DATA, t[11:].reshape(2, 7), ['researchPorch', 'researchPlaque']):
        lens = camera(photo, p)
        eye, target, fov, roll = VIEWS['entry']
        match = re.search(name+r':\{eye:(\[[^]]+\]),aim:(\[[^]]+\]),fov:([.\d]+),roll:([-.\d]+)\}', views)
        if not match:
            raise ValueError('Missing view '+name)
        a, b, c, d = match.groups()
        observed = np.r_[json.loads(a), json.loads(b), float(c), float(d)]
        np.testing.assert_allclose(observed, np.r_[world(eye), world(target), fov, roll], atol=.0005, rtol=0)
        print(name, 'eye, target, fov, roll', observed.round(6).tolist())

        # Report the actual rounded model as well as the held-out points.
        for subset in ['fit', 'held']:
            errors = measurements(photo, p, shape, subset)
            residual = np.concatenate([v for v, _ in errors.values()])
            peak = {k: round(float(abs(v).max()), 2) for k, (v, _) in errors.items()}
            print(subset, len(residual), 'RMS px', round(float(np.mean(residual**2)**.5), 2),
                  'max px by group', peak)
            if subset == 'held':
                assert max(peak.values()) < 5 and peak['mullion'] < 2.7
            else:
                assert peak['stone'] < 2. and peak['plaque'] < 2.

        # Recover a horizontal plane from the selected photo rays.
        def at_height(pixels, height):
            r = lens.direction(pixels)
            return lens.eye + (height-lens.eye[1])*r/r[:, 1:2]

        # The reflected leading edge extends beyond the doorway.
        # These bearings give a lower bound on its width, not the ends.
        r = lens.direction(photo['sky'])
        lip = lens.eye - r*(lens.eye[2]+plan['depth'])/r[:, 2:3]
        print('reflected eave span, x', lip[:, 0].round(3))
        assert np.max(abs(lip[:, 0])) < plan['canopyHalfWidth']
        assert np.max(abs(lip[:, 0])) > plan['halfSpan']
        # Outer runners come from the virtual underside reflected by
        # the glass. The centre one comes from the real overhead view.
        for j, pixels in enumerate(photo['runners']):
            if not pixels:
                continue
            a = at_height(pixels, plan['height'])
            forward = a[:, 2] if j == 1 else -a[:, 2]
            assert np.all((forward > 1.46) & (forward < plan['depth']+.08))
            print('runner', j, 'lateral position', a[:, 0].round(3))
            np.testing.assert_allclose(a[:, 0], plan['runners'][j], atol=.225)
        if photo['lamps']:
            lamps = at_height(photo['lamps'], plan['height'])
            print('lamp positions, x and z', lamps[:, [0, 2]].round(3).tolist())
            np.testing.assert_allclose(lamps[:, 0], plan['frontRow']+plan['backRow'], atol=.02)
            np.testing.assert_allclose(lamps[:, 2], [plan['frontDepth']]*3+[plan['backDepth']]*3, atol=.09)
            beam = at_height(photo['beam'], plan['height'])
            print('beam front, z', beam[:, 2].round(2))
            np.testing.assert_allclose(beam[:, 2], plan['offset'], atol=.13)
        if photo['stepEdge']:
            edge = at_height(photo['stepEdge'], 0.)[:, 2]+plan['glass']
            print('top step, z', edge.round(3))
            np.testing.assert_allclose(edge, plan['landing'], atol=.023)


if __name__ == '__main__':
    check()
