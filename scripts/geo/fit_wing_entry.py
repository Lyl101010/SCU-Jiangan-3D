"""Measure the B curtain divisions and canopy from the public street view.

A and B are observed from one panorama. Estimate the eye independently
with each facade. Do not interpret the disagreement as a map correction.
"""
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares
from fit_qiming_roof import hit, pixels, world, local
from fit_hall_entry import fit as glass_fit

root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/wing-entry-study.json').read_text())
views, size = study['views'], study['size']
levels = ['sill', 'tape', 'header', 'lower', 'crown', 'rim']


def full(crop, points):
    return np.array(crop[:2])+np.asarray(points)*crop[2]


def cam(z, i):
    return np.r_[z[:3], z[3+i*4:7+i*4]]


def fit(width=study['width']):
    seed = np.r_[15., 1.69, 11., np.concatenate([v['seed'] for v in views]),
                 .53, 1.7, 3.26, 3.61, 4.31, 21.5]
    sigma = np.r_[7, .18, 8, np.tile([500, .8, .4, .03], len(views)),
                  .17, .23, .27, .25, .4, .9]
    data = []
    for view in views:
        points = []
        for tag, row in view['marks'].items():
            weight = 6 if tag in ['tape', 'sill', 'rim'] else 3
            crop = view['auxCrop' if tag == 'rim' else 'crop']
            for n, x, y in row:
                points.append([width*n/study['cols'], levels.index(tag), *full(crop, [x, y]), weight])
        data.append(np.array(points))

    def errors(z, i):
        obs = data[i]
        points = np.stack([obs[:, 0], z[-6:][obs[:, 1].astype(int)], np.zeros(len(obs))], axis=1)
        return pixels(cam(z, i), points, size)-obs[:, 2:4]

    def residual(z):
        return np.r_[(errors(z, 0)/data[0][:, 4:5]).ravel(),
                     (errors(z, 1)/data[1][:, 4:5]).ravel(), (z-seed)/sigma]

    z = least_squares(residual, seed, x_scale=sigma, loss='soft_l1').x
    return z, [np.linalg.norm(errors(z, i), axis=1) for i in (0, 1)]


def poses(z):
    campus = json.loads((root/'public/data/layout.json').read_text())
    wing = next(b['plan'][0] for b in campus['buildings'] if b['id'] == 'w604436543')
    p, r = [local(x, 0, y)[::2] for x, y in wing[2:4]]
    v = np.array([7.71, -24.74])

    def at(xy, across, eye):
        u = across/np.linalg.norm(across)
        u0, v0 = xy+u*eye[0]+u[::-1]*[-1, 1]*eye[2]
        return np.asarray(world([u0, eye[1], v0]))

    return at([178.36, -27.24], v, glass_fit()[4:7]), at(p, r-p, z[:3])


def porch(z):
    """Fit both posts and a common front edge. The step, two beam
    undersides and the top of the platform use different Y values."""
    seed = np.array([4.8, 13.84, 6.4, .02, 5.65, 5.3, 13.65, 16.55, 16.9, .318, .376])
    sigma = np.array([.55, .21, .23, .031, .33, .54, .26, .78, .72, .032, .058])

    def check(x, i):
        x1, x2, d, slope, top, left, right, end, tip, h, tread = x

        def at(u, y, pad=0):
            return [u, y, d+slope*(u-x2)+pad]

        obs = views[i]
        model = {
            'posts': [at(u, h) for u in [x1, x2]],
            'top': [at(u, top) for u in [x1, x2]],
            'step': [at(u, .15, .207+tread) for u in [left, right]],
            'end': [at(end, h, .207)],
            'last': [at(tip, top-.06, .288)]
        }
        rows = []
        for key, points in model.items():
            if key not in obs:
                continue
            n = len(obs[key])
            projected = pixels(cam(z, i), np.array(points[-n:]), size)
            rows.append(projected-full(obs['auxCrop'], obs[key]))
        return np.vstack(rows)

    def cost(x):
        return np.r_[check(x, 0).ravel()/7, check(x, 1).ravel()/7, (x-seed)/sigma]

    x = least_squares(cost, seed, x_scale=sigma, loss='soft_l1').x
    return x, [np.linalg.norm(check(x, i), axis=1) for i in range(2)]


def supports(z, x):
    """Locate the first few free-standing posts. Constrain only the
    lateral layout here, leaving their height from the porch."""
    campus = json.loads((root/'public/data/layout.json').read_text())
    wing = next(b['plan'][0] for b in campus['buildings'] if b['id'] == 'w604436543')
    p, r = [local(a, 0, b)[::2] for a, b in wing[2:4]]
    axis = (r-p)/np.linalg.norm(r-p)
    n = axis[::-1]*[-1, 1]
    k = cam(z, 0)
    h, top = x[9], x[4]

    def locate(u):
        d = x[2]+x[3]*(u-x[1])+.023*max(-u, 0.)
        return d, p+u*axis+d*n

    def proj(u):
        d = locate(u)[0]
        return pixels(k, np.array([[u, h, d], [u, top, d]]), size)

    for obs in study['arcadeRow']:
        marks = full(views[0]['auxCrop'], np.reshape(obs, (2, 2)))
        u = least_squares(lambda a: (proj(a[0])-marks).ravel(), [-.8]).x[0]
        error = np.linalg.norm(proj(u)-marks, axis=1)
        print('Station', locate(u)[1].round(2).tolist(), 'foot, top px', error.round(2).tolist())


def report():
    z, errors = fit()
    print('Levels', list(zip(levels, z[-6:].round(3).tolist())))
    print('Eye relative to B:', z[:3].round(3))
    for i, (e, view) in enumerate(zip(errors, views)):
        camera = cam(z, i)
        print('View', i, 'controls, mean / max pixels:', len(e), e.mean().round(2), e.max().round(2))
        print('f, yaw, tilt, roll:', camera[3:].round(4))
        for y in [.214, .324]:
            ground = hit(camera, full(view['auxCrop'], view['posts']), size, 1, y)
            target = full(view['auxCrop'], view['top'])

            def residual(level):
                xyz = ground.copy()
                xyz[:, 1] = level
                return (pixels(camera, xyz, size)-target).ravel()

            result = least_squares(residual, [5.]*len(ground))
            print('Posts at', y, 'local x,z and heads:', ground[:, ::2].round(2).tolist(),
                  result.x.round(2).tolist())
        step = hit(camera, full(view['auxCrop'], view['step']), size, 1, .15)
        print('Tread at .15:', step[:, ::2].round(2).tolist())
    x, residuals = porch(z)
    print('Posts, depth, slope, underside, step bounds, ends, level, tread:', x.round(4).tolist())
    for i, e in enumerate(residuals):
        print('Porch', i, len(e), 'mean/max px', e.mean().round(2), e.max().round(2))
    supports(z, x)
    a, b = poses(z)
    print('Map eye from A / B / difference:', a.round(2), b.round(2), (a-b).round(2))


if __name__ == '__main__':
    report()
