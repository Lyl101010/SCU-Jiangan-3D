"""Separate elevations from horizontal alignment at the Qiming courts.

Reads hand observations and the published geometry only. Neither aerial
camera is an absolute position fix. The entrance is an independent view.
A proposed translation is used in memory for diagnosis, never written back.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon

from fit_qiming_roof import corners, hit, local, marks, model, pixels
from wing_courts import original

root = Path(__file__).resolve().parents[2]
campus = json.loads((root / "public/data/layout.json").read_text())
study = json.loads((root / "data/wing-roof-study.json").read_text())
size = study["image"]
wing = study["wings"]
# Camera observations refer to indices before adding the recessed bays.
source = original()
rings = {k: np.array(source[f"w60443654{i}"].exterior.coords[:-1]).round(2)
         for i, k in enumerate("ADCB")}
plans = {k: np.array([local(x, 0, z)[::2] for x, z in p]) for k, p in rings.items()}


def relative(k, xz):
    """Origin at the stepped end of the long east wall. Negative z is inside."""
    p = plans[k]
    x, z = p[0] - p[-1]
    return (xz - p[-1]) @ np.array([[x, -z], [z, x]]) / np.hypot(x, z)


def solve(point, uv, seed, sigma, scale):
    def residual(c):
        error = pixels(c, point, size) - uv
        return np.r_[error.ravel(), (c - seed) / sigma * scale]

    return least_squares(residual, seed, x_scale=sigma, loss="soft_l1", f_scale=scale).x


def reference():
    a = study["a"]
    parts = model()
    cap = json.loads((root / "data/qiming-roof.json").read_text())["cap"]
    point = np.vstack([marks["tail"], marks["backEnd"], [cap["x"], cap["center"], cap["z"]],
                       *[corners(p) for p in parts[:3]], *[corners(p)[[0, 3]] for p in parts[3:]]])
    observed = np.vstack([*a["points"].values(), *a["rooms"], a["racks"]]) + a["offset"]
    # Prior from the A-roof study. Same panorama, different direction and zoom.
    cam = solve(point, observed, np.array([102.824, 91.080, 67.758, 920., -1.66, -.68, 0.]),
                np.array([1.8, 1.8, 1.8, 380, .32, .25, .003]), 3)
    return cam, np.linalg.norm(pixels(cam, point, size) - observed, axis=1)


def full(pts):
    return np.array(pts) / wing["scale"] + wing["offset"]


def probes(k):
    rim = wing[k]["rim"]
    xz = plans[k][np.array(list(rim), int)]
    return np.insert(xz, 1, 21.5, axis=1), full(list(rim.values()))


def camera(seed):
    point, uv = [np.vstack(v) for v in zip(probes("D"), probes("C"))]
    return solve(point, uv, seed, np.array([25, 10, 25, 15, .07, .06, .006]), 2.8)


def wide_view(c):
    """Use D and C to predict the B eaves before fitting that wing."""
    wide = study["wide"]

    def measured(k):
        rim = wide[k]["rim"]
        world = np.insert(plans[k][np.array(list(rim), int)], 1, 21.5, axis=1)
        uv = np.array(list(rim.values())) / wide["scale"] + wide["offset"]
        return world, uv

    points, observations = [np.vstack(v) for v in zip(measured("D"), measured("C"))]

    def error(look):
        delta = pixels(np.r_[c[:3], look], points, size) - observations
        return np.r_[delta.ravel(), look[-1]*430]

    fit = least_squares(error, [570, -1.7, -.64, 0], loss="soft_l1", f_scale=3, x_scale="jac")
    cam = np.r_[c[:3], fit.x]
    print("wide D and C mean px", round(np.linalg.norm(fit.fun[:-1].reshape(-1, 2), axis=1).mean(), 2))
    b, obs = measured("B")
    local_b = solve(b, obs, cam, np.array([5, 6, 6, 8, .02, .02, .005]), 2.5)
    for kind, target in (("transfer", cam), ("local", local_b)):
        dist = np.linalg.norm(pixels(target, b, size) - obs, axis=1)
        print("B", len(dist), kind, "px mean/max", np.round([dist.mean(), dist.max()], 2))
    for part in ("glass", "arc", "landing"):
        uv = np.array(wide["B"][part]) / wide["scale"] + wide["offset"]
        coords = relative("B", hit(local_b, uv, size, 1, 21.5)[:, ::2])
        print("B", part, " ".join(f"{x:.1f}/{z:.1f}" for x, z in coords))
    return local_b


def hall_view(previous):
    """Separate the projection of the walkway roof from its height."""
    hall = study["hall"]
    b = plans["B"]
    rim = hall["rim"]
    p = np.insert(b[np.array(list(rim), int)], 1, 21.5, axis=1)
    uv = np.array(list(rim.values())) / hall["scale"] + hall["offset"]
    seed = np.r_[previous[:3], 925., -.92, -.618, 0.]
    c = solve(p, uv, seed, np.array([4, 6, 6, 25, .32, .2, .003]), 2)
    e = np.linalg.norm(pixels(c, p, size) - uv, axis=1)
    print("B hall view", len(e), "px mean/max", np.round([e.mean(), e.max()], 2))

    def at(name, h):
        points = np.array(hall[name]) / hall["scale"] + hall["offset"]
        return relative("B", hit(c, points, size, 1, h)[:, ::2])

    for part in ("glass", "arc"):
        print("B", part, " ".join(f"{x:.1f}/{z:.1f}" for x, z in at(part, 21.5)))
    front = relative("B", b[:2])
    ux, uz = front[0] - front[1]
    normal = np.array([uz, -ux])/np.hypot(ux, uz)
    d1, d2 = [(at("bridge", h) - front[0]) @ normal for h in (8., 12.)]
    # Linear interpolation is exact for these rays with fixed horizontal planes.
    print("B bridge signed distance m at 8 / 12", d1.round(2), d2.round(2),
          "wall heights", np.round(8 + 4*d1/(d1-d2), 2))
    for name in ("rail", "grove", "step", "stairs"):
        pts = hit(c, np.array(hall[name]), size, 1, 0)[:, ::2]
        print("B forecourt", name, " ".join(f"{x:.1f}/{z:.1f}" for x, z in pts))
    landing(c, hall, b[11:13])
    return c


def landing(c, marks, edge):
    """Back-project the end elevation onto the original wall plane."""
    from fit_qiming_roof import basis

    start, end = edge
    axis = (end - start) / np.linalg.norm(end - start)
    normal = axis[::-1] * [-1, 1]
    a, r, d = basis(c)
    for name in ("slot", "groundRibbon"):
        ray = a + (np.array(marks[name]) - np.array(size)*.5) @ np.stack([r, d]) / c[3]
        xyz = c[:3] + ray * (.16 + (start - c[:3:2]) @ normal) / (ray[:, ::2] @ normal)[:, None]
        print("B end wall", name, np.c_[(xyz[:, ::2] - start) @ axis, xyz[:, 1]].round(2).tolist())
    for h in (0., .75, 1.05):
        xy = hit(c, np.array(marks["stairEdges"]), size, 1, h)[:, ::2]
        print("B end steps", h, ((xy - start) @ np.stack([axis, normal], axis=1)).round(2).tolist())


def entrance_image(c, xyz):
    x, y, z, focal, yaw, pitch = c
    s, t = np.sin(yaw), np.cos(yaw)
    sp, cp = np.sin(pitch), np.cos(pitch)
    axes = np.array([[t, 0, s], [-sp*s, cp, sp*t], [s*cp, sp, -t*cp]])
    q = (xyz - c[:3]) @ axes.T
    return q[:, :2] / q[:, 2, None] * [focal, -focal] + np.array(size)*.5


def entrance_camera(dz):
    xyz, uv = [], []
    for k, j, h, u, v in study["entrance"]["points"]:
        x, z = rings[k][j]
        xyz.append([x, h, z + (dz if k == "D" else 0)])
        uv.append([u, v])

    def error(c):
        return np.r_[(entrance_image(c, xyz)-uv).ravel(), (c[1] - 1.7)*6]

    return least_squares(error, [-12.67, 2.65, 267.27, 329, -1.52, .09], x_scale="jac")


def ground_test(dz):
    fit = entrance_camera(dz)
    return np.linalg.norm(fit.fun[:-1].reshape(-1, 2), axis=1)


def roads():
    road = next(o for o in campus["ways"] if o["id"] == "w604460252")
    line = LineString(road["path"])
    for dz in (0, 8, 15):
        test = ground_test(dz)
        lengths = [line.intersection(translate(Polygon(rings[k]), yoff=dz)).length for k in "DCB"]
        print("south m", dz, "entrance px mean/max", np.round([test.mean(), test.max()], 2),
              "street centreline in D C B (m)", np.round(lengths, 2))


def surface_report(c, hall):
    """Estimate distances from detail views without fitting camera poses to them."""
    surfaces = study["surfaces"]

    def at(k, name, h=21.5):
        s = surfaces[k]
        points = np.array(s[name]) / surfaces["scale"] + s["offset"]
        return relative(k, hit(hall if k == "B" else c, points, size, 1, h)[:, ::2])

    for k in "DCB":
        for name in surfaces[k]:
            if name == "offset":
                continue
            p = at(k, name, 24.12 if name == "room" else 21.5)
            print(k, name, " ".join(f"{x:.1f}/{z:.1f}" for x, z in p))
        path = LineString(at(k, "inner"))
        widths = [path.distance(Point(p)) for p in at(k, "outer")]
        print(k, "band distances", np.round(widths, 2))
    # Assume that the three visible verticals continue up from the roof.
    # At a trial height 1 m above the deck, the displacement is also the
    # derivative with respect to height along that same camera ray.
    indices = [0, 3, 2]
    a = at("B", "room")[indices]
    v = at("B", "room", 22.5)[indices] - a
    delta = at("B", "roomBase") - a
    height = (delta * v).sum(1) / (v * v).sum(1)
    residual = np.linalg.norm(delta - v * height[:, None], axis=1)
    print("B room heights", height.round(2), "horizontal residuals", residual.round(2))


def terrace_report(c, hall):
    """Independently project the set-back top floor and the tall post at D."""
    detail = study["details"]
    deck = 21.08
    for k in "DCB":
        s = detail[k]
        for name in ("head", "return", "rear", "awning", "seam"):
            if name not in s:
                continue
            uv = np.array(s[name]) / s["scale"] + s["offset"]
            h = 20.05 if name == "awning" else 21.5
            xz = relative(k, hit(hall if k == "B" else c, uv, size, 1, h)[:, ::2])
            print(k, name, " ".join(f"{x:.1f}/{z:.1f}" for x, z in xz))
        for pair in s.get("posts", []):
            uv = np.array(pair) / s["postScale"] + s["postOffset"]
            base, high = relative(k, hit(c, uv, size, 1, deck)[:, ::2])
            v = relative(k, hit(c, uv[1:], size, 1, deck+1)[:, ::2])[0] - high
            rise = (base - high) @ v / (v @ v)
            print(k, "post", base.round(1), "rise", round(rise, 2),
                  "horizontal residual", round(np.linalg.norm(base-high-rise*v), 2))

    s = detail["D"]
    uv = np.array(s["posts"][0]) / s["postScale"] + s["postOffset"]
    entrance = entrance_camera(0).x

    def absolute(ring, p):
        u, v = ring[0] - ring[-1]
        return ring[-1] + p @ np.array([[u, v], [-v, u]]) / np.hypot(u, v)

    def residual(p):
        # The two cameras use the A frame and the campus frame respectively.
        x, z = absolute(plans["D"], p[:2])
        air = pixels(c, np.array([[x, deck, z], [x, p[2], z]]), size)
        x, z = absolute(rings["D"], p[:2])
        street = entrance_image(entrance, np.array([[x, p[2], z]]))
        return np.r_[(air-uv).ravel(), street[0]-s["streetTop"]]

    fit = least_squares(residual, [12.45, -8.4, 34.7])
    print("D joint post x/z/y", fit.x.round(2),
          "pixels", np.linalg.norm(fit.fun.reshape(-1, 2), axis=1).round(2))


def report():
    a, errors = reference()
    c = camera(a)
    print("A anchors", len(errors), "px mean/max", np.round([errors.mean(), errors.max()], 2))
    for k in "DC":
        point, uv = probes(k)
        for name, pose in (("from A", a), ("local", c)):
            e = np.linalg.norm(pixels(pose, point, size) - uv, axis=1)
            print(k, len(point), name, "px mean/max", np.round([e.mean(), e.max()], 2))
        for item in ("glass", "arc"):
            xz = hit(c, full(wing[k][item]), size, 1, 21.5)[:, ::2]
            coords = relative(k, xz)
            print(k, item, " ".join(f"{x:.1f}/{z:.1f}" for x, z in coords))
    hall = hall_view(wide_view(c))
    surface_report(c, hall)
    terrace_report(c, hall)
    roads()


if __name__ == "__main__":
    report()
