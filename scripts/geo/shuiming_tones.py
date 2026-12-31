"""Compare a 1065 x 624 summer, sunny, medium shuimingAerial render
with four small regions of the public aerial. Encoded values only.
Use --check with the bare fixed-time capture, before UI compositing.
"""
from argparse import ArgumentParser
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


PLATE = json.loads((Path(__file__).resolve().parents[2] /
                    "data/shuiming-aerial.json").read_text(encoding="utf-8"))
W, H = PLATE["size"]


def mask(points):
    # Include the outline. Draw each edge right to left to break pixel
    # ties the same way as the archived reference measurements.
    shape = Image.new("L", (W, H))
    draw = ImageDraw.Draw(shape)
    corners = list(map(tuple, points))
    draw.polygon(corners, fill=1)
    for a, b in zip(corners, corners[1:] + corners[:1]):
        draw.line(sorted([a, b], reverse=True), fill=1)
    return np.asarray(shape).astype(bool)


def measure(path):
    with Image.open(path) as image:
        if image.size != (3 * W, 3 * H):
            raise ValueError(f"{path} expected {3*W} x {3*H}, got {image.size}")
        rgb = np.asarray(image.convert("RGB"))
    average = rgb.reshape(H, 3, W, 3, 3).mean(axis=(1, 3)).round()
    tones = average @ np.array([.2126, .7152, .0722])
    return [tones[mask(p)] for p in PLATE["samples"]]


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("render", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    regions = measure(args.render)
    names = ["left deck", "right deck", "left wall", "right wall"]
    print("region           pixels  mean    std   photo mean  photo std")
    for name, v, ref, dev in zip(names, regions, PLATE["means"], PLATE["deviations"], strict=True):
        print(f"{name:<16} {v.size:>6} {v.mean():6.1f} {v.std():6.1f} {ref:12.1f} {dev:10.1f}")
    if args.check:
        if [s.size for s in regions] != [432, 364, 65, 45]:
            raise ValueError("sample boundary changed")
        for i, sample in enumerate(regions[:2]):
            if abs(sample.mean() - PLATE["means"][i]) > 13 or not 6 < sample.std() < 32:
                raise ValueError(f"check {names[i]} colour, grain and lens")
            if regions[i+2].mean() - sample.mean() < 10:
                raise ValueError(f"{names[i+2]} no longer stands out from roof")


if __name__ == "__main__":
    main()
