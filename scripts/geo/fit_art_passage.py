"""Fit the west side of the Arts College passage against the SCU GIS view.

Only corner and line observations in data/art-passage.json are used. The
display and the writing on the stone are held out. Coordinates are image
pixels from the upper left of the viewpoint. See docs/HANYA.md.
"""
import argparse
import json
import numpy as np
from scipy.optimize import least_squares
from fit_hanya_tower import College, ROOT

DATA = json.loads((ROOT/'data/art-passage.json').read_text())
SITE = json.loads((ROOT/'data/art-gallery.json').read_text())['gallery']
WALL = SITE['entryX']
NORTH = SITE['corner'][2]
SOUTH = SITE['portal']['south']
LINTEL = SITE['portal']['clearance']
HEIGHT = SITE['height']
SIZE = np.array(DATA['size'], float)


class Passage(College):
    centre = SIZE*.5

    def pixel(self, points):
        return self.project(np.asarray(points)-self.eye)

    def point(self, pixel, axis=0, at=WALL):
        ray = self.direction(pixel)
        return self.eye + ray*(at-self.eye[axis])/ray[axis]

    def view(self):
        return dict(eye=self.eye.round(6).tolist(), aim=(self.eye+22*self.front).round(6).tolist(),
                    roll=round(float(np.degrees(self.roll)), 6),
                    fov=round(float(np.degrees(2*np.arctan(SIZE[1]*.5/self.focal))), 6))


def at(a, b, u):
    return a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0])


def corners(south):
    return [[WALL,HEIGHT,NORTH], [WALL,LINTEL,NORTH],
            [WALL,LINTEL,south], [WALL,.12,south]]


def fit(column=1.):
    control = np.array(DATA['corners'])

    def residual(p):
        project = Passage(p).pixel
        projections = project(corners(SOUTH))
        roof, _, head, base = projections
        error = list(((projections-control[:,:2])/control[:,2:]).ravel())
        rim = project([WALL, HEIGHT, 209])
        for x, y in DATA['roof']:
            error.append((at(roof,rim,x)-y)/5)
        for x, y in DATA['return']:
            error.append((at(head[::-1],base[::-1],y)-x)/1.85)
        a,b = project([[WALL,LINTEL,NORTH], [-552,LINTEL,NORTH]])
        for x, y in DATA['overhang']:
            error.append((at(a,b,x)-y)/9)
        # Weak correspondence. The two faces align with the last
        # support of the existing sequence between roof openings.
        for u, x, y, w in DATA['pier']:
            error.extend(column*(project([u,LINTEL,NORTH])-[x,y])/w)
        return np.r_[error, (p[1]-1.69)/.17, p[5]/.013, (p[6]-470.)/139]

    result = least_squares(residual, [-562,1.68,185,.13,.235,0,505.], x_scale='jac')
    if not result.success:
        raise ValueError('Failed to fit entry camera')
    return Passage(result.x)


def main(check):
    old = SITE['old']
    model = np.array(DATA['corners'])[:3,:2]
    for weight in [0., .5, 1., 1.5]:
        c = fit(weight)
        left, right = (c.point(dot) for dot in DATA['chinese'])
        print('Column weight', weight, 'eye', c.eye.round(2), 'sign Z', np.round([left[2],right[2]],2))
    c = fit()
    print(c.view())
    print('Stone name and translation XYZ, m')
    for row in ['chinese','english']:
        print(np.array(list(map(c.point, DATA[row]))).round(2))
    for y in [old['south'], SOUTH]:
        new = c.pixel(corners(y))
        delta = float(np.sqrt(np.mean((model-new[:3])**2)))
        print('Wall Z', y, 'px', new.round(1).tolist(), 'first 3 RMS px', round(delta,2))
    if check:
        for key, value in c.view().items():
            np.testing.assert_allclose(value, DATA['lens'][key], atol=.003, rtol=0)
        assert delta < 3 and abs(new[-1,1]-DATA['corners'][-1][1]) < 14


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args().check)
