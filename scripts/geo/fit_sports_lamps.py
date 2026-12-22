"""Estimate two separate four-light masts using three university views.

Reuse the hall calibrations, including the off-centre axes in both pool
photographs. The arena view cuts off the foot. Sharing the dimensions of
the fixtures supplies a scale there, with uncertain position along the ray.
"""
import json
from math import pi
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

import fit_aquatic as pool
import fit_arena as gym
from pinhole import orientation

marks = json.loads((Path(__file__).resolve().parents[2]/'data/sports-lamps.json').read_text())
deck = .056
adopted = np.array([-6.21,38.41, -19.90,61.30, 9.09,.97,.53,.97, .754,.909])


def screens(vals, key, arena):
    u,v,a,b,h,cap,tip,r,y1,y2 = vals
    is_gym = key=='arena'
    x,z = (a,b) if is_gym else (u,v)
    base = deck if is_gym else deck-.094
    angles = (y2 if is_gym else y1)+np.arange(4)*pi/2
    shade = np.column_stack([x+r*np.cos(angles),np.full(4,h+base),z+r*np.sin(angles)])
    axis = np.array([[x,base+y,z] for y in (0,h,h+cap,h+cap+tip)])
    points = np.vstack([axis,shade])
    if is_gym:
        image = gym.project(arena,points)
    else:
        ref = pool.references[key]
        image = pool.project(np.array(ref['camera']),ref,points)
    # Left to right, with no assumption about the near side of the ring.
    cases = image[4:]
    return dict(foot=image[0],hub=image[1],cap=image[2],tip=image[3],
                housings=cases[cases[:,0].argsort()])


def errors(vals, camera):
    for key, ref in marks.items():
        image = screens(vals,key,camera)
        for label, observed in ref.items():
            if label!='calibration':
                yield key,label,(image[label]-observed).reshape(-1,2)


def solve(camera):
    def loss(vals):
        # Fittings partially overlap and their visible centres are uncertain.
        return np.concatenate([e.ravel()*(.55 if label=='housings' else 1)
                               for _,label,e in errors(vals,camera)])
    seed = [-4,38,-21,61,9.4,1,.5,1.1]
    angles = np.arange(4)*pi/8
    candidates = [least_squares(loss,seed+[a,b]) for a in angles for b in angles]
    fit = min((m for m in candidates if m.success),key=lambda m:m.cost)
    return fit.x


def locate(eye,offset,axis,scale,target,level):
    """Intersect a sight line with a horizontal plane in local coordinates."""
    ray = axis @ np.r_[target-offset,scale]
    return eye + ray*((level-eye[1])/ray[1])


if __name__=='__main__':
    arena = gym.fit()[0]
    print('fit', solve(arena).round(4))
    print('rounded model',adopted)
    for key in marks:
        delta = np.vstack([d for k,_,d in errors(adopted,arena) if k==key])
        distance = np.linalg.norm(delta,axis=1)
        print(key,len(delta),'mean/max pixels',round(distance.mean(),2),round(max(distance),2))
    for key, ref in pool.references.items():
        c = np.array(ref['camera'])
        offset = np.array(ref['viewport'])/2+c[7:9]
        pos = locate(c[:3],offset,pool.axes(c),c[3],marks[key]['foot'],deck-.094)
        print(key,'foot alone',pool.world(pos).round(2))
    pos = pool.world([adopted[0],deck-.094,adopted[1]])
    second = gym.world([adopted[2],deck,adopted[3]])
    print('base positions',pos.round(3),second.round(3),'gap',round(np.linalg.norm(second-pos),2))
    offset = np.array(gym.ref['viewport'])/2
    for h in adopted[4]+np.array([-.5,0,.5]):
        tip = locate(arena[:3],offset,orientation(arena),arena[3],marks['arena']['hub'],h+deck)
        print('arena arm height',round(h,2),'position',gym.world(tip).round(2))
