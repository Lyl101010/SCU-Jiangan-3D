"""Recover the west flight outlines of the pool from two published views.

No photos are required. These are facade estimates in the fitted camera
frame, relative to the apron. The stair depth is very sensitive to the
assumed setback. The 2023 check uses no extra camera correction.
"""
import json

import numpy as np

from fit_aquatic import ROOT, project, references
from fit_aquatic_fins import intersect


readings = json.loads((ROOT/'data/aquatic-stair.json').read_text())


def pixels(key, line):
    frame = readings[key]
    xy = np.array(frame[line])/frame['scale']+frame['offset']
    return xy*np.array(references[key]['viewport'])/frame['size']


def recover(u, line):
    cam = references['summer']
    points = intersect(cam, cam['viewport'], [0, 0], pixels('summer', line), True, -34-u)
    for i in (1, 3):
        # The stair edge runs horizontally at each intermediate landing.
        points[i:i+2, 1] = points[i:i+2, 1].mean()
    return points


def errors(key, line, points):
    ref = references[key]
    projected = project(np.array(ref['camera']), ref, points)
    return np.linalg.norm(projected-pixels(key, line), axis=1)


def solve():
    # The final visible soffit point is just inside the end of the long
    # terrace edge at v=-6. Intersect that ray with v=-6 first.
    cam = references['summer']
    end = intersect(cam, cam['viewport'], [0, 0], pixels('summer', 'bottom')[-1:],
                    False, -6-26.25)[0]
    print('join u,y,v (m)', np.round(end, 3))
    u = float(np.round(end[0], 1))
    for line in ['top', 'bottom']:
        pts = recover(u, line)
        print(line, 'v and height (m)', np.round(pts[:, [2, 1]], 3).tolist())
        print('2025 residuals (1300 px)', np.round(errors('summer', line, pts), 2))
    for offset in [-.1, 0., .1]:
        pts = recover(u+offset, 'bottom')
        residuals = errors('opening', 'bottom', pts)
        print('u, end v (m)', np.round([u+offset, pts[-1, 2]], 2),
              '2023 mean, max (794 px)', np.round([residuals.mean(), residuals.max()], 2))


if __name__ == '__main__':
    solve()
