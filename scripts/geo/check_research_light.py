"""Compare daylight materials on the 1920 x 600 research front.

Supply an original banner or a full-size sunny researchPhoto capture.
A patch is selected by photographed reveal, rather than by pixel colour.
The last two groups are separate from the first four comparison groups.
"""
import argparse
from pathlib import Path
import json

import numpy as np
from PIL import Image


def report(path):
    with Image.open(path) as image:
        if image.size != (1920, 600):
            raise ValueError('Expected the complete 1920 x 600 study')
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
