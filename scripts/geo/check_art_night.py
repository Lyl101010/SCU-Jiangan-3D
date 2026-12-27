"""Check visibility of stair edges and passage finishes, not real photometry.

Feed image prefixes produced by tests/artView.mjs with --night. Thresholds
refer to the view framing below, not exposure levels in a real courtyard.
"""
from pathlib import Path
import argparse
import numpy as np
from PIL import Image

REGIONS = {
    'artCrossing': (0.28,0.71,0.73,0.97),
    'artNorthStair': (0.47,0.57,0.55,0.85),
    'artTreads': (0.4,0.65,0.58,0.92),
    'artRamp': (0.416,0.64,0.542,0.912),
    'artPassage': (0.739,0.49,0.871,0.58),
    'artSkyWalk': (0.67,0.36,0.75,0.418)
}


def measure(name, path):
    with Image.open(path) as img:
        w, h = img.size
        assert (w,h)==((1280,856) if name=='artPassage' else (864,576))
        a,b,c,d = np.rint(np.array(REGIONS[name])*[w,h,w,h]).astype(int)
        rgb = np.asarray(img.convert('RGB'),float)[b:d,a:c]
    brightness = rgb @ np.array([.2126,.7152,.0722])
    line = np.mean(brightness,axis=1)
    edges = np.abs(np.diff(line))
    return np.r_[np.percentile(brightness,[10,50,90]),(brightness>248).mean()*100,
                 np.percentile(edges,90),rgb[...,0].mean()-rgb[...,2].mean()]


def main(tags,check):
    print('region, variant, p10 p50 p90 %white vertical contrast red minus blue')
    for name in REGIONS:
        rows = {}
        for tag in tags:
            for mode in ('near','moving'):
                path = Path(f'{tag}-{name}-{mode}.png')
                stats = rows[mode] = measure(name, path)
                print(path.stem, np.round(stats,1))
        if check:
            for stats in rows.values():
                assert stats[3] < 1
                if name in ('artNorthStair','artTreads','artRamp'):
                    assert stats[4] > 3, (name, stats)
                if name not in ('artSkyWalk','artPassage'):
                    assert 30 < stats[1] < 212, (name, stats)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('prefixes',nargs='+')
    parser.add_argument('--check', action='store_true')
    args=parser.parse_args()
    main(args.prefixes,args.check)
