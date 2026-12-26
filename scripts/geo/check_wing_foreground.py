"""Test whether re-framing photo 35570 could reconcile an exposed D porch.

Original D trial = C cross section at the D bridge station. Use the same
priors as fit_qiming_walk.py. A counterfactual pushes the four shafts
past the right edge by moving the lens. The boxes, tree feet, wall marks
and stair heights do not participate in the camera fits.
"""
import numpy as np
from scipy.optimize import least_squares
from fit_qiming_walk import study, fit, hit, size, pixels, on_wall, full, ground_line, top_height
from fit_qiming_return import marks, back


def posts():
    t = np.linspace(0, 2*np.pi, 97)
    slope, u0 = .01925, 29.7138
    length = np.hypot(1, slope)
    for sign in (-1, 1):
        for offset, depth, radius in [(1.38, 1.388, .246), (1.25, .493, .36)]:
            x = sign*offset-.421*depth+np.cos(t)*radius
            d = depth+np.sin(t)*radius
            u = u0-(x+d*slope)/length
            yield np.stack([u, t*0+2.74, back(u)-d*length], axis=1)


circles = np.stack(list(posts()))
pts = []
targets = []
scale = []
for bridge in study["bridges"]:
    u, v = bridge["site"]
    for y, x, t, sd in bridge["marks"]:
        pts.append([u, y, v])
        targets.append([x, t])
        scale.append(sd)


def shafts(c):
    return pixels(c, circles, size)[:, 0].reshape(circles.shape[:2])


def counterfactual(c):
    def terms(cam):
        edge = min(0., shafts(cam).min()-size[0]-1)
        residuals = (pixels(cam, pts, size)-targets) / np.array(scale)[:, None]
        return np.r_[residuals.ravel(), (cam-study["seed"])/study["sigma"], edge]
    return least_squares(terms, c, x_scale=study['sigma']).x


def report(c):
    dist = np.linalg.norm(pixels(c, pts, size)-targets, axis=1)
    print("Camera", c[:4].round(3), "bridge mean/max px", np.round([dist.mean(), dist.max()], 2))
    print("D shafts, left / right px", shafts(c).min(1).round(), shafts(c).max(1).round())
    tree, _ = ground_line(c, full(study['walk'], study['walk']['trunks']))
    print("Reverse root distance, m", round(float(np.polyval(tree, 179.61)+36.29), 2))
    boxes = on_wall(c, marks['grillesTop'])[:, 1]
    steps = hit(c, marks['arrivals']['C']['treads'], size, 0, 95.1)[:, 1]
    lamps = np.array(study['walk']['lights'])
    feet, tips = (full(study['walk'], lamps[:, [0, j]]) for j in (1, 2))
    print("AC tops, m", boxes.round(2), "C treads, m", steps.round(2))
    print("Lamp heights, m", top_height(c, size, feet, tips).round(2))
    print("D window stations", on_wall(c, marks['endReturns'])[:, 0].round(3))


if __name__ == '__main__':
    pose, _ = fit()
    report(pose)
    report(counterfactual(pose))
