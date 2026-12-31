"""Compare the short row of dark openings above Shuiming's orange panel.

Only relative dimensions of the same facade are taken from the panorama.
Use two enlargements of the same scene as a sensitivity check. These are
not separate survey views. A one-pixel offset matters at this distance.
"""
import json
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.optimize import least_squares

from fit_plaza_aerial import image, recover

root = Path(__file__).resolve().parents[2]
study = json.loads((root / "data/shuiming-roof.json").read_text())
model = study["model"]
campus = json.loads((root / "public/data/layout.json").read_text())
building = next(b for b in campus["buildings"] if b["id"] == "r9454823")
height = building["height"]
ring = np.array(building["plan"][0])
# Match the named front vertex even when the source ring starts elsewhere.
start = np.argmin(np.linalg.norm(ring-[-6.43, 11.59], axis=1))
ring = np.roll(ring, -start, axis=0)
if np.linalg.norm(ring[1]-[-3.46, 10.3]) > .01:
    ring = ring[(-np.arange(len(ring))) % len(ring)]
assert len(ring) == 24 and np.linalg.norm(ring[23]-[-37.06, -29.38]) < .01


def frame(i, j):
    a, b = ring[i], ring[j]
    u, v = (b-a)/np.linalg.norm(b-a)
    return lambda x, z: a + [x*u-z*v, x*v+z*u]


front = frame(23, 0)
wing = frame(19, 18)


def registration(reference, measured):
    """Fit local rotation, uniform scale and shift to the orange panel only."""
    a, b = reference.mean(axis=0), measured.mean(axis=0)
    left = reference-a
    cross = left.T@(measured-b)
    c, s = np.trace(cross), cross[0, 1]-cross[1, 0]
    transform = np.array([[c, s], [-s, c]])/np.sum(left**2)
    return lambda pts: (pts-a)@transform+b


def check_support():
    span = np.linalg.norm(ring[23]-ring[0])
    back = [front(.89, -5.29), front(span-.89, -5.29)]
    solid = sh.Polygon(np.vstack((ring, back)), building["plan"][1:])
    assert solid.is_valid
    z = model["start"]
    d = model["width"]
    for inset in [0., .17]:
        a, b = 14.52-inset, 20.32+inset
        u, v = z-inset, z+d+inset
        room = sh.Polygon([wing(a, u), wing(a, v), wing(b, v), wing(b, u)])
        clearance = room.distance(solid.boundary)
        assert solid.contains(room) and clearance > .75
        print("Roof footprint", round(room.area, 2), "m², min gap", round(clearance, 2), "m")


def compare(camera, row):
    orange = np.array(row["orange"])
    p = [front(x, 2.16) for x in [6.84, 38.10, 38.10, 6.84]]
    corners = image(camera, p, [18.64, 18.64, 14.75, 14.75])
    project = registration(corners, orange)
    slots = np.array(row["slots"])
    n = len(slots)
    assert n == 8 and np.all(np.diff(slots[:, 0]) > 0)

    def positions(first, step):
        p = [wing(14.52, first+step*i) for i in range(n)]
        return project(image(camera, p, height+model["height"]))

    def edge(z):
        p = [wing(14.52, z+model["width"]*i) for i in [0, 1, 1, 0]]
        return project(image(camera, p, np.array([2.88, 2.88, 0, 0])+height))

    # Do not solve height or setback from a single panorama.
    room = np.array(row["room"])
    objective = lambda x: edge(x[0])[:, 0]-room[:, 0]
    shift = least_squares(objective, [34.17]).x[0]
    old, new = [np.abs(objective([x])).mean() for x in (34.17, model["start"])]
    fit = lambda x: (positions(*x)-slots)[:, 0]
    first, step = least_squares(fit, [34., 2.3]).x
    delta = positions(model["first"], model["step"])-slots
    dx, dy = np.abs(delta).T
    print("Crop", row["crop"], "anchor max", round(np.linalg.norm(project(corners)-orange, axis=1).max(), 2))
    print("Face start, first opening, interval (m)", np.round([shift, first, step], 3))
    print("Room mean horizontal (px)", round(old, 2), "->", round(new, 2))
    print("Slot mean/max horizontal and vertical (px)", np.round([dx.mean(), dx.max(), dy.mean(), dy.max()], 2))
    assert new < old and new < .65 and dx.max() < .85
    assert dy.max() < 3.


if __name__ == "__main__":
    check_support()
    camera = recover()
    for obs in study["observations"]:
        compare(camera, obs)
