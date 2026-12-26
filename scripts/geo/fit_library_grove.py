"""Estimate the two groups behind Jiang'an Library on Mingyuan Lake.

Inputs are hand-read observations and the current site geometry. Never
associate a specific trunk between seasons or treat a camera fit as a
survey. See docs/LIBRARY_GROVE.md for image scales and uncertainty.
"""
import fit_qiming as qiming
import fit_library_north as north
from fit_library_ring import image, cameras, traces
from scipy.optimize import least_squares
from scipy.spatial.distance import pdist
from scipy.optimize import linear_sum_assignment
from pathlib import Path
import json
import numpy as np
import shapely as sh
from shapely import LineString,Point,Polygon

root=Path(__file__).resolve().parents[2]
study=json.loads((root/'data/library-grove-study.json').read_text())
back=json.loads((root/'data/library-back.json').read_text())
autumn,winter=study['autumn'],study['winter']
route=next(g for g in north.layout['ways'] if g['id']=='w604437740')
arc=LineString([north.local(x,0,z)[[0,2]] for x,z in route['path']])
banks=north.lake
traces['winter']={'size':winter['size']}


def grove_marks(north_shift=0.):
    # Ground and eave observations span both the library and Qiming.
    # Work in the same local coordinates as fit_library_north.
    building=qiming.features([5.65,.41,15.88,-1.12,15.075,7.517,17.165,4.653,
                              142.284,155.485,10.806,14.343])
    # The historical planting study uses the original OSM reference.
    # Only the Qiming points move in the position comparison.
    shift=np.array([0.,0.,north_shift])
    marks={key:north.local(*(qiming.world(p)-shift)) for key,p in building.items()}
    marks.update(eastJamb=[26.85,27.65,-63.2],eastCurve=back['upper'][0],
                 eastBay=back['upper'][-1],eastFold=[4.675,26.075,-74.65],
                 waist=back['middle'][0],inner=back['middle'][-1],
                 step=[-17.69,27.24,-73.12],peak=back['right'][0],end=back['right'][-1],
                 west=[-38.39,27,-63.3],fin=[-5.04,37,-29.22],rod=[-5.04,39.685,-29.43])
    return marks


def winter_pose(north_shift=0.):
    marks=grove_marks(north_shift)
    obs=winter['marks']
    points=np.array([marks[k] for k in obs])
    xy=np.array(list(obs.values()))

    def residual(c):
        cameras['winter']=c
        # An unconstrained solve places the optical centre over the lake.
        # Retain a bank prior and report the remaining registration error.
        water=banks.distance(Point(c[0],c[2]))
        return np.r_[(image('winter',points)-xy).ravel(),(c[1]-1.62)*40,(water-6)*15]

    guess=[-13.,1.6,-438.,40.,1.715,.09]
    result=least_squares(residual,guess,x_scale=[14,1,14,1,.005,.005],
                         loss='soft_l1',f_scale=6)
    assert result.success
    cameras['winter']=result.x
    err=np.linalg.norm(image('winter',points)-xy,axis=1)
    return result.x,err


def stacks(k):
    # Ground priors inferred from the two intersecting swaths of
    # sight lines. Both groups lie lake-side of the mapped loop.
    if k==0:
        bands=[(-125.8,-13.7,4.6),(-122.1,-12.3,7.25),(-118.5,-10.4,9.1),
               (-114.75,-8.7,10.67),(-111.04,-6.9,12.95)]
        return np.array([[u,v+.152*u] for v,l,r in bands for u in np.linspace(l,r,6)])
    bands=[(-125.9,-33.68,-27.46),(-121.52,-34.3,-27.88),
           (-116.86,-34.76,-28.53),(-112.25,-35.,-28.78),(-108.28,-31.84,-28.92)]
    return np.array([[u,v] for i,(v,l,r) in enumerate(bands) for u in np.linspace(l,r,3 if i<4 else 2)])


def columns(p,frame):
    z=np.zeros(len(p))
    return image(frame,np.column_stack([p[:,0],z,p[:,1]]))[:,0]


