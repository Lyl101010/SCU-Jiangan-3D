"""Measure identical areas of the Qiming A aerial view.

Input a 1280 x 848 qimingRoof capture or a 1610 x 1080 local study.
Only numbers are reported. No source imagery is distributed or required.
"""
from argparse import ArgumentParser
from pathlib import Path
import json

import numpy as np
from PIL import Image
from shapely import Polygon, contains_xy

ref = json.loads((Path(__file__).resolve().parents[2] / "data/qiming-roof-study.json").read_text())["g"]
patches = [(114, 69, 151, 99), (258, 105, 293, 119), (316, 111, 370, 128),
           (456, 107, 480, 121), (555, 140, 602, 151), (829, 196, 868, 208),
           (741, 201, 817, 222)]


def report(name, rgb):
    # Comparison of encoded values only, not illuminance.
    y = rgb @ [.2126, .7152, .0722]
    print(name, len(rgb), "RGB", np.round(rgb.mean(0), 1),
          "luma / SD", np.round([y.mean(), y.std()], 1))


def measure(path):
    with Image.open(path) as frame:
        if frame.size == (1280, 848):
            x, y = 135, 234
        elif frame.size == (1610, 1080):
            x, y = ref["affine"][:2]
        else:
            raise ValueError("Use qimingRoof 1280 × 848 or the 1610 × 1080 reference")
        image = np.asarray(frame.convert("RGB").crop((x, y, x + 1030, y + 450)))
    print(Path(path).name)
    roof = np.vstack([image[b:d, a:c].reshape(-1, 3) for a, b, c, d in patches])
    report("roof", roof)
    rows, cols = np.mgrid[0:image.shape[0], 0:image.shape[1]]
    panels = []
    for i, pts in enumerate(ref["panels"], 1):
        # Keep 1.3 px clear of the frame on every edge.
        poly = Polygon(np.array(pts)/ref["affine"][2]).buffer(-1.3)
        pixels = image[contains_xy(poly, cols + .5, rows + .5)]
        report(f"rack {i}", pixels)
        panels.append(pixels)
    report("racks", np.vstack(panels))


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="+", type=Path)
    for filename in parser.parse_args().files:
        measure(filename)
