"""Fit exterior bridge views with a shifted principal point.

Camera projection follows fit_plaza.py. A small crop, represented by a
shift in pixels, allows an elevated outdoor view to preserve the framing
of the school photos. This is not an estimate of the original equipment.
Only stored observations are required. No part of the campus moves.
"""
import json
from math import degrees
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from fit_bridge_piers import apparent
from fit_plaza import basis, cams, deck, pose, proj, sample
from sun_plaza import sun

root = Path(__file__).resolve().parents[2]
poles = json.loads((root / "data/bridge-rail.json").read_text())["tops"]
north = json.loads((root / "data/qiming-position.json").read_text())["north"]
origin = np.array([-62.49, 197.81-north])
axes = np.array([[-110.65, 79.89], [-79.89, -110.65]]) / np.hypot(110.65, 79.89)


def observations(photo):
    groups = sample(photo)
    tops, pixels = [], []
    for side, s in [("north", -1), ("south", 1)]:
        for i, xy in enumerate(poles[photo][side]):
            tops.append(deck(-.24-i*13.4, 6.08, s*13.54))
            pixels.append(xy)
    groups["poles"] = np.array(tops), np.array(pixels)
    return groups


def errors(p, photo, groups):
    offset = p[7:9]
    out = {k: proj(p, g, photo)+offset-uv for k, (g, uv) in groups.items()}
    if photo == "35705":
        # Preserve the previously calibrated direction of the sun.
        # The reflected spot is a consistency target, not a new mark.
        rays = np.array([sun, sun*[1, -1, 1]])
        out["sun"] = proj(p, p[:3]+rays, photo)+offset-[[221.55, 166.19], [229.02, 401.50]]
    piers = apparent([12.75, 13.4, .69], photo, p)
    # A common shift cancels in the distance to the underside.
    out["pier"] = piers[:, 0, None]+offset[0]
    out["span"] = piers[:, 1, None]
    return out


def world(q):
    x, z = origin+q[:2] @ axes
    return np.r_[x, q[2], z, q[3:]]


def solve(photo, centred=False, deck_only=False):
    groups = observations(photo)
    # Use the same positional constraints in the control and the fit.
    # Different weights reflect the number and precision of the marks.
    weight = dict(library=.5, poles=1.15, beds=1.55, pier=2.5, span=7, sun=1.65)
    p = pose(photo)
    u, _ = axes @ (p[[0, 2]]-origin)
    initial = np.r_[u, .7, p[1], p[3:], 0., 0.]
    lo = [6, .7, 19, 35, -np.pi, -.25, -.15, -140, -140]
    hi = [22, 5, 24.7, 80, -1.5, -.035, .15, 140, 140]
    n = 7 if centred else 9

    def unpack(q):
        return world(np.r_[q, initial[n:]])

    def cost(q):
        d = errors(unpack(q), photo, groups)
        if deck_only:
            return d["deck"].ravel()
        return np.concatenate([r.ravel()*weight.get(k, 1) for k, r in d.items()])

    result = least_squares(cost, initial[:n], bounds=(lo[:n], hi[:n]), x_scale="jac")
    assert result.success, result.message
    return unpack(result.x)


def report(p, photo):
    axis = basis(p)[2]
    aim = p[:3]-p[1]*axis/axis[1]
    print(photo, "eye", p[:3].round(4), "aim", aim.round(4),
          "fov", p[3].round(4), "roll", round(degrees(p[6]), 4),
          "shift", (p[7:9]/cams[photo][3:]).round(7))
    for key, d in errors(p, photo, observations(photo)).items():
        e = np.linalg.norm(d, axis=1)
        print(key, len(e), "mean / max / RMS", np.round([e.mean(), e.max(), np.sqrt(np.mean(e**2))], 3))


if __name__ == "__main__":
    for key in ("35705", "1700"):
        for centred in (True, False):
            report(solve(key, centred), key)
    print("Bridge-only comparison view")
    report(solve("35705", centred=True, deck_only=True), "35705")
