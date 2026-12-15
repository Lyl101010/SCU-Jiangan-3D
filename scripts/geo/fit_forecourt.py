"""Audit the apparent dimensions of the paired beds on Knowledge Square.

Use the two existing bridge cameras without moving them. The model points
and reference pixels are independent of the code that draws the garden.
Run with the optional scientific environment used for fit_arena.py.
"""
from math import sqrt, tan, radians
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares

root=Path(__file__).resolve().parents[2]
study=json.loads((root/'data/bridge-garden.json').read_text())
garden=json.loads((root/'data/forecourt.json').read_text())
def projection(cam):
    eye,target,fov,width,height=cam
    unit=lambda v:v/np.linalg.norm(v)
    direction=unit(np.array(target)-eye)
    right=unit(np.cross(direction,[0,1,0]))
    down=np.cross(direction,right)
    focus=.5*height/tan(radians(.5*fov))
    def project(u,y,v):
        x=-121.7+(u+.25*v)/sqrt(1.0625)
        z=184.3+(v-.25*u)/sqrt(1.0625)
        vec=np.array([x,y,z])-eye
        return [width*.5,height*.5]+focus*np.array([right@vec,down@vec])/(direction@vec)
    return project

cameras={key:projection(cam) for key,cam in study['cameras'].items()}
def geometry(spec,site,clip=False):
    u,width,gap,centre,north,south,lu,lv,height=spec
    v={0:centre,1:south,-1:north}[site]
    s=1 if site>=0 else -1
    r=width*.5
    g=gap/sqrt(2)
    pt=lambda x,z,y:(u+x,y,v+s*z)
    def triangle(size,cut,up,sign):
        return [pt(sign*x,sign*z,up) for x,z in
                [(-size,size),(-size,-size+cut),(size-cut,size)]]
    points=triangle(r,g,.56,1)+triangle(r,g,.56,-1)+triangle(r-.335,g+.335*sqrt(2),.943,1)
    if clip and site==0:
        limit=garden['centralLimit']-v
        points[3]=pt(r,limit,.56)
        points[5]=pt(limit+g,limit,.56)
    points.extend([pt(lu,-lv,.63),pt(lu,-lv,height)])
    return dict(zip([*'abcdefABC','base','head'],points))

def differences(spec,clip=False,report=False):
    samples=[]
    for photo,site,marks in study['visits']:
        pts=geometry(spec,site,clip)
        diff=np.array([cameras[photo](*pts[k])-pixel for k,pixel in marks.items()])
        if report:print(photo,site,dict(zip(marks,diff.round(1).tolist())))
        samples.extend(diff)
    return np.array(samples)

if __name__=='__main__':
    initial=np.array([10.48,6.65,1.25,-.2,-16,16,1.27,1.37,5.04])
    result=least_squares(lambda spec:differences(spec).ravel(),initial,
      loss='soft_l1',f_scale=3.)
    # Leave room for the centreline of OSM way 484339154 in the final
    # model. Retain the larger disagreement with the image for the record.
    built=[garden[k] for k in ('u','width','gap')]+[garden['stations'][i] for i in (4,3,5)]
    built.extend(garden[k] for k in ('lampU','lampV','top'))
    for values,clip in ((result.x,False),(np.array(built),True)):
        print('u width gap v0 vN vS lampU lampV top',values.round(3))
        err=np.linalg.norm(differences(values,clip),axis=1)
        print(len(err),err.mean().round(3),err.max().round(3))
