"""Approximate the support grid from two views of the north deck.

The x coordinate is the lit face at the water. For the vertical span,
evaluate the projected lower edge of the slab at the SAME column. This
cancels small errors in absolute image height across the bridge. Use the
bright-to-dark transition as a proxy for water level. Actual wet margins
and the waterline do not necessarily coincide.

Only the inputs in data/ are needed. Never use the images as textures.
"""

import json
from pathlib import Path

import numpy as np
from fit_plaza import deck, fit, pose, proj
from scipy.optimize import least_squares

marks = json.loads((Path(__file__).resolve().parents[2] / "data/bridge-piers.json").read_text())
samples = {key: np.asarray(rows) for key, rows in marks["oblique"].items()}


def apparent(params, photo, camera, water=-2.1):
    first, pitch, inset = params
    i, x, b, f = samples[photo].T
    # -3.2 m is the inside edge of the northern deck, -0.22 its underside.
    foot = proj(
        camera, np.array([deck(-first - (j - 1) * pitch, water, -3.2 - inset) for j in i]), photo
    )
    a, c = proj(camera, np.stack([deck(u, -0.22, -3.2) for u in [-110, 0]]), photo)
    beam = (foot[:, 0] - a[0]) * (c[1] - a[1]) / (c[0] - a[0]) + a[1]
    return np.stack([foot[:, 0] - x, foot[:, 1] - beam - (f - b)], axis=1)


def compare(cameras, water=-2.1):
    def errors(q):
        return np.concatenate([apparent(q, ph, p, water) for ph, p in cameras.items()])

    result = least_squares(lambda q: errors(q).ravel(), [13.0, 13.0, 0.6], loss="soft_l1", f_scale=2)
    assert result.success
    for label, q in [
        ("best", result.x),
        ("old tangent", [8.0, 13.0, 1.624]),
        ("chosen", [12.75, 13.4, 0.69]),
    ]:
        rms = np.sqrt(np.mean(errors(q) ** 2, axis=0))
        print(
            label,
            "first, pitch, inset (m)",
            np.round(q, 3),
            "RMS x and visible height (px)",
            np.round(rms, 3),
        )


if __name__ == "__main__":
    cams = {key: fit(key) for key in samples}
    for key, p in cams.items():
        print(key)
        compare({key: p})
    print("Both, fitted square cameras")
    compare(cams)
    print("Current bridgePhoto and sun")
    compare({"1700": pose("1700"), "35705": cams["35705"]})
    print("Original bridge cameras")
    compare({key: pose(key) for key in samples})
    for level in [-2.3, -1.9]:
        print("Water level", level)
        compare(cams, level)
    side = marks["side"]
    scale = 13.4 / np.mean(np.diff(side["centres"]))
    print(
        side["photo"],
        "width and approximate visible heights (m)",
        np.round(scale * np.r_[np.diff(side["face"]), np.diff(side["levels"])], 3),
    )
