"""Locate the roof and face of the panel group beside the canal wood.

The two enlargements are rotations of *one* panorama. They help read
small features but cannot triangulate heights. Both matrices map screen
coordinates to the existing 760 by 438 plaza crop. No photos required.
"""
import json
import math

import numpy as np
from scipy.optimize import least_squares
from shapely.geometry import Point, Polygon, LineString

from canal_garden import point, root
from fit_plaza_aerial import recover, image

spec = json.loads((root/'data/canal-display.json').read_text())

# Two 1610 x 1080 views registered by feature matches outside the UI.
# In order: far/high and near/low edges, bottoms of the first two posts,
# first pale panel top then bottom. Some endpoints are occluded by leaves.
reads = [
    ([[.4215988448, .0087286765, -23.8227769055],
      [.0069828463, .4525088862, -140.5565102494],
      [-.0000673925, .0000777788, 1]],
     [[1306,494],[1383,508],[1306,502],[1383,515],[1305,514],
      [1330,519],[1310,509],[1326,511],[1310,514],[1326,517]]),
    ([[.3826756281, .1066474039, 60.3590179826],
      [.0317542435, .521528092, -317.9089356987],
      [-.0003019678, .000439995, 1]],
     [[1088,727],[1155,734],[1089,735],[1155,740],[1089,748],
      [1111,750],[1093,739],[1108,741],[1093,745],[1108,747]])]


def align(matrix, pixels):
    v = np.column_stack((pixels, np.ones(len(pixels))))@np.array(matrix).T
    return v[:, :2]/v[:, 2:]


def world(x, z, origin=spec['anchor'], a=spec['angle']):
    """x along the row, z positive towards the open lawn."""
    s, c = math.sin(a), math.cos(a)
    return point(origin[0]-s*x-c*z, origin[1]+c*x-s*z)


def corners(param):
    u, v, a, length, peak, depth, fall, low, high, face = param
    def key(x, y, z):
        return *world(x, z, (u, v), a), y
    rim = spec['overhang']
    top = [key(x, y, z) for y, z in ((peak, -depth/2), (peak-fall, depth/2))
           for x in (-rim, length+rim)]
    feet = [key(x, 0, 0) for x in (0, length/3)]
    bay = [key(x, y, face) for y in (high, low)
           for x in (spec['side'], length/3-spec['side'])]
    return np.array(top+feet+bay)


def check():
    q = recover()
    frames = np.array([align(*pair) for pair in reads])
    target = frames.mean(axis=0)
    delta = np.linalg.norm(frames[0]-frames[1], axis=1)
    print('Same viewpoint, reading differences px, mean/max',
          round(delta.mean(), 3), round(delta.max(), 3))

    choice = np.array([*spec['anchor'], *[spec[k] for k in
        ('angle', 'span', 'peak', 'depth', 'fall', 'lower', 'upper', 'face')]])

    def errors(param):
        p = corners(param)
        return image(q, p[:, :2], p[:, 2])-target

    err = np.linalg.norm(errors(choice), axis=1)
    print('Adopted corner and foot errors px', np.round(err, 3))
    print('Mean/max px', round(err.mean(), 3), round(err.max(), 3))
    assert err.mean()<1 and err.max()<2.2
    # Different sections can explain these pixels almost equally well.
    # Compare their sensitivity without trying to estimate hidden details.
    for d, lip in [(1., .93), (1.65, .65), (2.36, .30)]:
        def residual(p):
            trial = np.r_[p[:5], d, lip, p[5:], spec['face']]
            return errors(trial).ravel()
        fit = least_squares(residual, choice[[0,1,2,3,4,7,8]], x_scale='jac')
        mean = np.linalg.norm(fit.fun.reshape(-1, 2), axis=1).mean()
        print('Assumed depth/fall', d, lip, 'span/height m',
              fit.x[3:5].round(2), 'mean px', round(mean, 3))

    campus = json.loads((root/'public/data/layout.json').read_text())
    way = next(w for w in campus['ways'] if w['id']=='w484339162')
    length = spec['span']
    line = LineString([world(0, 0), world(length, 0)])
    print('Axis to asphalt edge m',
          round(line.distance(LineString(way['path']))-way['width']/2, 2))
    barrier = line.buffer(.185, cap_style='square')
    for a in campus['areas']:
        if a['layer'] in ('road','curb','path','plaza','water'):
            p = Polygon(a['plan'][0], a['plan'][1:])
            assert not p.intersects(barrier), a['id']
    trees = json.loads((root/'public/data/canopy.json').read_text())
    near = sorted((round(line.distance(Point(t[:2])), 2), t[:2]) for t in trees)
    print('Nearest three stems m and coordinates', near[:3])


if __name__ == '__main__':
    check()
