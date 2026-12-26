"""Study East Garden's double-height entrance and window sizes.

Only public façade proportions are interpreted. The photo is not needed
to reproduce the calculations. The assumed façade depths can be varied
independently of the fixed camera and OSM shape. See docs/RESIDENCE.md.
"""
import json

import numpy as np

from fit_east_towers import ROOT, TALL, edge, orientation, six, solve, tower

study = json.loads((ROOT/'data/east-six-study.json').read_text())
assert study['building'] == six['id'] and np.array_equal(TALL, study['size'])
_, local = edge(tower, study['edge'])


def at_depth(cam, pixel, depth):
    """Intersect the ray through an image mark with a vertical wall."""
    origin = local(cam[[0, 2]])
    ray = orientation(cam) @ np.r_[np.array(pixel)-TALL/2, cam[3]]
    du, dv = local(cam[[0, 2]]+ray[[0, 2]])-origin
    if abs(dv) < 1e-7:
        raise ValueError('ray parallel to facade')
    length = (depth-origin[1])/dv
    if length <= 0:
        raise ValueError('intersection behind viewer')
    return np.array([origin[0]+length*du, cam[1]+length*ray[1]])


def readings(cam, dz=0):
    return [{k: at_depth(cam, pixel, group['depth']+dz)
             for k, pixel in group['marks'].items()} for group in study['groups']]


def planting(cam, dz=0):
    """Foot and tip share vertical plane at an assumed depth from wall.

    The open ground is unfinished. Take the vertical difference instead
    of fitting to the current curb, and a local pixel scale across the
    viewing ray rather than stretching the canopy along the wall.
    """
    for x, y, a, b, span, depth in study['trees']['marks']:
        u, base = at_depth(cam, [x, y], depth+dz)
        tip_u, head = at_depth(cam, [a, b], depth+dz)
        xz = edge(tower, study['edge'])[0]((u+tip_u)/2, depth+dz)
        mid = np.r_[xz[0], (head+base)/2, xz[1]]
        scale = (mid-cam[:3]) @ orientation(cam)[:, 2] / cam[3]
        yield np.array([u, head-base, span*scale, tip_u-u])


def dimensions(values):
    glass, frame, windows, balcony, right = values
    for side in 'LR':
        y0 = glass['threshold'+side][1]
        top = glass['head'+side][1]
        beam = glass['beam'+side][1]
        # The fitted ground misses the entrance by about 30 cm. Also
        # report the fractional position to avoid treating this as a sill.
        yield 'glass head above threshold '+side, top-y0
        yield 'beam above threshold '+side, beam-y0
        yield 'beam fraction '+side, (beam-y0)/(top-y0)
        yield 'upper rail above beam '+side, glass['rail'+side][1]-beam
        yield 'stone frame height '+side, frame['cap'+side][1]-frame['foot'+side][1]
    yield 'glass width', glass['beamR'][0]-glass['beamL'][0]
    yield 'long window width', windows['ribbonTR'][0]-windows['ribbonTL'][0]
    for k in ['ribbon', 'casement', 'highLight']:
        yield k+' height', windows[k+'TL'][1]-windows[k+'BR'][1]
    yield 'left first sill to head', balcony['firstTL'][1]-balcony['firstBL'][1]
    yield 'left second sill to head', balcony['secondHead'][1]-balcony['secondBL'][1]
    yield 'right opening above ground', right['sill'][1]-right['base'][1]


if __name__ == '__main__':
    _, cam = solve()
    trees = np.array([list(planting(cam, offset)) for offset in (-.5, 0, .5)])
    print("Tree evidence only, wall run, height, width and lean, depths ±0.5 m")
    for sample in trees.transpose(1, 0, 2):
        spread = np.max(abs(sample-sample[1]), axis=0)
        print("  ".join(f'{v:.2f} ±{d:.2f}' for v, d in zip(sample[1], spread)))
    ref = readings(cam)
    print(sum(len(g) for g in ref), 'marks, map-edge distance and height (m)')
    for group, values in zip(study['groups'], ref):
        print(group['name'], ', '.join(f'{k} {u:.2f}/{h:.2f}' for k, (u,h) in values.items()))
    print('dimension (metres except fraction), depth change of ±0.15 m')
    lo, hi = [dict(dimensions(readings(cam, dz))) for dz in (-.15, .15)]
    for k, v in dimensions(ref):
        print(f'{k:30} {v:.3f} (±{max(abs(lo[k]-v), abs(hi[k]-v)):.3f})')
