"""Check the 34851 teaching block and the nearby plaza in one frame.

Run npm test first, then python scripts/geo/fit_qiming_ground.py [--check].
Only manually identified image positions, generated landmark corners and
the real compiled layout are used. The optional fit never writes the camera.
"""
import argparse
import json

import numpy as np
from scipy.optimize import least_squares

from check_plaza_inlays import inlays, ROOT
from check_square_day import brick_windows
from plaza_lens import PlazaLens


def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


study = read('data/qiming.json')['qiming']
ground = read('data/qiming-plaza.json')
marks = read('artifacts/qiming-markers.json')
assert study['viewport'] == ground['viewport'] == [1024, 682]
assert study['source'] == ground['source']
world = np.array([marks[k] for k in study['marks']])
image = np.array(list(study['marks'].values()))
assert image.shape == (25, 2)
# The three paired inlays are numbered from the library end, starting at 0.
# They are estimates from the overhead plan. Points on the same course are
# correlated. Give their perpendicular errors less weight than the building.
axes = inlays()[6:9]
directions = axes[:, 1] - axes[:, 0]
lateral = directions[:, ::-1] * [-1, 1] / np.linalg.norm(directions, axis=1)[:, None]
old = np.array([-36.5804, 1.7015, 127.4061])
look = np.array([-86.7067, 22.496, 220.7814]) - old
bearing = np.rad2deg(np.arctan2(look[0], look[2]))
pitch = np.rad2deg(np.arctan2(look[1], np.hypot(*look[[0, 2]])))
baseline = np.r_[old, bearing, pitch, 41.2935, 0.]


def frame(camera):
    # Y up, looking along +Z at zero bearing. Shift is in image pixels.
    a, p, f = np.deg2rad(camera[3:6])
    front = np.array([np.sin(a)*np.cos(p), np.sin(p), np.cos(a)*np.cos(p)])
    right = np.array([-np.cos(a), 0., np.sin(a)])
    basis = np.stack([right, np.cross(front, right), front], axis=1)

    def project(points):
        local = (points - camera[:3]) @ basis
        return [512 + camera[6], 341] + local[..., :2] / local[..., 2:] * (341/np.tan(f/2))

    return project, camera[:3] + front * np.linalg.norm(look)


def distances(project, points, offset=0.):
    """Signed pixel distance normal to a projected strip, not along a row."""
    xz = axes + lateral[:, None] * offset
    xyz = np.stack([xz[..., 0], np.full(xz.shape[:2], .092), xz[..., 1]], axis=2)
    rows = []
    for (a, b), pixels in zip(project(xyz), points):
        normal = (a-b)[::-1]*[1, -1]
        rows.append((pixels-a) @ (normal/np.linalg.norm(normal)))
    return np.concatenate(rows)


def fit(keep):
    def residuals(c):
        project, _ = frame(c)
        line = distances(project, ground['centres'])
        return np.r_[(project(world)[keep] - image[keep]).ravel(),
                     line * np.repeat([.35, .18, .18], [6, 9, 9]),
                     (c-baseline)*[.18, 8., .18, .24, .24, .31, .15]]

    # Leave 2 cm above the 1.44 m minimum enforced by orbitMinimum here.
    result = least_squares(residuals, [-41, 1.5, 136, -22.5, 13, 46, -75],
                           bounds=([-54, 1.46, 122, -37, 8, 36, -128],
                                   [-28, 2., 148, -15, 18, 56, 128]))
    if not result.success:
        raise ValueError(result.message)
    return result.x


def report(name, project):
    errors = np.linalg.norm(project(world) - image, axis=1)
    lines = np.abs(distances(project, ground['centres']))
    # Both outside edges and all brick patches were withheld from the fit.
    left, right = ground['rightEdges']
    margins = np.abs(np.r_[distances(project, [left], .60), distances(project, [right], -.60)])
    scores = [errors.mean(), errors.max(), lines[:6].mean(), lines[6:].mean(), margins.mean()]
    print(name, 'building mean/max, right centre, left centres, right edges (px)', np.round(scores, 2))
    return np.array(scores)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    indices = np.arange(len(world))
    camera = fit(indices)
    predicted, target = frame(camera)
    print('Eye', camera[:3].round(5), 'aim', target.round(5),
          'fov', round(camera[5], 5), 'horizontal shift', round(camera[6]/1024, 8))
    report('Original', frame(baseline)[0])
    report('Fit', predicted)
    lens = PlazaLens('qiming', *study['viewport'])
    current = report('In use', lambda points: lens.project(points - lens.eye))
    probes = []
    for group in range(3):
        test = indices % 3 == group
        project, _ = frame(fit(~test))
        probes.extend(np.linalg.norm(project(world[test])-image[test], axis=1))
    print('Rotating one third of the building out of the fit, mean/max',
          np.round([np.mean(probes), max(probes)], 2))
    fractions = brick_windows().mean(axis=(1, 2))
    print('Brick fraction per patch', fractions.round(2))
    if args.check:
        if np.any(current >= [6.7, 21., 7., 12., 15.]) or np.min(fractions) < .75:
            raise ValueError('Recheck the Qiming foreground and facade')
        if np.mean(probes) >= 6.7 or max(probes) >= 21.:
            raise ValueError('Recheck the corners withheld from the fit')
