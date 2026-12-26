"""Reproduce the comparison view using only public coordinates and manual readings.

Run with NumPy and SciPy from anywhere. This estimates an image alignment at
a walkable virtual viewpoint, not the position of the original photographer.
"""
import json
from math import atan, degrees
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2]
STUDY = json.loads((ROOT / 'data/east-dining-study.json').read_text())
W, H = STUDY['pixels']
FOCAL = W * STUDY['focal'] / STUDY['sensorWidthEstimate']
POINTS = np.array([
    [u, y, 0, x, z]
    for y, marks in STUDY['marks']
    for u, x, z in zip(STUDY['columns'], marks[::2], marks[1::2])
    if x is not None and z is not None
])


def rotation(p):
    return Rotation.from_euler('YXZ', p[:3], degrees=True).as_matrix()


def errors(p, eye):
    cam = (POINTS[:, :3] - eye) @ rotation(p)
    if np.any(cam[:, 2] >= 0):
        raise ValueError('control point behind the camera')
    pixels = cam[:, :2] / -cam[:, 2:] * [p[3], -p[3]]
    return pixels + [W / 2, H / 2] + p[4:] - POINTS[:, 3:]


def residual(p, eye):
    # Weak priors on yaw, pitch, roll, focal length and framing. The
    # horizontal/vertical shifts are measured in reference-image pixels.
    prior = (p - [6., 3., 0., FOCAL, 0., 0.]) / [6., 4., 2., 240., 85., 64.]
    return np.r_[errors(p, eye).ravel(), prior]


def main():
    data = json.loads((ROOT / 'public/data/layout.json').read_text())
    b = next(b for b in data['buildings'] if b['id'] == STUDY['building'])
    r = np.array(b['plan'][0])
    edge = STUDY['edge']
    origin = r[edge]
    unit = r[(edge + 1) % len(r)] - origin
    u, v = unit / np.linalg.norm(unit)

    def world(point):
        x, y, d = point
        a, b = origin + x * np.array([u, v]) + d * np.array([-v, u])
        return [round(float(c), 6) for c in (a, y, b)]

    for name in ('station', 'auxiliary'):
        eye = np.array(STUDY[name])
        result = least_squares(residual, [5., 3., -1., eye[2] * 40, 0., 0.],
                               args=(eye,),
                               bounds=([-10, -8, -6, 1000, -320, -160],
                                       [21, 14, 6, 2100, 320, 160]))
        if not result.success:
            raise RuntimeError(result.message)
        p = result.x
        forward = rotation(p) @ [0., 0., -1.]
        target = eye - forward * eye[2] / forward[2]
        error = np.linalg.norm(errors(p, eye), axis=1)
        print(f'{name} {len(error)} points, RMS {np.sqrt(np.mean(error ** 2)):.3f} px, max {error.max():.3f} px')
        print(json.dumps(dict(eye=world(eye), aim=world(target),
                              fov=round(degrees(2 * atan(H / (2 * p[3]))), 6),
                              roll=round(float(p[2]), 6), shift=(p[4:] / [W, H]).round(8).tolist())))
        # A lens shift keeps the nominal focal length. The full angles
        # between opposite edges can also be expressed as centred lenses.
        angles = np.arctan(([W/2, H/2] - p[4:]) / p[3]) + np.arctan(([W/2, H/2] + p[4:]) / p[3])
        nominal = STUDY['sensorWidthEstimate'] * p[3] / W
        equiv = np.array([36., 24.]) / (2 * np.tan(angles / 2))
        print(f'Lens {nominal:.3f} mm, 35 mm format {36*p[3]/W:.2f} mm')
        print('Edge angles (degrees)', np.degrees(angles).round(3),
              'centred 35 mm equivalents (mm)', equiv.round(2))


if __name__ == '__main__':
    main()
