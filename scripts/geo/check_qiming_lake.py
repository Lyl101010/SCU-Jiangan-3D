"""Compare telephoto and wide-angle views across the lake after moving A.

The historical solution in fit_summer_lake.py is deliberately preserved.
All seven library points, both rows of trees and the lake stay fixed.
The report-hall corners, broadleaf trunks and treetops are held out.
"""
import json
import numpy as np
from scipy.optimize import least_squares

import fit_summer_lake as s
from fit_library_grove import winter_pose
from fit_qiming_roof import marks as wall, world

shift = json.loads((s.root / "data/qiming-position.json").read_text())["north"]


def controls(north):
    # Use the built reveal depth and slot, which were refined after
    # the original grove study. The two solutions use identical walls.
    points = s.grove_marks()
    for k, v in wall.items():
        points[k] = s.north.local(*(world(v)-[0, 0, north]))
    return points


def errors(c, points):
    pts = [points[k] for k in s.summer["marks"]]
    e = np.linalg.norm(s.screen(c, pts)-s.observed, axis=1)
    return e, s.edges(c)-s.summer["baseColumns"]


def view(points, over_water=5.):
    # The sharpest previous solution clips trees. Choose among camera
    # positions near the water that also keep the foreground clear.
    focal = s.summer["exposure"]["focalLength35mm"]
    vertical = np.degrees(2*np.arctan(12/focal))
    start = s.lens([-374, 1.67, 22], [-195, 43.7, 103.8], 53)

    def loss(c):
        marks, bases = errors(c, points)
        e = np.r_[marks, bases*.6]
        # Smoothly increase the cost of missing one end of a facade.
        # Use a soft prior on the field of view and a level camera.
        return np.r_[e, .6*e**3/64, (c[1]-1.65)*30, (c[3]-vertical)*3,
                     c[6]*150, (s.shore(c)+over_water)*4]

    fit = least_squares(loss, np.r_[start, .01], x_scale=[22, 2, 23, 3, .081, .062, .012])
    assert fit.success
    return fit.x


def camera(c, length):
    print("eye", s.world(*c[:3]), "aim", s.world(*(c[:3]+s.axes(c[:6])[0]*length)),
          "fov", round(c[3], 5), "roll", round(np.degrees(c[6]), 5) if len(c)>6 else 0)


def report(north):
    print("A north metres", north)
    winter, error = winter_pose(north)
    camera(winter, 300)
    print("winter mean / max px", np.round([error.mean(), error.max()], 2))
    p = controls(north)
    c = view(p)
    camera(c, 200)
    e, trees = errors(c, p)
    print("summer library and A mean / max px",
          np.round([e[:7].mean(), e[:7].max(), e[7:].mean(), e[7:].max()], 2))
    print("base X gaps", trees.round(1), "metres from water (+dry)", round(s.shore(c), 2))
    checks = s.summer["checks"]
    tips = [np.array([s.north.local(x, h, z) for x, z, h, *_ in row]) for row in s.rows]
    upper = np.array([s.screen(c, row)[:, 1].min() for row in tips])
    data = json.loads((s.root / "data/library-grove-edges.json").read_text())
    low = [s.north.local(x, 0, z) for x, z, *_ in data["broadleaf"][2:]]
    hall = s.screen(c, [p["hall"], p["far"]])
    print("withheld: tips Y", (upper-checks["tipsY"]).round(1), "broadleaf X",
          (s.screen(c, low)[:, 0]-checks["broadleafX"]).round(1),
          "hall XY", (hall-checks["hallCorners"]).round(1).tolist())


if __name__ == "__main__":
    report(0)
    report(shift)
