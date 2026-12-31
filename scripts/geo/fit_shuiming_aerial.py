"""Fit the view of Shuiming's long wings above the bridge.

Hold the plaza camera position fixed. Compare rotation and field of view
against a 355 x 208 local enlargement. No source imagery is needed.
"""
import json

import numpy as np
from scipy.optimize import least_squares

from fit_plaza_aerial import frame, image, principal, recover
from fit_shuiming_wings import root, rooms, plane, front, wing, study

plate = json.loads((root/"data/shuiming-aerial.json").read_text())
row = study["panorama"][0]
size = np.asarray(plate["size"])
eye = recover()[:3]


def fit():
    refs = [front(x, 2.16) for x in [6.84, 38.10, 38.10, 6.84]]
    heights = [18.64, 18.64, 14.75, 14.75]
    refs.extend([wing(14.52, 33), wing(14.52, 53.41)])
    heights.extend([25.28, 25.28])
    observed = np.vstack([row["orange"], plate["cap"]])
    for r, face in zip(rooms, row["faces"], strict=True):
        if face is None:
            continue
        f = plane(r)
        refs.extend([f(0, 0), f(0, r["d"])])
        heights.extend([25.28, 25.28])
        a, b, c, d = face
        observed = np.vstack([observed, [a, b], [c, b]])

    def residual(q):
        return (image(np.r_[eye, q], refs, heights)-principal+size*.5-observed).ravel()

    solution = least_squares(residual, [-.93, .235, -.01, 807.])
    assert solution.success and solution.x[-1] > 0
    errors = np.linalg.norm(solution.fun.reshape(-1, 2), axis=1)
    print("Mean and maximum errors in px", round(errors.mean(), 2), round(errors.max(), 2))
    assert len(errors) == 14 and errors.mean() < 5 and errors.max() < 7
    _, axes = frame(np.r_[eye, solution.x])
    anchor = eye-axes[2]*eye[1]/axes[2, 1]
    pose = dict(eye=eye.tolist(), aim=anchor.tolist(),
                fov=float(np.degrees(2*np.arctan(.5*size[1]/solution.x[-1]))),
                roll=float(np.degrees(solution.x[2])))
    for key, value in pose.items():
        np.testing.assert_allclose(value, plate["pose"][key], atol=.0001, rtol=0.)
    print("Camera", json.dumps(pose))


if __name__ == "__main__":
    fit()
