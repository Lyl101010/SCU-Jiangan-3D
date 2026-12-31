"""Project the eastern bridge row in two fixed SCU photo frames.

Supply an optional candidate data/forecourt.json. This works without source
photographs. Nominal stem length is only a proxy for the visible top. Measure
the rendered silhouette separately before deciding on height and spread.
"""
import argparse
import json
from pathlib import Path

import numpy as np

from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
STUDY = json.loads((ROOT/'data/forecourt-row.json').read_text())


def world(u, y, v):
    c = 1/np.sqrt(1.0625)
    return np.array([-121.7+c*(u+.25*v), y, 184.3+c*(v-.25*u)])


def inverse(camera, x, y, top):
    # Project onto the top of a planting circle. A ground-level lens
    # almost parallel to that surface is too sensitive for this step.
    p = camera.point([x, y], .139)
    dx, dz = p[0]+121.7, p[2]-184.3
    uv = np.array([dx-.25*dz, dz+.25*dx])/np.sqrt(1.0625)
    ray = camera.direction([x, top])
    line = ray[[0, 2]]
    t = (p-camera.eye)[[0, 2]] @ line / (line @ line)
    return np.r_[uv, camera.eye[1]+t*ray[1]]


def projection(camera, row):
    u, v, height = row[:3]
    foot = camera.project(world(u, .139, v)-camera.eye)
    tip = camera.project(world(u, height, v)-camera.eye)
    return np.r_[foot, tip[1]]


def positions(file):
    raw = json.loads(file.read_text())
    if 'treeU' in raw:
        # Read older commits directly, including their generated heights.
        canopy = json.loads((file.parents[1]/'public/data/canopy.json').read_text())
        result = []
        for v in raw['trees']:
            x, _, z = world(raw['treeU'], 0, v)
            h, = [t[2] for t in canopy if np.hypot(t[0]-x, t[1]-z)<.08]
            result.append([raw['treeU'], v, h])
        return result
    return raw['trees']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('layout', type=Path, nargs='?', default=ROOT/'data/forecourt.json')
    args = parser.parse_args()
    old = STUDY['before']
    new = positions(args.layout)
    assert len(new) == len(old) == 8
    for name in ['sun', 'front']:
        item = STUDY[name]
        cam = PlazaLens(name, *item['size'])
        print(name, item['photo'], 'id   back-projected u,v,h    base px before/after    vertical span px error before/after')
        records = []
        for i, mark in enumerate(item['marks']):
            if mark is None:
                continue
            obs = np.array(mark[:3])
            error = np.asarray([projection(cam, row[i])-obs for row in (old, new)])
            record = np.r_[np.linalg.norm(error[:, :2], axis=1), np.abs(error[:, 1]-error[:, 2])]
            records.append(record)
            # +/- a few pixels in the low view move the inferred tree
            # many metres. Only use the second view in image space.
            approx = inverse(cam, *obs).round(1).tolist() if name == 'sun' else 'near horizon'
            print(f'{i+1:2}   {str(approx):24} {record[0]:5.2f} {record[1]:5.2f}    {record[2]:5.2f} {record[3]:5.2f}')
        print('mean', np.mean(records, axis=0).round(2))
    for i, (u, v, h, *_) in enumerate(new):
        assert 15.38+1.058 < u < 18.87-1.058 and -63.11+1.058 < v
        assert i == 0 or v-new[i-1][1] > 2*1.058
        assert 2 < h < 10


if __name__ == '__main__':
    main()
