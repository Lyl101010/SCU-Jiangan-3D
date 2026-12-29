"""Check Knowledge Plaza joint spacings from the public SCU 34851 view.

Run with the original 1024x682 reference as first argument. The photograph
is for measurement only. No image is stored, transmitted or used by Vite.
"""
import json
from pathlib import Path
from sys import argv

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

# Keep the earlier centred camera for reproducing the first spacing estimate.
# Moving the eye and target together does not change the local pitch.
north = json.loads((Path(__file__).resolve().parents[2]/'data/qiming-position.json').read_text())['north']
camera = np.array([-36.5804,1.7015,137.4061-north])
forward = np.array([-86.7067,22.496,230.7814-north])-camera
SAMPLES = json.loads((Path(__file__).resolve().parents[2]/'data/qiming-plaza.json').read_text())['brick']
forward /= np.linalg.norm(forward)
right = np.cross(forward, [0,1,0])
right /= np.linalg.norm(right)
up = np.cross(right,forward)
focal = 341/np.tan(np.deg2rad(41.2935/2))


def world(x, y):
    d = forward + right*((x-512)/focal) - up*((y-341)/focal)
    return camera+d*((.056-camera[1])/d[1])


def screen(point):
    rel = point-camera
    return [512,341]+focal*(rel@np.stack([right,-up],axis=1))/(rel@forward)[...,None]


def peaks(photo, x, y):
    # Sample in metres, not image pixels. The window tapers to zero
    # toward the crop border and the bottom of the pictured plaza.
    freq = 100
    points = np.arange(-1.15,1.15,1/freq)
    xx, zz = np.meshgrid(points,points)
    center = world(x,y)
    p = screen(center+np.stack([xx,np.zeros_like(xx),zz],axis=2))
    gray = map_coordinates(photo,[p[:,:,1],p[:,:,0]],order=1,mode='nearest')
    window = np.hanning(len(points))
    values = (gray-gaussian_filter(gray,.043*freq))*np.outer(window,window)
    spec = abs(np.fft.fftshift(np.fft.fft2(values,(1024,1024))))
    sampling = np.arange(-512,512)*freq/1024
    u,v = np.meshgrid(sampling,sampling)
    wave = np.hypot(u,v)
    angle = np.rad2deg(np.arctan2(v,u))
    # Look for two near-perpendicular families of seams. The short-period
    # component near 10 cm on one axis is a harmonic of the 21 cm pitch.
    for mask in [(v>=0)&(angle<90),angle>=90]:
        row,col = np.unravel_index((spec*mask*(wave>=3.5)*(wave<6)).argmax(),spec.shape)
        yield round(float(angle[row,col]),1),round(1/float(wave[row,col]),3)


if __name__ == '__main__':
    with Image.open(Path(argv[1])) as f:
        assert f.size == (1024,682)
        source = np.asarray(f.convert('L'),float)
    print('Pixel centre, two normal azimuths (X toward Z) and repeating pitch in metres')
    results = []
    for xy in SAMPLES:
        samples = list(peaks(source,*xy))
        print(xy,*samples)
        results.append(samples)
    print('Median',np.median(results,axis=0))
