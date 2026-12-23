"""Independent check of the near side of the library crown in five views.

Uses the existing camera fits. No raw imagery needed. Errors are in pixels
of each source frame. The labels top and bottom refer to the stone band.
"""
from pathlib import Path
import json
import numpy as np
from fit_library_covers import project
from fit_library_ring import cameras, contours, image, model, traces

root = Path(__file__).resolve().parents[2] / 'data'
study = json.loads((root / 'library-arc-piers-study.json').read_text())
origin = np.array(study['crop'][:2])
ground = list(cameras)
original = contours(model())
deck = 25.79


def skyline(lines, name):
    u,v = image(name, np.vstack(lines)).T
    x,y = np.array(traces[name]['top']).T
    delta = np.diff(u)
    t = (x[:,None]-u[:-1])/np.where(abs(delta)<1e-8,1e-8,delta)
    return np.min(np.where((t>=0)&(t<=1),v[:-1]+np.diff(v)*t,np.inf),axis=1)-y


def at_height(points, altitude):
    out = points.copy()
    out[:,1] = altitude
    return out


def near(points, key):
    # Only the near, rising-x side of the arc. At the left tangent an
    # x column can also intersect the opposite face.
    curve = project(points)-origin
    path = curve[np.argmin(curve[:,0]):]
    x,y = np.array(study[key]).T
    assert np.all(np.diff(path[:,0])>0)
    assert path[0,0]<=x.min() and path[-1,0]>=x.max()
    return np.interp(x,*path.T)-y


def score(name, residuals):
    values = abs(np.array(residuals))
    print(name, len(values), 'mean/max', np.round([values.mean(),values.max()],2))


def report(lines, foot):
    for key in ground:
        score(key,skyline(lines,key))
    arc = lines[2]
    score('top',near(arc,'top'))
    score('bottom',near(at_height(arc,foot),'bottom'))


def trial():
    print('original')
    report(original,27.14)
    higher = [line.copy() for line in original]
    higher[2][5:,1] += np.linspace(0,3,16)
    print('raising only the west end')
    report(higher,27.14)


if __name__ == '__main__':
    trial()
