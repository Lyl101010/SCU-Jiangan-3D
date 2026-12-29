"""Check the library-side lawn in the 1000 × 667 lakeSummer afternoon view.

The colour windows span broad areas of turf under the three broadleaf
trees. The upper patch covers the gentler grass, the lower one the steep
sunlit fringe and its tufts. The printed values are screen colours, not
estimates of material reflectance. No photograph is distributed.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# SCU 35780. R, G, B, Y, P18, P82. Exclusive upper ends of the windows.
REFERENCE = np.array([
    [124.75, 132.41, 10.93, 122.01, 103.28, 148.46],
    [81.79, 116.94, 5.45, 101.42, 65.33, 128.31],
    [159.12, 144.79, 15.32, 138.49, 117.84, 159.66],
])


def sample(path):
    with Image.open(path) as image:
        if image.size != (1000, 667):
            raise ValueError(f'{path}: use the 1000 × 667 lakeSummer view')
        pixels = np.asarray(image.convert('RGBA'), dtype=float)
    bands = []
    for start, end in [(482, 491), (482, 486), (486, 491)]:
        patch = pixels[start:end, 262:389]
        if patch[:, :, 3].min() < 240:
            raise ValueError(f'{path}: missing lawn pixels')
        rgb = patch[:, :, :3]
        y = rgb @ np.array([.2126, .7152, .0722])
        bands.append([*rgb.mean(axis=(0, 1)), y.mean(), *np.percentile(y, (18, 82))])
    return np.asarray(bands)


def assess(path, check=False):
    data = sample(path)
    error = np.abs(data - REFERENCE)
    colour = error[0, :3].mean()
    print(path.name, 'RGB / Y / P18 / P82', data[0].round(1),
          'upper and lower Y', data[1:, 3].round(1), 'RGB MAE', round(colour, 2))
    if check:
        if colour > 16 or error[0, 3] > 9 or error[1:, 3].max() > 15:
            raise ValueError(f'{path}: check the bank exposure and colour')
        if error[0, 4:].max() > 17 or data[2, 3] - data[1, 3] < 22:
            raise ValueError(f'{path}: verify the light on the upper and lower slope')
        if data[1, 1] <= data[1, 0] or data[2, 0] < data[2, 1] - 15:
            raise ValueError(f'{path}: check green crest and warm fringe')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='Local SCU 35780 photograph')
    parser.add_argument('--check', action='store_true', help='Check a still summer afternoon')
    parser.add_argument('frames', type=Path, nargs='+')
    args = parser.parse_args()
    if args.reference:
        np.testing.assert_allclose(sample(args.reference), REFERENCE, atol=.006, rtol=0)
    for frame in args.frames:
        assess(frame, args.check)
