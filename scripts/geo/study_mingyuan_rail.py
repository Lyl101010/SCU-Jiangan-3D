"""Measure the red outline by Mingyuan's left rail in two headings.
The headings share a single camera. No stereo information is inferred.
Run on a bare campus screenshot or an existing SCU frame with --study.
No photographs are downloaded or saved.
"""
from argparse import ArgumentParser
from pathlib import Path
import json
import numpy as np
from PIL import Image
from fit_skyway import study, centre, camera, eye, focal
from link_colours import summarise

rail = json.loads((Path(__file__).resolve().parents[2]/'data/mingyuan-rail.json').read_text())


def outline(path, view, original=False):
    rgb = np.asarray(Image.open(path).convert('RGB'))
    h, w, _ = rgb.shape
    if original:
        if [w,h] != [1610,1080]:
            raise ValueError('Use the original 1610 x 1080 viewport')
        scale, pivot = 1., centre
    else:
        if abs(w/h-970/650) > .013:
            raise ValueError('Use a 970 x 650 or 1288 x 864 capture')
        scale, pivot = h / study['viewport'][1], np.array([w,h]) * .5
    region = np.array(view['roi']).reshape(2,2)
    (l,t),(r,b) = np.rint((region - centre) * scale + pivot).astype(int)
    red,green,blue = rgb[t:b,l:r].astype(float).transpose(2,0,1)
    mask = (red>33) & (red-green>23) & (red-blue>20) & (red>1.8*green)
    y,x = np.where(mask)
    if not len(x):
        print('No dark red pixels over the rail')
        return
    x, y = x+l, y+t
    color = np.median(rgb[y,x],axis=0).round().astype(int)
    limits = np.array([[x.min(),y.min()],[x.max(),y.max()]])
    extent = ((limits-pivot)/scale+centre).reshape(-1)
    print('extent in reference pixels', extent.round(1), 'shift', (extent-view['extent']).round(1))
    print('red pixels', len(x), 'relative area', round(len(x)/(scale**2*view['pixels']),3), 'RGB', color)
    if original:
        assert len(x) == view['pixels']
        np.testing.assert_array_equal(extent,view['extent'])
        np.testing.assert_array_equal(color,view['median'])


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('screens', type=Path, nargs='*')
    parser.add_argument('--study', type=Path)
    parser.add_argument('--plaza',action='store_true')
    args = parser.parse_args()
    i = int(args.plaza)
    view = rail['views'][i]
    other = study['views'][i]
    assert other['name'] == view['name']
    # Original handrail, with a short return to the wall. The red shape
    # extends around the near corner and stops before the wall.
    rail_pts = np.array([[-.797,2.946,3.624],[-.797,2.946,.12],[.08,2.946,.12]])
    rays = (rail_pts-eye) @ camera(other)
    print('Original handrail reference pixels', (centre+focal*rays[:,:2]/rays[:,2:]).round(1))
    for path in ([args.study] if args.study else []) + args.screens:
        summarise(path, i, path == args.study)
        outline(path,view,path == args.study)
