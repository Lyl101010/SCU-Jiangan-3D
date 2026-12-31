"""Photographic presets for the outdoor views of Knowledge Square.

Three.js world coordinates in metres, Y up. Image coordinates start at
the upper left corner. The centre of the first pixel is (0.5, 0.5).
Use wide shots only. Narrow viewports may select a second camera.
"""
import json
from pathlib import Path
import re

import numpy as np

# src/core/views.ts, with shift relative to the corresponding axis.
VIEWS = {
    "sun": ([-77.6171, 22.4406, 197.8685], [-188.6231, 0., 129.5718],
            75.2297, 1.7144, (-.0101938, .0591413)),
    "bridgePhoto": ([-79.3648, 21.7056, 199.1304], [-183.1382, 0., 173.8586],
                    43.5367, 1.306, (.0214263, .095596)),
    "bridgeBeds": ([-104.422, 1.74, 185.712], [-111.851, .98, 181.271], 57.),
    "front": ([-81.73, 2.15, 153.01], [-125.63, 14.81, 81.34], 38.55),
    "home-20261227": ([-15., 66., 203.], [-204., 0., 91.], 55),
    "ring": ([-125., 74., 176.], [-24., 0., 97.], 48),
    # Early 35705 fit retained to reproduce the unshifted measurements.
    "sun-centred": ([-74.353, 23.410, 198.781], [-294.801, 0., 61.619],
                    73.062, 1.315)
}


def wide_home(width, height):
    """Use the normal wide preset only. Short windows can widen the lens."""
    ratio = width / height
    if ratio < 1.5 or (height < 700 and ratio < 1.72):
        raise ValueError("Use an unadjusted desktop home view, e.g. 1280 x 800")
    path = Path(__file__).resolve().parents[2] / "src/core/views.ts"
    match = re.search(r"^\s*home:\{eye:(\[[^]]+\]),aim:(\[[^]]+\]),fov:([\d.]+)\},?\s*$",
                      path.read_text(encoding="utf-8"), re.MULTILINE)
    if not match:
        raise ValueError("Check the wide home camera in src/core/views.ts")
    eye, aim, fov = match.groups()
    return json.loads(eye), json.loads(aim), float(fov)


def qiming_view():
    """Read the wide preset. Ignore the separate portrait framing."""
    path = Path(__file__).resolve().parents[2] / "src/core/views.ts"
    match = re.search(r"^\s*qiming:\{eye:(\[[^]]+\]),aim:(\[[^]]+\]),fov:([\d.]+)"
                      r"(?:,roll:([-.\d]+))?(?:,shift:(\[[^]]+\]))?\},?\s*$",
                      path.read_text(encoding="utf-8"), re.MULTILINE)
    if not match:
        raise ValueError("Check the Qiming camera in src/core/views.ts")
    eye, aim, fov, roll, shift = match.groups()
    return json.loads(eye), json.loads(aim), float(fov), float(roll or 0), json.loads(shift or '[0,0]')


class PlazaLens:
    def __init__(self, name, width, height):
        if name == 'home':
            params = wide_home(width, height)
        elif name == 'qiming':
            params = qiming_view()
        else:
            params = VIEWS[name]
        eye, aim, fov, *extra = params
        self.eye = np.array(eye, float)
        self.front = np.subtract(aim, self.eye)
        self.front /= np.linalg.norm(self.front)
        right = np.cross(self.front, [0., 1., 0.])
        right /= np.linalg.norm(right)
        up = np.cross(right, self.front)
        roll = np.deg2rad(extra[0] if extra else 0.)
        shift = extra[1] if len(extra) == 2 else (0., 0.)
        self.right = right*np.cos(roll) + up*np.sin(roll)
        self.up = up*np.cos(roll) - right*np.sin(roll)
        self.centre = (.5 + np.array(shift))*[width, height]
        self.focal = height*.5/np.tan(np.deg2rad(fov*.5))

    def direction(self, pixel):
        xy = np.subtract(pixel, self.centre)/self.focal
        d = self.front + xy[..., :1]*self.right - xy[..., 1:]*self.up
        return d/np.linalg.norm(d, axis=-1, keepdims=True)

    def project(self, vector):
        xy = np.stack([vector @ self.right, -(vector @ self.up)], axis=-1)
        return self.centre + xy*(self.focal/(vector @ self.front))[..., None]

    def point(self, pixel, y):
        """Intersect an image ray or a batch of rays with a level plane."""
        d = self.direction(pixel)
        return self.eye+d*((y-self.eye[1])/d[..., 1:2])
