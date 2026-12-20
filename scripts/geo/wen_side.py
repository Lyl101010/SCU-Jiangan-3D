"""Check Wenxiang's perpendicular side wing in the entrance coordinate system.

The two views share one station. Assume a width from the map, project
to cross-sections along the wall, and inspect both heights and residuals.
"""
import json

import numpy as np

from canal import axes, campus, root
from east_approach import basis, reference, stations
from wenxiang import report

study = json.loads((root/'data/wenxiang-side.json').read_text())
p = json.loads((root/'data/wenxiang.json').read_text())['side']
shell = next(b for b in campus['buildings'] if b['id'] == p['id'])
a, b = axes(shell['plan'][0])[2:4]
origin = (np.r_[a, 0.]-reference) @ basis.T
length = np.linalg.norm(b-a)
dx, dz = ((b-a) @ basis[:2, :2].T)/length
front = np.array([[dx, dz, 0.], [-dz, dx, 0.], [0., 0., 1.]])


def targets():
    """Approximate readings on the solid and metal faces."""
    l, r = p['first'], p['last']
    x, z, h = p['left'], p['over'], p['height']
    u = p['right']
    ticks = [l, r, *np.linspace(l, r, 11)[1:-1]]
    return np.array([
        [x+p['setback']-.41, -p['ridgeDepth'], p['ridge']],
        [x, z, h], [x-.46, z, h+.26],
        [u, z, h], [u+.46, z, h+.26],
        [l, .72, h-.45], [r, .72, h-.45],
        *[[s, .79, p['wall']+.26] for s in ticks]
    ])


def main():
    _, views = stations()
    pts = targets()
    print('Outer side, map length', round(length, 2))
    for name, points in study['observations'].items():
        v = views[name]
        report(name, v.turn @ basis, v.focal)
        rays = v.ray(points) @ front.T
        pos = (v.position-origin) @ front.T
        # Use the x coordinate only. Depth along the wall normal and
        # height in each cross-section are free. This is not stereo.
        q = pos+rays*((pts[:, 0]-pos[0])/rays[:, 0])[:, None]
        print('Ridge and drip line, outward offset and elevation')
        print(q[[0, 1, 3], 1:].round(2))
        print('Corners and 9 dividers, depth range, height range and median')
        print(q[7:, 1:].min(0).round(2), q[7:, 1:].max(0).round(2),
              np.median(q[7:, 2]).round(2))
        error = np.linalg.norm(v.screen(pts @ front+origin)-points, axis=1)
        print('18 marks, mean/max px', error.mean().round(2), error.max().round(2))
        assert error.mean() < 7 and error.max() < 18


if __name__ == '__main__':
    main()
