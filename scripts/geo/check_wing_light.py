"""Compare fixed unlabelled wingAutumn frames with an optional SCU 35570 photo.

These are image-space colour summaries, not material reflectances. No
camera alignment, colour correction or reference image is bundled here.
The distant bridge includes seams, rails and background at its edges.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from check_avenue import read

PATCHES = {
    "C tiled steps": (485, 631, 530, 644),
    "C lower shaft": (508, 574, 522, 606),
    "C shaft": (507, 423, 521, 540),
    "C silver": (537, 423, 559, 497),
    "C silver top": (537, 330, 559, 404),
    "C shaft top": (508, 352, 521, 399),
    "C bridge": (374, 321, 486, 342),
    "B bridge": (368, 430, 432, 439),
    "C glazing": (511, 207, 556, 310),
    "B windows": (368, 442, 457, 534),
    "sky": (357, 20, 487, 161),
    "tree bed": (99, 661, 143, 698),
    "lane": (373, 656, 651, 709),
    # Restrict the first two cases to the area above the photo caption.
    "screen 1 long": (749, 581, 775, 643),
    "screen 1 end": (789, 582, 845, 642),
    "screen 2 long": (650, 582, 661, 641),
    "screen 2 end": (669, 581, 713, 642),
    "screen 3 end": (592, 582, 616, 659),
    "screen 4 end": (545, 582, 567, 645)
}


def sample(path):
    image = read(path)
    print(path.name, "RGB medians and green p10/p90")
    for part, (x, y, right, bottom) in PATCHES.items():
        rgb = image[y:bottom, x:right, :3].reshape(-1, 3)
        stats = np.r_[np.median(rgb, axis=0), np.percentile(rgb[:, 1], [10, 90])]
        print(part, *np.rint(stats).astype(int))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("frames", nargs="+", type=Path)
    for frame in parser.parse_args().frames:
        sample(frame)
