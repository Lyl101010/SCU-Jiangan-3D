"""Check paint and rubber under the same 1039 x 693 camera as fit_track.
Use locally held images from either source, never copy them into the site.
"""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from fit_track import study, solve, marks, ground


def profiles(fit):
    # Estimate the projected normal by differentiating the distance to
    # the measured lane line. Its length converts pixels to lane widths.
    x, y, k = marks.T

    def radial(dx, dy):
        u, z = ground(fit, x+dx, y+dy).T
        return np.hypot(u, np.maximum(z, 0))-fit[-1]-k

    grad = 5*np.array([radial(.1, 0)-radial(-.1, 0),
                       radial(0, .1)-radial(0, -.1)])
    slope = np.linalg.norm(grad, axis=0)
    centre = np.array([x, y])-grad*radial(0, 0)/slope**2
    offset = np.arange(-16, 16.01, .2)
    coords = centre[:, :, None]+(grad/slope)[:, :, None]*offset
    width, height = study['viewport']
    valid = (1/slope > 68) & (coords[0].min(1) > 1) & (coords[0].max(1) < width-1)
    valid &= (coords[1].min(1) > 465) & (coords[1].max(1) < height-1)
    return coords[:, valid], offset, slope[valid]


def widths(image, scans):
    (x, y), offset, slope = scans
    v = map_coordinates(image[..., 1], [y-.5, x-.5], order=1)
    high = v[:, abs(offset) < 4].max(axis=1)
    low = np.median(v[:, abs(offset) > 9], axis=1)
    hits = (v > ((low+high)/2)[:, None]) & (abs(offset) < 10)[None, :]
    valid = (high-low > 65) & (np.sum(np.diff(hits.astype(int), axis=1) > 0, axis=1) == 1)
    mid = (offset*hits).sum(axis=1)/np.maximum(1, hits.sum(axis=1))
    cm = 20*hits.sum(axis=1)*slope*study['lane']*study['scale']
    return np.c_[cm, mid, high, low], valid


def rubber(fit):
    # Leave white curves, tangents, yellow markings and their edges out.
    width, height = study['viewport']
    y, x = np.mgrid[488:height, 0:width]
    u, z = ground(fit, x.ravel()+.5, y.ravel()+.5).T.reshape(2, *x.shape)
    r = np.hypot(u, np.maximum(0, z))-fit[-1]
    d = u-fit[-1]
    valid = (r > 0) & (r < 7.95) & (abs(r-np.rint(r)) > .095)
    valid &= (abs(d-np.rint(d)) > .095) & (abs(z-4.62) > .21)
    return [(a, (y >= a) & (y < a+45) & valid) for a in (505, 548, 596, 645)]


def compare_pair(names):
    if len(names) != 2:
        raise ValueError('Specify one stationary and one moving image')
    fit = solve(study['radius']/study['lane'], True)
    width, height = study['viewport']
    row, col = np.mgrid[400:height, 0:width]
    x, z = ground(fit, col.ravel()+.5, row.ravel()+.5).T.reshape(2, *row.shape)
    r = np.hypot(x, np.maximum(z, 0))-fit[-1]
    masks = {
        'grass': (r < -1) & (r > -12) & (row > 425),
        'lanes': (r > 2.3) & (r < 6.7) & (abs(r-np.rint(r)) > .18) & (row > 548),
        'paint': (r > 1.5) & (r < 7.5) & (abs(r-np.rint(r)) < .009) & (row > 545)
    }
    pictures = []
    for i, name in enumerate(names):
        with Image.open(name) as image:
            rgb = image.convert('RGB')
            if list(image.size) != study['viewport']:
                ratio = min(image.width/width, image.height/height)
                if i == 0 or ratio >= 1 or max(image.width-ratio*width, image.height-ratio*height) > 2:
                    raise ValueError(f'unexpected viewport {name} {image.size}')
                # Compare at CSS size, approximating the browser upsampling.
                rgb = rgb.resize((width, height), Image.Resampling.BILINEAR)
            pictures.append(np.asarray(rgb, dtype=float)[400:])
    for key, mask in masks.items():
        a, b = (pic[mask] for pic in pictures)
        print(key, len(a), np.median(a, axis=0), np.median(b, axis=0),
              'mean absolute channel error', round(np.abs(a-b).mean(), 2))


def report(names):
    fit = solve(study['radius']/study['lane'], True)
    scans, strips = profiles(fit), rubber(fit)
    values = []
    for name in names:
        with Image.open(name) as raw:
            if list(raw.size) != study['viewport']:
                raise ValueError(f'{name} must have size {study["viewport"]}')
            image = np.asarray(raw.convert('RGB'), dtype=float)
        values.append(widths(image, scans))
        rgb = image[488:]
        tone = rgb @ [.2126, .7152, .0722]
        fine = tone-gaussian_filter(tone, 1.1)
        print(name, 'y start / n / RGB / Y10,50,90 / fine SD')
        for row, keep in strips:
            print(row, keep.sum(), np.median(rgb[keep], axis=0),
                  np.percentile(tone[keep], [10, 50, 90]).round(1),
                  round(np.std(fine[keep]), 1))
    use = np.logical_and.reduce([valid for _, valid in values])
    print('Matched', use.sum(), 'of', use.size, 'lines. Median equivalent cm, centre px, green peak and base.')
    for name, (array, _) in zip(names, values):
        print(name, np.median(array[use], axis=0).round(2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pictures', nargs='+', type=Path)
    parser.add_argument('--pair', action='store_true', help='Compare two isolated renders')
    args = parser.parse_args()
    if args.pair:
        compare_pair(args.pictures)
    else:
        report(args.pictures)
