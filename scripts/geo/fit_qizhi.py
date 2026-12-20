"""Recover one approximate Qizhi courtyard view from the SCU panorama.

The observations use the charcoal tower and its white neighbour. All
depths, heights, the camera and tree positions are uncertain. This
comparison is for the same image only, not a photogrammetric survey.
"""
from pathlib import Path
from math import atan, cos, degrees, sin
import json
import numpy as np
from scipy.optimize import least_squares

study = json.loads((Path(__file__).resolve().parents[2]/'data/qizhi-study.json').read_text())
centre = np.array(study['viewport'])/2
marks = np.array(study['marks'])
origin = np.array(study['origin'])
axis = np.array(study['edge'])
axis /= np.linalg.norm(axis)
axes = np.array([axis, [-axis[1], axis[0]]])


def world(vec):
    x,z = origin + vec[[0,2]] @ axes
    return np.round([x,vec[1],z],3)


def camera(p):
    u,y,v,turn,rise,f = p[:6]
    d = np.array([cos(turn)*cos(rise),sin(rise),sin(turn)*cos(rise)])
    r = np.array([-sin(turn),0,cos(turn)])
    return np.array([u,y,v]),d,r,np.cross(d,r),f


def screen(p,points):
    eye,d,r,s,f = camera(p)
    pos = np.atleast_2d(points)-eye
    return centre+f*np.stack((pos@r,pos@s),axis=1)/(pos@d)[:,None]


def ground(p,pixels,h):
    eye,d,r,s,f = camera(p)
    x,y = ((np.array(pixels)-centre)/f).T
    b = d+x[:,None]*r+y[:,None]*s
    return eye+b*((h-eye[1])/b[:,1,None])


# Approximate roof, top slab, gallery and vertical end structure.
# The upper balcony is visibly above the four-storey wing.
def anchors(p):
    H,x1,z1,x2,x3,z2,bx,bz,dh,tx,h = p[6:]
    return np.array([[tx,H,58.4],[7.52,H,58.4],[tx,.08,58.4],[7.52,h,58.4],
                     [2.56,h,76.9],[2.56,.08,76.9],[x1,20.6,z1],
                     [x2,h,50.51],[x3,h,50.51],[24.9,h-1.76,z2],
                     [9.32,h-1.76,z2],[9.32,h-3.97,z2],[43.74,22.05,51.05],
                     [bx,2*dh+.13,bz],[bx,3*dh+.13,bz],[bx,4*dh+.13,bz]])


prior = np.array([-16,2.2,23,.934,.498,332,37,24.23,50.6,25.28,41.48,57.75,1.37,67.1,4.15,2.56,17.12])
sigma = np.array([7,.39,6,.19,.076,50,4.5,1.23,1.74,1.32,1.7,.72,.65,1.64,.32,.9,.81])


def residual(p):
    points = (screen(p,anchors(p))-marks[:,:2])/marks[:,2:]
    # Weak guides from long edges and an approximately straight row of trees.
    vp = screen(p,[[1e7,0,0],[0,0,1e7],[0,1e7,0]])
    trees = ground(p,study['treeMounds'],.33)
    return np.r_[points.ravel(),(p-prior)/sigma,(vp[0,1]-445)/5.26,
                 (vp[0,0]-42)/54,(vp[2,1]+312)/61,(trees[:,2]-trees[:,2].mean())/1.25]


def report(label,p,points):
    d = np.linalg.norm(screen(p,points)-marks[:,:2],axis=1)
    print(label,'mean/max (px)',round(d.mean(),2),round(d.max(),2),
          'balconies',d[-3:].round(2).tolist())


p = least_squares(residual,prior,loss='soft_l1',f_scale=1.42).x
eye,d,_,_,f = camera(p)
print('Camera',world(eye),world(eye+d*47),round(2*degrees(atan(centre[1]/f)),3))
print('Inferred tower height, roof extent and platform pitch',p[[6,8,14]].round(2))
for name,h in [('treeMounds',.33),('lampFeet',.09)]:
    print(name,'U,V estimates',ground(p,study[name],h)[:,[0,2]].round(2).tolist())

old = [[2.56,35.48,58.4],[7.52,35.48,58.4],[2.56,.1,58.4],[7.52,17.12,58.4],
       [2.56,17.12,76.9],[2.56,.13,76.9],[24.23,20.6,50.63],[25.28,17.12,50.51],
       [41.4,17.12,50.51],[25.27,15.64,57.55],[9.32,15.64,57.55],[9.32,14.1,57.55],
       [43.74,21.76,51.05],[1.37,4.28,68.21],[1.37,8.43,68.21],[1.37,12.58,68.21]]
report('Old',p,old)
report('Provisional',p,anchors(p))
