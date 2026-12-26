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


def tree_sizes(camera, study):
    """Vertical from an approximate crown tip to a locally flat bed."""
    rot=orientation(camera)
    result=[]
    for x, y, tip, width in study['treeMarks']:
        ray=rot @ np.array([x-WIDE[0]/2, y-WIDE[1]/2, camera[3]])
        feet=camera[:3]+ray*((study['planting']['soil']-camera[1])/ray[1])
        # Match the tip's image row along the vertical through the base.
        d=(feet-camera[:3]) @ rot
        ty=(tip-WIDE[1]/2)/camera[3]
        h=(d[2]*ty-d[1])/(rot[1,1]-ty*rot[1,2])
        w=width*(d[2]+rot[1,2]*h*.7)/camera[3]
        result.append((h,w))
    measured=np.array(result)
    print('height and visible width, min/median/max (m)',
          np.round(np.percentile(measured,[0,50,100],axis=0),2).tolist())
    assert np.all((measured[:,0]>3.) & (measured[:,0]<5.2))


if __name__ == '__main__':
    camera, _ = solve()
    study = json.loads((ROOT/'data/east-court.json').read_text())
    design = study['layout']
    u, v = design['crossing']
    norm = hypot(1, design['rake'])
    assert study['size'] == WIDE.tolist()
    tree_sizes(camera,study)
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
