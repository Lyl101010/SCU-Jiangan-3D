"""Compare a 1280 × 856 SCU position service image to the entrance camera.

Use only user-provided or legitimately accessible local inputs. The reference
is not part of the project. See docs/HANYA.md for exact limitations.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REGIONS = {
    'lintel':[(488,357),(719,374),(721,409),(486,397)],
    'return':[(737,387),(757,388),(753,551),(741,552)],
    'wall':[(759,472),(944,478),(941,557),(752,555)],
    'ceiling':[(526,417),(684,426),(675,455),(533,441)],
    'jamb':[(686,469),(712,446),(718,506),(692,496)],
    'tile':[(354,133),(396,221),(466,335),(458,376),(363,249)],
    'pier':[(389,332),(419,329),(407,376),(377,384)],
    'recess':[(312,259),(352,287),(245,304),(211,274)],
}
BEDS = {
    'lip':[(535,340),(868,335),(875,384),(528,359)],
    'planting':[(255,387),(337,353),(439,404),(467,451),(277,422)],
    'display':[(23,425),(357,483),(360,625),(36,634)],
    'border':[(883,577),(1072,578),(1124,638),(875,633)],
    'path':[(706,616),(762,604),(775,636),(705,636)]
}

# The translucent toolbar ends above the close course and return.
# Avoid the white direction arrow and hedge in the bend sample.
PAVING = {
    'near':[(426,824),(563,806),(685,802),(905,831),(910,851),(430,852)],
    'inlay':[(227,828),(321,815),(336,823),(225,838)],
    'short':[(364,827),(387,824),(396,851),(370,850)],
    'bend':[(714,613),(740,612),(738,641),(674,641)],
}


def read(path):
    with Image.open(path) as im:
        if im.size != (1280,856):
            raise ValueError('Use 1280 by 856 for artPassage')
        return np.asarray(im.convert('RGB'), float)


def sample(pix, areas):
    values = []
    for vertices in areas.values():
        mask = Image.new('1', (1280,856))
        ImageDraw.Draw(mask).polygon(vertices,fill=1)
        a = pix[np.asarray(mask,bool)]
        r,g,b = a.T
        leaves = (g>r*1.08)&(g>b*1.06)&(g>30)
        values.append(np.r_[a.mean(axis=0), a.mean(axis=1).std(), 100*leaves.mean()])
    return np.array(values)


def hedge_contrast(pix):
    """Directional brightness changes inside the same unobstructed leaf patch.

    Use both endpoints to avoid counting the wall, kerb or panorama controls.
    Capture noise and focus affect these values as well as foliage detail.
    """
    mask = Image.new('1', (1280,856))
    ImageDraw.Draw(mask).polygon(BEDS['border'], fill=1)
    box = mask.getbbox()
    ok = np.asarray(mask.crop(box), bool)
    light = pix[box[1]:box[3], box[0]:box[2]].mean(axis=2)
    values = []
    for image, use in [(light, ok), (light.T, ok.T)]:
        for step in (1, 4, 12, 24):
            pair = use[:, step:] & use[:, :-step]
            values.append(np.abs(image[:, step:] - image[:, :-step])[pair].mean())
    return np.array(values).reshape(2,4)


def main(paths, planting, paving=False):
    areas = PAVING if paving else BEDS if planting else REGIONS
    template = None
    for path in paths:
        pix = read(path)
        frame = sample(pix,areas)
        if template is None:
            template = frame
        print(path.name, 'RGB, mean-channel SD and green %')
        for key, row in zip(areas, frame):
            print(key, row.round(1))
        print('Mean absolute RGB error',round(abs(frame[:,:3]-template[:,:3]).mean(),2))
        if planting:
            h,v = hedge_contrast(pix).round(1)
            print('Hedge brightness step 1/4/12/24 px, across',h,'down',v)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths',type=Path,nargs='+')
    region = parser.add_mutually_exclusive_group()
    region.add_argument('--planting',action='store_true')
    region.add_argument('--paving',action='store_true')
    args = parser.parse_args()
    main(args.paths, args.planting, args.paving)
