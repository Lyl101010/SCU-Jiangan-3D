"""Compare daylight glass at the 1024 x 682 Knowledge Square camera.

SCU 1702 is optional and stays outside the project. The samples include
mullions, opened sashes and reflections. They describe output colours,
not transmissivity, lighting conditions or measured optical properties.
"""

import argparse
from pathlib import Path
import numpy as np
from PIL import Image

# Left-closed, right-open rectangles. Retain the original two wing areas
# from LIBRARY.md. The narrow west strip fits inside both silhouettes.
SAMPLES = {
    'west': (164, 236, 182, 351),
    'centre': (542, 222, 584, 325),
    'upper': (530, 201, 599, 229),
    'left': (280, 246, 526, 331),
    'right': (604, 258, 822, 345),
}

# Mean R/G/B, weighted light percentiles, standard deviation and
# proportion with mean RGB above 229. Rounded to 0.1.
OBSERVED = np.array([
    [30.1, 46.7, 68.5, 18.7, 46.0, 68.3, 13.9, 0.0],
    [177.5, 182.7, 182.6, 140.2, 184.1, 215.4, 24.3, 0.0],
    [184.0, 188.6, 189.7, 136.0, 190.5, 234.1, 28.9, 6.9],
    [170.6, 180.1, 186.3, 95.0, 181.9, 251.4, 50.4, 20.9],
    [171.6, 180.4, 185.6, 63.3, 200.6, 253.4, 64.1, 26.8],
])


def sample(path, moving=False):
    with Image.open(path) as source:
        size = (512, 341) if moving else (1024, 682)
        if source.size != size:
            raise ValueError(f"Use {size} library without the toolbar")
        rgba = np.asarray(source.convert("RGBA"))
    result = []
    for name, (x0, y0, x1, y1) in SAMPLES.items():
        if moving:
            x0, y0, x1, y1 = (round(a / 2) for a in (x0, y0, x1, y1))
        crop = rgba[y0:y1, x0:x1]
        if crop[..., 3].min() != 255:
            raise ValueError(f"Empty area in {name} at {path}")
        rgb = crop[..., :3].astype(float)
        y = rgb @ np.array([.2126, .7152, .0722])
        result.append([*rgb.mean((0, 1)), *np.percentile(y, [5, 50, 95]),
                       y.std(), 100 * (rgb.mean(axis=-1) > 229).mean()])
    return np.array(result)


def report(name, rows):
    print(name, "mean RGB, p05 p50 p95, standard deviation, bright %")
    for label, row in zip(SAMPLES, rows):
        print(f"{label:<8}", ' '.join(f"{x:5.1f}" for x in row))
    delta = np.abs(rows[:3] - OBSERVED[:3])
    print("West/centre/upper mean errors. RGB %.2f, median %.2f, bright %.2f pp" %
          (delta[:, :3].mean(), delta[:, 4].mean(), delta[:, 7].mean()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, help="Local 1702 source for verification")
    parser.add_argument("--moving", type=Path, help="Matched 512 x 341 software motion frame")
    parser.add_argument("--check", action="store_true", help="Require clear-sky daytime tolerances")
    parser.add_argument("images", nargs="+", type=Path)
    args = parser.parse_args()
    if args.moving and len(args.images) != 1:
        parser.error("Supply one still image to compare with the motion frame")
    if args.reference:
        rows = sample(args.reference)
        np.testing.assert_allclose(rows, OBSERVED, atol=.051, rtol=0)
        report("SCU 1702", rows)
    for path in args.images:
        still = sample(path)
        report(path.name, still)
        if args.check:
            # Allow fine detail, actor shadows and small driver differences.
            # Old median errors exceeded 45 levels in each of these areas.
            np.testing.assert_allclose(still[:3, 4], OBSERVED[:3, 4], rtol=0, atol=10)
            np.testing.assert_allclose(still[:3, :3], OBSERVED[:3, :3], rtol=0, atol=10)
            np.testing.assert_allclose(still[:, 7], OBSERVED[:, 7], rtol=0, atol=6)
        if args.moving:
            motion = sample(args.moving, moving=True)
            report(args.moving.name, motion)
            diff = np.abs(still - motion)
            print("West/centre/upper motion vs still mean RGB %.2f; median deltas" %
                  diff[:3, :3].mean(), np.round(diff[:3, 4], 1))
            if args.check:
                np.testing.assert_allclose(motion[:3, 4], still[:3, 4], rtol=0, atol=10)
                np.testing.assert_allclose(motion[:3, :3], still[:3, :3], rtol=0, atol=10)


if __name__ == "__main__":
    main()
