"""Read sRGB statistics at matching marks of the 3:2 libraryNorth view.

The source photo is never shipped. Camera exposure, grading, weather,
screen size and random ripples limit this to a directional comparison.
"""
from argparse import ArgumentParser
from math import floor, ceil
from pathlib import Path
import numpy as np
from PIL import Image

# Rectangles on a 630 by 420 study grid, avoiding logos and titles.
regions = {
    "sky": (188, 8, 264, 26),
    "left-grove": (87, 100, 195, 194),
    "right-grove": (286, 129, 350, 191),
    "evergreen": (473, 152, 569, 193),
    "recess": (234, 101, 265, 192),
    "upper-glass": (403, 61, 475, 139),
    "low-glass": (390, 161, 445, 195),
    "lawn": (307, 215, 339, 225),
    "reed": (445, 223, 492, 232),
    "shore": (151, 244, 460, 260),
    "left-reflection": (119, 271, 196, 350),
    "right-reflection": (285, 263, 345, 357),
    "dark-reflection": (437, 265, 548, 327),
    "light-reflection": (409, 338, 478, 382),
}

def measure(path):
    with Image.open(path) as image:
        width, height = image.size
        if abs(width / height - 1.5) > .003 or width < 900:
            raise ValueError(f"{path} requires a full 3:2 frame at least 900 pixels wide")
        pixels = np.asarray(image)
        if pixels.ndim != 3 or pixels.shape[2] < 3:
            raise ValueError(f"{path} needs RGB data")
        table = {}
        for label, (x, y, u, v) in regions.items():
            box = pixels[floor(y*height/420):ceil(v*height/420),
                         floor(x*width/630):ceil(u*width/630), :3]
            rgb = np.rint(box.mean(axis=(0, 1))).astype(int)
            light = box @ np.array([.21, .72, .07])
            lo, hi = np.rint(np.quantile(light, [.18, .82])).astype(int)
            table[label] = ','.join(map(str, rgb)) + f' ({lo}-{hi})'
        return table

if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('screens', nargs='+', type=Path)
    files = parser.parse_args().screens
    rows = [measure(p) for p in files]
    print("RGB mean (luma P18-P82)", *(f.name for f in files), sep='\t')
    for label in regions:
        print(label, *(row[label] for row in rows), sep='\t')
