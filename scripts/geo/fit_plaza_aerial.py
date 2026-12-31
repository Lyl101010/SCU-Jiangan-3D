"""Estimate a rectilinear three.js camera for the SCU oblique plaza crop.

All observations are on the ground plane. The coloured surfaces, additional
paving and the walls of the library play no part in estimating the camera.
Changing the viewport aspect ratio does change the apparent crop.
"""
import json

import numpy as np
from scipy.optimize import least_squares

from fit_island_drive import basis, error, ground, origin, rim_distance, study

# In a 1610 by 1080 image, a 760 by 438 crop starts at (507,400).
size = np.array([760.,438.])
principal = np.array([805.,540.]) - [507.,400.]
edge = np.array([[x,y] for x,*ends in study['grassEdge'] for y in ends])
# Try several oblique angles to avoid a local minimum when leaving out
# the foreshortened strip ends. Angles in radians, focal length in pixels.
seeds = [[-224,104,229,-.68,.53,0,535],
         [-170,85,200,-.94,.52,0,390],
         [-190,102,220,-.85,.60,0,500]]


def frame(q):
    x,y,z,a,d,b,f = q
    ca,cd,cb = np.cos([a,d,b])
    sa,sd,sb = np.sin([a,d,b])
    forward = np.array([ca*cd,-sd,sa*cd])
    right = np.array([-sa,0,ca])
    down = np.cross(forward,right)
    return np.array([x,y,z]), np.array([right*cb-down*sb,down*cb+right*sb,forward])


def matrix(q):
    """Projection of the plaza's local horizontal coordinates into the crop."""
    eye,axes = frame(q)
    flat = axes[:,[0,2]]
    m = np.column_stack([flat@basis.T,flat@origin-axes@eye])
    m[:2] = m[:2]*q[6]+principal[:,None]*m[2]
    return m/m[2,2]


def recover(use=slice(None), samples=edge):
    def residual(q):
        h = matrix(q)
        return np.r_[error(h)[use].ravel()/2.,rim_distance(h,samples)]
    trials = (least_squares(residual,s,x_scale='jac',loss='soft_l1',f_scale=2.) for s in seeds)
    solution = min(trials,key=lambda r:r.cost)
    assert solution.success and solution.x[1]>0 and solution.x[6]>0
    return solution.x


def pose(q):
    eye,axes = frame(q)
    aim = eye-axes[2]*eye[1]/axes[2,1]
    return dict(eye=eye.round(5).tolist(),aim=aim.round(5).tolist(),
                fov=round(float(np.degrees(2*np.arctan(.5*size[1]/q[6]))),6),
                roll=round(float(np.degrees(q[5])),6),shift=(principal/size-.5).round(8).tolist())


def image(q,xz,height=0):
    eye,axes = frame(q)
    x,z = np.array(xz).T
    relative = np.column_stack([x,np.broadcast_to(height,len(z)),z])-eye
    p = relative@axes.T
    return q[6]*p[:,:2]/p[:,2:]+principal


def rms(a):
    return np.sqrt(np.mean(a*a))


def check():
    q = recover()
    print('plazaAerial',json.dumps(pose(q)))
    h = matrix(q)
    print('rim and control coordinate RMS px',rms(rim_distance(h,edge)),rms(error(h)))
    assert rms(rim_distance(h,edge))<.6 and rms(error(h))<6.
    distances = []
    for i in range(3):
        # Omit one third of the controls and one third of the paired columns.
        left = np.arange(len(ground))%3==i
        out = np.arange(len(edge))//2%3==i
        estimate = recover(~left,edge[~out])
        hi = matrix(estimate)
        delta = np.linalg.norm(q[:3]-estimate[:3])
        rim = rms(rim_distance(hi,edge[out]))
        print('held group',i,'rim RMS px',round(rim,3),'eye delta m',round(delta,3))
        distances.extend(np.linalg.norm(error(hi)[left],axis=1))
        assert rim<1.1 and delta<2.6
    print('held control distance px, mean and max',np.mean(distances),max(distances))
    assert max(distances)<19.


if __name__=='__main__':
    check()
