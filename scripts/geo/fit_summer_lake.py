"""Approximate the SCU 35780 view across Mingyuan Lake.

All inputs are sparse readings, previously fitted plant positions and local
building geometry. No photograph is required. Do not use a camera solution
as a walking point. See docs/LIBRARY_GROVE.md for the withheld checks.
"""
import json
import numpy as np
from scipy.optimize import least_squares
from shapely.geometry import Point
from fit_library import world
from fit_library_garden import axes
from fit_library_grove import banks, grove_marks, north, root, study
from fit_library_ring import cameras, image, lens, traces

summer = traces['summer'] = study['summer']
mid = np.array(summer['size'])*.5
marks = grove_marks()
observed = np.array(list(summer['marks'].values()))
corners = np.array([marks[k] for k in summer['marks']])
grove = json.loads((root/'data/library-grove.json').read_text())
rows = [grove[g] for g in ('east','west')]
bases = [np.array([north.local(x,0,z) for x,z,*_ in row]) for row in rows]


def screen(c, points):
    # Three.js rotates the camera about local Z. Pixels are positive down.
    cameras['summer'] = c[:6]
    sn, cs = np.sin(c[6]), np.cos(c[6])
    return (image('summer', points)-mid) @ np.array([[cs,sn],[-sn,cs]]) + mid


def edges(c):
    ends = []
    for row in bases:
        x = screen(c, row)[:,0]
        ends.extend([x.min(), x.max()])
    return np.array(ends)


def shore(c):
    p = Point(c[0], c[2])
    return (-1 if banks.contains(p) else 1)*banks.boundary.distance(p)


def solve(weight=.6, bank=False):
    if bank:
        start = lens([-366,1.69,35],[-163,47,122],54)
    else:
        start = lens([-391,1.68,84],[-139,58,150],43)

    def residual(c):
        # The bases are estimates through overlapping leaves. No attempt
        # is made to identify individual trees from another season.
        error = np.r_[(screen(c,corners)-observed).ravel(), (c[1]-1.65)*29]
        if weight:
            error = np.r_[error, (edges(c)-summer['baseColumns'])*weight]
        if bank:
            error = np.r_[error, (shore(c)-2)*25]
        return error

    result = least_squares(residual, np.r_[start,0.], loss='soft_l1', f_scale=2.2,
                           x_scale=[22,2,23,3,.081,.062,.012])
    assert result.success
    return result.x


def compare(c):
    error = np.linalg.norm(screen(c,corners)-observed, axis=1)
    target = c[:3] + axes(c[:6])[0]*200
    print('eye', world(*c[:3]), 'aim', world(*target),
          'fov/roll', np.round([c[3],np.degrees(c[6])],5))
    print('bank (+dry)', round(shore(c),2), 'marks mean/max',
          np.round([error.mean(),error.max()],2),'bases',edges(c).round(1))
    tips = [np.array([north.local(x,h,z) for x,z,h,*_ in row]) for row in rows]
    upper = np.array([screen(c,row)[:,1].min() for row in tips])
    data = json.loads((root/'data/library-grove-edges.json').read_text())
    low = [north.local(x,0,z) for x,z,*_ in data['broadleaf'][2:]]
    broad = screen(c,low)[:,0]
    hall = screen(c,[marks['hall'],marks['far']])
    checks = summer['checks']
    print('withheld, model minus photo (approximate px)')
    print('tips Y', (upper-checks['tipsY']).round(1), 'broadleaf X',
          (broad-checks['broadleafX']).round(1), 'hall XY',
          (hall-checks['hallCorners']).round(1).tolist())


if __name__ == '__main__':
    compare(solve(0))
    compare(solve(.6, bank=True))
    compare(solve())
