"""Estimate proportions of the Jiang'an Future Swimming Center.

Run with requirements-photo.txt. Only measured points are needed for the
fit. Optionally supply the original 2025 image locally to measure periodic
variations in luminance along the projected exterior fins. No image is saved.
"""
import argparse
import json
from math import atan, cos, degrees, sin
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from pinhole import orientation

ROOT = Path(__file__).resolve().parents[2]
references = json.loads((ROOT/'data/aquatic.json').read_text())
# Priors in metres, informed by an initial fit inside the OSM sports parcel.
# Neither the parcel nor the two photographs fix an absolute scale.
initial = np.array([37.,31.,16.9, 3.5,3.6,1.5,4.7, 1.,.25,1.41,1.1,
                    2.35,1.86,9., 8.6,1.8,4.5,.88,3.61,8.36, 7.5,10.2,2.,2.36,19.])
widths = np.array([1.1,1.2,.58, .67,.67,.35,.4,.65,.65,.35,.14,
                   .56,.58,1.4, 2.1,.92,.9,.24,.5,.5, 2.,2.,.65,.56,4.])
# Rounded parameters adopted by the model. Heights start at the 94 mm apron.
adopted = np.array([37.45,29.65,17.906, 3.45,3.4,1.76,4.84, 1.85,.25,1.48,1.03,
                    3.26,1.48,9.73, 8.,.27,4.46,.81,3.63,8.29, 6.5,8.77,3.,2.26,23.65])


def axes(cam):
    c, s = cos(cam[6]), sin(cam[6])
    return orientation(cam) @ np.array([[c,s,0],[-s,c,0],[0,0,1]])


def project(cam, ref, points):
    p = (np.asarray(points)-cam[:3]) @ axes(cam)
    centre = np.array(ref['viewport'])/2 + cam[7:9]
    return centre + cam[3]*p[..., :2]/p[..., 2:]


def residuals(cam, ref, shape):
    actual = ref['marks']
    return project(cam, ref, [shape[k] for k in actual])-np.array(list(actual.values()))


def features(p):
    (w,d,h, aw,ad,ha,base, ew,ed,wrap,rail, ux,uz,pitch, left,front,bay,fin,canopy,arch,
     sign,width,top,size,stair) = p
    x,z = w-aw,d-ad
    u,v = w+ew,d+ed
    deck = base+wrap
    door = -w+left+7*bay
    marks = dict(
        tip=[-w,h,d], west=[-w,h,-d], front=[w,h,d],
        eave=[-x,h-ha,z], glassW=[-x-fin,h-ha-.8,-z], glassF=[x,h-ha-.8,z+fin],
        rail=[-u+.75,deck+rail,v-.75], lip=[-u+.66,deck,v-.66], soffit=[-u,base,v],
        farW=[-u,base,-d+stair],
        wall=[-w+left,base,d-front], next=[-w+left+bay,base,d-front],
        bay=[-w+left+2*bay,base,d-front],
        portal=[door,canopy,d-front+.5], arch=[door,arch,d-front-1.1],
        signL=[-x-.9,h-top,z-sign-width/2], signR=[-x-.9,h-top,z-sign+width/2],
        signB=[-x-.9,h-top-size,z-sign+width/2])
    # Column heads are hidden by the curved lip. Use the base corners.
    for i in range(5):
        marks['post'+str(i)] = [-u+ux,0,v-uz-i*pitch]
    return marks


def world(p):
    a = -.938
    return np.array([507.2+cos(a)*p[0]+sin(a)*p[2],p[1]+.094,
                     -178.39-sin(a)*p[0]+cos(a)*p[2]])


def loss(p):
    cams = p[:18].reshape(2,9)
    shape = features(p[18:])
    diff = [residuals(c,ref,shape).ravel()*(850/ref['viewport'][0])
            for c,ref in zip(cams,references.values())]
    # Unknown roll and possible off-centre crops, regularised per camera.
    return np.concatenate(diff+[(p[18:]-initial)/widths*2,
                                (cams[:,1]-1.68)*13,
                                (cams[:,6:]*[90,.075,.038]).ravel()])


def fit_model():
    start = [-46,1.6,44,680,.68,.3,0,0,0, -44,1.6,44,355,.76,.18,0,0,0, *initial]
    fit = least_squares(loss,start,loss='soft_l1',f_scale=3, max_nfev=220)
    if not fit.success:
        raise RuntimeError(fit.message)
    return fit.x[:18].reshape(2,9),fit.x[18:]


def screens(cam, path):
    from PIL import Image
    from scipy.ndimage import map_coordinates, gaussian_filter1d
    from scipy.signal import butter, find_peaks, sosfiltfilt
    image = np.asarray(Image.open(path).convert('L'), dtype=float)
    ref = references['summer']
    scale = np.array(image.shape[::-1])/ref['viewport']
    if abs(scale[0]/scale[1]-1)>.005:
        raise ValueError('Use the uncropped summer reference.')
    for side, extent, plane in [('front',34,27.06), ('side',26.25,-34.81)]:
        samples, counts = [], []
        s = np.arange(-extent,extent,.01)
        # Several strips mitigate the lettering, specular highlights and
        # pivot windows. Ignore frequencies outside plausible blade spacings.
        band = butter(3,[.88,1.51],btype='bandpass',fs=100,output='sos')
        for y in (10.4,11.2,12.6,13.2,14.2,14.8):
            row = [s,y,plane] if side=='front' else [plane,y,-s]
            xy = project(cam,ref,np.stack(np.broadcast_arrays(*row),axis=-1))*scale
            lum = map_coordinates(image.T,xy.T,order=1)
            peaks = find_peaks(sosfiltfilt(band,lum),height=3,distance=55)[0]
            counts.append(len(peaks))
            for i in range(0,len(s)-800,750):
                window = lum[i:i+900]
                high = window-gaussian_filter1d(window,40)
                spec = abs(np.fft.rfft(high*np.hanning(len(high)),10000))
                samples.append(100/(spec[88:152].argmax()+88))
        print(side,'peak counts',counts,'10/50/90% spacing (m)',
              np.round(np.percentile(samples,[10,50,90]),3))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screens', type=Path, help='Private local copy of 2025 image')
    options = parser.parse_args()
    cams, values = fit_model()
    print('Estimated parameters',np.round(values,3))
    shape = features(adopted)
    for (key,ref),cam in zip(references.items(),cams):
        error = np.linalg.norm(residuals(cam,ref,shape),axis=1)
        print(key,'camera',cam.round(4),'model marks, mean and max px',
              len(error),round(error.mean(),2),round(error.max(),2))
    # The public view is upright with no principal point offset. Preserve
    # the eye position and fit a normal Three.js perspective for comparison.
    cam, ref = cams[0].copy(), references['summer']
    cam[6:] = 0
    cam[3:6] = least_squares(lambda v: residuals(
        np.r_[cam[:3],v,0,0,0],ref,shape).ravel(), cam[3:6]).x
    print('View eye',world(cam[:3]).round(3),
          'aim',world(cam[:3]+45*orientation(cam)[:,2]).round(3),
          'fov',round(degrees(2*atan(ref['viewport'][1]/(2*cam[3]))),3))
    if options.screens:
        screens(cams[0],options.screens)
