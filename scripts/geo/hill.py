"""Orient the five views of Bugaoshan from the north end of White Stone Bridge.

No panorama pixels are required. Fit rail-post projections first. A single
optical centre with a common focal length is assumed. Use the adjacent
curb as a separate local plane, since the difference in grade between
road, pavement, bridge and stone cannot be recovered from a panorama.
"""
from math import sin, cos, degrees, atan
import json

import numpy as np
from scipy.optimize import least_squares
from fit_white_bridge import basis, root, ways, length, east, along, b as end

marks = json.loads((root/'data/hill-study.json').read_text())
centre = np.array(marks['viewport'])/2
plan = json.loads((root/'data/white-bridge.json').read_text())
assert plan['way'] == marks['bridge']
n = plan['posts']
step = (length - plan['inset']*2)/n
street = next(w['path'] for w in ways if w['id'] == marks['street'])
assert np.allclose(street[-1], end)
north = np.array(street[-2])-end
north /= np.linalg.norm(north)
right = np.array([-north[1], north[0]])
views = ['east', 'south', 'north', 'front', 'close']
labels = ['inner', 'turn', 'red', 'outer', 'white', 'asphalt', 'yellow', 'edge0']
held = {'stele','face','peak','stone','cycad','branch','palm','plant'}


def rail(v):
    """[across, up, along] with zero at the northern end of the OSM road."""
    return np.stack([np.full(n+1,v), np.full(n+1,plan['top']),
                     -plan['inset'] - np.arange(n+1)*step],axis=1)


caps = rail(plan['rail'][1])
left = rail(plan['rail'][0])


def rotation(angles):
    h,p,r = angles
    return basis([0,0,0,h,p,0,r])


def project(x,a,pts):
    s = (np.asarray(pts)-x[:3]) @ rotation(a)
    return centre + x[3]*s[...,:2]/s[...,2:]


def rail_errors(p,k):
    v,y,_,f = p[:4]
    e,s = p[4:7],p[7:10]
    return np.concatenate([
        (project(p,e,caps[:len(marks['east'])])-marks['east']).ravel(),
        (project(p,s,caps[k:k+len(marks['south'])])-marks['south']).ravel(),
        (project(p,s,left[[0,-1]])-marks['west']).ravel()/2,
        (project(p,s,caps[-1])-marks['farLeft'])/2,
        [(v+8.5)/.94, (y-1.77)/.13, (f-587)/35, e[2]/.03, s[2]/.03]
    ])


def solve_rail(k):
    x = [-8.56,1.78,15.,587,1.86,-.23,-.03,3.46,-.158,.04]
    return least_squares(rail_errors,x,args=(k,),loss='soft_l1',x_scale='jac')


def axes(r,angle):
    """Horizontal components across and along the path in the photographs."""
    return np.array([cos(angle)*r[0]-sin(angle)*r[2],
                     sin(angle)*r[0]+cos(angle)*r[2]])


def rays(a,point,focal):
    return np.r_[(np.asarray(point)-centre)/focal,1.] @ rotation(a).T


def poses(x):
    return dict(zip(views,x[4:19].reshape(-1,3)))


def displacement(x,src,dst,key):
    """Rotate a direction between two photographs, without a depth estimate."""
    p = marks['points']
    a = poses(x)
    r = rays(a[src],p[src][key],x[3]) @ rotation(a[dst])
    return r[:2]/r[2]*x[3]+centre-p[dst][key]


def street_errors(x):
    # Angles are relative to the bridge. Each pavement edge is a straight
    # line parallel to the street except for the transverse red stripe.
    f = x[3]
    angle = x[19]
    v = np.array([cos(angle),0,-sin(angle)])
    u = np.array([sin(angle),0,cos(angle)])
    pars = dict(zip(labels,x[20:]))
    terms = []
    for name,a in poses(x).items():
        mat = rotation(a)
        for label,pts in marks['lines'][name].items():
            down = -1.08 if label in ('asphalt','white','yellow') else -1.
            axis,side = (v,u) if label == 'edge0' else (u,v)
            normal = np.cross(axis,side*pars[label]+[0,down,0]) @ mat
            offset = (np.asarray(pts)-centre) @ normal[:2]+normal[2]*f
            terms.extend(offset/np.linalg.norm(normal[:2])/3)
    # Reserve the stones and their neighbouring plants for a reprojection
    # check. The drain, white pole and low light are closer to the camera.
    for src,dst,tag in [('south','east','drain'),('south','close','white'),
                        ('close','front','low'),('close','front','lip')]:
        terms.extend(displacement(x,src,dst,tag)/3)
    terms.extend(x[12:19:3]/.056)
    terms.append(angle/.06)
    return terms


