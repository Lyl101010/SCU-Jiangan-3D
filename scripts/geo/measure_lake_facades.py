"""Compare the same small areas in the summer panorama and web views.
Diagnostic display values only. Input photographs must remain local.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# Both images use a 1000 x 667 lens. Deliberately stay inside the facade.
# The last band includes the terracotta strips and the paired dark openings.
areas = {
    "arc": (292, 397, 346, 417),
    "recess": (259, 403, 279, 424),
    "classrooms": (638, 433, 795, 443),
    "clay": (686, 456, 804, 477),
}


def sample(path):
    with Image.open(path) as image:
        if image.size != (1000, 667):
            raise ValueError("Expected the original lakeSummer view")
        data = np.asarray(image.convert('RGBA'), dtype=float)
    print(path.name)
    for label, (x, y, right, bottom) in areas.items():
        area = data[y:bottom, x:right]
        rgb = area[:, :, :3][area[:, :, 3] > 245]
        if len(rgb) < (right-x)*(bottom-y)*.9:
            raise ValueError("Facade patch outside the model")
        lum = rgb @ np.array([.2126, .7152, .0722])
        spread = np.percentile(lum, [20, 80])
        warmth = np.mean(rgb[:, 0]-rgb[:, 1])
        print(f'{label:<10} {lum.mean():6.1f} {spread[0]:6.1f} {spread[1]:6.1f} {warmth:6.1f}')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('files', type=Path, nargs='+')
    print("patch           Y    P20    P80    R-G")
    for path in parser.parse_args().files:
        sample(path)
