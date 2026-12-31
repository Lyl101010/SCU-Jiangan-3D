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


def sample_colours(rgb, regions):
    errors = []
    for x, y, u, v, *reference in regions:
        patch = rgb[y:v, x:u].reshape(-1, 3)
        tone = patch @ [.2126, .7152, .0722]
        values = np.r_[np.percentile(tone, [15, 50, 85]), patch.mean(axis=0)]
        errors.append(abs(np.rint(values) - reference))
    return np.array(errors)


def contour(path, check=False):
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


    # Descriptive values in screenshot space, not physical illuminance.
    # Keep the three less accurate samples (low leaves and trunks) in
    # the same fixed nine-region set so later work cannot drop them.
    rgb = np.stack((r, g, b), axis=-1)
    low = sample_colours(rgb, plate["underRegions"])
    print("Understorey and lawn errors per region, overall mean",
          np.round(low.mean(axis=1), 2).tolist(), round(low.mean(), 2))
    error = sample_colours(rgb, plate["leafRegions"])
    print("Leaf tone and RGB mean errors", np.round(error.mean(axis=0), 2).tolist())
    print("Leaf sample mean absolute error", round(error.mean(), 2))
    if check:
        if abs(delta).mean() > 8 or abs(delta).max() > 17:
            raise ValueError("check the silhouette against the SCU entrance")
        if error.mean() > 12:
            raise ValueError("check canopy contrast, lower branches and colour")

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


def pavement(path):
    """Measure descriptive colour values and the white paint's visible runs."""
    with Image.open(path) as image:
        if image.size != tuple(size):
            raise ValueError(f"expected {tuple(size)}, got {image.size}")
        rgb = np.asarray(image.convert("RGB"), dtype=float)
    Y = rgb @ [.2126, .7152, .0722]
    errors, std = [], []
    for x, y, u, v, *ref in plate["floorRegions"]:
        region = Y[y:v, x:u]
        mean = rgb[y:v, x:u].mean(axis=(0, 1))
        actual = np.r_[np.percentile(region, [5, 50, 95]), mean, region.std()]
        errors.append(abs(actual - ref))
        std.append(round(float(region.std()), 2))
    deltas = np.array(errors)
    print("Ground RGB and P5/50/95 mean absolute errors, std per region",
          np.round([deltas[:, 3:6].mean(), deltas[:, :3].mean()], 2).tolist(), std)

    # Calibrated front camera. Sample bilinearly on the surface at 1 cm
    # across the line and 2.5 cm along it. Compare the peak against the
    # darker flank, to retain worn paint near the pavement shadows.
    U = np.arange(15.91, 16.59, .01)
    V = np.arange(26., 41.6, .025)
    u, v = np.meshgrid(U, V)
    xyz = np.stack((u, np.full_like(u, floor), v), axis=-1)
    x, y = screen(xyz.reshape(-1, 3)).T
    i, j = np.floor([x, y]).astype(int)
    assert min(i) >= 0 and min(j) >= 0 and max(i)+1 < size[0] and max(j)+1 < size[1]
    dx, dy = x-i, y-j
    values = ((1-dy)*((1-dx)*Y[j, i] + dx*Y[j, i+1]) +
              dy*((1-dx)*Y[j+1, i] + dx*Y[j+1, i+1])).reshape(u.shape)
    flank = np.minimum(np.median(values[:, :11], 1), np.median(values[:, -11:], 1))
    peak = values[:, (U > 16.13) & (U < 16.48)].max(1)
    bright = (peak > 195) & (peak-flank > 23)
    edges = np.diff(np.r_[0, bright, 0])
    intervals = [(V[a], V[b-1]) for a, b in zip(np.where(edges > 0)[0],
                                                  np.where(edges < 0)[0]) if b-a > 6]
    print("Visible white paint runs V, m", np.round(intervals, 2).tolist())
    expected = np.zeros_like(bright)
    for lo, hi in plate["visibleStripe"]:
        expected |= (V >= lo-.01) & (V <= hi+.01)
    print("Paint recall and precision", np.round([(bright & expected).mean()/expected.mean(),
          (bright & expected).sum()/max(1, bright.sum())], 3).tolist())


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
    parser.add_argument("--check", action="store_true", help="check the fixed overcast frame")
    args = parser.parse_args()
    if args.check and not args.render:
        parser.error("--check requires a 970 x 508 shuimingFront capture")
    report()
    if args.render:
        contour(args.render, args.check)
        pavement(args.render)
