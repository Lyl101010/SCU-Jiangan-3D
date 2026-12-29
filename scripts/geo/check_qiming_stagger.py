"""Check the offset of adjacent storeys on Qiming A's lake elevation.

Read existing SCU 40421 and 34851 files locally. No photos are required for
the build. Only the views themselves, not rectified copies, are sampled.
The optional --render is the 1024 x 682 sunny square view, without labels.
"""
from argparse import ArgumentParser
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, median_filter

from check_qiming_panels import BOXES, HOLDOUT, ROOT, VIEWPORT
from plaza_lens import PlazaLens

PITCH = (136.48 - 5.65) / 37.5
LUMA = np.array([.2126, .7152, .0722])


def span(row, centre, ratio):
    """Contiguous light masonry around one raised edge in a near-normal view."""
    line = median_filter(row, 3)[1:-1]
    low, high = np.sort(line)[[11, 47]]
    mid = low + ratio * (high - low)
    peak = max(range(18, 35), key=lambda k: sum(line[k-1:k+2]))
    a = b = peak
    while a > 0 and line[a-1] > mid:
        a -= 1
    while b < len(line) - 1 and line[b+1] > mid:
        b += 1
    if not a or b == len(line)-1 or line[peak] <= mid:
        return np.full(3, np.nan)
    # Subpixel crossing from the two adjacent columns.
    left = a + (mid-line[a]) / (line[a]-line[a-1])
    right = b + (line[b]-mid) / (line[b]-line[b+1])
    origin = round(centre) - centre - 30
    return np.array([origin + (left+right)/2, origin + peak, right-left])


def transoms(image, markers):
    """Window rails between two slab centres. Reduce sensitivity to the
    camera pitch by measuring the two storeys in separate halves. The
    leading pier of a full window is the control, the trailing one is +1.
    """
    # Stay clear of the edge of the terrace and the end of the wall.
    x0 = np.array([x for i, x in markers if i+1 < 6.5 or 10.5 < i <= 36.5])
    # Work in the original pixels, excluding both jambs and the mullion.
    gray = np.asarray(image.crop((3500, 3040, 5400, 3210)))[..., :3] @ LUMA
    for storey in range(2):
        x = x0 + 22 - 13.43*storey
        top = 3059 + (x-3634)*.006 + 52.1*storey
        xx = x[:, None, None] + np.r_[-8:-2, 3:9][None, None, :]
        yy = top[:, None, None] + np.arange(69)[None, :, None]
        patch = map_coordinates(gray, np.broadcast_arrays(yy-3040, xx-3500), order=1)
        for group in np.array_split(patch, 2):
            profile = np.median(group, axis=0).mean(axis=1)

            def crest(a, b):
                i = a + np.argmax(profile[a:b])
                if i == a or i == b-1:
                    return np.nan
                left, mid, right = profile[i-1:i+2]
                return i + .5 * (right-left) / (2*mid-left-right)

            upper, lower, sill = crest(24, 39), crest(42, 56), crest(58, 69)
            print('Transoms', 6-storey, 'windows', len(group),
                  'upper/lower/next slab (px)', np.round([upper, lower, sill], 2),
                  'above slab (m)', np.round((sill - np.array([lower, upper])) * 4.2/52.1, 3))


def across_lake(path):
    ref = json.loads((ROOT/'data/qiming-roof-study.json').read_text())['a']
    # No fifth-storey wall at the two-storey terrace. Do not fit it.
    markers = [(i, x) for i, x in ref['piers'] if not 6.5 <= i <= 10.5]
    with Image.open(path) as image:
        if image.size != tuple(ref['size']):
            raise ValueError('Use the 8267 x 5511 original of SCU 40421')
        transoms(image, markers)
        pixels = image.load()

        def sample(x, j):
            # The eaves descend ten pixels across the facade. A 17-pixel
            # strip avoids slabs, horizontal shades and the tops of vents.
            y = round(3098 + (x-3634)*.006 + 52.1*j)
            cols = range(round(x)-31, round(x)+32)
            return np.mean([[pixels[v, k][:3] for v in cols]
                            for k in range(y-8, y+9)], axis=0) @ LUMA

        rows = [[sample(x, j) for _, x in markers] for j in (0, 1)]
    repeat = np.median([(y-x)/(j-i) for (i, x), (j, y)
                        in zip(markers, markers[1:]) if j-i == 1])
    print('Lake pitch (px)', repeat)
    for ratio in [.45, .50, .55]:
        upper, lower = np.array([[span(row, x, ratio) for (_, x), row in zip(markers, band)]
                                 for band in rows])
        valid = np.isfinite(upper[:, 0] + lower[:, 0])
        diff = upper[valid, 0] - lower[valid, 0]
        ridge = np.abs(upper[valid, 1] - lower[valid, 1])
        print('Level', ratio, 'pairs', len(diff), 'positive', (diff > 0).sum(),
              'pier shift P10/50/90 (px)', np.percentile(diff, [10, 50, 90]).round(2),
              'fraction', round(np.median(diff)/repeat, 3),
              'estimate (m)', round(PITCH*np.median(diff)/repeat, 3),
              'ridge absolute difference P50/max (px)', np.round([np.median(ridge), ridge.max()], 2))
        if ratio == .5:
            print('Apparent widths 6/5 (px)', np.nanmedian([upper[:, 2], lower[:, 2]], axis=1).round(2))
            print('Ridges relative to 6F control centres (px)',
                  np.nanmedian([upper[:, 1], lower[:, 1]], axis=1).round(2))


