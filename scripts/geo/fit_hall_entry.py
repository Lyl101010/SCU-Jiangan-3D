"""Read the glass return in three crops of a single public campus panorama.

The height is a model prior. Re-framing one view creates no new baseline.
Infer proportions, fit an approximate local camera and report deviations
from the hand readings. Do not change any surveyed footprint.
"""
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares
from fit_qiming_roof import pixels, hit, basis

source = Path(__file__).resolve().parents[2]/'data'/'hall-entry-study.json'
study = json.loads(source.read_text())
views, size, height = study['views'], study['size'], study['height']


def full(view, points):
    x, y, step = view['crop']
    return np.array(points)*step + [x, y]


def shape(params, key):
    left, right, angle, plinth = params[:4]
    row = key[1:]
    x, z = {'L': (-left, 0), 'R': (-right*np.sin(angle), -right*np.cos(angle)),
            'K': (0, 0)}[key[0]]
    y = 0 if row == 'P' else plinth+(height-plinth)*int(row)/16
    return x, y, z


def camera(params, i):
    return np.r_[params[4:7], params[7+i*4:11+i*4]]


def fit():
    seed = np.r_[15, 7, .3, .82, 16.3, 1.86, 9.85, np.concatenate([v['camera'] for v in views])]
    sigma = np.r_[5, 5, .12, .26, 10, .24, 10, np.tile([400., .5, .3, .03], len(views))]
    marks = [np.array(list(v['marks'].values())) for v in views]

    def residual(z):
        errors = [(z-seed)/sigma]
        for i, v in enumerate(views):
            xyz = [shape(z, key) for key in v['marks']]
            uv = pixels(camera(z, i), xyz, size)
            errors.append(((uv-full(v, marks[i][:, :2]))/marks[i][:, 2:3]).ravel())
        return np.concatenate(errors)

    result = least_squares(residual, seed, x_scale=sigma, loss='soft_l1')
    return result.x


def report(z):
    print('side / return / angle (rad) / sill:', z[:4].round(3))
    print('eye relative to corner:', z[4:7].round(3))
    for i, v in enumerate(views):
        c = camera(z, i)
        xyz = [shape(z, key) for key in v['marks']]
        uv = full(v, np.array(list(v['marks'].values()))[:, :2])
        errors = np.linalg.norm(pixels(c, xyz, size)-uv, axis=1)
        print('view', i, 'anchors, mean, max px:', len(errors), round(errors.mean(), 2),
              round(errors.max(), 2), 'f, yaw, tilt, roll:', c[3:].round(3))
        if 'door' in v:
            pts = hit(c, full(v, v['door']), size, 2, 0)
            print('header left, right and orange line (x, y):', pts[:, :2].round(2).tolist())

    c = camera(z, 0)
    view = views[0]
    grid = [shape(z, 'K'+str(j)) for j in range(16, -1, -1)]
    projected = pixels(c, grid, size)[:, 1]-view['crop'][1]
    diffs = abs(projected-view['courses'])
    print('16 divisions, mean / max vertical difference px:', round(diffs.mean(), 2),
          round(diffs.max(), 2))
    print('side grid x:', hit(c, full(view, view['panes']), size, 2, 0)[:, 0].round(2))
    normal = np.array([np.cos(z[2]), 0, -np.sin(z[2])])
    a, r, d = basis(c)
    offsets = full(view, view['returnRow'])-np.array(size)*.5
    rays = a+(offsets @ np.stack([r, d]))/c[3]
    xyz = c[:3]-rays*((c[:3] @ normal)/(rays @ normal))[:, None]
    print('return grid x:', np.linalg.norm(xyz[:, [0, 2]], axis=1).round(2))


if __name__ == '__main__':
    report(fit())
