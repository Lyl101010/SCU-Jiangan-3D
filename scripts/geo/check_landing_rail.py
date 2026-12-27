"""Railing on the library bank, not the deck parapets.

Reuse public-photo lens estimates, measuring distances relative to the same
row of posts. Never adjust the cameras or copy pixels into the model.
"""
from pathlib import Path
import argparse
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.optimize import minimize_scalar
from scipy.signal import find_peaks
from plaza_lens import PlazaLens

# Manual lower ends of the posts, approximate screen coordinates. In 35705
# south we can see three intermediate posts. The first is occluded and the
# last lies at the edge of the frame. Do not fit either of those two.
DAY = [(796.8, 590.1), (842.1, 581.8), (886.9, 571.9), (934.6, 562.5),
       (977.7, 554.4), (1016.9, 546.4)]
SUN = [(478.1, 473.4), (497.3, 466.), (516., 459.2), (536.2, 453.2),
       (553., 447.), (569.6, 441.)]
SOUTH = [(196.6, 565.7), (141.2, 583.6), (78., 604.1)]
# SCU 35705, four strip profiles. The unobstructed centres are read along u.
SECTIONS = [15.4, 18.8, 21.9, 25.3]
MARKS = [[1.400, 2.800, 4.375], [1.300, 2.625, 4.225],
         [1.150, 2.400, 3.950], [1.025, 2.350, 3.825]]
GOLDEN = PlazaLens("sun", 1000, 667)
CLEAR = PlazaLens("bridgePhoto", 1024, 682)
BASIS = np.array([[4., -1.], [1., 4.]]) / np.sqrt(17)
# src/world/twilight.ts westSun, projected along the two bridge axes.
ALONG, ACROSS = BASIS @ np.array([1., .009]) / .221
U0 = -.14
FLOOR = .056


def point(u, v, height):
    u, v = np.broadcast_arrays(u, v)
    xy = np.stack([u, v], axis=-1) @ BASIS
    return np.stack((xy[..., 0]-121.7, np.full(u.shape, height), xy[..., 1]+184.3), axis=-1)


def spacing(label, camera, observed, end, limit):
    def errors(far):
        if end > 0:
            stations = np.linspace(13.953, far-.173, 5)[1:4]
        else:
            stations = np.linspace(-13.953, far+.173, 6)
        offsets = camera.project(point(U0, stations, .13)-camera.eye) - observed
        relative = offsets - offsets.mean(axis=0)
        return [np.linalg.norm(k, axis=1).mean() for k in (offsets, relative)]

    fit = minimize_scalar(lambda d: errors(d)[1], bounds=(end-3, end+3), method="bounded")
    absolute, relative = errors(end)
    print(label, f"estimated end {fit.x:.2f} m, model {end:.2f} m, mean raw / relative "
          f"{absolute:.2f} / {relative:.2f} px")
    assert relative < limit


def profiles(path, original, check):
    with Image.open(path) as source:
        assert source.size == (1000, 667)
        image = np.array(source.convert("RGB"), dtype=np.float32)
    gray = image @ [.21, .72, .07]
    contrasts, errors = [], []
    for pos, marks in zip(SECTIONS, MARKS, strict=True):
        u, v = np.meshgrid(np.arange(.75, 4.8001, .025), np.linspace(pos-.48, pos+.48, 33))
        xyz = point(u, v+(u-U0)*ACROSS/ALONG, FLOOR)
        pixel = GOLDEN.project(xyz-GOLDEN.eye)
        light = map_coordinates(gray, [pixel[..., 1]-.5, pixel[..., 0]-.5], order=1)
        row = np.median(light, axis=0)
        hits, properties = find_peaks(-row, prominence=8, distance=21)
        prominences = properties["prominences"]
        xs = u[0, hits]
        print(f"v={pos:.1f} m", xs.round(3), "contrast", prominences.round(1))
        if original:
            np.testing.assert_allclose(xs[prominences > 25], marks, atol=.026)
        if len(xs) >= 3:
            keep = np.argsort(prominences)[-3:]
            errors.extend(abs(np.sort(xs[keep])-marks))
            contrasts.extend(prominences[keep])
    if errors:
        print("strongest three, mean location difference, median contrast",
              round(float(np.mean(errors)), 3), round(float(np.median(contrasts)), 1))
    if check:
        assert len(errors) == 12 and np.mean(errors) < .28
        assert 45 < np.median(contrasts) < 105, "indistinct or overly dark rail shadows"


def footprint(before, after):
    """Isolate direct shadows from two unlabelled ground-only views."""
    def read(path):
        with Image.open(path) as im:
            assert im.size == (1000, 667)
            return np.asarray(im.convert("RGB"), dtype=np.int16)

    difference = read(after) - read(before)
    assert difference.max() <= 0, "rail shadow brightened existing pixels"
    y, x = np.where(difference.any(axis=-1))
    assert len(x) > 0, "no rail shadows"
    xyz = GOLDEN.point(np.column_stack((x+.5, y+.5)), FLOOR)
    u, v = BASIS @ (xyz[:, [0, 2]] + [121.7, -184.3]).T
    start = v - (u - U0)*ACROSS/ALONG
    # Allow one antialiasing fringe at the end of either row.
    north = (start >= -35.3) & (start <= -13.43)
    south = (start >= 13.43) & (start <= 28.52)
    assert np.all(north | south), "unexpected change away from the two banks"
    centres = U0 + ALONG*(np.array([.370, .662, 1.022]) - FLOOR)
    distances = abs(u[:, None] - centres)
    # 15 cm half-width plus one pixel at the farther end of the row.
    assert np.max(distances.min(axis=1)) < .44, "unexpected change between bars"
    by_bar = np.bincount(distances.argmin(axis=1), minlength=3)
    print("changed", len(x), "per bar", by_bar, "north and south", north.sum(), south.sum())
    assert np.min(by_bar) > 300 and north.any() and south.any()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", type=Path, help="original SCU 35705 outside repository")
    parser.add_argument("--frame", type=Path, help="bare sun@golden at 1000x667")
    parser.add_argument("--plain", type=Path, help="matching ground-only frame without --rail-shadow")
    parser.add_argument("--check", action="store_true", help="validate projected shadows")
    args = parser.parse_args()
    spacing("north 1700", CLEAR, DAY, -34.95, 5.2)
    spacing("north 35705", GOLDEN, SUN, -34.95, 1.5)
    spacing("south 35705", GOLDEN, SOUTH, 28.17, 1.2)
    print("median estimated height", np.median((np.array(MARKS)-U0)/ALONG+FLOOR, axis=0).round(3))
    if args.reference:
        profiles(args.reference, True, False)
    if args.frame:
        profiles(args.frame, False, args.check)
        if args.plain:
            footprint(args.plain, args.frame)
    elif args.check or args.plain:
        parser.error("--check and --plain require --frame")