def contrast(gray, boxes):
    patches = [gray[y:v, x:u] for x, y, u, v in boxes]
    light = np.concatenate([a.ravel() for a in patches])
    steps = [np.concatenate([np.abs(np.diff(a, axis=k)).ravel() for a in patches]).mean()
             for k in (1, 0)]
    return np.array([light.mean(), light.std(), *steps])


def square(path, photo, check=False):
    with Image.open(path) as image:
        if image.size != VIEWPORT:
            raise ValueError('Use the 1024 x 682 square framing')
        gray = np.asarray(image.convert('RGB')) @ LUMA
    print(path.name, 'mean, std, mean absolute adjacent X and Y differences')
    for groups, mean in ((BOXES, 58.01), (HOLDOUT, 56.40)):
        row = contrast(gray, groups['bays'])
        print('  Classroom strip', row.round(2))
        if check and (abs(row[0]-mean) > 6 or row[2] < 6.4 or row[3] < 3.2):
            raise ValueError('Check the exposure and visible window frames')

    # Independent check. Allow a horizontal translation at each height to
    # accommodate the small roll / perspective difference of the photo.
    # Pick the ridge by brightness only, never by the sign of its two sides.
    lens = PlazaLens('qiming', *VIEWPORT)
    north = json.loads((ROOT/'data/qiming-position.json').read_text())['north']
    ux, uz = np.array([-110.65, 79.89]) / np.hypot(110.65, 79.89)
    u = 5.65 + PITCH*(1.5 + np.arange(5)[:, None, None]) + .05*np.arange(-39, 40)[None, :, None]

    def project(x, y, z):
        world = np.stack(np.broadcast_arrays(-62.49+x*ux-z*uz, y, 197.81-north+x*uz+z*ux), axis=-1)
        xy = lens.project(world-lens.eye) - .5
        return map_coordinates(gray, [xy[..., 1], xy[..., 0]], order=1)

    signs = []
    for floor in (6, 5, 4, 3, 2):
        heights = 4.2*(floor-1) + 1.65 + .071*np.arange(16)
        values = project(u, heights, .042 if photo else .115)
        band = np.median(values, axis=2)
        profile = np.median(band, axis=0)
        search = range(15, 64) if photo else range(26, 32)
        centre = max(search, key=lambda i: profile[i-2:i+3].mean())

        def sides(row, c):
            return [row[c-15:c-8].mean(), row[c-2:c+3].mean(), row[c+9:c+16].mean()]

        left, peak, right = sides(profile, centre)
        local = range(max(15, centre-7), min(64, centre+8)) if photo else search
        individual = [sides(row, max(local, key=lambda i: row[i-2:i+3].mean())) for row in band]
        delta = np.array([r-l for l, _, r in individual])
        shifted = floor in (3, 5)
        signs.append(np.sum(delta < 0 if shifted else delta > 0))
        print(f'  {floor}F left/ridge/right', np.round([left, peak, right], 2),
              'right minus left per ridge', delta.round(1))

        # Evaluate the first five full windows. Use the photographed
        # ridge to transfer the row, then sample both sides of the sash.
        alignment = (centre-39)*.05 + .52 if photo else 0.
        axes = 5.65 + PITCH*np.arange(1, 6) + alignment - (1.04 if shifted else 0.)
        cols = axes[:, None, None] + .08*np.r_[-10:-2, 3:11][None, :, None]
        rows = 4.2*(floor-1) + .684 + .08*np.arange(36)
        strips = project(cols, rows, .042 if photo else -.048).mean(axis=1)
        means = strips.mean(axis=1)
        steps = np.abs(np.diff(strips, axis=1)).mean(axis=1)
        print('     Windows mean', means.round(1), 'vertical change', steps.round(1))
        if check and floor <= 3 and min(means[:2]) < means[2]+6:
            raise ValueError('Check the two light screens against the next window')

    print('  Direction matches 6F to 2F', np.array(signs))
    if check and (sum(signs) < 18 or min(signs[:2]) < 3):
        raise ValueError('Check the stagger and the depth of the reveals')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--lake', type=Path)
    parser.add_argument('--square', type=Path)
    parser.add_argument('--render', nargs='+', type=Path)
    parser.add_argument('--check', action='store_true',
                        help='Check 1024 x 682 sunny square renderings only')
    args = parser.parse_args()
    if args.check and not args.render:
        parser.error('--check requires --render')
    if not (args.lake or args.square or args.render):
        parser.error('Pass at least one reference or campus view')
    if args.lake:
        across_lake(args.lake)
    if args.square:
        square(args.square, True)
    for rendering in args.render or ():
        square(rendering, False, args.check)