def refine(k):
    start=stacks(k)
    n=len(start)
    targets=sorted([p[0] for p in autumn['peaks'][k]]+autumn['bases'][k])
    goal=np.quantile(targets,np.linspace(0,1,n))
    other=np.quantile(winter['bases'][k],np.linspace(0,1,n))
    # Initial phases keep one row from fully screening the next when
    # looking down the lines. Never assign supposed tree IDs between
    # seasons. Match the projected distributions instead.
    seed=start.copy()
    phi=np.arange(n)*2.399963
    seed[:,0]+=.69*np.sin(phi)
    seed[:,1]+=.53*np.cos(phi)
    lake_limit=6.7 if not k else 7.
    peaks=np.array(autumn['peaks'][k])[:,0]
    match=None
    def loss(t):
        p=t.reshape(n,2)
        d=pdist(p)
        trunks=sh.points(p)
        cols=columns(p,'north')
        a=(np.sort(cols)-goal)/9.5
        if match is not None:a=np.r_[a,(cols[match]-peaks)/3.15]
        b=(np.sort(columns(p,'winter'))-other)/15.
        return np.r_[a,b,((p-seed)/1.04).ravel(),
                     np.minimum(d-3.13,0)*6.4,
                     np.minimum(sh.distance(trunks,banks)-lake_limit,0)*7,
                     np.minimum(sh.distance(trunks,arc)-4.46,0)*9]
    fit=least_squares(loss,seed.ravel(),max_nfev=22,ftol=2e-5)
    cols=columns(fit.x.reshape(n,2),'north')
    match=linear_sum_assignment(abs(peaks[:,None]-cols[None,:]))[1]
    fit=least_squares(loss,fit.x,max_nfev=18,ftol=2e-5)
    return fit.x.reshape(n,2)


def trees(k):
    p=refine(k)
    # The vegetation data are rounded to 10 cm everywhere on campus.
    positions=np.array([north.world(x,0,z)[[0,2]] for x,z in p]).round(1)
    p=np.array([north.local(x,0,z)[[0,2]] for x,z in positions])
    cols=columns(p,'north')
    marks=np.array(autumn['peaks'][k])
    visible=linear_sum_assignment(abs(marks[:,0,None]-cols[None,:]))[1]
    # One narrow tapered crown uses about 96 percent of the atlas cell.
    # Heights are estimates above the foot of each tree. The bank has a
    # small undulation; allow an average rise here, attach to the exact
    # terrain surface only at run time.
    heights=np.linspace(12,28,33)
    def to_height(u,v,y):
        pts=[[u,h,v] for h in heights[::-1]]
        return (np.interp(y,image('north',np.array(pts))[:,1],heights[::-1])-.28)/.96
    h=np.array([to_height(u,v,y) for (u,v),y in zip(p[visible],marks[:,1])])
    rng=np.random.default_rng(40394+k)
    front=np.interp(cols,marks[:,0],h)
    canopy=front-rng.uniform(2.9,6.1,size=len(p))
    canopy[visible]=h
    # The lake-specific branches taper more sharply than the old conifer.
    # Match the width of both groups without moving trunk or tip centres.
    widths=rng.uniform(.592,.767,len(p))
    widths[visible]*=.974
    plants=[[float(x),float(z),round(float(height),1),2,round(float(width),3)]
            for (x,z),height,width in zip(positions,canopy,widths)]
    xerr=np.abs(cols[visible]-marks[:,0])
    side=columns(p,'winter')
    order=np.quantile(winter['bases'][k],np.linspace(0,1,len(p)))
    distribution=np.abs(np.sort(side)-order)
    radius=sh.points(p)
    clear=[pdist(p).min(),sh.distance(radius,banks).min(),sh.distance(radius,arc).min()]
    assert min(clear[i]-bound for i,bound in enumerate([2.9,6.3,4.22]))>0
    print('group',k,'peaks mean/max',np.round([xerr.mean(),xerr.max()],2),
          'winter quantiles',np.round([distribution.mean(),distribution.max()],2),
          'tree, water, loop',np.round(clear,2))
    return plants,visible.tolist()


def generate():
    cam,err=winter_pose()
    print('winter',np.round(cam,5),'px mean/max',np.round([err.mean(),err.max()],2))
    a,b=trees(0),trees(1)
    return {'camera':cam.round(7).tolist(),'east':a[0],'west':b[0],
            'leaders':[a[1],b[1]]}


if __name__=='__main__':
    data=generate()
    # Stable, compact rows. The source files need no imagery or network.
    def format_value(value):
        if len(value)<10:return json.dumps(value,separators=(',',':'))
        rows=[json.dumps(row,separators=(',',':')) for row in value]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'
    fields=[f'  "{k}": '+format_value(v) for k,v in data.items()]
    (root/'data/library-grove.json').write_text('{\n'+',\n'.join(fields)+'\n}\n')
