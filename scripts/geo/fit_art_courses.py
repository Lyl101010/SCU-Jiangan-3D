"""Check two inlaid courses against observed edges, without the photograph.

Cross rows are (x, top, bottom). Return rows are (y, left, right).
The slopes are dX/dZ for the cross and dZ/dX for its short return. Only
the visible span is checked. Widths are axis differences, in metres.
"""
import argparse
import json
import numpy as np
from fit_art_passage import ROOT, fit


def trace(camera, data, key, check):
    along, across = (1, 0) if key == 'cross' else (0, 1)
    level = data['level']
    points = np.asarray(data[key])
    edges = []
    for side in (1, 2):
        pix = points[:, [0, side] if across == 0 else [side, 0]]
        edges.append(np.array([camera.point(p, 1, level)[::2] for p in pix]))
    a, b = edges
    origin = np.array([data[key+'X'], data[key+'Z']])
    slope = data[key+'Slope']
    width = data[key+'Width']
    mid = (a+b)*.5
    target = mid[:, along]-origin[along]
    gradient, intercept = np.polyfit(target, mid[:, across], 1)
    sizes = np.abs((a-b)[:, across]-slope*(a-b)[:, along])
    # Compare in the image at the same columns/rows, allowing for
    # foreshortening. Do not measure the cursor or viewer navigation.
    end = np.array([target.min()-.42, target.max()+.42])
    predictions = []
    for side in (-.5,.5):
        xz = np.tile(origin, (2,1))
        xz[:, along] += end
        xz[:, across] += slope*end + side*width
        p = camera.pixel(np.c_[xz[:,0], np.full(2,level), xz[:,1]])
        v, u = p[:,across], p[:,along]
        predictions.append(u[0]+(u[1]-u[0])*(points[:,0]-v[0])/(v[1]-v[0]))
    diff = np.sort(np.array(predictions).T)-points[:,1:]
    rms = np.mean(diff**2)**.5
    peak = np.max(np.abs(diff))
    print(key, 'gradient, intercept, width (m), normal width (m)',
          np.round([gradient,intercept,sizes.mean(),sizes.mean()/np.hypot(1,gradient)],4),
          'RMS and peak (px)', np.round([rms,peak],2))
    if check:
        assert abs(gradient-slope)<.001 and abs(intercept-origin[across])<.001
        assert abs(sizes.mean()-width)<.009
        assert rms<2.5 and peak<5.6


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    model = json.loads((ROOT/'data/art-courses.json').read_text())
    camera = fit()
    for name in ('cross', 'return'):
        trace(camera, model, name, args.check)
