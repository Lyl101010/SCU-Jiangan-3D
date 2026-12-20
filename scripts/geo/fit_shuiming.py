"""Approximate the SCU panorama camera from the SW facade of Shuiming.

The published image need not be redistributed. Coordinates in the accompanying
file are observations on a 970 by 508 view, not surveyed dimensions. Orange
window positions are excluded from the camera adjustment.
"""
from pathlib import Path
from math import atan, cos, degrees, sin
import json
import numpy as np
from scipy.optimize import least_squares

spec = json.loads((Path(__file__).resolve().parents[2]/'data/shuiming-front.json').read_text())
centre = np.array(spec['viewport'])/2
base = [20,1.7,51,.23,.292,407]
origin = np.array([-37.06,-29.38])
axis = np.array([30.63,40.97])
axis /= np.linalg.norm(axis)
axes = np.array([axis, [-axis[1], axis[0]]])
def world(vec):
    x,z = origin + vec[[0,2]] @ axes
    return np.round([x,vec[1],z],3)

def camera(p):
    eye = p[:3]
    turn,rise,f = p[3:]
    forward = np.array([sin(turn)*cos(rise),sin(rise),-cos(turn)*cos(rise)])
    right = np.array([cos(turn),0,sin(turn)])
    return eye,forward,right,np.cross(forward,right),f

def screen(p,points):
    eye,d,r,s,f = camera(p)
    xyz = np.array(points)-eye
    return centre + f*np.stack((xyz@r,xyz@s),axis=1)/(xyz@d)[:,None]

def ground(p,marks,h):
    eye,d,r,s,f = camera(p)
    x,y = ((np.array(marks)-centre)/f).T
    b = d + x[:,None]*r + y[:,None]*s
    return eye + b*((h-eye[1])/b[:,1,None])

def controls(p):
    pts = [[8.16+8.2*k,18.64,2.08] for k in range(4)]
    pts += [[8.16+8.2*k,14.6,1.26] for k in (1,2,3)]
    pts += [[8.16+8.2*k,.77,1.32] for k in (1,2,3)]
    pts += [[8.16+4.1*k,9.56,.81] for k in (1,3,5)]
    errors = screen(p,pts)-spec['supports']
    roof = screen(p,[[8.16+8.2*k,22.48,2.58] for k in (0,4)])
    (a,b),(c,d) = spec['roofEdge']
    edge = roof[:,1] - (b+(roof[:,0]-a)*(d-b)/(c-a))
    return errors,edge

def residual(p):
    errors,edge = controls(p)
    # Viewpoint, eye height and field of view are uncertain. Use the
    # inferred alignment of the three tree boxes to the right of the path
    # as a soft prior. It is not an independent ground control.
    prior = (p-base)/[10,.45,9,.23,.08,50]
    row = (ground(p,spec['treeFeet'],.22)[:,0]-28.6)/.85
    return np.r_[errors.ravel()/3,edge/3,prior,row]

def summary(tag,delta):
    d = np.linalg.norm(delta,axis=1)
    print(tag,len(d),'mean/max (px)',round(d.mean(),2),round(d.max(),2))

p = least_squares(residual,base).x
e,d,_,_,f = camera(p)
print('Camera',world(e),world(e+d*54),round(2*degrees(atan(centre[1]/f)),3))
errors,edge = controls(p)
summary('Uprights',errors)
print('Roof vertical errors (px)',edge.round(2))
for name in ['oldWindows','windowsFit']:
    first,step,half_gap,y = spec[name]
    pts = [[first+step*i+side*half_gap,y,2.26] for i in range(6) for side in (-1,1)]
    summary(name,screen(p,pts)-spec['windows'])
a,b,bottom,top = spec['box']
summary('Panel',screen(p,[[a,top,2.16],[b,top,2.16],[b,bottom,2.16],[a,bottom,2.16]])-spec['orange'])
for marks,h in [('treeFeet',.22),('cycleRow',.11)]:
    print(marks,'local u,v',ground(p,spec[marks],h)[:,[0,2]].round(2).tolist())
