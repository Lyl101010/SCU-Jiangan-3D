"""Fit the stepped low end of West 6 to the West 2 photograph.

Uses only measured corners, not the source image. Heights and the assumed
40 cm parapet are approximations. The camera is held fixed, so omit-one
residuals are conditional on the earlier orientation. See docs/RESIDENCE.md.
"""
import numpy as np
from scipy.optimize import least_squares
from fit_west_lane import study, fit, pixels, plan, frame, metrics, elevation

camera = fit()
_, east, south = frame(1, 3)
corner = plan[1][4]
target = np.asarray(study['return6'])
width = np.linalg.norm(corner-plan[1][5])


def edges(args, ground):
    cut, x, apron, side, door, height = args
    # Top and bottom of the tall block, then the three foreground
    # corners from left to right, and the far end of the side wall.
    points = [
        [-cut, -width, 20.1], [-cut, -width, height-.40],
        [x, apron, height], [x, apron, ground],
        [x, door, height], [x, door, ground],
        [side, door, height], [side, door, ground], [side, -width, height]]
    xz = np.asarray([corner+east*u+south*v for u, v, _ in points])
    return np.c_[xz[:, 0], [y for _, _, y in points], xz[:, 1]]


def residual(args, ground):
    return pixels(camera, edges(args, ground))-target


def solve(ground=.075, skip=()):
    seed = [10.65, -1.1, 1.9, 0, 0, 4.36]
    sigma = [1.56, .95, 1.55, 1.45, .93, .42]

    def cost(q):
        kept = np.delete(residual(q, ground), list(skip), axis=0)
        return np.r_[kept.ravel()/4, (q-seed)/sigma]

    return least_squares(cost, seed, loss='soft_l1').x


def openings(args):
    _, _, apron, side, door, _ = args
    for name, edge, depth in [('south', 3, apron), ('step', 3, door), ('east', 4, side)]:
        sample = study['openings6'][name]
        q = elevation(camera, sample, 1, edge, depth+.08)
        if edge == 3:
            q[:, 0] -= np.linalg.norm(corner-plan[1][3])
        else:
            q[:, 0] += door
        print('West 6', name, q.round(2).tolist())
    print('West 7 south', elevation(camera, study['openings7'], 2, 1, .08).round(2).tolist())


if __name__ == '__main__':
    print('Cut, notch, apron, east, door wall and overall height in metres')
    for h in [0., .075, .15, .2]:
        q = solve(h)
        print('ground', h, q.round(3), 'px mean/max', metrics(np.linalg.norm(residual(q, h), axis=1)))
    unseen = [np.linalg.norm(residual(solve(skip=[i]), .075)[i]) for i in range(len(target))]
    print('omitted mean/max px', metrics(unseen))
    openings(solve())
