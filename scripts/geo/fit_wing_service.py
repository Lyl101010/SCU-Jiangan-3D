"""Check the service windows using sparse readings, without any images.

Independent of the portal direction. Reuse the eye measured at the B
entrance, keep the five mapped edges, and compare an ideal circular arc
to the actual polygon. Distances are in metres, image errors in pixels.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from fit_qiming_roof import basis, local, pixels, world


root = Path(__file__).resolve().parents[2]
photo = json.loads((root/'data/wing-service-study.json').read_text())
model = json.loads((root/'data/wing-service.json').read_text())
campus = json.loads((root/'public/data/layout.json').read_text())
footprint = next(b['plan'][0] for b in campus['buildings'] if b['id'] == 'w604436543')
path = np.array([local(x, 0, z)[::2] for x, z in footprint[4:10]])
size, eye = photo['size'], local(*photo['eye'])
marks, reference = np.array(photo['bands']), np.array(photo['reference'])
heights = np.array(model['seams'])


def walls(path, depth):
    v = np.diff(path, axis=0)
    width = np.linalg.norm(v, axis=1)
    n = (v/width[:, None])[:, ::-1]*[-1, 1]
    bis = n[1:]+n[:-1]
    bis *= 2/(bis*bis).sum(axis=1)[:, None]
    return path+np.vstack([n[:1], bis, n[-1:]])*depth, np.r_[0, width.cumsum()]


points, length = walls(path, model['depth'])


def on_wall(s):
    j = np.clip(np.searchsorted(length, s)-1, 0, len(length)-2)
    fraction = (s-length[j])/(length[j+1]-length[j])
    return points[j]+(points[j+1]-points[j])*fraction[..., None]


def image(view, horizontal, levels):
    columns = np.array([[u, h, v] for h in levels for u, v in horizontal])
    return pixels(np.r_[eye, view], columns, size).reshape(len(levels), -1, 2)


def arc_fit():
    # Every column shares one vertical. Compare nine successive narrow
    # bays and a large final interval with an independently variable width.
    seed = np.r_[195., -40., 1.18, .03, 2.05, 4., reference, 4.59, 8.72, 12.86, 16.91]
    scale = [.33, .42, .13, .016, .083, 1., 1.45, .043, .04, .026, .124, .137, .137, .117]

    def residual(x):
        u, v, angle, k, pitch, wide = x[:6]
        a = angle+np.r_[np.arange(9), 8+wide]*pitch*k
        arc = [u, v]+np.stack([np.sin(a)-np.sin(angle), np.cos(angle)-np.cos(a)], axis=1)/k
        delta = image(x[6:10], arc, x[10:])-marks
        return np.r_[delta.ravel()/3, (x-seed)/scale]

    sol = least_squares(residual, seed, x_scale=scale, loss='soft_l1').x
    print('Circle radius, pitch, last interval count', np.r_[1/sol[3], sol[4:6]].round(3))
    print('Inferred band heights', sol[10:].round(3))


def pose(stops, levels, keep=None):
    columns = on_wall(stops)

    def residual(view):
        delta = image(view, columns, levels)-marks
        if keep is not None:
            delta = delta[keep]
        return np.r_[delta.ravel()/4, (view-reference)/[4, .03, .032, .018]]

    view = least_squares(residual, reference, loss='soft_l1').x
    return view, np.linalg.norm(image(view, columns, levels)-marks, axis=2)


def report():
    arc_fit()
    stops = np.array(model['stops'])
    view, errors = pose(stops, heights)
    c = np.r_[eye, view]
    aim = world(eye+18*basis(c)[0])
    fov = np.degrees(2*np.arctan(size[1]*.5/view[0]))
    print('Eye, aim, vertical FOV, roll', photo['eye'], aim.round(6), round(fov, 6), round(np.degrees(view[-1]), 6))
    print('Bands, mean/max', errors.size, errors.mean().round(3), errors.max().round(3))
    omitted = np.array([pose(stops, heights, np.arange(4) != i)[1][i] for i in range(4)])
    print('Camera fitted without one row, mean/max', omitted.mean().round(2), omitted.max().round(2))

    # Leave the camera fixed and infer screen errors at the other
    # louvre edge. Some points lie across horizontal bands.
    columns = on_wall(stops-np.array(model['grilles']))
    low, high = image(view, columns, [0., 17.])
    for sample in photo['leftAt']:
        q = (sample['y']-low[:, 1])/(high[:, 1]-low[:, 1])
        diff = np.abs(low[:, 0]+(high[:, 0]-low[:, 0])*q-sample['x'])
        print('Left edge', sample['y'], 'mean/max', diff.mean().round(2), diff.max().round(2))
    # The two slots provide horizontal controls. Use their horizontal
    # locations alone, then report the remaining vertical discrepancy.
    for x, y in photo['slots']:
        def offset(s):
            return image(view, on_wall(s), [19.05])[0, 0]-[x, y]
        at = least_squares(lambda u: offset(u)[:1], [25]).x
        print('Slot station and vertical error', at[0].round(2), offset(at)[1].round(2))
    exterior = local(footprint[10][0], 21.5, footprint[10][1])
    print('High corner at fixed height, read vs predicted', photo['edge'], pixels(c, [exterior], size)[0].round(2))
    end = local(footprint[11][0], 21.5, footprint[11][1])
    t = (end-exterior)/np.linalg.norm(end-exterior)
    n = np.array([-t[2], 0., t[0]])
    top = exterior + [0., 2.62, 0.]
    room = [top+t*u+n*d for u in [.83, 7.62] for d in [-3.73, -.268]]
    print('Existing roof room', pixels(c, room, size).round(1).tolist())


if __name__ == '__main__':
    report()
