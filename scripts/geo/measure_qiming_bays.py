"""Screen-space estimates for the repeated bays of Qiming A in SCU 40421.

Use the full-size public photograph locally. Exclude the obstructed western
end, the blank bay, the two stair strips and the lit lamps at the foot.
These are apparent widths (including reveals), not facade survey data.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image


def read_band(crop, top, bottom, clay=False):
    pixels = crop[top:bottom].mean(axis=0)
    # The dark glass is distinguished from the unlit red wall by hue.
    values = pixels[:, 0] - pixels[:, 2] if clay else pixels[:, 0]
    repeat = range(39, 50)
    scores = [np.corrcoef(values[:-i], values[i:])[0, 1] for i in repeat]
    pitch = repeat[np.argmax(scores)]
    low, high = np.percentile(values, [20, 80])
    dark = values < (low + high) * .5
    # One-pixel noise and partial bays at the edges are excluded.
    dark = np.convolve(dark.astype(int), np.ones(3), mode="same") >= 2
    edges = np.flatnonzero(dark[1:] != dark[:-1]) + 1
    lengths = np.diff(edges)
    openings = lengths[dark[edges[:-1]]]
    openings = openings[(openings > 2) & (openings < .83 * pitch)]
    first = np.median(openings[openings > .24 * pitch])
    second = np.median(openings[openings <= .24 * pitch]) if clay else 0
    print(f"rows {top}–{bottom-1}, period {pitch}, correlation {max(scores):.2f}, "
          f"full {first:g} ({first/pitch:.2f}), narrow {second:g} ({second/pitch:.2f})")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    args = parser.parse_args()
    with Image.open(args.original) as photo:
        if photo.size != (8267, 5511):
            raise ValueError("Use the original 8267 × 5511 view of Mingyuan Lake")
        # Ten visible periods, using a common sensor origin across floors.
        span = np.array(photo.crop((4675, 3049, 5102, 3373)).convert("RGB"), float)
        # Frequency estimate for the narrow strip between the two types
        # of masonry. Leave both stairwell returns outside the sample.
        strip = np.array(photo.crop((4390, 3194, 5210, 3210)).convert("RGB"), float)
        end = np.array(photo.crop((5155, 3049, 5245, 3373)).convert("RGB"), float)
    row = strip[:, :, 0].mean(axis=0)
    spectrum = np.abs(np.fft.rfft(row - row.mean()))
    print("fourth-floor strip, cycles over 820 px:", np.argmax(spectrum[2:])+2)
    for a, b in [(54, 69), (95, 116), (205, 221), (247, 274), (297, 318)]:
        read_band(span, a, b, a >= 200)
        if a >= 200:
            tone = end[a:b].mean(axis=0)
            # Across the blank bay, last window, jamb and dark stairwell.
            print("  last four R-B means", [round(float((tone[i:j, 0]-tone[i:j, 2]).mean()), 1)
                                             for i, j in [(0, 24), (33, 43), (50, 60), (70, 90)]])
