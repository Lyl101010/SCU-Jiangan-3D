"""Estimate the approaches to the pool under the two fixed SCU cameras.

Use the existing 4.46 m bay and ground-floor envelope to break the
ambiguity between movement across the facade and towards the plaza.
All numbers are reference marks or working estimates, not surveyed sizes.
"""

import json

import numpy as np
from scipy.optimize import least_squares

import fit_aquatic as pool

study = json.loads((pool.ROOT/'data/aquatic-entry.json').read_text())
bay = 4.46
centres = -29.45 + np.arange(7, 14, 2)*bay
# Independent depth and width at each landing, then common handrail
# height, change in level and horizontal run. All dimensions in metres.
start = np.array([32., 32.30, 33., 33.70, 7.45, 5.65, 6.70, 6.70, .85, .462, 1.003])
widths = np.array([.45, .55, .71, .81, .49, .80, .64, .67, .055, .045, .088])
adopted = np.array([31.98, 32.09, 33.23, 33.91, 7.42, 5.90, 6.04, 6.68, .84, .464, .93])


def section(p, i, side, shift=0.):
    u = centres[i]+shift+side*p[4+i]*.5
    v = p[i]
    height, rise, run = p[8:]
    return [[u, 0., v], [u, height, v], [u, height+rise, v-run]]


def mapped(shape, key='summer'):
    ref, image = pool.references[key], study[key]
    xy = pool.project(np.array(ref['camera']), ref, np.asarray(shape))
    return xy*np.array(image['size'])/ref['viewport'] - image['origin']


def offsets(p, shift=0.):
    posts = study['summer']['posts']
    pts = [section(p, m['flight'], m['side'], shift) for m in posts]
    observed = [[m[k] for k in ('foot', 'top', 'bend')] for m in posts]
    return mapped(pts)-observed


def residual(p, shift):
    # A low hedge hides part of the second flight. The farthest rail runs
    # out of the larger picture. Give only a lower bound to its projection.
    left = mapped(section(p, 1, -1, shift))[0]
    right = section(p, 3, 1, shift)
    clip = min(0., mapped(right)[0, 0]-study['summer']['rightClip'])
    return np.r_[(offsets(p, shift)/[4., 5.]).ravel(), (p-start)/widths,
                 (left-study['summer']['leftEdge'])/7., clip/7., (right[0][0]-32.57)/.83]


def solve(shift=0.):
    fit = least_squares(residual, start, args=(shift,), loss='soft_l1', f_scale=1.)
    if not fit.success:
        raise RuntimeError(fit.message)
    return fit.x


def report(p):
    err = offsets(p)*np.array(pool.references['summer']['viewport'])/study['summer']['size']
    checks = study['opening']['footChecks']
    held = [section(p, m['flight'], m['side'])[0] for m in checks]
    diff = mapped(held, 'opening')-[m['point'] for m in checks]
    for key, vals in [('summer', err), ('opening', diff)]:
        d = np.linalg.norm(vals, axis=-1)
        print(key, d.size, 'mean/max px', round(d.mean(), 2), round(d.max(), 2))


if __name__ == '__main__':
    print('bay centres (m)', centres)
    for shift in [0., -.5, .5]:
        print('shift (m)', shift, 'parameters (m)', np.round(solve(shift), 3))
    print('adopted')
    report(adopted)
