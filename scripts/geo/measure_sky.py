"""Read sparse, unobstructed sky patches in SCU 1700 and 35780 views.

Accept local images only. Values are display-referred sRGB (0..255) and
contain the effects of photographic processing. "Bright" is an indicator
of pale highlights. It is not a measurement of cloud volume.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image

areas = {
    'bridgePhoto': ((1024,682), {
        'upper': (463,10,770,90), 'middle': (70,96,953,166),
        'low': (310,166,742,190)}),
    'lakeSummer': ((1000,667), {
        'upper': (463,10,755,90), 'middle': (40,96,960,225),
        'blue': (90,225,877,322), 'low': (165,322,885,356)})
}


def inspect(rgb):
    y = rgb @ np.array([.2126,.7152,.0722])
    # Bright neutral areas and the width of the blue-to-white range. Also
    # check the red channel, which rarely clips in the clear blue sky.
    pale = (y>222) & ((rgb[:,:,2]-rgb[:,:,0])<47)
    return [*rgb.mean(axis=(0,1)), y.mean(), *np.percentile(y,[10,90]),
            np.std(rgb[:,:,0]), pale.mean()*100]


def results(path, view):
    size, regions = areas[view]
    image = Image.open(path)
    if image.size != size:
        raise ValueError(f'{view} requires {size[0]} by {size[1]} input')
    pixels = np.array(image.convert('RGB'),dtype=float)
    return np.array([inspect(pixels[y:b,x:a]) for x,y,a,b in regions.values()])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('view',choices=areas)
    parser.add_argument('images',type=Path,nargs='+')
    args = parser.parse_args()
    reference = None
    for file in args.images:
        print(file.name)
        values = results(file,args.view)
        print('              R      G      B      Y    P10    P90   sd-R  pale%')
        if reference is None:
            reference = values
        else:
            values = np.vstack([values,np.abs(values-reference).mean(axis=0)])
        for key, row in zip([*areas[args.view][1],'gap'],values):
            print(f'{key:8}',*(f'{v:6.1f}' for v in row))


if __name__=='__main__':
    main()
