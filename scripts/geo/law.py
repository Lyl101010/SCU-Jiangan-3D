"""Law wing. Numeric image rays only, see docs/LAW.md.

Coordinates [u,v,height] follow canal.py, not three.js. Rotating or
zooming at one spot only affects the ray. Intersect only across stations.
"""
import json
from math import atan, degrees
import numpy as np
from scipy.optimize import least_squares

from canal import axes, camera, cameras, campus, centre, orient, rays, root, study, unit

data = json.loads((root / 'data/law-study.json').read_text())
building = next(b for b in campus['buildings'] if b['id'] == data['way'])
waterfront = axes(building['plan'][0])[6:9]
stops = {name: np.array(value) for name, value in data['tripod'].items()}


def project(p, z, mid=centre):
    q = p @ camera(z[1:]).T
    return mid + z[0]*q[:, :2]/q[:, 2:]


def zoom_view(name, scene, t):
    """Fit changes of view without changing the original tripod."""
    pts = np.array(t['rays'])
    world = rays(pts[:, :2], scene[0], cameras(scene)[t['key']])
    train = (np.arange(len(pts))+1) % t['checkEvery'] > 0

    def errors(z):
        return project(world, z) - pts[:, 2:]

    x0 = np.r_[900., np.radians(t['initial'])]
    z = least_squares(lambda x: errors(x)[train].ravel(), x0, x_scale='jac',
                      loss='soft_l1', f_scale=1.25).x
    err = np.linalg.norm(errors(z)[~train], axis=-1)
    print('zoom', name, 'focal', round(z[0], 2), 'reserved mean/max px',
          np.round([err.mean(), err.max()], 2))
    assert len(err) == 6 and err.max() < 3
    return z


def triangulate(z, observations, shot, original):
    """Closest approach between each pair of lines of sight."""
    a, b = stops['culture'], stops['waterside']
    x, y = np.array(list(observations.values())).transpose(1, 0, 2)
    left = rays(x, z[0], camera(z[1:]))
    right = rays(y, shot[0], camera(shot[1:])) if shot is not None else (
        rays(y, original[0], cameras(original)[3]))
    xyz = []
    for name, l, r in zip(observations, left, right):
        dl, dr = np.linalg.lstsq(np.array([l, -r]).T, b-a, rcond=None)[0]
        assert min(dl, dr) > 0
        pa, pb = a+dl*l, b+dr*r
        p, gap = (pa+pb)/2, np.linalg.norm(pa-pb)
        xyz.append(p)
        print(name, 'UVH / metres apart', np.r_[p, gap].round(2))
        assert gap < 3
    return np.array(xyz)


def section(key, views, level):
    obs = data['features'][key]
    params = views[obs['view']]
    stop = stops[data['zoom'][obs['view']]['scene']]

    def plane(xy):
        r = rays(xy, params[0], camera(params[1:]))
        return stop + r*((level-stop[1])/r[:, 1:2])

    marks = plane(obs['piers'])
    spacing, start = np.polyfit(np.arange(len(marks)), marks[:, 0], 1)
    delta = marks[:, 0] - (start + spacing*np.arange(len(marks)))
    print(key, 'V / first U / step / largest deviation',
          np.round([level, start, spacing, max(abs(delta))], 2))
    if 'openings' in obs:
        top, base, lower, sill = plane(obs['openings'])[:, 2]
        print('openings top/base, next top/base, storey',
              np.round([top, base, lower, sill, .5*(top+base-lower-sill)], 2))


def still():
    """Check skyline against a different picture. Fit only the eaves,
    tower and frame for pose, then report both ridge discrepancies.
    No control asserts the identity of the near water divider.
    """
    marks = data['photo']
    mid = np.array(marks['size'])/2
    tags = list(marks['controls'])
    xy = np.array(list(marks['controls'].values()))
    y = np.array([marks['model'][k] for k in tags])
    model = y + np.r_[waterfront[0], 0.]
    keep = np.array(['Ridge' not in k for k in tags])
    lines = np.array(marks['across'])

    def diff(z):
        return project(model - z[:3], z[3:], mid) - xy

    def errors(z):
        d = camera(z[4:])[:, 1]
        line = lines[:, 1] - lines[:, 0]
        axis = unit(d[:2]*z[3] - d[2]*(lines.mean(1)-mid))
        cross = line[:, 0]*axis[:, 1] - line[:, 1]*axis[:, 0]
        return np.r_[diff(z)[keep].ravel(), cross, (z[2]-1.64)*18., z[6]*150.]

    z = least_squares(errors, [266., 10., 1.64, 640., -.8, 0., 0.],
                      bounds=([210, 7.4, 1.45, 200, -1.5, -.5, -.15],
                              [304, 21, 2.15, 1400, -.05, .5, .15]),
                      loss='soft_l1', f_scale=4., x_scale='jac').x
    error = np.linalg.norm(diff(z), axis=1)
    print('still UVH/focal, yaw/pitch/roll, vertical FoV',
          np.round(np.r_[z[:4], np.degrees(z[4:]), degrees(2*atan(mid[1]/z[3]))], 3))
    print('9 anchors mean/max px', np.round([error[keep].mean(), max(error[keep])], 2))
    print('2 peaks', np.round(error[~keep], 2))
    assert max(error[keep]) < 10 and max(error[~keep]) < 15


def porch():
    """Use the same default lens as the two waterside panoramas.
    Fit the portal alone and reserve the two outer corners of the stairs.
    """
    pts = np.array(data['porch']['marks'])

    def diff(z):
        q = pts[:, :3] - z[:3]
        return project(np.c_[-q[:, 1], q[:, 0], q[:, 2]], np.r_[370.7, z[3:]]) - pts[:, 3:]

    def errors(z):
        return np.r_[diff(z)[:-2].ravel(), (z[2]-1.68)*28, 145*z[5]]

    z = least_squares(errors, [50, 19, 1.68, 0., .36, 0.],
                      bounds=([34, 7, 1.32, -.8, 0, -.1], [70, 55, 2.4, .8, 1., .1]),
                      x_scale='jac', loss='soft_l1', f_scale=8.).x
    err = np.linalg.norm(diff(z), axis=1)
    edge = axes(building['plan'][0])[5:7]
    along = unit(edge[1] - edge[0])
    eye = edge[0] + along*z[0] + np.array([-along[1], along[0]])*z[1]
    print('porch local / UV / yaw, pitch, roll',
          np.round(np.r_[z[:3], eye, np.degrees(z[3:] + [np.arctan2(-along[0], along[1]), 0, 0])], 3))
    print('porch mean/max px, lower step dx/dy px',
          np.round([err[:-2].mean(), max(err[:-2])], 1), diff(z)[-2:].round(1))
    assert max(err[:-2]) < 18


def main():
    scene = {key: orient(study[key]) for key in stops}
    views = {k: zoom_view(k, scene[t['scene']], t) for k, t in data['zoom'].items()}
    print('mapped west glass corner, east stair, court corner', waterfront.round(2))
    for key, points in data['corners'].items():
        print(key)
        z = views['road'] if key == 'low' else None
        pts = triangulate(views[key], points, z, scene['waterside'])
        print('top span and height', np.round([pts[1, 0]-pts[0, 0], pts[:2, 2].mean()], 2))
        # Eaves project beyond the wall. Compare a plausible plane and
        # the mapped wall before deciding which lengths to use.
        section(key, views, -54.2)
        section(key, views, waterfront[:2, 1].mean())
    still()
    porch()


if __name__ == '__main__':
    main()
