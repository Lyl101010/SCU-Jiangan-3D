"""Check the afternoon light over Knowledge Square with SCU photograph 35705.

Optionally pass the privately inspected 1000 x 667 source as --photo.
A clean shot at the same size can be compared with --frame. Neither image
is stored or transmitted. The angle is for a visual preset, not an ephemeris.
"""
import argparse
from math import atan2, asin, cos, degrees, radians, sin, tan
import numpy as np

# Joint lens fit in fit_plaza.py, independent of the solar aureole.
# The offline coordinate system has y pointing up, pixel rows point down.
eye = np.array([-74.353, 23.410, 198.781])
aim = np.array([-294.801, 0., 61.619])
roll = radians(1.315)
centre = np.array([500., 333.5])
focal = centre[1] / tan(radians(73.062)/2)
norm = np.linalg.norm
front = (aim-eye)/norm(aim-eye)
right = np.cross(front, [0, 1, 0])
right /= norm(right)
up = np.cross(right, front)
right, up = cos(roll)*right+sin(roll)*up, cos(roll)*up-sin(roll)*right
sun = np.array([-1., .221, -.009])
sun /= norm(sun)


def direction(pixel):
    x, y = (np.array(pixel)-centre)/focal
    d = front+x*right-y*up
    return d/norm(d)


def project(vector):
    return centre + focal*np.array([right@vector, -up@vector])/(front@vector)


def point(pixel, y):
    v = direction(pixel)
    return eye+v*(y-eye[1])/v[1]


def angles(v):
    return np.array([degrees(atan2(v[0], -v[2])) % 360, degrees(asin(v[1]/norm(v)))])


# Select independent windows before comparing different light settings.
# Fixed pixel rectangles (left, top, right, bottom). The framing is close
# but not pixel-registered, so compare distributions rather than exact pairs.
regions = {
    "west skyline": (262, 292, 403, 303),
    "island skyline": (435, 297, 525, 311),
    "left skyline": (0, 283, 58, 300),
    "west trees": (214, 313, 398, 341),
    "left trees": (5, 309, 59, 343),
    "left water": (10, 391, 89, 538),
    "inner water": (356, 371, 428, 399),
    "grassy point": (510, 376, 593, 400),
    "library front": (716, 313, 936, 345),
    "near paving": (819, 569, 961, 657),
}


def landscape(data):
    result = {}
    for name, (x, y, u, v) in regions.items():
        p = data[y:v, x:u, :3]
        luma = p @ [.2126, .7152, .0722]
        result[name] = np.r_[np.median(p, axis=(0, 1)), np.percentile(luma, [10, 50, 90])]
    return result


# Separate the vertical panes on the two sides of the entrance. Fixed
# regions in the oblique view, as in docs/LIBRARY.md.
glazing = {
    "west flat": (659, 313, 663, 355),
    "west curve": (663, 295, 675, 357),
    "entrance left": (718, 300, 813, 351),
    "entrance right": (857, 302, 971, 358),
    "entrance centre": (815, 302, 848, 352),
}


def pane_levels(data):
    for name, (x, y, u, v) in glazing.items():
        p = data[y:v, x:u, :3].astype(float)
        luma = p @ [.2126, .7152, .0722]
        blue = np.mean(p[:, :, 2] - p[:, :, 0] > 39)
        yield name, np.r_[np.percentile(luma, [50, 95]), 100*blue, 100*np.mean(luma > 129)]


def features(image):
    from PIL import Image
    with Image.open(image) as raw:
        assert raw.size == (1000, 667), raw.size
        data = np.asarray(raw.convert("RGB"), dtype=float)
    # Vary the cutoff to expose uncertainty in a clipped white patch.
    for cutoff in (249, 252, 253, 254):
        y, x = np.nonzero(data[:238, :400].min(2) >= cutoff)
        if not len(x):
            print(cutoff, "no samples")
            continue
        p = np.array([x.mean()+.5, y.mean()+.5])
        v = direction(p)
        print(cutoff, len(x), p.round(2), angles(v).round(2),
              "reflection", project(v*[1, -1, 1]).round(2))
    for name, x, y, w, h in (
            ("upper right", 650, 0, 350, 60), ("near sun", 0, 0, 140, 70),
            ("deck", 160, 365, 120, 134), ("library", 654, 302, 317, 56),
            ("square", 604, 525, 231, 50), ("west glazed return", 663, 296, 14, 58),
            ("lower sky", 60, 266, 85, 8)):
        patch = data[y:y+h, x:x+w]
        print(name, "rgb", np.median(patch, (0, 1)).round(1), "intensity percentiles",
              np.percentile(patch.mean(2), [5, 50, 95]).round(1),
              "bright", round((patch.min(2) > 245).mean(), 4))
    for name, values in landscape(data).items():
        print(name, "median RGB and luma p10/50/90", values.round(1))
    for name, values in pane_levels(data):
        print(name, "luma p50/95, blue % and bright %", values.round(1))
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--photo")
    parser.add_argument("--frame")
    options = parser.parse_args()
    print("Sun azimuth (clockwise from N), elevation", angles(sun).round(2))
    print("sky and level mirror", project(sun).round(2), project(sun*[1, -1, 1]).round(2))
    # With no reliable heights or shadow ends, use directions. The last
    # shadow continues beyond the photo. The two others reach a material join.
    for foot, shadow, height in [
            ((286.6, 506.4), (297.4, 541.2), .18),
            ((307.7, 566.4), (321, 609), .075),
            ((581, 604), (646, 665), .075)]:
        a, b = point(foot, height), point(shadow, height)
        print(foot, "towards light", round(angles(a-b)[0], 2))
    # A separate plausibility range from the one visible standing figure
    # on the bridge. 1 px changes its apparent height appreciably.
    for top in (490.5, 491.5, 492.5):
        foot = point((286.6, 506.4), .18)
        v = direction((286.6, top))
        h = eye[1]+v[1]*norm((foot-eye)[::2])/norm(v[::2])-.18
        end = point((297.4, 541.2), .075)
        print("apparent height", round(h, 2), "elevation", round(angles(foot+[0, h, 0]-end)[1], 2))
    samples = {}
    for name in ("photo", "frame"):
        image = getattr(options, name)
        if image:
            print("----", name)
            samples[name] = features(image)
    if len(samples) == 2:
        # Keep the same rectangle across trials. It also includes the
        # tip of the rod and a narrow part of the crown on the right.
        diff = abs(samples["photo"][:260] - samples["frame"][:260])
        print("upper 260 rows, channel error mean and p98",
              round(diff.mean(), 2), round(np.percentile(diff, 98), 2))
