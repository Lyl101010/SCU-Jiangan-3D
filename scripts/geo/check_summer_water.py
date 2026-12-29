"""SCU 35780 summer afternoon. Compare colour and contrast in eight
water-only windows at the calibrated lens. No photograph is distributed.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np

from measure_lake import evaluate, summer

# Display RGB, luma, broad and fine contrast. Only an image comparison;
# the time of the original exposure cannot determine wave heights.
REFERENCE = np.array([
    [121.4, 138.0, 131.7, 134.0, 24.3, 8.2],
    [103.4, 141.5, 170.8, 135.5, 14.2, 6.3],
    [107.9, 137.9, 168.5, 133.7, 3.0, 5.8],
    [125.4, 148.5, 164.1, 144.7, 3.9, 6.5],
    [93.5, 125.5, 153.7, 120.7, 13.3, 10.8],
    [77.4, 110.7, 134.4, 105.3, 4.6, 17.4],
    [62.4, 99.3, 141.0, 94.5, 7.7, 14.1],
    [33.6, 72.4, 120.3, 67.6, 8.4, 16.8],
])
assert list(summer) == ['grove', 'opening', 'qiming', 'hall', 'centre', 'left', 'right', 'front']


def sample(path):
    return evaluate(path, 'lakeSummer')[:, :6]


def assess(path, check=False):
    current = sample(path)
    dif = current-REFERENCE
    errors = np.abs(dif)
    colour, light = errors[:, :3].mean(), errors[:, 3].mean()
    print(path.name, 'RGB / Y / broad / fine MAE',
          np.round([colour, light, *errors[:, 4:].mean(axis=0)], 2))
    print('  Y changes', np.round(dif[:, 3], 1), 'Qiming red change', round(dif[2, 0], 1))
    print('  nearest contrast', np.round(current[-3:, 5], 2))
    if check:
        if colour > 8 or light > 6 or errors[:, 3].max() > 16:
            raise ValueError(f"{path}: check the far bank and the open water")
        if errors[2, 0] > 18 or errors[-3:, 3].max() > 7:
            raise ValueError(f"{path}: orange reflection or dark foreground")
        if not np.all((current[-3:, 5] > 9) & (current[-3:, 5] < 22)):
            raise ValueError(f"{path}: missing or excessive contrast of nearby crests")


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='Local 1000 × 667 SCU 35780 photograph')
    parser.add_argument('--check', action='store_true', help='Validate summer afternoon at lakeSummer')
    parser.add_argument('frames', type=Path, nargs='+')
    args = parser.parse_args()
    if args.reference:
        np.testing.assert_allclose(sample(args.reference), REFERENCE, atol=.051, rtol=0)
    for frame in args.frames:
        assess(frame, args.check)
