"""Compare overcast front views of Shuiming with the registered SCU panorama.

Use a bare, fixed-clock 970 x 508 view. Only aggregate observations are
stored here. The source panorama is neither required nor redistributed.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

from study_shuiming_apron import data, screen, view


def samples(image, region):
    name, u0, u1, low, high, v, _ = region
    if name == "highGlass":
        first, step, offset, _ = view["windowsFit"]
        u = np.concatenate([
            np.linspace(-.32, .32, 8) + first + i*step + k*offset
            for i in range(6) for k in [-1, 1]
        ])
    else:
        u = np.linspace(u0, u1, int(np.ceil((u1-u0)*12))+1)
    y = np.linspace(low, high, int(np.ceil((high-low)*12))+1)
    xx, yy = np.meshgrid(u, y)
    points = np.column_stack((xx.ravel(), yy.ravel(), np.full(xx.size, v)))
    indices = np.floor(screen(points)).astype(int)
    if (indices < 0).any() or (indices >= view["viewport"]).any():
        raise ValueError("sample outside image")
    rgb = image[indices[:, 1], indices[:, 0]]
    luma = rgb @ [.2126, .7152, .0722]
    return np.rint(np.r_[np.percentile(luma, [15, 50, 85]), rgb.mean(axis=0)]).astype(int)


def compare(path, study):
    with Image.open(path) as im:
        if list(im.size) != study["viewport"] or list(im.size) != view["viewport"]:
            raise ValueError("expected a 970 x 508 shuimingFront image")
        rgb = np.asarray(im.convert("RGB"), dtype=float)
    errors = []
    print(path, "P15 P50 P85 R G B and mean absolute difference")
    for region in study["regions"]:
        values = samples(rgb, region)
        error = abs(values-region[-1]).mean()
        errors.append(error)
        print(f"{region[0]:10}", *values, f"  {error:.2f}")
    print(f"Mean over {len(errors)} facade regions {np.mean(errors):.2f}")
    return np.asarray(errors)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--reference", action="store_true", help="verify the original readings")
    args = parser.parse_args()
    plate = data("facade-study")
    for image in args.images:
        delta = compare(image, plate)
        if args.reference and delta.any():
            raise ValueError("source image differs from the recorded plate")
