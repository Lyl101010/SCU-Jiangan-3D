"""Relative cameras for the SCU East Garden towers, manual image marks only.

2019 SCU 12556, 830 x 554. 2020 SCU 17707, 586 x 734. The latter
is a style reference, not a verified address. See docs/RESIDENCE.md.
Reference photos are neither read by this script nor part of the site.
"""
import json
from math import pi, atan, cos, sin, tan
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from pinhole import orientation

ROOT = Path(__file__).resolve().parents[2]
layout = json.loads((ROOT/'public/data/layout.json').read_text())
records = {b['id']: b for b in layout['buildings']}
four, five, six = (records[i] for i in ('w923118807','w923118700','w956998276'))
a, b, tower = (np.array(r['plan'][0]) for r in (four,five,six))
WIDE, TALL = np.array([830,554]), np.array([586,734])


def edge(ring, i):
    origin = ring[i]
    e = ring[i+1]-origin
    e /= np.linalg.norm(e)
    n = np.array([-e[1],e[0]])
    return lambda u,v=0: origin+e*u+n*v, lambda p: np.array([(p-origin)@e,(p-origin)@n])


court, local = edge(a,3)
end, _ = edge(a,2)
gallery, _ = edge(tower,7)


def mark(p, h, x, y, weight):
    # Last value is a rough image-reading tolerance in pixels, not a
    # measured standard deviation. Occluded bases are less reliable.
    return ([p[0],h,p[1]], [x,y], weight)


def reprojection(cam, size, marks):
    xyz, target, scale = map(np.array,zip(*marks))
    p = (xyz-cam[:3])@orientation(cam)
    return size*.5+cam[3]*p[:,:2]/p[:,2,None]-target, scale


def errors(cam, size, marks):
    delta, scale = reprojection(cam,size,marks)
    return list((delta/scale[:,None]).ravel())


def pose(cam, size):
    x,y,z,f,yaw,pitch = cam[:6]
    return np.round([x,y,z,x+50*sin(yaw),y+50*tan(pitch),z-50*cos(yaw),
                     360*atan(size[1]/(2*f))/pi],3)


def summary(title, cam, size, marks):
    delta = reprojection(cam,size,marks)[0]
    norm = np.linalg.norm(delta,axis=1)
    print(title, 'eye, target, vertical fov', pose(cam,size))
    print('marks',len(marks),'mean/max px',np.round([norm.mean(),norm.max()],2))
    print('relative dimensions',cam[6:].round(2))


def lane(cam):
    ground, window, joint = cam[6:]
    pitch = (four['height']-.69-ground)/(four['floors']-1)
    marks = [
        mark(a[2],0,239,401,6), mark(a[3],0,338,410,3),
        mark(a[3],joint,339,107,3), mark(a[4],0,518,347,10),
        mark(b[3],0,725,349,8), mark(b[3],joint,723,205,9),
        mark(a[3],ground,339,347,3), mark(a[4],ground,519,321,5),
    ]
    for i,(x,y) in enumerate([(252,318),(253,277),(254,234),(255,192),(255,151),(257,111)]):
        marks.append(mark(end(window),ground+pitch*(i+.66),x,y,3.6))
    return marks


def lane_cost(cam):
    ground, window, joint = cam[6:]
    pitch = (four['height']-.69-ground)/(four['floors']-1)
    return errors(cam,WIDE,lane(cam))+[
        (joint-ground-5*pitch)/1.3, (ground-4.4)/.75,
        (window-2.9)/.65, (cam[1]-6)/2, (cam[3]-570)/180]


def ground_at(cam, x, y):
    ray = orientation(cam)@np.array([x-WIDE[0]/2, y-WIDE[1]/2, cam[3]])
    if ray[1] >= 0:
        raise ValueError('mark lies above the horizon')
    return local((cam[:3]-ray*cam[1]/ray[1])[[0,2]])


def residence(cam):
    start, roof, frame, base, pitch, middle, centre, width = cam[6:]
    def point(distance, height, x, y, tolerance, depth=1.02):
        return mark(gallery(distance,depth),height,x,y,tolerance)
    left = centre-width/2
    right = centre+width/2
    group = start+pitch+2*middle
    return [
        point(0,0,51,710,15,0), point(0,base,56,560,5,0),
        point(52.85,0,562,680,6,0), point(52.85,base,553,610,5,0),
        point(52.85,roof+frame,501,233,6,0),
        point(start,roof,189,8,4), point(start,base,111,568,6),
        point(start+pitch,roof,258,59,3), point(start+pitch,base,227,575,6),
        point(group,roof,376,150,4), point(group,base,387,587,4),
        point(left,base+.54,298,574,4,1), point(right,base+.54,436,588,5,1),
        point(left,0,298,707,6,1), point(right,0,437,696,6,1),
        point(group+3*pitch,roof,481,230,5), point(group+3*pitch,base,512,602,6),
    ]


def residence_cost(cam):
    start, roof, frame, base, pitch, middle, centre, width = cam[6:]
    return errors(cam,TALL,residence(cam))+[
        (cam[1]-1.8)/.8, (cam[3]-620)/160,
        (start+pitch*5+2*middle-51.35)/1.65, (start-2.5)/1.5,
        (roof-six['height'])/.02, (frame-2.6)/.27, (base-6.2)/.42,
        (pitch-7.32), (middle-pitch)/1.4, (centre-19.1)/2,
        (width-10)/2, (centre-(start+pitch+1.5*middle))/1.2]


def solve():
    first = [261.42,4.06,-501.64,476.32,-1.16,.11,4.1,3.,20.]
    second = [160.45,2.25,-520.29,631.71,-1.45,.42,1.7,50.18,2.6,6.2,7.32,7.32,19.1,9.5]
    options = dict(loss='soft_l1', f_scale=2)
    court_cam = least_squares(lane_cost,first,**options).x
    tower_cam = least_squares(residence_cost,second,**options).x
    return court_cam, tower_cam


if __name__ == '__main__':
    court_cam, tower_cam = solve()
    summary('East 4–5',court_cam,WIDE,lane(court_cam))
    # The partly hidden end of the return is deliberately omitted from the
    # fit. Its discrepancy must not be hidden by stretching the footprint.
    test = [mark(a[0],0,80,359,22)]
    print('uncertain left end, held-out delta px',reprojection(court_cam,WIDE,test)[0].round(1))
    for p in [(197,437),(275,440),(384,456),(760,487),(703,359)]:
        print('approx ground point',p,'from East 4 corner',ground_at(court_cam,*p).round(2))
    summary('Style reference for East 6',tower_cam,TALL,residence(tower_cam))
