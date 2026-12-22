"""Check the Knowledge Square lens against both sides of SCU 35705.

The samples are approximate readings in pixels. Keep ALL geometry fixed.
SCU 1700 gives a second, independent bridge viewpoint. The seven 1702
library corners are evaluated with the existing frontal camera. The
survey does not require the original images. See docs/EVENING.md.
"""

from math import atan2, cos, degrees, radians, sin, tan

import numpy as np
from fit_forecourt import garden, geometry, study
from scipy.optimize import least_squares

norm = np.linalg.norm


def axis(x, z, c, s):
    l = norm([c, s])

    def placed(u, y, v):
        return np.array([x + (c * u + s * v) / l, y, z + (c * v - s * u) / l])

    return placed


deck = axis(-121.7, 184.3, 1, 0.25)
library = axis(-107.5, 88.225, 62.72, 60.63)


# From docs/AXIAL.md, in the coordinate frame of the east bridgehead.
stations = np.array(
    [
        [0, 13.8],
        [0, 3.2],
        [0, -3.2],
        [0, -13.8],
        *[[u, v] for u in [-39.2, -78.05, -118.45, -148.65] for v in [3.2, -3.2]],
        [-375, 0],
    ]
)
span = np.stack([deck(x, 0.18, z) for x, z in stations])
edges = {
    "35705": np.array(
        [
            [251, 549],
            [350, 514],
            [410, 491],
            [477, 469],
            [228, 430],
            [276, 420],
            [182, 394],
            [211, 385],
            [153, 368],
            [178, 362],
            [142, 352],
            [163, 348],
            [89, 319],
        ]
    ),
    "1700": np.array(
        [
            [365, 680],
            [551, 642],
            [653, 618],
            [794, 595],
            [344, 463],
            [421, 451],
            [268, 392],
            [317, 387],
            [229, 351],
            [266, 348],
            [211, 331],
            [240, 328],
            [143, 263],
        ]
    ),
}


# Local coordinates from src/model/library.ts and tests/library.ts.
# Coordinates on the right are from the 1000 x 667 image, not the render.
marks = {
    "rod": ((-5.04, 39.685, -29.43), (818, 232)),
    "peak": ((-5.04, 37, -29.22), (818, 242)),
    "lip": ((-34.42, 27.65, -19.17), (700, 286)),
    "wave": ((-28.63, 24.62, -16.591), (717, 296.5)),
    "valley": ((-6.24, 23.01, -16.591), (819, 299.5)),
    "left": ((-28.63, 10.06, -16.591), (715, 354)),
    "right": ((-0.845, 23.68, -16.591), (853, 294)),
    "edge": ((21.94, 23.86, -16.591), (976, 297)),
    "foot": ((21.94, 9.32, -16.591), (970, 370)),
    "column": ((3.26, 29.69, -18.97), (866, 271.5)),
    "crown": ((-19.5, 11.05, -0.42), (763, 365)),
    "porch": ((-19.5, 1.5, -0.42), (760, 408)),
    "entrance": ((-6.32, 6.64, -1.36), (830, 386)),
    "step": ((-6.32, 1.5, -1.36), (829, 410)),
    "sign": ((-0.558, 8.48, -1.511), (864.5, 377.5)),
    "glass": ((-37.18, 25.51, -24.218), (690, 290)),
}
front = {
    "wave": [275, 215],
    "valley": [537, 248],
    "left": [270, 389],
    "right": [595, 244],
    "edge": [827, 255],
    "foot": [834, 409],
    "sign": [664, 399],
}
gardenDims = (
    [garden[k] for k in ("u", "width", "gap")]
    + [garden["stations"][i] for i in (4, 3, 5)]
    + [garden[k] for k in ("lampU", "lampV", "top")]
)


def sample(photo):
    s = {}
    if photo in edges:
        s["deck"] = (span, edges[photo])
        g = []
        t = []
        for name, site, obs in study["visits"]:
            if name == photo:
                pts = geometry(gardenDims, site, True)
                for k, xy in obs.items():
                    g.append(deck(*pts[k]))
                    t.append(xy)
        s["beds"] = (np.stack(g), np.array(t))
    if photo != "1700":
        points = front if photo == "1702" else {k: v[1] for k, v in marks.items()}
        s["library"] = (
            np.stack([library(*marks[k][0]) for k in points]),
            np.array(list(points.values())),
        )
    return s


cams = dict(
    study["cameras"], **{"1702": [[-81.73, 2.15, 153.01], [-125.63, 14.81, 81.34], 38.55, 1024, 682]}
)


def pose(photo):
    e, a, f = cams[photo][:3]
    v = np.array(a) - e
    return np.r_[e, f, atan2(v[2], v[0]), atan2(v[1], norm(v[::2])), 0.0]


def basis(p):
    yaw, pitch, roll = p[4:7]
    r = np.array([-sin(yaw), 0, cos(yaw)])
    front = np.array([cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch)])
    down = np.cross(front, r)
    return np.array([r * cos(roll) - down * sin(roll), r * sin(roll) + down * cos(roll), front])


def proj(p, d, photo):
    w, h = cams[photo][3:]
    q = (d - p[:3]) @ basis(p).T
    return [w / 2, h / 2] + 0.5 * h / tan(radians(0.5 * p[3])) * q[:, :2] / q[:, 2, None]


def residual(p, photo):
    return {k: proj(p, u, photo) - v for k, (u, v) in sample(photo).items()}


def report(photo, p):
    axis = basis(p)[2]
    print(photo, "eye", p[:3].round(3), "FOV", round(p[3], 3), "roll", round(degrees(p[6]), 3))
    if axis[1] < 0:
        print("aim on floor", (p[:3] - p[1] * axis / axis[1]).round(3))
    for key, d in residual(p, photo).items():
        err = norm(d, axis=1)
        print(
            key,
            len(err),
            "mean and max distance, per-axis MAE",
            np.round([err.mean(), err.max(), np.abs(d).mean()], 2),
        )
        if photo == "35705" and key == "library":
            print("entry five mean", round(err[10:15].mean(), 2), "and sign offset", d[14].round(2))


def fit(photo, level=False, omit_entry=False):
    # Weight each bridge coordinate at 1. The visually estimated depths
    # of the garden and library are less reliable. In 1700 only four
    # points exist outside the bridge, all very near the bottom corner.
    initial = pose(photo)

    def unpack(a):
        return np.r_[a, 0.0] if level else a

    def cost(a):
        r = residual(unpack(a), photo)
        if photo == "1700":
            return np.concatenate([r["deck"].ravel(), r["beds"].ravel()])
        block = r["library"]
        if omit_entry:
            block = np.delete(block, np.s_[10:15], axis=0)
        return np.concatenate([r["deck"].ravel(), 0.55 * r["beds"].ravel(), 0.55 * block.ravel()])

    sol = least_squares(
        cost, initial[:-1] if level else initial, loss="soft_l1", f_scale=3, x_scale="jac"
    )
    assert sol.success
    return unpack(sol.x)


if __name__ == "__main__":
    for key in cams:
        report(key, pose(key))
    print("Refit independently from bridge, forecourt and library")
    narrow = fit("1700")
    report("1700", narrow)
    for label, p in (
        ("level", fit("35705", level=True)),
        ("omit entrance", fit("35705", omit_entry=True)),
        ("all 48", fit("35705")),
    ):
        print(label)
        report("35705", p)
    print("distance between independent fits", round(norm(p[:3] - narrow[:3]), 3))
