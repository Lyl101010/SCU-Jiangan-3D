"""Constrain White Stone Bridge proportions across panorama rotations.

Only the cap centres are shared. Every image has its own orientation at
one optical centre, with a common rectilinear projection. The last image
does not take part in estimating the lens, station or structure.
"""
from math import atan, degrees
import numpy as np
from scipy.optimize import least_squares
from fit_white_bridge import basis, centre, data, east_z, end, length, project, west_z, world

marks = data['rotations']
marks['original']['east'] = data['eastCaps']
fit_names = [name for name in marks if name!='check']
# Rough headings in radians, starting with the first photograph.
poses = [[.17,-.012,.02],[.94,-.3,0],[1.6,-.35,0],[3.19,-.16,-.03],
         [.13,-.026,.03],[4.03,-.06,-.025],[-.75,.19,.04]]
# Initial dimensions in bays, unknown until the scale is restored.
initial = np.r_[14,1.4,26,590,.9,-.1,21,np.ravel(poses)]
# First east post is counted from the northernmost post.
candidate = 41,23


def constrain(raw,counts):
    q = raw.copy()
    if counts:
        n,k = counts
        q[2] = k+q[1]
        q[6] = n-q[2]
    return q


def errors(q,name,angles):
    width,forward,north,focal,rail,drop,south = q[:7]
    target = marks[name]
    u,pitch,roll = angles
    diffs = []
    for side in ('east','west'):
        if side not in target:
            continue
        points = target[side]
        i = np.arange(len(points))
        if side=='east':
            distance = forward+target['first']+i*target['step']
        else:
            distance = north-i if target['step']==1 else -south+i
        delta = rail if side=='east' else rail-width
        xyz = np.column_stack([np.full(len(i),delta),np.full(len(i),drop),distance])
        predicted = project([end,0,0,u,pitch,focal,roll],xyz)
        diffs.extend(predicted-np.array(points))
    return np.asarray(diffs)


def residual(raw,counts):
    q = constrain(raw,counts)
    terms = [errors(q,name,angles).ravel()
             for name,angles in zip(fit_names,q[7:].reshape(-1,3))]
    # Weak regularization for the tilt of horizons and the two close posts
    # of the side view. No assumption on the physical size of the railings.
    return np.concatenate([*terms,q[9::3]*75])


def solve(counts=None):
    keep = np.arange(len(initial)) if not counts else np.delete(np.arange(len(initial)),[2,6])
    def full(x):
        z = initial.copy()
        z[keep] = x
        return constrain(z,counts)
    result = least_squares(lambda x:residual(full(x),None),initial[keep],
                           x_scale='jac',loss='soft_l1',f_scale=3)
    assert result.success
    return full(result.x)


def camera(q,counts,name,angles=None,eye_y=1.845):
    n,k = counts
    step = (east_z-west_z)/q[0]
    if angles is None:
        angles = q[7:].reshape(-1,3)[fit_names.index(name)]
    u,pitch,roll = angles
    return np.array([(end-length/2)+(k+q[1]-n/2)*step,east_z-q[4]*step,eye_y,u,pitch,q[3],roll])


def fit_pose(q,name,chosen=None,level=False):
    start = [3.13,-.082,0] if name=='check' else q[7:].reshape(-1,3)[fit_names.index(name)]
    def angles(x):
        return np.r_[x,0] if level else x
    def objective(x):
        diff = errors(q,name,angles(x))
        return (diff if chosen is None else diff[chosen]).ravel()
    opt = least_squares(objective,start[:2] if level else start)
    a = angles(opt.x)
    return a,np.linalg.norm(errors(q,name,a),axis=1)


def inspect():
    free = solve()
    print('unconstrained n,k,width in bays,focal length in px',
          np.round([free[2]+free[6],free[2]-free[1],free[0],free[3]],3))
    for counts in [(40,22),(40,23),(41,22),(41,23),(41,24),(42,23),(42,24),(56,25),(56,31)]:
        q = solve(counts)
        e = residual(q,counts)[:-len(fit_names)].reshape(-1,2)
        norms = np.linalg.norm(e,axis=1)
        print('bays,index',counts,'inset',round((length-(east_z-west_z)*counts[0]/q[0])/2,2),
              'focal',round(q[3],1),'marks',len(e),
              'mean/max',round(norms.mean(),2),round(norms.max(),2))
    q = solve(candidate)
    n,k = candidate
    step = (east_z-west_z)/q[0]
    fov = 2*degrees(atan(centre[1]/q[3]))
    print('step',round(step,3),'inset',round((length-step*n)/2,3),'assumed eye 1.845 -> top',round(1.845+q[5]*step,3))
    chosen = [0,3,8,13]
    angles,gaps = fit_pose(q,'check',chosen)
    withheld = np.delete(gaps,chosen)
    print('check',len(withheld),'unused marks, mean/max px',round(withheld.mean(),2),
          round(withheld.max(),2))
    for name in [*fit_names,'check']:
        p = camera(q,candidate,name,angles if name=='check' else None)
        gaps = np.linalg.norm(errors(q,name,p[[3,4,6]]),axis=1)
        eye = np.array([p[1],p[2],end-p[0]])
        print(name,'eye',world(eye),'aim',world(eye+25*basis(p)[:,2]),
              'vfov',round(fov,3),'roll',round(p[6],7),'mean/max px',round(gaps.mean(),2),round(gaps.max(),2))


if __name__=='__main__':
    inspect()
