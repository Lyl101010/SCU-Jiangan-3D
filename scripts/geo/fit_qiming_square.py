"""Planar check at Qiming A, Jiang'an. No imagery required.

Local pixel frame starts at (507,400) in a 1610 x 1080 view of the school
aerial tour. The grass edge is not a survey. Intersections with the building
are constrained separately in prepare.py. See docs/PLAZA.md.
"""

import json
from pathlib import Path

import numpy as np
from fit_plaza import deck
from qiming_position import registration
from scipy.optimize import least_squares

garden = json.loads((Path(__file__).resolve().parents[2] / "data/qiming-garden.json").read_text())
# Ground plane only: paired chevrons, north deck corners, two wall bases,
# and the centre of the circular island. A projected ellipse can bias the centre.
marks = [
    (18.9, 4.98, 517, 341),
    (18.9, -6.265, 468, 316),
    (18.9, -20.32, 414, 281),
    (18.9, -35.89, 356, 254),
    (18.9, -50.55, 308, 229),
    (53.1, 5.25, 551, 250),
    (90.5, -17.83, 509, 145),
    (86.7, -26.2, 472, 157),
    (75.8, -39, 434, 159),
    (71, -54.4, 387, 153),
    (0, -13.8, 412, 356),
    (0, -3.2, 453, 379),
    (48.92, 29.56, 624, 283),
    (54.68, 28.75, 616, 269),
]
island = (
    (np.array([-24.05, 97.00]) - [-121.7, 184.3])
    @ np.array([[1, 0.25], [-0.25, 1]])
    / np.hypot(1, 0.25)
)
marks.append((*island, 416, 107))
north = registration["north"]
offset = np.array([.25, -1])/np.hypot(.25, 1)*north
prior = np.array(marks[12:14])
for i in [12, 13]:
    u, v, x, y = marks[i]
    marks[i] = (u+offset[0], v+offset[1], x, y)
lawn = [
    [581, 252],
    [584, 247],
    [592, 243],
    [600, 241],
    [612, 242],
    [627, 246],
    [586, 265],
    [591, 273],
    [608, 280],
]
# Footprint of short hedges. Their screen-space depth is only a few pixels.
hedges = [[565, 211], [578, 216], [589, 220], [603, 226], [614, 229], [631, 236]]


def project(matrix, points):
    a = np.c_[points, np.ones(len(points))] @ matrix.T
    return a[:, :2] / a[:, 2, None]


def fit(indices):
    source = np.array(marks)[:, :2]
    image = np.array(marks)[:, 2:]

    def matrix(p):
        return np.r_[p, 1].reshape((3, 3))

    def errors(p):
        return (project(matrix(p), source) - image)[indices].ravel()

    sol = least_squares(
        errors, [0.9, 3, 465, -2.9, 1.6, 387, 0.006, -0.002], loss="soft_l1", f_scale=6, x_scale="jac"
    )
    assert sol.success
    h = matrix(sol.x)
    residual = np.linalg.norm(project(h, source) - image, axis=1)
    inv = np.linalg.inv(h)
    print(
        "Control points",
        len(indices),
        "in-sample RMS px",
        round(np.sqrt(np.mean(residual[indices] ** 2)), 2),
        "max all px",
        round(residual.max(), 2),
    )
    print("Grass", project(inv, lawn))
    print("Hedges", project(inv, hedges))
    return h


def ground_view(points):
    # The independent school photograph 34851, using the existing camera.
    eye = np.array([-36.5804, 1.7015, 137.4061-north])
    aim = np.array([-86.7067, 22.496, 230.7814-north])

    def unit(v):
        return v / np.linalg.norm(v)

    f = unit(aim - eye)
    r = unit(np.cross(f, [0, 1, 0]))
    a = np.cross(r, f)
    pp = (np.array(points) - eye) @ np.stack([r, -a, f], axis=1)
    return [512, 341] + 341 / np.tan(np.deg2rad(41.2935 / 2)) * pp[:, :2] / pp[:, 2, None]


if __name__ == "__main__":
    np.set_printoptions(precision=2, suppress=True)
    held = fit([*range(12), 14])
    for gap in (np.zeros(2), offset):
        error = project(held, prior[:, :2]+gap)-prior[:, 2:]
        print("Without A, offset", gap, "held-out wall corner errors", np.linalg.norm(error, axis=1))
    h = fit(list(range(len(marks))))
    # Sensitivity to the sheltered glazed corner of the teaching block.
    fit([k for k in range(len(marks)) if k != 12])
    row = garden["hedge"]
    edges = [[row["u"], v + sign * row["length"] / 2] for v in row["centres"] for sign in [-1, 1]]
    diff = project(h, edges) - hedges
    print("Approximate hedge ends RMS px", round(np.sqrt(np.mean((diff**2).sum(axis=1))), 2))
    print("34851 tops", ground_view([deck(u, row["top"], v) for u, v in edges]))
    print("34851 bases", ground_view([deck(u, 0.06, v) for u, v in edges]))
