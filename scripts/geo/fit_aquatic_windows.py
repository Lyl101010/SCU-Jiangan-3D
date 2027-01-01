"""Test a top-hung sash hypothesis against the SCU oblique photograph.

The hinge and bottom are read from a single image. Swing is an estimate
conditional on a stationary sash in the same frame, not a measured angle.
"""
import json

import numpy as np
from scipy.optimize import least_squares

from fit_aquatic import ROOT, project, references
from fit_aquatic_fins import intersect


def run():
    data = json.loads((ROOT / 'data/aquatic-windows.json').read_text())
    ref = references[data['view']]
    camera = np.array(ref['camera'])
    size = np.array(data['size'])
    scale = size / ref['viewport']
    depth = .055

    def screen(points):
        return project(camera, ref, points) * scale

    def wall(pixels):
        return intersect(ref, size, [0, 0], pixels, False, depth)

    points = data['pair']
    hinges, sills, tips = (np.array([pt[k] for pt in points]) for k in ('hinge', 'sill', 'tip'))
    centres = wall(hinges)

    def drop(angle, length):
        return np.array([0., -length * np.cos(angle), length * np.sin(angle)])

    def error(x):
        angle, length = x
        return np.r_[(screen(centres + drop(angle, length)) - tips).ravel(),
                     (screen(centres + drop(0., length)) - sills).ravel()]

    fit = least_squares(error, [.9, .9], bounds=([0., .4], [1.5, 1.7]))
    if not fit.success:
        raise RuntimeError(fit.message)
    angle, length = fit.x
    print('hinges above apron', centres[:, 1].round(3))
    print('sill drops', (centres - wall(sills))[:, 1].round(3))
    print('swing degrees / length / projection', np.round(
        [np.degrees(angle), length, length * np.sin(angle)], 3))
    print('pair residuals in original pixels', fit.fun.round(2))

    # Keep the original blade grid and a small gap at either edge. Project
    # the right edge of the moving frame (including its half-width).
    def baseline(bays):
        x = -34. + .85 * (np.asarray(bays) + .65) + .77
        return np.column_stack([x, np.full_like(x, 11.35), np.full_like(x, 26.25 + depth)])

    model = baseline([pt['bay'] for pt in points])
    for tag, a, marks in [('hinges', None, hinges), ('sills', 0., sills), ('tips', .925, tips)]:
        values = screen(model if a is None else model + drop(a, .9))
        print(tag, 'absolute px errors', np.linalg.norm(values - marks, axis=1).round(2))

    # The distant tips may instead be reflected sky. Compare offsets
    # on several neighbouring bays. Nothing fixes a window count here.
    target = np.asarray(data['distant'])
    glints = wall(target)
    print('apparent pitch in glass plane', np.diff(glints[:, 0]).round(3))
    for step in [1, 2]:
        for first in (range(29, 39) if step == 1 else range(30, 34)):
            group = baseline(first + step * np.arange(len(target)))

            def err(a):
                return (screen(group + drop(a[0], .9)) - target).ravel()

            trial = least_squares(err, [.35], bounds=([0.], [1.5]))
            if not trial.success:
                raise RuntimeError(trial.message)
            gaps = np.linalg.norm(trial.fun.reshape(-1, 2), axis=1)
            print('spacing, start, deg, mean / max px', step, first,
                  np.round([np.degrees(trial.x[0]), gaps.mean(), gaps.max()], 2))


if __name__ == '__main__':
    run()
