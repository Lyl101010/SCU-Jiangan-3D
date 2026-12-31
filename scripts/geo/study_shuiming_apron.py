"""Ground-level evidence at the main entrance of Shuiming.

All dimensions are estimates from the calibrated teaching panorama.
Run with an optional 970 x 508 shuimingFront capture for crown checks.
The SCU image is not part of the repository.
"""
import json
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]


def data(name):
    return json.loads((ROOT / "data" / f"shuiming-{name}.json").read_text(encoding="utf-8"))


plate = data("apron-study")
view = data("front")
garden = data("garden")
axis = np.array(garden["edge"], dtype=float)
axis /= np.linalg.norm(axis)
axes = np.array([axis, [-axis[1], axis[0]]])
origin = np.array(garden["origin"])
size = np.array(plate["size"])
floor = .056


def local(points):
    return (np.asarray(points) - origin) @ axes.T


def loc(v):
    u, w = local(np.array(v)[[0, 2]])
    return np.array([u, v[1], w])


eye = loc(view["eye"])
aim = loc(view["aim"])
forward = (aim - eye) / np.linalg.norm(aim - eye)
right = np.cross(forward, [0, 1, 0])
right /= np.linalg.norm(right)
down = np.cross(forward, right)
focal = size[1] * .5 / np.tan(np.deg2rad(view["fov"] * .5))


def back(points, y):
    u, v = ((np.array(points) - size * .5) / focal).T
    rays = forward + u[:, None]*right + v[:, None]*down
    if np.any(rays[:, 1] >= 0):
        raise ValueError("ray above horizon")
    hit = eye + (y - eye[1]) * rays / rays[:, 1:2]
    return hit[:, [0, 2]]


def screen(points):
    q = np.asarray(points) - eye
    return size*.5 + focal * np.stack((q @ right, q @ down), axis=1) / (q @ forward)[:, None]


def contour(path):
    with Image.open(path) as image:
        if image.size != tuple(size):
            raise ValueError(f"expected {tuple(size)}, got {image.size}")
        r, g, b = np.asarray(image.convert("RGB"), dtype=float).transpose(2, 0, 1)
    leaf = (g > 21) & (g > 1.03*r + 2) & (g > 1.12*b + 6)
    marks = np.asarray(plate["leftOutline"])
    result = []
    # Avoid the outer controls, the red seal and the pavement.
    for x, _ in marks:
        rows = np.flatnonzero(leaf[35:380, x-2:x+3].sum(axis=1) >= 3)
        result.append(35 + int(rows[0]) if rows.size else 380)
    delta = np.array(result) - marks[:, 1]
    print("Canopy top (from upper edge), px", result)
    print("Mean signed, mean absolute, max absolute, px",
          np.round([delta.mean(), abs(delta).mean(), abs(delta).max()], 2).tolist())


def check_rail(p, q):
    """Compare only the shared portion. The path opening moves the end."""
    rail = garden["rail"]
    a, b = np.array([rail["start"], rail["end"]])
    t = np.clip((a-p) @ (q-p) / ((q-p) @ (q-p)), 0, 1)
    # Reserve half of the mapped 3.2 m width, even at a base corner.
    edge = np.linalg.norm(a-p-(q-p)*t) - np.hypot(.19, .17)
    assert edge > 1.6
    print("Left foot to path axis, conservative minimum, m", round(edge, 3))
    for name in ("upper", "lower"):
        h = rail[name]
        left, right = screen([[a[0], h, a[1]], [b[0], h, b[1]]])
        x, y = np.array(plate[name]).T
        visible = (x >= left[0]) & (x <= right[0])
        assert visible.sum() >= 3
        error = np.abs(y[visible] - np.interp(x[visible], [left[0], right[0]], [left[1], right[1]]))
        assert max(error) < 1
        print(name, "endpoint shift in X, Y errors on overlap, px",
              round(left[0]-x[0], 2), error.round(2).tolist())


def report():
    assert view["viewport"] == plate["size"]
    wells = np.array(garden["wells"])
    foot = np.column_stack((wells[:, 0], np.full(len(wells), .22), wells[:, 1]))
    errors = np.linalg.norm(screen(foot) - plate["raisedBeds"], axis=1)
    assert max(errors) < 4
    print("Bed projections, px", np.round(errors, 2).tolist())
    stripe = back(plate["parkingStripe"], floor + .005)
    assert np.ptp(stripe[:, 0]) < .18
    assert abs(stripe[:, 0].mean() - 16.3) < .12
    print("Stripe U mean, min and max, m", np.round([stripe[:, 0].mean(),
          stripe[:, 0].min(), stripe[:, 0].max()], 3).tolist())
    print("Stripe V range, m", np.round(np.percentile(stripe[:, 1], [0, 100]), 2).tolist())
    print("Dark pavement patches, m", back(plate["darkSpots"], floor).round(2).tolist())
    # Fitting an image line cannot recover the rail height; try several
    # values to bound the position and test the stability of its heading.
    layout = json.loads((ROOT / "public/data/layout.json").read_text(encoding="utf-8"))
    path = next(way["path"] for way in layout["ways"] if way["id"] == "w604442359")
    p, q = local(path[-2:])
    print("Path segment, m", np.array([p, q]).round(2).tolist())
    for h in [.58, .66, .76, .85]:
        top = back(plate["upper"], h)
        slope, z = np.polyfit(*top.T, 1)
        left = top[0]
        ratio = np.clip((left - p) @ (q - p) / ((q-p) @ (q-p)), 0, 1)
        gap = np.linalg.norm(left - (p + (q-p) * ratio))
        assert gap < 1.22 and .23 < slope < .27
        # Project the top rail directly down the same vertical posts
        # onto the lower image line. Endpoints need not coincide in X.
        a, b = np.polyfit(*np.array(plate["lower"]).T, 1)
        f = (b - size[1]/2 + a*size[0]/2) / focal
        n = down - a * right - f * forward
        low = eye[1] - (top - eye[[0, 2]]) @ n[[0, 2]] / n[1]
        assert .19 < np.min(low) < h and np.ptp(low) < .035
        print("Assumed height, left U/V, slope, intercept, path gap, lower height",
              np.round([h, *left, slope, z, gap, np.median(low)], 3).tolist())

    check_rail(p, q)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("render", type=Path, nargs="?")
    args = parser.parse_args()
    report()
    if args.render:
        contour(args.render)
