"""Apply the Qiming photo/map adjustment only to the processed layout.

Raw OSM rings remain available to the camera and comparison tools. The
two points below the overhang are visual estimates. Keep both ends of
the adjoining stone walk and the islands in their previous positions.
"""
import json
from pathlib import Path

import numpy as np
from shapely.affinity import translate
from shapely.geometry import Point, Polygon

registration = json.loads((Path(__file__).resolve().parents[2]/"data/qiming-position.json").read_text())


def register(geoms):
    key = registration["id"]
    geoms[key] = translate(geoms[key], yoff=-registration["north"])


def quay(geoms):
    shore = geoms["r9454822"]
    ring = np.array(geoms[registration["id"]].exterior.coords[:-1])
    origin, end = ring[:2].round(2)
    u = (end-origin)/np.linalg.norm(end-origin)
    v = u[::-1]*[-1, 1]

    def at(x, z):
        return origin+x*u+z*v

    def join(corner, anchor):
        # Continue the new edge just beyond the actual turn on the
        # original shoreline, avoiding sub-centimetre slivers.
        line = shore.exterior
        pos = line.interpolate(line.project(Point(anchor)))
        return corner+1.16*(np.array(pos.coords[0])-corner)

    a, b = at(141, 4.45), at(165.2, 4.45)
    reach = Polygon([a, b, join(b, (-208.59, 286.64)), at(173, 27),
                     at(133, 28), join(a, (-173.55, 259.25))])
    lake = shore.union(reach)
    assert lake.is_valid and len(lake.interiors) == len(shore.interiors)
    body = Polygon(ring[[0, 1, 4, 5, 6, 7, 8]])
    assert body.disjoint(lake)
    for x in (142.284, 155.485):
        for z in (10.806, 14.343):
            assert lake.contains(Point(at(x, z)).buffer(6))
    return lake


def check():
    # Evaluate the two changes without rebuilding or importing prepare.
    from shapely import set_precision
    from shapely.affinity import affine_transform
    from shapely.geometry import shape, LineString

    raw = json.loads((Path(__file__).resolve().parents[2]/"data/geo/campus.geojson").read_text())
    ref = raw["local"]
    matrix = [ref["xk"], 0, 0, -ref["zk"], -ref["lon0"]*ref["xk"], ref["lat0"]*ref["zk"]]
    geoms = {o["id"]: affine_transform(shape(o["geometry"]), matrix) for o in raw["features"]
             if o["id"] in {registration["id"], "r9454822"}}
    register(geoms)
    g = geoms[registration["id"]]
    shore = geoms["r9454822"]
    reach = quay(geoms)
    ring = np.array(set_precision(reach, .01).exterior.coords)
    assert len(ring) == 296
    assert np.allclose(ring[[176, 179]], [[-208.59, 286.64], [-173.55, 259.25]])
    print("centroid", np.round(g.centroid.coords[0], 2), "added water m2", round(reach.area-shore.area, 2))
    print("under hall m2", round(g.intersection(reach).area, 2),
          "stone walk m", round(LineString(ring[175:182]).length, 2))
    print("new bends", ring[177:179].tolist())


if __name__ == "__main__":
    check()
