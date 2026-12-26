"""Height and location estimates in the West 6–7 photograph.
The complete lamp casts a useful height scale. A lone lamp top cannot
determine a depth. Test both ends of a plausible range, not a single ray.
"""
import numpy as np
from scipy.optimize import brentq
from fit_west_paving import a, along, camera, cross, local, pixels, study


def sight(x, s, height):
    u, v = a+x*cross+s*along
    return pixels(camera, np.array([[u, height, v]]))[0]


def post(row, foot):
    u, v, top, *rim = row
    x, s = local([[u, v]], foot)[0]

    def above(y):
        return brentq(lambda h: sight(x, s, h)[1]-y, 0, 7)

    height = above(top)
    if rim:
        y, left, right = rim
        ends = local([[left, y], [right, y]], above(y))
        width = np.linalg.norm(ends[0]-ends[1])
        print('Rim width (first clipped)', round(width, 3))
    return np.round([x, s, height-foot, height], 3)


def verify_fittings():
    import json
    from pathlib import Path
    spec = json.loads((Path(__file__).parents[2]/'data/west-lane.json').read_text())
    level = spec['turf'][4]
    for key, row in study['fittings'].items():
        measured = post(row, level)
        x, s, _, top = measured
        assert np.allclose([x, s, top], spec['furnishings'][key][:3])
        print(key, measured)

    def feature(x, s, angle):
        c, t = np.cos(angle), np.sin(angle)
        return lambda u, h, z: sight(x+u*c+z*t, s+u*t-z*c, h)

    x, s, _, angle = spec['furnishings']['board']
    face = feature(x, s, angle)
    for (u, y, width, height), observed in zip(spec['panels'], study['panels'], strict=True):
        corners = [face(u+i*width, y+j*height, .061) for j in [.5, -.5] for i in [-.5, .5]]
        delta = np.linalg.norm(np.array(corners)-observed, axis=1)
        print('Panel corners (px)', delta.round(2))
        assert delta.max() < 2

    x, s, angle, k = spec['cycle']
    bicycle = feature(x, s, angle)
    tyre = local(study['cycle'][:2], level)
    print('Axle spacing on assumed lawn', round(np.linalg.norm(tyre[0]-tyre[1]), 3))
    print('Shift to lawn', np.round([x, s]-tyre.mean(axis=0), 3))
    sample = [bicycle(0, level, k*v) for v in [.527, -.527]]
    sample.append(bicycle(0, level+1.012*k, .309*k))
    delta = np.linalg.norm(np.array(sample)-study['cycle'], axis=1)
    print('Estimated bicycle contacts and bar (px)', delta.round(2))
    assert delta.max() < 8


if __name__ == '__main__':
    lights = study['lights']
    print('Thin grass, assumed 10.5 cm grade', local(study['thinGrass'], .105).round(2))
    print('x, north, physical height, top above datum')
    for name, level in [('first', .075), ('second', .10)]:
        print(name, post(lights[name], level))
    verify_fittings()
    stations = local(study['crowd'], .074)[:, 1]
    print('Road crowd, north metres', np.sort(stations).round(1).tolist())
    for i, tip in enumerate(lights['tops'][2:]+lights['partial'], 3):
        lo, hi = (2.91, 3.31) if i == 4 else (3.76, 4.16)
        print('Top', i, 'possible x and north for height', lo, hi,
              np.array([local([tip], h)[0] for h in [lo, hi]]).round(2).tolist())
