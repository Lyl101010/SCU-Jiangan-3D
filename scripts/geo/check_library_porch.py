"""Courtyard eaves at the fixed library view, 1024 by 682.

Optional local SCU 1702 reference verifies aggregate readings. No image is copied.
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


# Patch means in the triangular side glazing above the two stone courses.
# Read the opaque render over the same crop as the original oblique glass.
CANOPY = [(370, 383, 398, 392), (363, 395, 396, 404),
          (347, 405, 375, 416), (378, 405, 400, 417)]
# Observations from the published front view. Light levels are computed
# directly on encoded 8-bit sRGB, not linear radiance or physical lux.
ROWS = np.array([445, 445, 446, 446, 446])
TRIM = np.array([65.66, 63.98, 63.66, 60.20, 42.78])
LEVELS = {
    'exposed': [144.08, 155.58, 151.00],
    'upper': [63.15, 48.22, 39.23],
    'lower': [61.86, 43.14, 22.93],
    'returns': [62.70, 49.45],
    'glass': [17., 22.30, 4.11, 1.],
}
SIDE = np.array([[86.66, 89.71, 89.40, 16.91], [55.72, 47.75, 43.71, 18.73],
                 [40., 37.98, 37.69, 11.34], [61.72, 53.22, 50.41, 15.26]])


def read(path):
    with Image.open(path) as im:
        if im.size not in [(1024, 682), (512, 341)]:
            raise ValueError(f'Unexpected pose size {path} {im.size}')
        frame = im.convert('RGBA').resize((1024, 682), Image.Resampling.BILINEAR)
        if frame.getchannel('A').crop((225, 380, 402, 470)).getextrema() != (255, 255):
            raise ValueError(f'Unexpected transparent pixels over the porch in {path}')
        rgb = np.asarray(frame.convert('RGB'), float)
    light = rgb @ np.array([.2126, .7152, .0722])
    # First dark row under the fascia. The joint between courses is higher.
    edge = np.array([432 + np.argmin(np.diff(np.median(light[431:450, a:b], axis=1)))
                     for a, b in EDGES])
    windows = {key: np.array([np.median(light[y:v, x:u]) for x, u, y, v in boxes])
               for key, boxes in WINDOWS.items()}
    side = np.array([[*rgb[y:v, x:u].mean(axis=(0, 1)), light[y:v, x:u].std()]
                     for x, y, u, v in CANOPY])
    # One unshaded row on the coping reads as a white line. Keep the
    # five row medians separate instead of pooling all pixels here.
    trim = np.median(light[413:418, 274:320], axis=1)
    return edge, windows, side, trim


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path, help='Local SCU 1702 front view')
    parser.add_argument('--check', action='store_true', help='Check summer daylight frames')
    parser.add_argument('renders', type=Path, nargs='+')
    args = parser.parse_args()
    if args.reference:
        rows, levels, canopy, trim = read(args.reference)
        np.testing.assert_allclose(trim, TRIM, atol=.0051, rtol=0)
        np.testing.assert_array_equal(rows, ROWS)
        for key in WINDOWS:
            np.testing.assert_allclose(levels[key], LEVELS[key], atol=.0051, rtol=0)
        np.testing.assert_allclose(canopy, SIDE, atol=.0051, rtol=0)
    print('median luma by region', *WINDOWS)
    print('SCU 1702', *ROWS, '|', *(round(np.mean(LEVELS[k]), 1) for k in WINDOWS))
    for name in args.renders:
        edge, light, side, trim = read(name)
        loss = np.array([np.abs(light[k] - LEVELS[k]).mean() for k in WINDOWS])
        colour = np.abs(side[:, :3] - SIDE[:, :3])
        contrast = np.abs(side[:, 3] - SIDE[:, 3])
        print(name.name, *edge, '|', *(round(v.mean(), 1) for v in light.values()))
        print('mean absolute errors, pixels', round(np.abs(edge-ROWS).mean(), 2),
              'light', *(round(e, 2) for e in loss), 'average', round(np.mean(loss), 2))
        print('side glazing, mean absolute errors in RGB and luma deviation',
              round(colour.mean(), 2), round(contrast.mean(), 2))
        print('brightest median across the shaded coping', round(trim.max(), 2))
        if args.check:
            np.testing.assert_allclose(trim, TRIM, atol=32, rtol=0, err_msg=f'{name} coping')
            # A motion pixel spans two source rows. Check each interval and
            # each patch group so a good average cannot hide a missing course.
            np.testing.assert_allclose(edge, ROWS, atol=2, rtol=0, err_msg=str(name))
            if loss.mean() > 10 or loss.max() > 15:
                raise SystemExit(f'{name} porch levels {loss.round(1)}')
            # Keep the canopy's upper sky reflection and the ribs below it.
            if colour.mean() > 11 or colour.max() > 21 or contrast.mean() > 9:
                raise SystemExit(f'{name} side glazing {side.round(1)}')


if __name__ == '__main__':
    main()
