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


if __name__ == '__main__':
    lights = study['lights']
    print('Thin grass, assumed 10.5 cm grade', local(study['thinGrass'], .105).round(2))
    print('x, north, physical height, top above datum')
    for name, level in [('first', .075), ('second', .10)]:
        print(name, post(lights[name], level))
    for name, row in study['fittings'].items():
        print(name, post(row, .10))
    for i, tip in enumerate(lights['tops'][2:]+lights['partial'], 3):
        lo, hi = (2.91, 3.31) if i == 4 else (3.76, 4.16)
        print('Top', i, 'possible x and north for height', lo, hi,
              np.array([local([tip], h)[0] for h in [lo, hi]]).round(2).tolist())
