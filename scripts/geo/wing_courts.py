"""Reconcile the recessed court corner with the glazed bay at each wing.

Keep the remaining ring and all street-side coordinates. The archived OSM
feature is the input to both the footprint edit and the camera check.
"""
import json
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon, shape
from shapely.affinity import affine_transform

folder = Path(__file__).resolve().parents[2] / "data"
wings = json.loads((folder / "wing-courts.json").read_text())["wings"]


def original():
    base = json.loads((folder / "geo/campus.geojson").read_text())
    ref = base["local"]
    matrix = [ref["xk"], 0, 0, -ref["zk"], -ref["lon0"]*ref["xk"], ref["lat0"]*ref["zk"]]
    return {o["id"]: affine_transform(shape(o["geometry"]), matrix) for o in base["features"]
            if o["id"] in wings or o["id"] == "w604436540"}


def boundary(g, spec):
    ring = np.array(g.exterior.coords[:-1])
    assert len(ring) == spec["vertices"] and not g.interiors
    x, z = ring[0] - ring[-1]
    axes = np.array([[x, z], [-z, x]]) / np.hypot(x, z)
    local = (ring - ring[-1]) @ axes.T

    def intersect(i, dim, v):
        a, b = local[i:i+2]
        t = (v - a[dim]) / (b[dim] - a[dim])
        assert 0 < t < 1
        return a + (b - a)*t

    # Retain the gallery door and join the arc along an existing segment.
    # The B bay tapers almost to a point. Leave a short corner pane there.
    k, corner = spec["endEdge"], spec["corner"]
    vertices = [intersect(1, 0, spec["startX"]), corner, intersect(k, 1, corner[1])]
    add = np.array(vertices) @ axes + ring[-1]
    result = Polygon(np.vstack([ring[:2], add, ring[k+1:]]))
    assert result.is_valid and result.exterior.is_ccw == g.exterior.is_ccw
    assert g.difference(result).area < 1e-6 and 150 < result.area-g.area < 260
    return result


def audit():
    from shapely.geometry import LineString, MultiPoint
    public = folder.parent / "public/data"
    campus = json.loads((public / "layout.json").read_text())
    street = json.loads((folder / "street-furniture.json").read_text())
    points = [(x/100, z/100) for group in street.values() for x, z, *_ in group]
    obstacles = {
        "ways": [LineString(r["path"]).buffer(r["width"]/2) for r in campus["ways"]],
        "buildings": [Polygon(b["plan"][0], b["plan"][1:]) for b in campus["buildings"]
                      if b["id"] not in wings],
        "water": [Polygon(a["plan"][0], a["plan"][1:]) for a in campus["areas"]
                  if a["layer"] in ("water", "pool")],
        "trees": [MultiPoint([p[:2] for p in json.loads((public / "canopy.json").read_text())])],
        "furniture": [MultiPoint(points)],
    }
    source = original()
    for key, spec in wings.items():
        old = source[key]
        new = boundary(old, spec)
        fill = new.difference(old)
        clearance = {label: round(min(item.distance(fill) for item in parts), 2)
                     for label, parts in obstacles.items()}
        print(spec["name"], "added m2", round(fill.area, 2), "vertices",
              len(new.exterior.coords)-1, "minimum m", clearance)
        assert min(clearance.values()) > 1


if __name__ == "__main__":
    audit()
