"""Compare the bridge view of the water auditorium with SCU 35321.

Use only a 1382 x 913 hallBank frame, at the calibrated test camera.
The reference statistics are small manual samples, not image assets.
--check applies to the *overcast summer* view (still or moving) only.
Values are encoded channel medians, not physical scene luminance.
"""
from argparse import ArgumentParser
import json
from pathlib import Path

import numpy as np
from PIL import Image


FILE = Path(__file__).resolve().parents[2] / "data/qiming-hall-study.json"
BANK = json.loads(FILE.read_text(encoding="utf-8"))["bankTones"]
PATCHES = BANK["patches"]
TINT = np.array([.2126, .7152, .0722])


def measure(path):
    with Image.open(path) as image:
        if image.size != tuple(BANK["viewport"]):
            raise ValueError(f"{path} expected {BANK['viewport']}, got {image.size}")
        samples = {}
        for key, region in PATCHES.items():
            patch = np.asarray(image.crop(region["bounds"]).convert("RGBA")).reshape(-1, 4)
            opaque = patch[patch[:, 3] > 127, :3]
            if len(opaque) < .85 * len(patch):
                raise ValueError(f"{path} {key} has missing pixels")
            samples[key] = np.median(opaque, axis=0)
    return samples


def relative(samples):
    wall = samples["wall"] @ TINT
    if not 60 < wall < 254:
        raise ValueError(f"Check view or light, reference wall value {wall}")
    return {k: float(c @ TINT / wall) for k, c in samples.items()}


def check(name, p, levels, errors):
    # Regression guards for gross leaks and discontinuities. Allow
    # several pixels of uncertainty around thin rails and supports.
    if not (levels["behind"] < .28 and levels["soffitR"] < levels["soffit"] < .38):
        raise ValueError(f"{name} lobby / canopy no longer sheltered")
    if not (levels["pier1"] < levels["pier4"] and .33 < levels["front"] < .69):
        raise ValueError(f"{name} facade or supports lost contrast")
    if not (p["top"][1] > p["top"][0] and p["low"][1] > p["low"][2]):
        raise ValueError(f"{name} green / teal tint lost")
    if errors.mean() > .095 or errors.max() > .215:
        raise ValueError(f"{name} large discrepancy against bridge view")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("frames", nargs="+", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    reference = relative({k: np.array(v["rgb"]) for k, v in PATCHES.items()})
    keys = list(reference)[1:]
    print("Relative to side wall", *keys)
    print("35321", *(f"{reference[k]:.3f}" for k in keys))
    for image in args.frames:
        p = measure(image)
        levels = relative(p)
        differences = np.array([abs(levels[k] - reference[k]) for k in keys])
        print(image.name, *(f"{levels[k]:.3f}" for k in keys),
              f"mean/max {differences.mean():.3f}/{differences.max():.3f}")
        if args.check:
            check(image.name, p, levels, differences)


if __name__ == "__main__":
    main()
