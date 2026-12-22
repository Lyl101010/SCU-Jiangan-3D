"""Recheck the Mingyuan–Yiming link from hand-read panorama marks.

Only NumPy is needed. Both headings share one station. Do not triangulate
between them. Anchor the west end at the modelled front of Yiming's fins.
Offsets in metres, pixel errors in the unscaled 1288 x 864 SCU viewport.
"""
import json
from math import tan, radians
from pathlib import Path
import numpy as np

study = json.loads((Path(__file__).resolve().parents[2]/'data/mingyuan-link.json').read_text())
centre = np.array(study['offset']) + np.array(study['viewport']) / 2
focal = study['viewport'][1] / (2 * tan(radians(study['fov'] / 2)))


def unit(x):
    return np.array(x) / np.linalg.norm(x)


origin = np.array([113.62, 0., 343.66])
u = unit([18.58, 0., 24.45])
up = np.array([0., 1., 0.])
basis = np.column_stack([u, up, np.cross(u, up)])
eye = (study['eye'] - origin) @ basis


def camera(view):
    forward = unit((view['aim'] - origin) @ basis - eye)
    right = unit(np.cross(forward, up))
    return np.column_stack([right, np.cross(forward, right), forward])


def ray(view, x, y):
    d = (np.array([x, y]) - centre) / focal
    return camera(view) @ [*d, 1.]


def intersect(view, x, y, z):
    direction = ray(view, x, y)
    return eye + direction * ((z - eye[2]) / direction[2])


def end(view, tip):
    tangent = unit([49.02, 0., -36.47]) @ basis
    normal = np.cross(tangent, up)
    plane = (np.array([101.40, 0., 326.64]) - origin) @ basis + tip * normal
    result = []
    for mark in view['leftJoin']:
        direction = ray(view, *mark)
        hit = eye + direction * (((plane - eye) @ normal) / (direction @ normal))
        result.append(hit[2])
    return np.array(result)


def fit(view, z):
    points = [(i, intersect(view, x, view['postsY'], z)[0])
              for i, x in enumerate(view['postsX']) if x is not None]
    step, first = np.polyfit(*np.array(points).T, 1)
    rails = [[intersect(view, m[0], m[k], z)[1] for m in view['rails'] if m[k] is not None]
             for k in range(1, 5)]
    return first, step, np.array([np.median(m) for m in rails])


def x_error(view, posts, z):
    # Match consecutively in image order. A missing mark still advances
    # the post index. Independent nearest matches would favour dense grids.
    y = view['postsY']
    corners = np.array([[[p, h, z] for h in [4, 8]] for p in posts])
    local = (corners - eye) @ camera(view)
    lines = centre + focal * local[:, :, :2] / local[:, :, 2:]
    x0, y0 = lines[:, 0, :].T
    dx, dy = (lines[:, 1, :] - lines[:, 0, :]).T
    projected = x0 + (y - y0) * dx / dy
    marks = view['postsX']
    trials = [np.array([abs(projected[j+i]-p) for i,p in enumerate(marks) if p is not None])
              for j in range(len(posts) - len(marks) + 1)]
    best = min(trials, key=np.mean)
    return round(best.mean(), 2), round(best.max(), 2)


if __name__ == '__main__':
    for view in study['views']:
        print(view['name'])
        for tip in [.62, .87, 1.12]:
            values = end(view, tip)
            print('end at', tip, 'm:', values.round(2), 'median', round(np.median(values), 2))
        for z in [-4.15, -6.50]:
            first, step, heights = fit(view, z)
            print('depth', z, 'first post', round(first, 3), 'pitch', round(step, 3),
                  'horizontal members', heights.round(2))
        for count in [10, 15]:
            print('previous', count, 'mean / max px', *x_error(view, np.linspace(-21.08, .22, count+1), -4.09))
        print('revised mean / max px', *x_error(view, -18.45 + 1.76*np.arange(10), -6.50))
