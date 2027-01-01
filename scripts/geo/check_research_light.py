"""Compare daylight materials on the research facade or its entrance.

Supply an original banner or a full-size sunny researchPhoto capture.
Also accepts sunny researchPorch (822 x 496) and researchPlaque
(1269 x 846) photos or captures. Regions use the same coordinates
regardless of pixel colour. On the banner, the last two groups
are separate from the first four comparison groups.
"""
import argparse
from pathlib import Path
import json

import numpy as np
from PIL import Image


# Same pixel rectangles on the original and on the corresponding
# uncropped capture. Keep the lower edge above people in the source.
ENTRY = {
    (822, 496): ('researchPorch', {
        'soffit': (3, 8, 142, 65), 'pier': (371, 101, 435, 141),
        'sky': (50, 210, 320, 249), 'strip': (100, 163, 275, 188),
    }),
    (1269, 846): ('researchPlaque', {
        'sky': (20, 199, 524, 255), 'strip': (263, 89, 536, 158),
        'pier': (578, 3, 614, 181), 'plaque': (626, 66, 712, 85),
        'step': (320, 710, 750, 780),
    }),
}


def entry_report(image, path):
    lens, regions = ENTRY[image.size]
    frame = np.asarray(image.convert('RGB'), dtype=float)
    print(path.name, lens)
    for label, (x, y, x1, y1) in regions.items():
        patch = frame[y:y1, x:x1, :].reshape(-1, 3)
        values = patch @ [.2126, .7152, .0722]
        print(label, len(patch), np.median(patch, axis=0).round(1),
              np.percentile(values, [10, 50, 90]).round(1))
        if label == 'sky':
            # A proxy for dark silhouettes, including mullions. No
            # semantic tree matching or exposure correction is assumed.
            print('below 90', round(float(np.mean(values < 90)) * 100, 1), '%')


def report(path):
    with Image.open(path) as image:
        if image.size in ENTRY:
            return entry_report(image, path)
        if image.size != (1920, 600):
            raise ValueError('Expected 1920 x 600, 822 x 496 or 1269 x 846')
        frame = np.asarray(image.convert('RGB'), dtype=float)
    data = Path(__file__).resolve().parents[2]/'data/research-elevation.json'
    study = json.loads(data.read_text(encoding='utf-8'))
    patches = {'upper': [], 'middle': [], 'lower': [], 'pier': [], 'spandrel': [], 'narrow': []}
    for i, row in enumerate(study['bays'][:6]):
        # Avoid the foliage on the right of the photograph. Each group
        # has the same set of six broad windows and adjacent stonework.
        for x, y in row[:6]:
            glass = patches[['upper', 'middle', 'lower'][i//2]]
            glass.append(frame[y+5:y+38, x+4:x+8])
            glass.append(frame[y+5:y+38, x+12:x+16])
            patches['narrow'].append(frame[y+5:y+38, x+31:x+35])
            patches['pier'].append(frame[y+5:y+37, x+22:x+26])
            patches['spandrel'].append(frame[y+49:y+53, x+3:x+18])
    print(path.name)
    for name, parts in patches.items():
        data = np.concatenate([p.reshape(-1, 3) for p in parts], axis=0)
        values = data @ [.2126, .7152, .0722]
        print(name, len(data), np.median(data, axis=0).round(1),
              np.percentile(values, [10, 50, 90]).round(1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image', type=Path, nargs='+')
    for path in parser.parse_args().image:
        report(path)
