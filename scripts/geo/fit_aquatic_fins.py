"""Estimate the depth of the pool shades separately from the corner fit.

Use opposing top and recess edges, without assuming the leading edge sits
on a floor of known height. Pixel readings and references only, no photos.
"""
import json

import numpy as np

import fit_aquatic as pool


def intersect(ref, size, origin, xy, side, depth):
    camera = np.array(ref['camera'])
    viewport = np.array(ref['viewport'])
    sensor = (np.asarray(xy) + origin)*viewport/size - camera[7:9] - viewport/2
    ray = np.column_stack([sensor, np.full(len(sensor), camera[3])]) @ pool.axes(camera).T
    axis = 0 if side else 2
    plane = -34-depth if side else 26.25+depth
    return camera[:3] + ray*((plane-camera[axis])/ray[:, axis:axis+1])


def solve(study, face):
    data = study[face]
    side = face == 'west'
    along = 2 if side else 0

    def points(xy, depth=0.):
        return intersect(pool.references[study['view']], study['size'], study['origin'], xy, side, depth)

    def offset(start, pixels):
        # Require the same lateral and vertical coordinates. Minimise the
        # disagreement of those two coordinates in metres along the tip ray.
        a = points(pixels)
        vec = points(pixels, 1.)-a
        vec[:, 0 if side else 2] = 0
        delta = np.sum((start-a)*vec, axis=1)/np.sum(vec*vec, axis=1)
        return delta

    roots = points(data['roots'])
    depths = offset(roots, data['tips'])
    depth = np.median(depths)
    width = np.asarray(data['width'])
    shift = np.column_stack([width*.5, np.zeros_like(width)])
    tips = np.asarray(data['tips'])
    width_m = np.abs((points(tips+shift, depth)-points(tips-shift, depth))[:, along])
    pitch = np.diff(roots[:, along])*(-1 if side else 1)
    print(study['view'], face, len(roots), 'pitch, top Y, width, depth (median m)',
          np.round([np.median(pitch), np.median(roots[:, 1]), np.median(width_m), depth], 3))
    print('range (m)', np.round([min(depths), max(depths)], 3))
    if 'cuts' in data:
        remains = offset(points(data['cuts'], depth), data['inner'])
        print('recesses', len(remains), 'min/median/max remaining depth (m)',
              np.round(np.percentile(remains, [0, 50, 100]), 3))


if __name__ == '__main__':
    samples = json.loads((pool.ROOT/'data/aquatic-screens.json').read_text())
    for study in samples:
        for face in ['front', 'west']:
            if face in study:
                solve(study, face)
