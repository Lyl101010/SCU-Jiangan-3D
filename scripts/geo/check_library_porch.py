"""Courtyard eaves at the fixed library view, 1024 by 682.

Use the local SCU 1702 photograph as the reference. No image is copied.
Samples avoid foreground leaves, people and the two thin foreground posts.
Half-resolution motion frames are sampled at the same angular coordinates.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

EDGES = [(263, 284), (293, 303), (308, 319), (324, 333), (337, 346)]
WINDOWS = {
    'exposed': [(231, 250, 418, 428), (268, 284, 434, 442), (309, 319, 434, 442)],
    'upper': [(264, 280, 419, 427), (299, 316, 420, 428), (327, 342, 422, 429)],
    'lower': [(328, 341, 435, 443), (350, 367, 436, 444), (382, 397, 437, 445)],
    'returns': [(296, 309, 408, 414), (313, 325, 404, 413)],
    'glass': [(267, 280, 450, 459), (321, 334, 452, 466), (345, 358, 452, 466), (383, 394, 451, 465)],
}


def read(path):
    with Image.open(path) as im:
        if im.size not in [(1024, 682), (512, 341)]:
            raise ValueError(f'Unexpected pose size {path} {im.size}')
        rgb = np.asarray(im.convert('RGB').resize((1024, 682), Image.Resampling.BILINEAR), float)
    light = rgb @ np.array([.2126, .7152, .0722])
    # First dark row under the fascia. The joint between courses is higher.
    edge = np.array([432 + np.argmin(np.diff(np.median(light[431:450, a:b], axis=1)))
                     for a, b in EDGES])
    windows = {key: np.array([np.median(light[y:v, x:u]) for x, u, y, v in boxes])
               for key, boxes in WINDOWS.items()}
    return edge, windows


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, required=True)
    parser.add_argument('renders', type=Path, nargs='+')
    args = parser.parse_args()
    reference, samples = read(args.reference)
    print('median luminance by region', *WINDOWS)
    print('SCU 1702', *reference, '|', *(round(v.mean(), 1) for v in samples.values()))
    for name in args.renders:
        edge, light = read(name)
        loss = [np.abs(light[k] - samples[k]).mean() for k in WINDOWS]
        print(name.name, *edge, '|', *(round(v.mean(), 1) for v in light.values()))
        print('mean absolute errors, pixels', round(np.abs(edge-reference).mean(), 2),
              'light', *(round(e, 2) for e in loss), 'average', round(np.mean(loss), 2))


if __name__ == '__main__':
    main()
