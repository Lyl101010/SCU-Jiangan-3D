"""The paved court from Qiming B to the existing stone edge of Mingyuan Lake."""
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry import Point, Polygon

spec = json.loads((Path(__file__).resolve().parents[2] / "data/wing-plaza.json").read_text())
axis = np.array(spec["along"]) / np.linalg.norm(spec["along"])
plane = np.array([axis, [-axis[1], axis[0]]])


def world(seq):
    return np.array(spec["origin"]) + np.array(seq) @ plane


def pave(areas, emit, campus, water, shells):
    # The quay already provides the last 2.08 m, plus the narrow bevel.
    # Slip 17 cm underneath the raised landward edge without entering the lake.
    extent = Polygon(world(spec["limit"]))
    extent = extent.difference(water.buffer(1.91, join_style="mitre"))
    # Trim the old borders to the full extent, not the paving reduced by
    # the walls. Otherwise centimetre-wide remnants survive at the walls.
    extent = sh.set_precision(extent, .01)
    cut = extent.difference(shells.buffer(.032, join_style="mitre"))
    assert cut.geom_type == "Polygon" and cut.is_valid and campus.covers(cut)
    # Allow the raised hall to cover the walk, but clip the new gold return.
    assert 2119 < cut.area < 2120 and cut.distance(water) > 1.89
    removed = 0
    seams = []
    design = areas.copy()
    areas.clear()
    for row in design:
        if row["layer"] == "campus":
            areas.append(row)
            continue
        g = Polygon(row["plan"][0], row["plan"][1:])
        if g.disjoint(cut):
            areas.append(row)
            continue
        assert row["layer"] in ("curb", "plaza"), row["id"]
        removed += g.intersection(cut).area
        remainder = sh.set_precision(g, .01).difference(extent)
        seams.append(remainder)
        emit(row["id"], row["layer"], remainder)
    # Include the rounded intersections on the long seams in both faces.
    cut = cut.difference(sh.union_all(seams))
    assert cut.geom_type == "Polygon" and cut.is_valid
    emit("wing-plaza", "plaza", cut)
    print("Qiming lakeside m², total, old paving, net",
          *(round(a, 2) for a in (cut.area, removed, cut.area - removed)))
    return cut


def grove(canopy, hedges, furniture, terrace, water, shells, paths, campus):
    # Keep the seeded pass unchanged. The photograph locates the grove
    # at the far end of the terrace, not the individual crowns.
    moves = {tuple(a): dest for a, dest in zip(spec["clearShore"], world(spec["grove"]), strict=True)}
    assert len(moves) == 10
    sites = []
    for tree in canopy:
        target = moves.pop(tuple(tree[:2]), None)
        if target is None:
            continue
        assert terrace.contains(Point(tree[:2]))
        tree[:2] = [round(float(t), 1) for t in target]
        sites.append(tree)
    assert not moves
    clear = []
    for tree in sites:
        p = Point(tree[:2])
        assert campus.contains(p)
        gap = min(p.distance(g) for g in (terrace, water, paths, shells))
        assert gap > 2.4, (tree, gap)
        dist = min(p.distance(Point(other[:2])) for other in canopy if tree is not other)
        assert dist > 3, tree
        clear.append((gap, dist))
    for seq in (canopy, hedges, furniture):
        assert terrace.disjoint(sh.MultiPoint([t[:2] for t in seq]))
    print("Qiming grove, transplanted, min path or building and trunk gap",
          len(sites), np.min(clear, axis=0).round(2))
