"""Compare two B entrance poses with the wall and distant autumn view.

No images required. The rotation measurements refer to the same panorama
eye and are only used as independent pointing checks. Neither entrance uses
the arc as control. Keep the local A registration distinct from the raw
B frame. All numbers are image estimates, not surveyed control points.
"""
import json

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

from fit_qiming import origin
from fit_qiming_roof import basis, hit, pixels
from fit_qiming_walk import a_origin, fit, plane, size as walk_size
from fit_wing_entry import fit as entrance, cam
from fit_wing_service import eye, footprint, heights, marks, model, on_wall, pose, root, size


study = json.loads((root / "data/wing-sightlines.json").read_text())
stations = np.array(model["stops"])


def relative_view(i, reading):
    col = cam(reading, i)
    # Transform the coordinate frame of the B door back to campus axes.
    u, v = plane @ (np.array(footprint[3])-footprint[2])
    col[4] += np.arctan2(v, u)
    a, r, d = basis(col)
    frame = np.stack([r, d, a])
    for step in study["rotations"][:2] if i == 0 else study["rotations"][2:]:
        frame = Rotation.from_rotvec(step["r"]).as_matrix() @ frame
        focal = step["f"][1]
    right, down, aim = frame
    yaw = np.arctan2(aim[2], aim[0])
    pitch = np.arcsin(aim[1])
    view = np.r_[eye, focal, yaw, pitch, 0.]
    _, right0, down0 = basis(view)
    view[-1] = np.arctan2(down @ right0, down @ down0)
    assert abs(right @ down) < 1.e-6
    return view


def by_column(xy):
    # Vertical projectivity in this column, keeping the measured four
    # levels fixed. The X & Y numerators share a common denominator.
    y = heights-eye[1]

    def residual(k):
        p = (k[:2]+np.outer(y, k[2:4]))/(1.+y[:, None]*k[4])
        return (p-xy).ravel()

    params = least_squares(residual, np.r_[xy[0], 0., -25., .02]).x
    rim = np.asarray(study["rim"])
    h = 21.5
    for _ in range(8):
        d = h-eye[1]
        x = (params[0]+d*params[2])/(1.+d*params[4])
        top = np.interp(x, rim[:, 0], rim[:, 1])
        h = eye[1]+(params[1]-top)/(params[4]*top-params[3])
    return np.r_[x, top, h]


def check():
    door = entrance()[0]
    left, right = (relative_view(i, door) for i in (0, 1))
    print("Door via near-right and door directly", left[3:].round(5), right[3:].round(5))
    print("Difference, degrees", np.degrees(left[4:]-right[4:]).round(3))
    lens = .5*(left+right)
    back = np.array([hit(lens, row, size, 1, y)[:, ::2] for row, y in zip(marks, heights)])
    delta = back.mean(axis=0)-on_wall(stations)
    distances = np.linalg.norm(delta, axis=1)
    print("Plan offsets, narrow max and last, m", distances[:-1].max().round(3), distances[-1].round(3))
    print("Last dx,dz, m", delta[-1].round(3))
    crown = np.array([by_column(marks[:, col]) for col in range(2, 9)])
    print("Wall at the third to ninth columns x, y and implied heights")
    print(crown.round(2))
    print("Median, m", np.median(crown[:, 2]).round(2))

    far = fit()[0]
    u, v = on_wall(stations)[8] + plane @ (origin-a_origin)
    predicted = pixels(far, [[u, y, v] for y in [*heights[:2], 21.5]], walk_size)
    actual = study["autumn"]
    print("Across street, x at ninth grille", predicted[0, 0].round(1), "vs", actual["lastNarrow"])
    print("Lower bands and rim, y", predicted[:, 1].round(1),
          "vs", [actual[k] for k in ("first", "second", "wall")])
    # Read the image ratio in floor intervals, independently of a metric
    # baseline. Telephoto perspective across one vertical is nearly affine.
    pitch = actual["first"]-actual["second"]
    floors = (actual["first"]-actual["wall"])/pitch
    print("Intervals between first band and rim",
          "near", ((np.median(crown[:, 2])-heights[0])/np.diff(heights)[0]).round(3),
          "far", round(floors, 3))
    print("Implied far pitch in metres at current plan",
          round(float(pitch/np.abs(np.diff(predicted[:2, 1]))[0]*np.diff(heights)[0]), 3))
    print("Middle rail y error", (actual["first"]+actual["second"])*.5-actual["mid"])
    # Match the current nominal top by scaling the relative band heights,
    # keeping the same plan and entrance eye. Report the arc fit cost.
    for s in [1., .98, .95, .9341]:
        levels = eye[1]+s*(heights-eye[1])
        errors = pose(stations, levels)[1]
        print("Grid factor, mean/max near errors", s, errors.mean().round(2), errors.max().round(2))


if __name__ == "__main__":
    check()
