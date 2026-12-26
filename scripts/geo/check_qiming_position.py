"""Compare A and D/C/B without moving the source or loading photographs.

Campus coordinates are positive east and south. Positive trial values mean
A moves north. This is a relative alignment check, not a survey.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.affinity import translate

import fit_wing_entry as doorway
from fit_qiming import axis, side
from fit_wing_roofs import campus, ground_test, pixels, probes, reference, rings, root, size

study = json.loads((root / "data/qiming-position-study.json").read_text())


def pairs(k):
    points = study["matches"][k]
    return rings[k][list(map(int, points))], np.array(list(points.values()))


def map_check(keys):
    # One isotropic scale, rotation and translation. The block of
    # interest never contributes to the control points used to test it.
    x, y = [np.vstack(t) for t in zip(*(pairs(k) for k in keys))]
    a, b = [(z-z.mean(0)) @ [1, 1j] for z in (x, y)]
    f = (np.conj(a) @ b) / (np.conj(a) @ a)
    inv = np.linalg.inv([[f.real, f.imag], [-f.imag, f.real]])
    print(keys, "anchors", len(a), "px/m and yaw", round(abs(f), 3), round(np.degrees(np.angle(f)), 3))
    for k in "ADCB":
        if k in keys:
            continue
        original, observed = pairs(k)
        gap = (observed-y.mean(0)) @ inv+x.mean(0)-original
        print(k, "held out", len(gap), "mean / SD in m east,south",
              gap.mean(0).round(2), gap.std(0).round(2))


def trials():
    # The two fits for one panorama use separate wall measurements.
    a, b = doorway.poses(doorway.fit()[0])
    cam, _ = reference()
    road = LineString(next(r["path"] for r in campus["ways"] if r["id"] == "w604460252"))
    for dz in study["trialNorthMetres"]:
        offset = np.array([axis[1], 0, side[1]])*dz
        error = []
        for k in "DC":
            xyz, uv = probes(k)
            error.append(np.linalg.norm(pixels(cam, xyz+offset, size)-uv, axis=1).mean())
        # The opposite solution gives the same relative displacement
        # at the entrance but pushes the buildings into the street.
        conflict = [road.intersection(translate(Polygon(rings[k]), yoff=dz)).length for k in "DCB"]
        print("north", dz, "eye gap m", round(np.linalg.norm((a-b)[::2]-[0, dz]), 2),
              "street and aerial D/C mean px", np.round([ground_test(dz).mean(), *error], 2),
              "if DCB moved south: road inside m", np.round(conflict, 2))


def overlap(folder):
    # Compare coarse footprints. Neither the observed height field nor
    # the third-party vertices are imported into the campus model.
    import shapely as sh
    from height_check import footprints

    q, _ = footprints(folder)
    search = np.array([(x, z) for x in range(-10, 11) for z in range(-16, 11)])
    for k, ring in rings.items():
        p = Polygon(ring)
        parts = [r for r in q[sh.intersects(q, p)] if r.intersection(p).area > 200]
        if not parts:
            raise ValueError(f"No qualifying footprints for {k}")
        actual = sh.union_all(parts)
        candidates = sh.polygons(ring[None, :, :]+search[:, None, :])
        areas = sh.area(sh.intersection(candidates, actual))
        best = int(areas.argmax())
        print(k, len(parts), "max at m", search[best], "original, comparison, overlap before and best m2",
              np.round([p.area, actual.area, p.intersection(actual).area, areas[best]], 1))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--glo", type=Path, help="Optional 3D-GloBFP directory, see docs/HEIGHTS.md")
    args = parser.parse_args()
    map_check("DCB")
    map_check("A")
    trials()
    if args.glo:
        overlap(args.glo)
