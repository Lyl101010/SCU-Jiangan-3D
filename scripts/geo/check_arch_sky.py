"""Compare fixed regions of the gate camera without copying any photos.

Input must be an unscaled, unobstructed 1024 × 682 RGB view. This only
estimates apparent sky area, not leaf or light transmission. For isolated
renders of just the trees, use --alpha for a transparent background.
"""
from argparse import ArgumentParser
from pathlib import Path
import json

import numpy as np
from PIL import Image

STUDY = Path(__file__).resolve().parents[2] / "data/arch-crowns-study.json"


def check(path, study, alpha):
    with Image.open(path) as image:
        if list(image.size) != study["viewport"]:
            raise ValueError("Use the original gate viewport for comparison")
        if alpha and 'A' not in image.getbands():
            raise ValueError("Transparent background required")
        rgba = np.asarray(image.convert("RGBA"), dtype=np.int16)
    r, g, b, a = np.moveaxis(rgba, 2, 0)
    sky = (255-a)/255 if alpha else (b >= 145) & (b+10 > g) & (b+18 > r)
    differences = []
    print(Path(path).name)
    for window in study["sky"]:
        x, y, w, h = window["box"]
        value = sky[y:y+h, x:x+w].mean()*100
        delta = value-window["reference"]
        differences.append(abs(delta))
        print(f"{window['name']:<12} {value:6.2f}%   {delta:+6.2f} pp")
    print(f"mean absolute difference  {np.mean(differences):.2f} pp")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("inputs", nargs="+")
    parser.add_argument("--alpha", action="store_true")
    args = parser.parse_args()
    study = json.loads(STUDY.read_text(encoding="utf-8"))
    for path in args.inputs:
        check(path, study, args.alpha)


if __name__ == "__main__":
    main()
