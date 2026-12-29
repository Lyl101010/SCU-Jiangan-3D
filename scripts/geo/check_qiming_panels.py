"""Compare Qiming A's panel grid and light in the 1024 x 682 square view.

Run npm test for the six built markers. Use a local copy of SCU 34851
only if already available. No input image or texture is ever written.
The shoulder of the lecture hall is reported separately: its real shadow
line depends on the sun angle. No EXIF timestamp is present in 34851.
"""
from argparse import ArgumentParser
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates

from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
VIEWPORT = (1024, 682)
MARKS = ('rear', 'corner', 'rearDrop', 'inset', 'low', 'lowInset')
STEP = .025
# Windows common to the built and photographed elevations. Do not sample
# the temporary blue tents, foreground people, street furniture or signs.
BOXES = {
    'end': ((296, 285, 320, 337), (332, 252, 403, 346), (334, 359, 404, 492)),
    'corner': ((425, 225, 449, 301), (424, 319, 450, 487)),
    'return': ((459, 273, 468, 464),),
    'bays': ((484, 278, 516, 472), (524, 313, 570, 477), (638, 397, 666, 465)),
    'terrace': ((585, 361, 616, 394),),
    'clay': ((692, 456, 720, 481), (723, 463, 756, 483)),
    'hall': ((786, 469, 823, 489), (848, 457, 891, 474))
}
# A second set of non-overlapping areas towards the far side or top of
# each material. Thin glints, perspective and the window spacing vary.
HOLDOUT = {
    'end': ((361, 233, 401, 249), (333, 349, 393, 357)),
    'bays': ((519, 286, 545, 308), (628, 411, 637, 465), (578, 432, 634, 473)),
    'clay': ((690, 484, 737, 492), (682, 458, 691, 483)),
    'terrace': ((585, 394, 611, 398), (591, 357, 603, 361))
}


def wall():
    """Rectify the photograph independently from the renderer lens."""
    built = json.loads((ROOT / 'artifacts/qiming-markers.json').read_text())
    points = json.loads((ROOT / 'data/qiming.json').read_text())['qiming']['marks']
    xyz = np.array([built[k] for k in MARKS])
    pixels = np.array([points[k] for k in MARKS])
    rear, corner = xyz[:2]
    across = (corner - rear) / np.linalg.norm(corner - rear)
    uv = np.column_stack(((xyz - rear) @ across, xyz[:, 1], np.ones(len(MARKS))))
    m = len(MARKS)
    system = np.zeros((2*m, 8))
    system[:m, :3] = system[m:, 3:6] = uv
    system[:m, 6:] = -uv[:, :2] * pixels[:, 0:1]
    system[m:, 6:] = -uv[:, :2] * pixels[:, 1:]
    coeff, _, rank, _ = np.linalg.lstsq(system, pixels.T.ravel(), rcond=None)
    if rank != 8:
        raise ValueError('Insufficient control points on the plane')
    homography = np.r_[coeff, 1.].reshape(3, 3)
    fit = uv @ homography.T
    error = np.linalg.norm(fit[:, :2]/fit[:, 2:] - pixels, axis=1)
    if error.max() > 2:
        raise ValueError(f'Check the panel corners in SCU 34851: {error}')
    print('Plane residuals (px)', error.round(2))
    return rear, across, homography


def spacing(gray, plane, source, box):
    rear, across, homography = plane
    x0, y0, x1, y1 = box
    yy, xx = np.mgrid[y0:y1:STEP, x0:x1:STEP]
    if source:
        p = np.stack((xx, yy, np.ones_like(xx)), axis=-1) @ homography.T
        xy = p[..., :2]/p[..., 2:]
    else:
        lens = PlazaLens('qiming', *VIEWPORT)
        p = rear + across * xx[..., None]
        p[..., 1] = yy
        xy = lens.project(p - lens.eye)
    field = map_coordinates(gray, [xy[..., 1]-.5, xy[..., 0]-.5], order=1)
    readings = []
    for axis in (0, 1):
        line = field.mean(axis=axis)
        contrast = gaussian_filter1d(line, 19) - gaussian_filter1d(line, 1)
        n = 8192
        spectrum = np.abs(np.fft.rfft(contrast * np.hanning(len(line)), n)) * (4/len(line))
        frequencies = np.fft.rfftfreq(n, d=STEP)
        # Search around the apparent course size and its first harmonic.
        i = np.argmax(spectrum * ((frequencies > .39) & (frequencies < 3.8)))
        readings.append((1/frequencies[i], spectrum[i]))
    return np.array(readings)


