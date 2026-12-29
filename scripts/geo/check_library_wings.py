"""Compare both bowed glass wings with the 1702 front view.

Columns are evenly divided image strips, not individual architectural bays.
Reference photography is not redistributed. See docs/LIBRARY.md.
"""

import argparse
from pathlib import Path
import numpy as np
from PIL import Image

from check_library_front import SAMPLES

# Each wing has median displayed luminance, mean blue minus red, then
# percent of pixels with an average channel value above 229.
REFERENCE = np.array([
    [[244.2, 205.9, 159.2, 116.1, 108.3, 139.4, 175.7, 217.8, 244.5, 204.4],
     [-3.5, 13.3, 19.3, 24.2, 31.3, 27.8, 26.0, 14.9, 0.6, 2.9],
     [76, 21.2, 0, 0, 0, 0, 0, 29.3, 80.5, 3.6]],
    [[65.2, 93.6, 126.2, 172.1, 232.1, 214.7, 229.2, 251.1, 228.9, 198.8],
     [31.9, 36.2, 29.2, 25.8, 2.8, 0.1, -0.6, -3.1, 0.7, 16.1],
     [0, 0, 0, 0, 55, 25.4, 45.4, 93.3, 48.2, 0.1]],
])


def profile(path):
    with Image.open(path) as source:
        if source.size not in ((1024, 682), (512, 341)):
            raise ValueError("Use the library camera at 1024x682 or 512x341")
        factor = 1024 // source.width
        rgba = np.asarray(source.convert("RGBA"))
    result = []
    for wing in ("left", "right"):
        x, y, end, bottom = SAMPLES[wing]
        # Divide full-size coordinates once and then project the same
        # boundaries to the motion buffer, avoiding cumulative rounding.
        edges = np.array([part[0] for part in np.array_split(np.arange(x, end), 10)] + [end])
        edges = np.rint(edges / factor).astype(int)
        strips = []
        for a, b in zip(edges, edges[1:]):
            rect = rgba[round(y / factor):round(bottom / factor), a:b]
            if not np.all(rect[:, :, 3] == 255):
                raise ValueError(f"Empty {wing} wing pixels in {path}")
            rgb = rect[:, :, :3].astype(float)
            strips.append((np.median(rgb @ [.2126, .7152, .0722]),
                           np.mean(rgb[:, :, 2] - rgb[:, :, 0]),
                           100 * np.mean(rgb.mean(axis=2) > 229)))
        result.append(np.array(strips).T)
    return np.array(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--details", action="store_true")
    parser.add_argument("--check", action="store_true",
                        help="Check the sunny summer front view against the measured ranges")
    parser.add_argument("images", nargs="+", type=Path)
    args = parser.parse_args()
    if args.reference:
        np.testing.assert_allclose(profile(args.reference), REFERENCE, atol=.051, rtol=0)
    print("Wing mean absolute errors by strip: luminance, blue minus red, bright area (pp)")
    for path in args.images:
        values = profile(path)
        errors = np.abs(values - REFERENCE)
        if args.check:
            # Preserve both the recessed shadows and the outer glints.
            # Mean errors allow differences in driver filtering and samples.
            means = errors.mean(axis=2)
            for i, measure in enumerate(("luminance", "blue minus red", "bright area")):
                np.testing.assert_array_less(means[:, i], (10, 9, 10)[i],
                                             err_msg=f"{path} {measure}")
            np.testing.assert_allclose(values[1, 0, 2:4], REFERENCE[1, 0, 2:4],
                                       atol=28, rtol=0, err_msg="east return too bright or dark")
        for name, rows, err in zip(("left", "right"), values, errors):
            print(path.name, name, *("%.2f" % value for value in err.mean(axis=1)))
            if args.details:
                print(np.round(rows, 1))


if __name__ == "__main__":
    main()
