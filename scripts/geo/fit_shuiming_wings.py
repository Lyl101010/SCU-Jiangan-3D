"""Cross-check six roof projections from the public map and panorama.

The axonometric drawing supplies counts and approximate bays. Do not use
the drawing as a survey. For the air view we estimate lateral extents on
a plane fixed by each stair bay. The camera is from fit_plaza_aerial.py.
"""
import json

import numpy as np
from scipy.optimize import least_squares
import shapely as sh

from fit_shuiming_roof import (root, ring, wing, front, frame, registration,
                               building, height, image, recover)

study = json.loads((root/"data/shuiming-wing-study.json").read_text())
model = json.loads((root/"data/shuiming-wing-roofs.json").read_text())
rooms = model["rooms"]
basis = (np.array([wing(1, 0), wing(0, 1)])-wing(0, 0)).T


def plane(r):
    i = r["edge"]
    x = r["x"]
    if x < 0:
        x += np.linalg.norm(ring[i+1]-ring[i])
    edge = wing if i == 19 else frame(i, i+1)
    return lambda u, v: edge(x+u, r["z"]+v)


def rect(fn, a, b, c, d):
    return sh.Polygon([fn(a, c), fn(b, c), fn(b, d), fn(a, d)])


def support():
    span = np.linalg.norm(ring[23]-ring[0])
    back = [front(.89, -5.29), front(span-.89, -5.29)]
    solid = sh.Polygon(np.vstack((ring, back)), building["plan"][1:])
    for r in rooms:
        if r["edge"] in [4, 8]:
            # These two sit on the existing, projecting stair cores.
            solid = solid.union(rect(plane(r), 0, r["w"], r["d"]-1.59, r["d"]))
    assert solid.is_valid
    others = [rect(wing, x, x+5.8, z, z+d) for x, z, d in
              [(14.52, 33., 20.41), (76.21, 28.49, 12.05), (170.39, 43.08, 9.61)]]
    others += [rect(wing, x-.64, x+.64, z, z+6.76)
               for x, z in [(179.11, 73.83), (180.45, 2.19)]]
    caps = []
    for r in rooms:
        f = plane(r)
        part = rect(f, 0, r["w"], 0, r["d"])
        assert part.difference(solid).area < 1.e-6
        gap = min(part.distance(p) for p in others+caps)
        assert gap > .30
        caps.append(part)
        print("Support m², min gap to other rooms and returns (m)",
              round(part.area, 2), round(gap, 3))
    print("Six footprints", round(sum(p.area for p in caps), 2), "m²")


def compare_panel():
    corners = np.array(study["panel"]["outer"])
    # The third control is on the outermost cap. Set a broad tolerance.
    expected = (ring[[19, 14, 9, 2]]-wing(0, 0))@basis
    transform = np.linalg.lstsq(np.c_[expected, np.ones(4)], corners, rcond=None)[0]
    errors = []
    for r, cap in zip(rooms, study["panel"]["caps"], strict=True):
        observed = np.array([p for p in cap if p is not None])
        f = plane(r)
        model_x = ((f(r["w"]/2, r["d"]/2)-wing(0, 0))@basis)[0]
        # Drawing is above the plan. Use only the long axis, not the
        # foreshortened transverse direction or the inferred height.
        coord = (observed.mean(axis=0)+[0., 4.]-transform[2])@np.linalg.inv(transform[:2])
        errors.append(float(coord[0]-model_x))
    print("Panel long-axis offsets (m)", np.round(errors, 2))
    assert max(map(abs, errors)) < 3.5


def compare(view, row):
    refs = [front(x, 2.16) for x in [6.84, 38.10, 38.10, 6.84]]
    anchors = image(view, refs, [18.64, 18.64, 14.75, 14.75])
    project = registration(anchors, np.array(row["orange"]))
    marks = iter(row["marks"])
    print("Crop", row["crop"])
    widths = []
    for r, face in zip(rooms, row["faces"], strict=True):
        if face is None:
            continue
        f = plane(r)
        a, b, c, d = face
        def on_face(z, h):
            return project(image(view, [f(0, z)], height+h))[0]
        def at(u):
            return least_squares(lambda v: on_face(v[0], 1.44)[0]-u, [5.]).x[0]
        left, right = at(a), at(c)
        v = (left+right)/2
        base = on_face(v, 0)[1]
        scale = base-on_face(v, 1)[1]
        widths.append(float(right-left))
        print("Face span (m), estimated rise (m), base vertical offset (px)",
              np.round([right-left, (d-b)/scale, d-base], 2))
        if "mark" in r:
            u, y = next(marks)
            fraction = (u-a)/(c-a)
            assert a < u < c and b < y < d and abs(r["mark"]-fraction) < .01
            print("Dark interval centre", round(fraction, 3))
        assert abs((right-left)-r["d"]) < .85
    assert len(widths) == 4 and next(marks, None) is None


if __name__ == "__main__":
    assert len(rooms) == len(study["panel"]["caps"]) == 6
    support()
    compare_panel()
    view = recover()
    for row in study["panorama"]:
        compare(view, row)
