"""Independent check of the near side of the library crown in five views.

Uses the existing camera fits. No raw imagery needed. Errors are in pixels
of each source frame. The labels top and bottom refer to the stone band.
"""
import argparse
from pathlib import Path
import json
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares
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



# Modify only the radial position and height of the twenty equal intervals
# on the return. The first point is shared with the far side. The last
# meets the upper cheek at the same plan position but a separate elevation.
foot = 27.14
angles = np.linspace(-1,-model()[3],21)*np.pi
out = np.stack([np.sin(angles),np.zeros(21),np.cos(angles)],axis=1)
basis = CubicSpline(np.linspace(0,20,8),np.eye(8),bc_type='clamped')(np.arange(21))
front = [9,10,11,12,13,14,16,18]
feet = np.array(study['feet'])


def shape(radial, lift):
    arc = original[2] + np.asarray(radial)[:,None]*out
    arc[:,1] += lift
    return [original[0],original[1],arc,original[3]]


def legs(arc):
    return project(at_height(arc-.23*out,deck))-origin


def objective(p):
    lines = shape(basis[:,1:-1]@p[:6],basis[:,1:]@p[6:])
    arc = lines[2]
    projected = project(arc)-origin
    # The first 10 west columns measure this side of the band. Check the
    # last 3 marks and the other 3 views separately after fitting.
    west = skyline(lines,'west')[:10]
    heading = np.unwrap(np.arctan2(*np.diff(arc[:,[0,2]],axis=0).T))
    turn = np.diff(heading)
    elevation = arc[:,1]
    return np.r_[.92*near(arc,'top'),.65*near(at_height(arc,foot),'bottom'),
                 1.3*(legs(arc)[front]-feet).ravel(),
                 2*(projected[:,0].min()-study['edge'][0]),.8*(projected[4,0]-study['edge'][1]),
                 2.4*west,.8*p,39*np.diff(elevation,n=2),
                 10*np.maximum(0,foot+1.6-elevation),7*np.diff(elevation),
                 24*(turn-.121),100*np.maximum(0,.048-turn),
                 12*(heading[0]+1.515),14*(heading[-1]-.85)]


def compare():
    fit = least_squares(objective,np.zeros(13),max_nfev=100)
    assert fit.success
    p = fit.x
    delta = dict(radial=(basis[:,1:-1]@p[:6]).round(3).tolist(),
                 lift=(basis[:,1:]@p[6:]).round(3).tolist())
    lines = shape(**delta)
    print('adjusted')
    report(lines,foot)
    for key,arc,indices in [('old',original[2],range(10,19,2)),('new',lines[2],front)]:
        supports = legs(arc)[list(indices)]
        dist = np.linalg.norm(supports[:,None]-feet[None,:],axis=2)
        score(key+' nearest projected foot',dist.min(axis=0))
        print('stations 9 to 18',len(supports))
    print('minimum vertical band',round(lines[2][:,1].min()-foot,3))
    assert np.allclose(lines[2][0],original[2][0])
    assert np.allclose(lines[2][-1,[0,2]],original[2][-1,[0,2]])
    for name,mean,peak in zip(ground,[3.26,4.93,2.76,8.87],[8.1,12.5,12.8,18.65]):
        error = abs(skyline(lines,name))
        assert error.mean()<mean and error.max()<peak
    return delta


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true',help='store offsets from library-rim.json')
    args = parser.parse_args()
    trial()
    data = compare()
    dest = root / 'library-return.json'
    if args.write:
        dest.write_text('{\n  '+',\n  '.join(json.dumps(k)+': '+json.dumps(v) for k,v in data.items())+'\n}\n')
    else:
        assert data == json.loads(dest.read_text())
