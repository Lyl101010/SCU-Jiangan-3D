"""Quantify selected parts of the College banner in a 1920 x 600 frame.

The optional reference is a local copy of the College of Arts banner.
Keep only summary numbers, never image samples or masks in the repo.
See docs/HANYA.md for lighting, occlusion and interpretation.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
LABELS = json.loads((ROOT/'data/art-slope.json').read_text())['labels']
AREAS = {
    'plinth':[(38,207),(75,218),(74,518),(45,544)],
    'endwall':[(151,215),(427,215),(274,360),(162,375)],
    'brow':[(532,153),(968,153),(956,196),(778,204),(701,238),(531,245)],
    'outerBed':[(272,581),(890,563),(1212,554),(1450,542),(1450,590),(272,593)],
    'steps':[(1519,317),(1573,319),(1670,359),(1615,356)],
    'bank':[(319,425),(363,386),(397,449),(542,419),(1002,411),(986,444),(626,464),(326,467)],
    'front':[(1310,467),(1699,469),(1703,490),(1308,512)],
    'between':[(984,334),(1443,339),(1544,352),(1156,348),(993,348)],
    'tier':[(932,366),(1540,366),(1541,379),(1037,381),(933,396)],
}

def read(path):
    with Image.open(path) as frame:
        if frame.size != (1920, 600):
            raise ValueError('Use the 1920 x 600 Arts College camera')
        return np.asarray(frame.convert('RGB'), float)


def zones(pix):
    values = []
    for outline in AREAS.values():
        m = Image.new('1', (1920, 600))
        ImageDraw.Draw(m).polygon(outline, fill=1)
        region = pix[np.array(m, bool)]
        values.append(np.r_[region.mean(axis=0), region.mean(axis=1).std()])
    return np.array(values)


def letters(pix):
    bright = (pix.min(axis=2) > 175) & (np.ptp(pix, axis=2) < 39)
    mask = np.zeros_like(bright)
    stats = []
    for _, left, right, top, bottom in LABELS:
        box = np.s_[top:bottom, left:right]
        mask[box] = bright[box]
        y, x = np.where(bright[box])
        stats.append([len(y), x.mean()+left if len(y) else 0., y.mean()+top if len(y) else 0.])
    return mask, np.array(stats), np.median(pix[mask], axis=0)


# Equal weight per surface, independent of the number of pixels.
REFERENCE = np.array([
    [203, 192, 178, 28], [189, 181, 173, 36], [46, 65, 43, 41],
    [93, 112, 50, 43], [193, 195, 193, 13], [98, 133, 54, 36],
    [113, 148, 44, 23], [127, 159, 63, 23], [119, 149, 65, 23]
])
# Number of bright neutral pixels and their centroid, in each rectangle.
INK = np.array([
    [9439, 420.9, 352.6], [9041, 504.5, 313.3], [3220, 625.1, 304.0],
    [3086, 714.6, 295.0], [5929, 808.0, 279.8], [7286, 876.2, 274.7],
    [4486, 950.8, 258.7], [1031, 1060.0, 305.5], [964, 1102.0, 296.1],
    [4454, 1098.2, 240.3], [5366, 1201.6, 243.5], [4700, 1321.6, 243.1],
    [6415, 1437.9, 270.3], [18867, 985.4, 484.8], [22077, 1429.4, 412.9]
])


# Areas on both sides of the image where foliage frames the stairs.
# These can also include the lawn, hedge, and other green surfaces.
GREEN = np.array([44, 82, 41, 25, 52, 22, 87, 88, 84, 42, 61, 94, 97, 92, 60, 85, 86, 87, 83])


def borders(pix):
    r, g, b = np.moveaxis(pix, 2, 0)
    mask = (g >= r-4) & (g > b+4) & ((g >= r+4) | (g >= b+9))
    left = [mask[y:y+200, :35].mean() for y in (0, 200, 400)]
    right = [mask[y:y+100, x:x+150].mean()
             for x in (1320, 1470, 1620, 1770) for y in (0, 100, 200, 300)]
    return np.array(left+right)*100


def main(args):
    reference = None
    if args.photo:
        src = read(args.photo)
        reference, stats, white = letters(src)
        np.testing.assert_allclose(borders(src), GREEN, atol=.51, rtol=0)
        np.testing.assert_allclose(zones(src), REFERENCE, atol=.53, rtol=0)
        np.testing.assert_allclose(stats, INK, atol=.11, rtol=0)
        np.testing.assert_allclose(white, [224, 236, 237], atol=1, rtol=0)
    for path in args.frames:
        p = read(path)
        mask, data, colour = letters(p)
        sample = zones(p)
        delta = abs(sample-REFERENCE)
        light = delta[:, :3].mean()
        variation = delta[:, 3].mean()
        area = abs(data[:, 0]/INK[:, 0]-1).mean()
        centres = np.linalg.norm(data[:, 1:]-INK[:, 1:], axis=1)
        print(path.name, 'RGB, spread errors', round(light, 2), round(variation, 2),
              'sign pixel count error', round(area, 3), 'median colour', colour)
        if args.crowns:
            green = abs(borders(p)-GREEN)
            print('  green proportion error in percentage points (west, east)',
                  round(green[:3].mean(), 2), round(green[3:].mean(), 2))
        if args.details:
            for key, value in zip(AREAS, sample):
                print('  ', key, 'RGB and spread', value.round(1))
            print('  text centre errors px', centres.round(1))
        if reference is not None:
            overlap = (mask & reference).sum()/(mask | reference).sum()
            print('  bright neutral pixel IoU in text boxes', round(overlap, 4))
    # Cover only the final file, so old baselines can be passed for context.
    if args.check:
        if args.crowns and (green[:3].mean() > 32 or green[3:].mean() > 27):
            raise ValueError('Check the trees beside the lawn')
        if light > 14 or variation > 14 or delta[4, :3].mean() > 20:
            raise ValueError('Check light on the steps, stone and grass')
        if area > .24 or centres.max() > 23 or not np.all(np.isfinite(colour)):
            raise ValueError('Check the painted lettering')
        if reference is not None and overlap < .56:
            raise ValueError('Check the pose and display alignment')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames', type=Path, nargs='+')
    parser.add_argument('--photo', type=Path)
    parser.add_argument('--crowns', action='store_true',
                        help='Check the stationary summer approach with trees')
    parser.add_argument('--details', action='store_true')
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args())
