"""Estimate two garden curves from the university's campus panorama.

A single rectilinear view, fixed screen centre and level horizon. Input
uses the library's local frame in metres. No photo included or needed.
"""
from pathlib import Path
from math import sin, cos, atan2, atan, degrees
import json
import numpy as np
from scipy.optimize import least_squares

study=json.loads((Path(__file__).resolve().parents[2]/'data/library-arc-study.json').read_text())
center=np.array(study['center'])
marks=np.array(study['marks'])


def axes(c):
    yaw,pitch=c[4:]
    right=np.array([-sin(yaw),0,cos(yaw)])
    aim=np.array([cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw)])
    return aim,right,np.cross(aim,right)


def errors(c):
    a,r,d=axes(c)
    delta=marks[:,:3]-c[:3]
    return center+(delta@np.stack([r,d],axis=1))*c[3]/(delta@a)[:,None]-marks[:,3:]


def unproject(pixels,c,height=0):
    a,r,d=axes(c)
    offsets=np.array(pixels)-center
    ray=a+(offsets@np.stack([r,d]))/c[3]
    return (c[:3]+ray*(height-c[1])/ray[:,1,None])[:,[0,2]]


def world(u,y,v):
    yaw=atan2(60.63,62.72)
    return [-107.5+u*cos(yaw)+v*sin(yaw),y,88.225+v*cos(yaw)-u*sin(yaw)]


def pose():
    initial=[-150,82,56,550,-.43,-.6]
    bounds=([-400,34,-168,250,-1.6,-1.28],[-96,300,244,1825,.6,-.21])
    return least_squares(lambda c:errors(c).ravel(),initial,loss='soft_l1',f_scale=1.5,bounds=bounds).x


if __name__=='__main__':
    cam=pose()
    residual=np.linalg.norm(errors(cam),axis=1)
    print('controls, mean, max',len(residual),residual.mean().round(2),residual.max().round(2))
    print('eye',np.round(world(*cam[:3]),3),'aim',np.round(world(*(cam[:3]+100*axes(cam)[0])),3))
    print('FOV, centred 1280 x 848 crop',round(degrees(2*atan(424/cam[3])),4))
    for name in ['edge','lane','links','lights']:
        print(name,unproject(study[name],cam,.98 if name=='lights' else 0).round(2).tolist())
