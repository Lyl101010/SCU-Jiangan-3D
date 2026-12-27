"""Compare the two fixed Hanya gallery cameras to optional local photos.
These regions assess only part of each building. The source photographs
are not distributed. See docs/HANYA.md for the scope of the comparisons.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
MODEL = json.loads((ROOT/'data/art-gallery.json').read_text())
CLOSE = {
    'side':[(131,164),(251,80),(249,321),(136,317)],
    'jamb':[(271,108),(288,108),(287,327),(268,322)],
    'frieze':[(501,44),(645,97),(645,115),(495,62)],
    'top':[(301,89),(499,141),(499,162),(300,114)],
    'cloth':[(301,125),(506,170),(505,245),(301,215)],
    'rail':[(301,226),(490,253),(489,270),(301,246)],
    'lower':[(302,258),(408,270),(408,335),(300,333)],
    'east':[(507,139),(619,168),(615,189),(507,164)],
}
WIDE = {
    'side':[(5,91),(54,42),(42,237),(5,231)],
    'jamb':[(62,84),(73,87),(61,246),(49,246)],
    'frieze':[(85,40),(106,50),(101,92),(81,83)],
    'left':[(87,97),(160,132),(161,164),(80,141)],
    'cloth':[(158,132),(220,161),(222,199),(155,182)],
    'lower':[(152,192),(239,222),(239,255),(148,255)],
    'gap':[(260,178),(273,184),(275,254),(262,257)],
    'right':[(289,197),(325,210),(323,251),(287,246)],
}
WEST_BED = {
    'shade':[(15,12),(237,12),(173,66),(11,113)],
    'stone':[(39,271),(79,273),(91,384),(78,448),(11,439),(14,378)],
    'foliage':[(129,370),(365,352),(366,409),(128,425)],
    'corner':[(467,356),(544,361),(528,414),(458,417)],
    'shoots':[(554,206),(634,210),(657,292),(568,318)],
    'grass':[(333,439),(574,422),(616,448),(333,462)]
}
LONG_BED = {
    'foliage':[(31,266),(156,268),(144,294),(30,301)],
    'corner':[(153,266),(252,264),(245,283),(155,292)],
    'first':[(102,147),(146,143),(152,227),(105,215)],
    'second':[(192,181),(255,187),(250,248),(202,233)],
    'row':[(441,174),(494,163),(491,249),(431,249)],
    'lawn':[(187,297),(238,294),(232,309),(196,317)],
    'path':[(339,280),(411,277),(421,310),(298,310)]
}

def zones(wide, garden):
    if garden:
        return LONG_BED if wide else WEST_BED
    return WIDE if wide else CLOSE


TEXT = [
    [(337,25),(378,22),(382,70),(337,68)],
    [(400,36),(442,44),(441,85),(399,81)],
    [(455,51),(495,60),(495,103),(455,95)],
    [(502,76),(603,104),(604,135),(501,106)],
]


def stats(path, wide=False, garden=False):
    key = 'wide' if wide else 'close'
    w, h = MODEL[key]['size']
    with Image.open(path) as im:
        if im.size != (w,h):
            raise ValueError(f'Use the {w} by {h} camera')
        pix = np.array(im.convert('RGB'), float)
    def mask(zone):
        m = Image.new('1', (w,h))
        ImageDraw.Draw(m).polygon(zone, fill=1)
        return np.asarray(m, bool)
    rows = []
    for polygon in zones(wide, garden).values():
        a = pix[mask(polygon)]
        rows.append(np.r_[a.mean(axis=0), a.mean(axis=1).std()])
    letters = []
    if not wide:
        for polygon in TEXT:
            ink = mask(polygon) & (pix.mean(axis=2) < 146)
            y, x = np.where(ink)
            letters.append((len(y), x.mean() if len(x) else 0, y.mean() if len(y) else 0))
    return np.asarray(rows), np.asarray(letters)


def report(paths, wide, garden=False):
    target = None
    for path in paths:
        result, letters = stats(path, wide, garden)
        if target is None:
            target = result
            signs = letters
        print(path)
        for label, row in zip(zones(wide, garden),result):
            print(' ', label, np.round(row,1))
        print('Equal area weights, mean absolute RGB error',
              round(abs(target[:,:3]-result[:,:3]).mean(), 2))
        if not wide:
            print('Ink area pixels',letters[:,0].astype(int),
                  'centroid errors px', np.linalg.norm((signs-letters)[:,1:],axis=1).round(1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--wide',action='store_true')
    parser.add_argument('paths',nargs='+',type=Path)
    parser.add_argument('--garden',action='store_true')
    args = parser.parse_args()
    report(args.paths,args.wide,args.garden)
