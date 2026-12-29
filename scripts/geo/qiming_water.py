"""Measure the reflection in a full hallBank frame or a water-view replay.

Fit a straight line to the yellow edge in 98 scanlines. This separates
a small camera roll from the sideways excursions of the water. Compare
the roughness and colour at fixed points, never the entire photograph.
Use --check on the *overcast, medium quality, mirror active* render only.
"""
from argparse import ArgumentParser
from pathlib import Path
import json

import numpy as np
from PIL import Image

STUDY = Path(__file__).resolve().parents[2] / "data/qiming-bridge-study.json"
SOURCE = json.loads(STUDY.read_text(encoding="utf-8"))
WATER = SOURCE["water"]


def crop(im, key):
    x, y, x1, y1 = key["box"]
    return im[y:y1, x:x1]


def edge(im):
    wall = crop(im, WATER["edge"])
    yellow = .5 * (wall[:, :, 0] + wall[:, :, 1]) - wall[:, :, 2]
    # Strongest transition from neutral to yellow, using a centred difference.
    delta = yellow[:, 2:] - yellow[:, :-2]
    column = delta.argmax(1) + WATER["edge"]["box"][0] + 1
    rows = np.arange(len(column))
    residual = column - np.polyval(np.polyfit(rows, column, 1), rows)
    return float(np.median(column)), float(np.std(residual)), float(np.median(delta.max(1)))


def measure(path, check):
    with Image.open(path) as frame:
        if frame.size != tuple(SOURCE["viewport"]):
            raise ValueError(f"Expected {SOURCE['viewport']} for hallBank, got {frame.size}")
        im = np.asarray(frame.convert("RGB"), dtype=float)
    x, rms, strength = edge(im)
    print(path.name, f"yellow return, median x {x:.1f}, RMS {rms:.2f} px, contrast {strength:.1f}")
    colour = []
    variation = {}
    for name, zone in WATER["patches"].items():
        rgb = crop(im, zone)
        mean = rgb.mean((0, 1))
        light = rgb @ [.2126, .7152, .0722]
        values = [light.std(), *(np.abs(np.diff(light, axis=i)).mean() for i in (1, 0))]
        print(name, "RGB", mean.round().astype(int), "SD and mean absolute horizontal / vertical step",
              np.round(values, 1))
        colour.append(np.abs(mean-zone["rgb"]).mean())
        variation[name] = values
    print(f"Mean channel error over five samples {np.mean(colour):.1f}")
    if not check:
        return
    if strength < 5 or abs(x - WATER["edge"]["x"]) > 10 or not .14 < rms < 1.38:
        raise ValueError("Wall edge absent, frozen or unusually rough")
    if variation["piers"][0] < 21 or variation["red"][1] < variation["red"][2]:
        raise ValueError("Vertical supports or windows blurred")
    if np.mean(colour) > 18 or variation["sky"][0] > 5:
        raise ValueError("Check water colour, foreground wave strength or camera")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for path in args.images:
        measure(path, args.check)
