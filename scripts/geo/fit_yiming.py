"""Optional offline check of the louvers visible in the Mingyuan photos.

Use locally authorized SCU study views (not distributed). The central
crop must remain 970 px wide, with the original top and no lateral crop.
Pass front, up and left file paths in the order used by data/mingyuan.json.
The check never downloads images and prints numerical observations only.
"""
from argparse import ArgumentParser
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.signal import find_peaks

eye = np.array([103.3932, 1.7192, 361.6022])
targets = [[113.0381, 4.3515, 354.9654], [109.5115, 11.2516, 357.64],
           [108.3046, -3.5092, 351.9823]]
base = np.array([101.40, 326.64])
u = np.array([150.42, 290.17])-base
u /= np.linalg.norm(u)
normal = np.array([-u[1], u[0]])


def rectify(image, target, s, y):
    """Read horizontal and vertical strips on the outside face of the fins."""
    direction = target-eye
    direction /= np.linalg.norm(direction)
    right = np.cross(direction, [0, 1, 0])
    right /= np.linalg.norm(right)
    up = np.cross(right, direction)
    x, h = np.meshgrid(s, y)
    coords = base+x.reshape(-1, 1)*u+.86*normal
    r = np.column_stack([coords[:, 0], h.ravel(), coords[:, 1]])-eye
    k = (325/np.tan(np.radians(97.125/2)))/(r@direction)
    screen = [325-(r@up)*k, 485+(r@right)*k]
    return map_coordinates(image, screen, order=1, cval=np.nan).reshape(x.shape)


def bands(image, target):
    y = np.arange(.3, 22.21, .01)
    strip = rectify(image, target, np.arange(0, 3, .03), y)
    # Use only complete rows at the top and bottom of the photograph.
    valid = np.isfinite(strip).all(axis=1)
    mean = strip[valid].mean(axis=1)
    signal = gaussian_filter1d(mean, 2)-gaussian_filter1d(mean, 16)
    peaks = find_peaks(signal, prominence=10, distance=206)[0]
    return y[valid][peaks].round(2)


def fins(image, target):
    for level in [2.6, 9.45, 13.5, 17.2]:
        strip = rectify(image, target, np.arange(-1.32, 9.88, .01),
                        np.arange(level, level+1.63, .03))
        if not np.all(np.isfinite(strip)):
            continue
        mean = strip.mean(axis=0)
        peaks = find_peaks(mean-gaussian_filter1d(mean, 10), prominence=11,
                           distance=24)[0]
        if len(peaks)>8:
            yield level, len(peaks), round(float(np.median(np.diff(peaks))*.01), 3)


def contrast(image, target):
    """Compare lit edges and recesses, not individual pixels or exposures.
    Average vertically within a storey before taking the horizontal spread.
    The link hides some of the strips lower down, so use just the two
    upper storeys and skip regions outside the reference field of view.
    """
    for height in (13.5, 17.2):
        readings = []
        for start, end in [(.66, 3.54), (3.54, 5.7), (6.06, 9.51), (10, 14.76), (14.78, 21.56)]:
            band = rectify(image, target, np.arange(start, end, .01),
                           np.arange(height, height+1.6, .025))
            if np.isfinite(band).all():
                readings.append(f'{start}m {band.mean():.1f}/{band.mean(axis=0).std():.1f}')
        print('Level', height, 'G mean/SD', ' | '.join(readings))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--contrast', action='store_true', help='Front view(s) only, report green channel')
    parser.add_argument('views', type=Path, nargs='+')
    args = parser.parse_args()
    if not args.contrast and len(args.views) != 3:
        parser.error('supply front, up and left views')
    for i, path in enumerate(args.views):
        with Image.open(path) as im:
            assert im.width == 970 and 500 <= im.height <= 650
            if args.contrast:
                print(path.name)
                contrast(np.asarray(im.convert('RGB').getchannel('G'), dtype=float), targets[0])
                continue
            data = np.asarray(im.convert('L'), dtype=float)
        aim = targets[i]
        print('Bands (m)', bands(data, aim))
        print('Height / peaks / median pitch (m)', list(fins(data, aim)))
