"""Estimate orientation and course spacing on the ground of the SCU market.

Inputs are optional local captures at 1610 x 1080 (inner 1288 x 864) of
美食广场 towards the dining hall, the same pose zoomed in, and the view
towards block three. The render input is a 1288 x 864 marketLane screenshot.
No image is written. The estimates use the assumed level of the street and
the fitted camera heights, not surveyed scale. Requires NumPy, SciPy, Pillow.
"""
import argparse
from math import atan2, radians, tan

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

from fit_market_lane import camera, solve


# Exclude the gallery strip and navigation arrows. Use different windows for
# the application's compass, mini-map and bottom menu.
wide = [(210,880,902,950),(985,880,1400,950),(478,705,891,747),(1010,700,1330,744)]
zoom = [(403,911,972,963),(1044,906,1420,965),(430,735,932,762),(1040,740,1320,762)]
side = [(209,879,1370,949),(455,722,912,755),(270,760,441,852),(1170,730,1414,900)]
render = [(411,879,582,942),(1040,877,1357,941),*wide[2:]]


def samples(img, box, view, offset):
    x0,y0,x1,y1 = box
    dx,dy = offset
    rgb = img[y0-dy:y1-dy,x0-dx:x1-dx]
    y,x = np.mgrid[y0:y1,x0:x1]
    rays = np.array([x,y,np.ones_like(y)])
    a,b,c = (np.linalg.inv(camera(*view[:3])) @ rays.reshape(3,-1)).reshape(rays.shape)
    # Intersect camera rays with the level brick apron.
    u = view[3]+(.102-view[5])*a/c
    v = view[4]+(.102-view[5])*b/c
    # The red channel clips in several sunlit panels. Use the other two.
    fy,fx = np.gradient(gaussian_filter(.8*rgb[:,:,1]+.2*rgb[:,:,2],1.1))
    uy,ux = np.gradient(u)
    vy,vx = np.gradient(v)
    # Solve the chain rule for the gradient along the two street axes.
    det = ux*vy-uy*vx
    du,dv = (fx*vy-fy*vx)/det,(fy*ux-fx*uy)/det
    angle = np.degrees(np.arctan2(dv,du)) % 180
    strength = np.clip(np.hypot(fx,fy)-1.8,0,24)
    return np.array([p.ravel() for p in (angle,strength,u,v)])


def estimate(raw):
    angles,weights,u,v = raw
    hist = np.histogram(angles,bins=180,range=(0,180),weights=weights**1.5)[0]
    peak = gaussian_filter1d(hist,2.25,mode='wrap').argmax()+.5
    strong = (abs((angles-peak+90)%180-90)<11) & (weights>3)
    weights = weights[strong]**1.25
    assert len(weights)>80, 'insufficient visible joints'
    u,v = u[strong],v[strong]
    # Project parallel edges onto a ruler at 3 mm intervals. The strongest
    # periodic component near the histogram peak is a course estimate.
    scale,n = .003,8192
    freq = np.fft.rfftfreq(n,scale)
    mask = (freq>1.71) & (freq<12.4)
    best = (0,0,0)
    for angle in np.arange(peak-6,peak+6.01,.1):
        t = radians(angle)
        ruler = (u*np.cos(t)+v*np.sin(t))/scale
        bins = np.floor(ruler-np.min(ruler)).astype(int)
        assert bins.max()<n
        signal = np.bincount(bins,weights=weights)
        amplitude = abs(np.fft.rfft(signal,n=n))[mask]/weights.sum()
        j = amplitude.argmax()
        best = max(best,(amplitude[j],angle-90,1/freq[mask][j]))
    return best


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ['wide','zoom','side','render']:
        parser.add_argument('--'+key,metavar='IMAGE')
    args = parser.parse_args()
    if not any(vars(args).values()):
        parser.error('provide at least one capture')
    fitted,view = solve()
    standard,closer,_ = fitted.reshape(-1,3)
    second = np.r_[view[:3]+closer-standard,view[3:6]]
    # Calibrated in fit_studio.py, then expressed in the street frame.
    yaw = atan2(464.749-437.489,-745.635+758.16)+.605
    studio = [432/tan(radians(110.316/2)),yaw,atan2(7.64-2.141,30),-23.14,.697,2.141]
    for key,boxes,cam in [('wide',wide,view),('zoom',zoom,second),
                          ('side',side,studio),('render',render,view)]:
        path = getattr(args,key)
        if not path:
            continue
        img = np.asarray(Image.open(path).convert("RGB"))
        model = key=='render'
        assert img.shape[:2]==((864,1288) if model else (1080,1610))
        data = [samples(img,b,cam,(161,108) if model else (0,0)) for b in boxes]
        strength,angle,width = estimate(np.concatenate(data,axis=1))
        print(f'{key}   long edge {angle:.1f} deg   row {width:.3f} m   relative amplitude {strength:.3f}')


if __name__=='__main__':
    main()
