"""Lay out the curved lawn and paving at the short end of Qiming A.

Work in the same frame as the stone inlays and bridgehead planters. All
operations end on the same centimetre grid as prepare.emit.
"""

import numpy as np

from shapely import get_parts, polygonize, set_precision, union_all
from shapely.geometry import Polygon


def qiming_square(spec, point, rect, footprint, buildings, ribbons, emit):
    # The front edge opens more gradually on the side of the yellow
    # end wall. Two cubic segments share a horizontal tangent at the tip.
    knots = np.asarray(spec["arc"])
    t = np.linspace(0, 1, 17)
    weights = np.array([(1-t)**3, 3*t*(1-t)**2, 3*t**2*(1-t), t**3]).T
    front = np.vstack([(weights @ knots[:4])[:-1], weights @ knots[3:]]).tolist()
    lawn = set_precision(Polygon([point(u, v) for u, v in front + spec["back"]]), 0.01)
    assert lawn.is_valid and lawn.disjoint(buildings)
    assert footprint.covers(lawn) and lawn.disjoint(ribbons)
    # Parallel strips with dark margins separated by the plaza paving.
    p = spec["paving"]
    banks = spec["hedge"]["centres"]
    bright = []
    dark = []
    for end, v in zip(p["ends"], banks, strict=True):
        r = p["width"] / 2
        bright.append(rect(end, p["start"], v - r, v + r))
        for sign in (-1, 1):
            u = v + sign * (r + p["dark"] / 2)
            d = p["dark"] / 2
            dark.append(rect(end, p["start"], u - d, u + d))
    zones = [lawn]
    for pieces in (bright, dark):
        shape = set_precision(union_all(pieces), 0.01).difference(lawn)
        assert footprint.covers(shape) and shape.disjoint(ribbons)
        zones.append(shape)
    # Snap the entire arrangement, including the intersections of strip
    # ends with the lawn, once. Rounding the polygons independently leaves
    # needle-shaped gaps on both sides of the tangent.
    edges = union_all([g.boundary for g in zones], grid_size=0.01)
    cells = get_parts(polygonize(get_parts(edges)))
    store = [[] for _ in zones]
    for cell in cells:
        here = cell.representative_point()
        for i, zone in enumerate(zones):
            if zone.covers(here):
                store[i].append(cell)
                break
    patch = [union_all(parts, grid_size=0.01) for parts in store]
    grass = patch[0].buffer(-0.22, join_style="mitre")
    rim = patch[0].difference(grass)
    assert grass.geom_type == "Polygon" and rim.geom_type == "Polygon" and len(rim.interiors) == 1
    for i, name in enumerate(["qiming-light", "qiming-dark"]):
        emit(name, "plaza", patch[i + 1])
    emit("qiming-lawn", "grass", grass)
    emit("qiming-rim", "paving", rim)
    return union_all(patch, grid_size=0.01)
