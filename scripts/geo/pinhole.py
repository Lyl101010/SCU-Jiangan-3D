"""Ground-up camera axes for the offline landmark studies."""
from math import cos, sin
import numpy as np


def orientation(x):
    yaw, pitch = x[4:6]
    horizontal = np.array([cos(yaw), 0, sin(yaw)])
    vertical = np.array([-sin(yaw)*sin(pitch), cos(pitch), cos(yaw)*sin(pitch)])
    return np.stack([horizontal,-vertical,np.cross(vertical,horizontal)], axis=1)