def sample(data, regions):
    values = []
    for name, boxes in regions.items():
        area = np.vstack([data[y:v, x:u].reshape(-1, 4) for x, y, u, v in boxes])
        if np.any(area[:, 3] < 250):
            raise ValueError(f'{name} includes pixels outside the model')
        rgb = area[:, :3]
        light = rgb @ [.2126, .7152, .0722]
        values.append([light.mean(), *rgb.mean(axis=0), *np.percentile(light, [10, 90])])
    return np.array(values)


def check_sunny(image, regions, extra, pitch):
    """Guard the 1024 x 682 clear daytime view only. SCU 34851 and D742."""
    reference = np.array([224.45, 34.06, 90.61, 58.01, 26.12, 39.70])
    other = np.array([223.7, 56.4, 39.9, 25.1])
    colour_error = np.abs(regions[:-1, 0] - reference)
    other_error = np.abs(extra[:, 0] - other)
    print('Clear view absolute Y errors', colour_error.round(2), other_error.round(2))
    if colour_error.mean() > 7 or other_error.mean() > 9 or colour_error.max() > 15:
        raise ValueError('Check Qiming daylight, especially the return and terrace')
    # The hall projects over the lake. Its sunny end depends on the time
    # of day, so only require that it is lighter than the bays in shade
    # and darker on average than the previous fully lit moving pass.
    if not regions[3, 0] + 15 < regions[-1, 0] < 154:
        raise ValueError('Check the projected shadow on the auditorium')
    if np.any(np.abs(pitch[..., 0] - [1.212, .622]) > [.045, .025]):
        raise ValueError('End panel spacing is inconsistent')
    if np.any((pitch[..., 1] < [.55, 1.1]) | (pitch[..., 1] > [2.3, 4.2])):
        raise ValueError('End panel joints are too faint or too strong')

    # Detect the two old one-pixel lines on the gold face. Follow the
    # notch above the recessed glass and check the outer fold separately.
    y = np.arange(255, 340)
    x = np.rint(np.interp(y, [247, 340], [328.3, 325.9])).astype(int)
    notch = np.stack([.5 * (image[y, x+t-2] + image[y, x+t+2]) - image[y, x+t]
                      for t in (-1, 0, 1)], axis=1).max(axis=1)
    edge = .5 * (image[211:461, 413] + image[211:461, 415]) - image[211:461, 414]
    lines = np.array([np.percentile(a, 90) for a in (notch, edge)])
    print('Notch and outside edge excess darkness (P90)', lines.round(2))
    if np.any(lines > 19):
        raise ValueError('Check for faces visible through the gold panel')


def report(path, plane, source=False, show_rgb=False, check=False):
    with Image.open(path) as image:
        if image.size != VIEWPORT:
            raise ValueError(f'Expected the calibrated 1024 x 682 view at {path}')
        rgba = np.asarray(image.convert('RGBA'), float)
    gray = rgba[..., :3] @ [.2126, .7152, .0722]
    main, other = sample(rgba, BOXES), sample(rgba, HOLDOUT)
    print(path.name)
    if source or show_rgb:
        print('area         Y     R     G     B     P10    P90')
        for name, row in zip(BOXES, main):
            print(f'{name:9}', ' '.join(f'{v:6.2f}' for v in row))
    print('Y', main[:, 0].round(1), 'held out', other[:, 0].round(1))
    pitch = np.array([spacing(gray, plane, source, r)
                      for r in ((1., 16.45, 22.85, 25.52), (10.8, 3.4, 22.75, 25.5),
                                (10.8, 3.4, 22.75, 15.4))])
    print('Width and height (m)', pitch[..., 0].round(3).tolist())
    print('Line strength', pitch[..., 1].round(2).tolist())
    if check:
        check_sunny(gray, main, other, pitch)
    return main, other, pitch


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--reference', type=Path)
    parser.add_argument('--rgb', action='store_true')
    parser.add_argument('--check', action='store_true',
                        help='Require the daylight and panel ranges for the clear Qiming view')
    parser.add_argument('renders', nargs='+', type=Path)
    args = parser.parse_args()
    model = wall()
    print('Areas', *BOXES, 'held out', *HOLDOUT)
    if args.reference:
        target, extra, joint = report(args.reference, model, True)
    for path in args.renders:
        current, check, line = report(path, model, show_rgb=args.rgb, check=args.check)
        if args.reference:
            for desc, a, b in [('classroom', current[:-1], target[:-1]), ('holdout', check, extra)]:
                print(desc, 'mean abs Y / RGB', round(np.abs(a[:, 0]-b[:, 0]).mean(), 2),
                      round(np.abs(a[:, 1:4]-b[:, 1:4]).mean(), 2))
