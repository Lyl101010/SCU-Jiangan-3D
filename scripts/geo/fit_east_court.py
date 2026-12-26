"""Replay the 830 x 554 foreground marks in SCU 12556 without the image.

Positions in the wall frame of East 4 are estimates. Fit the conspicuous
asphalt joint and one light strip separately. A measured tile interval
may span multiple stones where a joint is illegible.
"""
import json
from math import hypot
import numpy as np

from fit_east_towers import ROOT, WIDE, local, orientation, solve


def ground(camera, marks):
    rays = np.column_stack([np.asarray(marks)-WIDE*.5,
                            np.full(len(marks), camera[3])]) @ orientation(camera).T
    assert np.all(rays[:, 1] < 0)
    points = camera[:3]+rays*((.056-camera[1])/rays[:, 1])[:, None]
    return np.array([local(p) for p in points[:, [0, 2]]])


if __name__ == '__main__':
    camera, _ = solve()
    study = json.loads((ROOT/'data/east-court.json').read_text())
    design = study['layout']
    u, v = design['crossing']
    norm = hypot(1, design['rake'])
    assert study['size'] == WIDE.tolist()
    for surface in ['edge', 'band', 'border']:
        points = ground(camera, study[surface])
        x, y = points.T
        slope, intercept = np.polyfit(y-v, x, 1)
        residual = abs(x-intercept-slope*(y-v))
        offset = (intercept-u)/norm
        target = dict(edge=0, band=design['band'], border=design['borderDepth']/2)
        print(surface, 'samples', len(points), 'u at v = 16, slope, mean abs residual, offset',
              np.round([intercept, slope, residual.mean(), offset], 3))
        assert abs(slope-design['rake']) < .017 and residual.mean() < .08
        assert abs(offset-target[surface]) < .08
    pitches = np.linalg.norm(np.diff(points, axis=0), axis=1)
    # The two large gaps contain at least one unseen joint.
    singles = pitches[pitches < .45]
    print('clear intervals', len(singles), 'median', round(np.median(singles), 3))
    assert len(singles) >= 12 and abs(np.median(singles)-design['course']) < .015