def estimate(k):
    raw = solve_rail(k)
    x = np.r_[raw.x, .24,-.3,.02,-.91,-.081,.01,-1.12,-.29,.01,-.05,
              1.1,.88,-1.3,-1.57,2.46,1.47,6.1,-.6]
    def loss(p):
        return np.r_[rail_errors(p[:10],k), street_errors(p)]
    sol = least_squares(loss,x,loss='soft_l1',x_scale='jac')
    assert sol.success
    return sol.x


def station(x,height):
    # OSM street direction differs from the bridge by about 2.5 degrees.
    # Carry over only the distance along this street. Remap the lateral
    # distance using the road edge, for a consistent walkable width.
    pc = east*x[0]+along*x[2]
    return np.array([north @ pc, .086+height, -6.22-x[20]*height])


def orient(x,height=1.64):
    cam = station(x,height)
    def sight(name,key):
        xy = marks['points'][name][key] if isinstance(key,str) else key
        return rays(poses(x)[name],xy,x[3])
    def ground(name,key,grade):
        r = sight(name,key)
        assert r[1]<0
        v,u = axes(r,x[19])*((grade-cam[1])/r[1])
        return cam + [u,grade-cam[1],v]
    def rise(name,key,base):
        r = sight(name,key)
        delta = np.linalg.norm((base-cam)[[0,2]])
        return cam[1] + delta*r[1]/np.linalg.norm(r[[0,2]]) - base[1]
    return ground,rise


def report(x):
    errors = np.linalg.norm([displacement(x,'close','front',k) for k in sorted(held)],axis=1)
    caps_diff = rail_errors(x[:10],8)[:110].reshape(-1,2)
    caps_gap = np.linalg.norm(caps_diff,axis=1)
    print('55 eastern caps, mean/max', np.round([caps_gap.mean(),caps_gap.max()],2))
    print('8 withheld marks, mean/max', np.round([errors.mean(),errors.max()],2))
    print('rotation errors',dict(zip(sorted(held),errors.round(2).tolist())))
    print('effective optical height relative to bridge model',round(x[1],3))
    print('focal, vertical angle',round(x[3],2),round(2*degrees(atan(432/x[3])),3))
    print('offsets from viewer in eye heights',dict(zip(labels,x[20:].round(3).tolist())))
    print('U north, Y up, V east, relative to road at bridge end')
    for y in (1.54,1.64,1.74):
        hit,rise = orient(x,y)
        for grade in (0,.45,.66,.71,.84):
            vals = []
            for name in ('front','close'):
                base = hit(name,'stele',grade)
                vals.append([base[0],base[2],rise(name,'peak',base)])
            print('eye',y,'grade',grade,'base U,V and height in both views',np.round(vals,2).ravel())
    hit,rise = orient(x)
    for name,tag,level in [('south','drain',.045),('east','drain',.045),
                           ('south','white',.035),('close','white',.035),
                           ('south','tree',.086),('north','trunk',.086),
                           ('north','black',.086),('front','low',.05),
                           ('close','low',.05),('front','stone',.56),
                           ('close','stone',.56),('front','cycad',.36),('close','cycad',.36)]:
        print(name,tag,hit(name,tag,level).round(3))
    cam = station(x,1.64)
    eye = end + north*cam[0] + right*cam[2]
    print('local eye',cam.round(4),'world',np.round([eye[0],cam[1],eye[1]],4))
    for name,a in poses(x).items():
        v,u = axes(rotation(a)[:,2],x[19])*16
        dest = eye+north*u+right*v
        print(name,np.round([dest[0],cam[1]+16*sin(a[1]),dest[1]],4))


if __name__=='__main__':
    # A shift in the starting index changes the lens and the road distance.
    for i in range(6,11):
        opt = solve_rail(i)
        assert opt.success
        print('first visible post',i,'cost',round(opt.cost,2))
    report(estimate(8))
