"""Estimate the screen wall of the first shop block from two SCU panoramas.

Offline only. Source https://gis.scu.edu.cn/ > 江安 > 青春广场 and
西园一餐厅 facing the street. All marks below are read on 1610 x 1080
screens, inner panorama 1288 x 864. See docs/MARKET.md for limitations.
"""
import json
from math import sin, cos, acos, tan, atan, pi
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
data = json.loads((root/'public/data/layout.json').read_text())
block = next(x for x in data['buildings'] if x['id'] == 'w599589116')
center = np.array([-658.10,314.68])
c,s = cos(1.820265),sin(1.820265)
axes = np.array([[c,s],[-s,c]])
left,right = (np.asarray(block['plan'][0][16:18]) - center) @ axes
mid = (left+right)/2
base = np.array([*(([-614.097,303.456]-center) @ axes),2.209,432/tan(85.10*pi/360)])


def project(cam, x, y, z):
    u,d,h,f,yaw,pitch = cam
    across = (x-u)*cos(yaw)-(d-z)*sin(yaw)
    depth = (d-z)*cos(yaw)+(x-u)*sin(yaw)
    up = cos(pitch)*(y-h)-depth*sin(pitch)
    w = depth*cos(pitch)+(y-h)*sin(pitch)
    return np.array([805+f*across/w,540-f*up/w])


def error(cam, marks):
    out = []
    for _,x,y,z,a,b,sigma in marks:
        out.extend((project(cam,x,y,z)-[a,b])/sigma)
    return out


def station(cam):
    u,d,h,f,yaw,pitch = cam
    p = center + axes @ [u,d]
    aim = p + axes @ [30*sin(yaw),-30*cos(yaw)]
    return np.round([p[0],h,p[1],aim[0],h+30*tan(pitch),aim[1],360*atan(432/f)/pi],3)


def bay(i,r,h,w=0):
    t = 2*acos(8.73/25.7)*i/37
    return r*sin(t)+w*cos(t),h,r*cos(t)-w*sin(t)


# The last column weights uncertain readings, including portions hidden by
# foliage, perspective distortion near the edge and the panorama menu.
bridge = [
    ('eave',0,12.19,26.57,783,610,4),('step',0,.21,26.76,783,667,2),
    ('roof',0,14.38,13.35,783,599,4),
    ('left',*bay(-14,25.7,10.35),681,624,5),('right',*bay(14,25.7,10.35),885,626,5),
    ('signwall',-34.075,16.67,8.26,646,585,6),
    ('pole',.68,15,69.15,790,482,3),('base',.68,.72,69.15,785,679,5),
    ('edge',-1.375,.2925,70.78,754,684,10),('edge2',2.735,.2925,70.78,811,684,10)
]
side = [
    ('wall',-34.114,16.68,8.23,1005,499,3),
    ('sign top',-31.897,14.36,8.52,1021,518,2),
    ('sign last',-31.897,7.296,8.52,1030,585,2),
    ('vent',-29.559,12.1,8.63,1040,531,3),
    ('canopy 2',*bay(-12,27.68,3.6,2.63),1077,617,6),
    ('left tip',*bay(-6,27.68,3.6,-2.63),1135,601,6),
    ('right tip',*bay(-6,27.68,3.6,2.63),1247,587,9),
    ('base',*bay(-13,26.7,.21),1097,675,5),
    ('eave',*bay(-13,26.57,12.19),1073,487,8)]


def side_error(t):
    return error([*base[:3],*t],side) + [(t[0]-base[3])/14]


def bridge_error(t):
    return error(t,bridge) + [(t[2]-2.25)/.26,(t[3]-base[3])/40]


# Neither calibration uses the tower itself. Keep the OSM corners fixed.
street = np.r_[base[:3],least_squares(side_error,[470,-1.16,.158],loss='soft_l1').x]
plaza = least_squares(bridge_error,[1.3,105,2.2,465,.02,.22],loss='soft_l1').x
for camera,marks in [(street,side),(plaza,bridge)]:
    print(station(camera))
    d = [np.linalg.norm(project(camera,x,y,z)-[px,py]) for _,x,y,z,px,py,_ in marks]
    print('reference px mean/max',np.round([np.mean(d),max(d)],2))


def fit(label, point, spans):
    # Use vertical extent relative to the foot of the wall in each image.
    x,z = point
    def residual(h):
        return [project(cam,x,0,z)[1]-project(cam,x,h[0],z)[1]-span
                for cam,span in zip((street,plaza),spans)]
    solution = least_squares(residual,[12.])
    print(label,'joint height',round(solution.x[0],2),'m, residual',np.round(solution.fun,1),'px')


fit('left',left+[0,.2],[111,111])
fit('right',right+[0,.2],[134,108])
fit('screen top',mid+[0,.41],[86,78])
fit('screen bottom',mid+[0,.41],[57,51])
fit('screen centre',mid+[0,.41],[70,64])
