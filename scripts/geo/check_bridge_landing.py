"""Check both ends of the rail at the library-side abutment.

Only ground samples and approximate camera poses, no image dependencies.
The narrow strips below run parallel to the masonry rail, landward of
the posts. They check continuity between sparse observations.
"""
from pathlib import Path
import argparse
import json
import numpy as np
from shapely import union_all
from shapely.geometry import Polygon, Point
from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = np.array([-121.7, 184.3])
BASIS = np.array([[4., -1.], [1., 4.]]) / np.sqrt(17)
CASES = (
    # SCU 35705. Pixels between the last rail posts and the southern beds.
    ("south", "sun", 1000, 667,
     [(12, 638), (12, 659), (36, 654), (75, 662), (92, 638),
      (127, 655), (158, 650), (169, 632), (171, 614)],
     (18.05, 27.1)),
    # SCU 1700. The pavement under and beside the north railing.
    ("north", "bridgePhoto", 1024, 682,
     [(849, 587), (865, 580), (885, 576), (902, 572), (914, 568),
      (919, 569), (940, 565), (982, 557), (1006, 553)],
     (-34.9, -18.05)),
)


def frame(near, far, left, right):
    return Polygon(ORIGIN + np.array([
        [near, left], [near, right], [far, right], [far, left]
    ]) @ BASIS)


def measure(path, check):
    data = json.loads(path.read_text())
    site = frame(-1, 15.2, -35, 33)
    groups = {kind: [] for kind in ("plaza", "path", "water", "curb")}
    for surface in data["areas"]:
        kind = surface["layer"]
        if kind in groups:
            rings = surface["plan"]
            poly = Polygon(rings[0], rings[1:])
            if poly.intersects(site):
                groups[kind].append(poly.intersection(site))
    layers = {kind: union_all(parts) for kind, parts in groups.items()}
    apron = layers["plaza"]
    hard = apron.union(layers["path"]).union(layers["curb"])
    for name, lens, w, h, marks, station in CASES:
        xy = PlazaLens(lens, w, h).point(marks, .056)[:, [0, 2]]
        uv = (xy - ORIGIN) @ BASIS.T
        strip = frame(.43, 6.55, *station)
        gaps = strip.difference(hard).area
        hits = sum(hard.covers(Point(p)) for p in xy)
        base = sum(apron.covers(Point(p)) for p in xy)
        print(name, "u/v min", uv.min(axis=0).round(2), "max", uv.max(axis=0).round(2),
              f"plaza {base}/{len(marks)} paved {hits}/{len(marks)}",
              f"gaps {gaps:.3f} / {strip.area:.3f} m2")
        if check:
            assert hits == base == len(marks)
            assert gaps < .001 and strip.disjoint(layers["water"])
    if check:
        # Retain the original strips for direct comparison, then test
        # the extra metre inferred from the southern post spacing.
        assert hard.covers(frame(.43, 6.55, 27.1, 28.17))
    # A navigation line is retained in the map but not painted as
    # a contrasting raised stripe through the photographed plaza.
    crossing = frame(.5, 6.5, -34.8, 32.85)
    overlay = crossing.intersection(layers["path"]).area
    wet = apron.intersection(layers["water"]).area
    print(f"path overlay {overlay:.3f} m2, water overlap {wet:.5f} m2")
    if check:
        assert overlay < .001 and wet < .001


def frames(paths, check):
    # Optional qualitative check on the actual unlabelled summer captures.
    # Saturated turf is greener than both the warm plaza and the gray rail.
    from PIL import Image
    for path, (name, _, w, h, marks, _) in zip(paths, CASES, strict=True):
        with Image.open(path) as image:
            assert image.size == (w, h), (path, image.size)
            rgb = image.convert("RGB")
            swatches = np.array([rgb.getpixel(p) for p in marks])
        r, g, b = swatches.T
        green = (g > r + 8) & (g > b + 18)
        print(name, "green samples", int(green.sum()), "/", len(marks))
        if check:
            assert not green.any(), swatches[green]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--layout", type=Path, default=ROOT / "public/data/layout.json")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--frames", type=Path, nargs=2, metavar=("SUN", "DAY"))
    args = parser.parse_args()
    measure(args.layout, args.check)
    if args.frames:
        frames(args.frames, args.check)
