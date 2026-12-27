"""SCU BWC 1971, photos 1 and 6. Geometric sensitivity, no image files.

The truncated object in photo 1 is a candidate, not a confirmed match.
A shared planar wall alone gives a weak constraint on the camera baseline.
See docs/EAST_THIRD_BOARDS.md for source, priors and conditional dimensions.
"""

import numpy as np
from scipy.optimize import brentq, least_squares

from fit_east_third import basis, camera, fit, on_wall, origin, study, xyz

# Photo 1 at 1269 x 845. Counterparts in photo 6 at 1296 x 864.
WALL = {
    'highLeft': (975.5, 272.5), 'highRight': (1066, 268.5),
    'upperTrimLeft': (981.5, 291), 'upperTrimRight': (1000, 290.5),
    'upperSill': (991.5, 313), 'lowerTrimLeft': (981.5, 317.5),
    'lowerTrimRight': (1000, 317.5), 'singleTrimLeft': (1026, 317),
    'singleTrimRight': (1049, 316.5), 'singleSill': (1039, 338),
    'leftRibbon': (1096, 307.5), 'rightRibbon': (1119.5, 307),
    'frontRibbon': (1200, 305), 'frontDivider': (1225, 304.5),
    'frontNext': (1236, 304), 'frontNextEnd': (1262, 304),
}
POSTS = (717.5, 796, 875.75)
ROWS = (278, 290.5, 296, 336, 351.5)
CANDIDATE = (1238, 355.5)
CENTRE = np.array([1269, 845]) / 2


def project(view, points):
    cam, axes = view
    p = (np.atleast_2d(points) - cam[:3]) @ axes
    if np.any(p[:, 2] <= 0):
        raise ValueError('Point behind camera')
    return CENTRE + cam[3] * p[:, :2] / p[:, 2, None]


def transfer(view6, mark, depth):
    u, h = on_wall(view6, mark, depth)
    return xyz(origin + basis @ [u, depth], h)


def stereo(view6, focal):
    points = np.array([transfer(view6, study['marks'][label], 0) for label in WALL])
    target = np.array(list(WALL.values()))

    def errors(pose):
        residual = project(camera([*pose, focal]), points) - target
        # Broad assumptions for the unknown photo 1 viewpoint in the court.
        return np.r_[residual.ravel(), (pose[:3] - [14, 125, 2.5]) / [6, 12, .85], pose[5]/2]

    result = least_squares(errors, [12, 120, 2.4, -33, -3, 0], x_scale='jac')
    if not result.success:
        raise RuntimeError(result.message)
    view1 = camera([*result.x, focal])
    rms = np.sqrt(np.mean(result.fun[:2 * len(WALL)] ** 2))

    def projected_tip(v):
        return project(view1, transfer(view6, (POSTS[0], ROWS[0]), v))[0]

    def gap(v):
        return projected_tip(v)[0] - CANDIDATE[0]

    # No road, ground height or curb constraint. A mathematical crossing
    # can lie outside the planting strip. Do not clamp it to that strip.
    if gap(0)*gap(60) > 0:
        print(focal, 'wall RMS per axis', round(rms, 3), 'no crossing in v=0..60')
        return
    depth = brentq(gap, 0, 60)
    print(focal, 'eye u/v/Y', result.x[:3].round(2), 'wall RMS per axis', round(rms, 3),
          'v and y discrepancy', np.round([depth, projected_tip(depth)[1] - CANDIDATE[1]], 2))


def dimensions(view6, depth):
    # Assume a vertical frame parallel to the wall. Differences in Y cancel
    # the unknown ground elevation. Feet may be partly hidden in the grass.
    positions = [on_wall(view6, (x, ROWS[2]), depth)[0] for x in POSTS]
    heights = [on_wall(view6, (POSTS[0], y), depth)[1] for y in ROWS]
    top, cap, panel, bottom, foot = heights
    return np.r_[positions, -np.diff(positions), top - foot, top - cap,
                 panel - bottom, bottom - foot, foot]


if __name__ == '__main__':
    views = [camera(fit(*args)) for args in ((), (1.57, .21, .15), (1.30, .05), (1.95, .05))]
    for focal in (710, 760, 810, 860):
        stereo(views[0], focal)
    print('Post u x3, intervals x2, total height, cap, panel, clearance, apparent foot Y')
    for depth in (12, 22, 24, 26):
        data = np.array([dimensions(view, depth) for view in views])
        print('v', depth, 'base', data[0].round(2))
        print('min and max over 4 poses', data.min(0).round(2), data.max(0).round(2))
