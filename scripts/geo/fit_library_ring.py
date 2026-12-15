"""Fit a folded elliptical crown to four measured silhouettes.

Only hand readings are required. All cameras remain fixed. The 3-D
heights are regularised estimates, not dimensions from a blueprint.
"""
from pathlib import Path
from math import atan2, atan, radians, tan, pi
import json
import numpy as np
from scipy.optimize import least_squares
from fit_library_garden import axes
import fit_library_north as north
import fit_library_east as east

root=Path(__file__).resolve().parents[2]
traces=json.loads((root/'data/library-rim-study.json').read_text())


def lens(eye,aim,fov):
    cam=north.local(*eye)
    x,y,z=north.local(*aim)-cam
    return np.r_[cam,fov,atan2(z,x),atan2(y,np.hypot(x,z))]


front=lens([-81.73,2.15,153.01],[-125.63,14.81,81.34],38.55)
west=lens([-273.33,1.96,161.273],[-193.452,3.518,101.111],40.871)
cameras={'front':front,'east':east.pose(),'west':west,'north':north.pose()}
traces['north']={'top':north.study['rim'],'size':north.study['size']}


def image(name,points):
    c=cameras[name]
    centre=np.array(traces[name]['size'])*.5
    f=centre[1]/tan(radians(c[3]*.5))
    w=(points-c[:3])@np.array(axes(c)).T
    return centre+w[:,1:]*f/w[:,0,None]


def boundary(line,obs):
    # Test the uppermost intersection at each measured column. Outside
    # an end cap penalise extrapolation beyond a one-pixel tolerance.
    x,y=obs.T
    u,v=line.T
    dx=np.diff(u)
    d=x[:,None]-u[:-1]
    t=np.clip(d/np.where(abs(dx)<1e-7,1e-7,dx),0,1)
    h=v[:-1]+t*np.diff(v)
    return np.min(h+np.abs(d-t*dx)*2.5+25*np.maximum(np.abs(d-t*dx)-1.12,0),axis=1)-y

# width, depth, eastern span, western span, low cheek offset,
# rising edge, low cheek, eastern base, far side and western base.
start=np.array([20.6,17.64,.376,.212,2.2,
                35.85,34.92,33.78,32.84,33.67,32.33,
                30.05,30.36,30.25,30.09,28.67,28.55])
spread=np.array([.56,.58,.016,.023,.57,.46,.66,.68,.7,.55,.64,.8,.68,.61,.65,.48,.59])


def contours(p,old=False):
    rx,rz,right,left,lip=p[:5]
    def arc(t,y,bump=0):
        return np.stack([-5.04+rx*np.sin(pi*t),y,-29.22-rz+rz*np.cos(pi*t)+bump],axis=1)
    if old:
        a=np.linspace(0,1,23)
        b=np.r_[np.linspace(0,.224,6),np.linspace(.234,1,17)]
        return [arc(a,28.55+8.45*np.maximum(0,1-(2.49*a)**1.31)),
                arc(-b,np.where(b<.232,34.68-2.13*(b/.232)**1.05,28.55))[::-1]]
    a=np.linspace(0,1,13)
    b=np.linspace(right,1,19)
    d=np.linspace(-1,-left,21)
    v=np.linspace(1,0,9)
    hi=arc(a*right,np.interp(a,[0,.25,.5,.75,1],np.r_[37,p[5:9]]))
    low=arc(b,np.interp(b,[right,.6,.8,1],p[11:15]))
    far=arc(d,np.interp(d,[-1,-.55,-left],p[14:]))
    cheek=arc(-v*left,p[9]+(p[10]-p[9])*v,lip*(1-v)**2)
    return [hi,low,far,cheek]


def deviations(p,old=False):
    xyz=np.vstack(contours(p,old))
    return {k:boundary(image(k,xyz),np.array(source['top'])) for k,source in traces.items() if k in cameras}


def residual(p):
    hi,lo,far,cheek=contours(p)
    end=image('east',hi)[-1]
    a,b=image('front',cheek)[0],image('east',cheek)[-1]
    diff=deviations(p)
    left=image('north',np.vstack([hi,lo,far,cheek]))[:,0].min()
    return np.r_[4*(left-596),diff['front'],diff['east']*.92,diff['west'],diff['north']*.98,
                 (a-[387,192]),(b-[474,215]),(end-[622,194])*[2,1],
                 1.9*(p-start)/spread,6*np.diff(np.r_[37,p[5:9]],n=2),
                 18*np.maximum(0,np.diff(p[5:9])+.2)]


def fit():
    return least_squares(residual,start,bounds=(start-1.62*spread,start+1.62*spread),
                         loss='soft_l1',f_scale=4.).x


def model():
    spec=json.loads((root/'data/library-rim.json').read_text())
    return np.r_[spec['radius'],spec['depth'],spec['east'],spec['west'],spec['fold'],
                 spec['tall'][1:],spec['short'],spec['low']]


def report(p,old=False):
    # Vertical skyline error only where both models actually have
    # geometry above the sampled column. The new low lip extends to
    # the left of the old ellipse. Report its two extra marks apart.
    xyz=np.vstack(contours(p,old))
    for k in cameras:
        line=image(k,xyz)
        marks=np.array(traces[k]['top'])
        x,y=marks.T
        u,v=line.T
        t=(x[:,None]-u[:-1])/np.where(abs(np.diff(u))<1e-8,1e-8,np.diff(u))
        top=np.min(np.where((t>=0)&(t<=1),v[:-1]+np.diff(v)*t,np.inf),axis=1)
        err=abs(top-y)
        common=x>=495 if k=='east' else np.ones(len(x),dtype=bool)
        assert np.isfinite(err[common]).all()
        print('old' if old else 'model',k,len(x[common]),
              'mean/max',np.round([err[common].mean(),err[common].max()],2))
        if k=='east' and not old:print('low lip',err[~common].round(2))


if __name__=='__main__':
    print('estimated',fit().round(4))
    report(start,True)
    report(model())
