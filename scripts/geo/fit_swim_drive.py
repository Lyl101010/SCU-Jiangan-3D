"""Estimate the west drive width from independent curb observations.
Works from coordinate tables only. See docs/ARENA.md.
"""
import json

import numpy as np
from scipy.optimize import least_squares

from fit_aquatic import ROOT, axes, project, references

study = json.loads((ROOT/'data/aquatic-west.json').read_text())


def ground(ref, points, level):
    cam = np.array(ref['camera'])
    xy = (np.asarray(points)-np.array(ref['viewport'])/2-cam[7:9])/cam[3]
    rays = np.column_stack((xy, np.ones(len(xy)))) @ axes(cam).T
    along = (level-cam[1])/rays[:, 1]
    return cam[:3]+along[:, None]*rays


def offset(u, ref, points, level):
    # Project lines in each view, without fitting along-road distance
    # at the far end where the rays are almost tangent to the ground.
    line = project(np.array(ref['camera']), ref, [[u, level, -40], [u, level, 40]])
    dx, dy = line[1]-line[0]
    return (np.array(points)-line[0]) @ np.array([-dy, dx])/np.hypot(dx, dy)


def edge(key, controls, level):
    def residual(p):
        return np.concatenate([offset(p[0], references[name], rows[key], level)
                               for name, rows in controls.items()])
    fit = least_squares(residual, [-47 if key == 'left' else -41],
                        loss='soft_l1', f_scale=2)
    if not fit.success:
        raise RuntimeError(fit.message)
    return fit.x[0], np.median(abs(fit.fun)), max(abs(fit.fun))


def inspect(names, top=.03, low=-.038):
    pts = {k: study[k] for k in names}
    right = edge('right', pts, top)
    left = edge('left', pts, low)
    seam = edge('seam', pts, low)
    print('/'.join(names), 'top', top, 'low', low, 'edge fit and errors in px')
    print('right / left / seam', np.round([right, left, seam], 2))
    print('width', round(right[0]-left[0], 2))
    for k, rows in pts.items():
        corner = ground(references[k], [rows['corner']], top)[0]
        print(k, 'corner', corner.round(2))


if __name__ == '__main__':
    for name in study:
        inspect([name])
    for levels in [(.03, -.038), (0, -.08), (.07, 0)]:
        inspect(study, *levels)
