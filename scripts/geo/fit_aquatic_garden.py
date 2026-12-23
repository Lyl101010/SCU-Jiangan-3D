"""Positions of the small planting groups along the swimming centre.

The two cameras see the same facade from nearby positions. Use the
kerbs and gaps between stairs as depth priors. The width of a clipped
crown or bush is allowed to vary with pruning and date.
"""

import json

import numpy as np

import fit_aquatic as pool
from fit_aquatic_fins import intersect

study = json.loads((pool.ROOT/'data/aquatic-plants.json').read_text())


def anchors(delta=0.):
    img = study['summer']
    ref = pool.references['summer']
    for key, v, x, y, *height in img['marks']+img['corners']:
        plane = v+delta
        # Determine horizontal position from the stem, estimate the top
        # by passing a vertical through the same location.
        def wall(xy):
            return intersect(ref, img['size'], img['origin'], np.array(xy)/img['factor'],
                             False, plane-26.25)
        p = wall([[x, y]])[0]
        if height:
            a, b = wall([[x, height[0]], [x+1., height[0]]])
            p[1] = a[1]+(p[0]-a[0])*(b[1]-a[1])/(b[0]-a[0])
        yield key, p


def inspect(points):
    img, ref = study['opening'], pool.references['opening']
    xyz = [points[k] for k, _, _ in img['marks']]
    target = np.array([pair for _, *pair in img['marks']])/img['factor']+img['origin']
    offset = pool.project(np.array(ref['camera']), ref, xyz)-target
    distances = np.linalg.norm(offset, axis=1)
    print('2023 approx. crown tip distance (px)', np.round(distances, 2))
    print('mean, max', round(distances.mean(), 2), round(distances.max(), 2))


if __name__ == '__main__':
    points = dict(anchors())
    extra = dict(anchors(.4))
    for key, pos in points.items():
        print(key, np.round(pos, 2), 'u change per +0.4 m', round(extra[key][0]-pos[0], 2))
    inspect(points)
