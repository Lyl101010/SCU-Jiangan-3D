"""SCU south gate, sRGB brightness from the registered interiors view.

Use an existing local copy of the university viewer frame for --reference.
No imagery is written. Compare a browser capture at the same viewpoint
with --render. Relative contrast here is not physical reflectance.
"""
import argparse
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import numpy as np
from PIL import Image

# Reuse the pose fit. All measurements below are independent of the
# brightness of the gate. Ignore the bottom block hidden by the bin.
with redirect_stdout(StringIO()):
    from fit_south_gate import a, project, study


def course_windows():
    for j in range(7):
        targets = [[x, .50+.878*j, -2.156] for x in (10.196,7.844,-7.844,-10.196)
                   if j or x != 7.844]
        points = np.rint(project(a,targets)).astype(int)
        yield [[x-4,y-6,x+5,y+7] for x,y in points]


def measure(path,reference):
    frame = np.asarray(Image.open(path).convert('RGB'))
    h,w,_ = frame.shape
    vw,vh = study['viewport']
    if reference:
        assert [w,h]==[vw,vh]
    elif abs(w/h-1.5)>.015:
        raise ValueError('Use a 3:2 southGatePhoto capture')
    roll = -study['roll'][0]
    c,s = np.cos(roll), np.sin(roll)
    scale = h / study['visible'][1]

    def pixels(box):
        x0,y0,x1,y1 = box
        y,x = np.mgrid[y0:y1,x0:x1]
        if not reference:
            u,v = x-vw/2,y-vh/2
            x = np.rint(w/2+scale*(c*u-s*v)).astype(int)
            y = np.rint(h/2+scale*(s*u+c*v)).astype(int)
        return frame[y,x]

    def brightness(rgb):
        return rgb @ [.2126,.7152,.0722]

    def crop(box):
        return brightness(pixels(box))

    samples = {k:pixels(box) for k,box in study['tones'].items()}
    swatches = {k:brightness(rgb) for k,rgb in samples.items()}
    paving = np.median(swatches['paving'])
    courses = [np.median(np.concatenate(list(map(crop,boxes))))
               for boxes in course_windows()]
    print('Source' if reference else 'Campus',path.name)
    print('Pillars from base to roof',np.round(courses,1))
    print('Relative to paving',np.round(courses/paving,3))
    for key,values in swatches.items():
        print(key,'median, std, relative',np.round([np.median(values),np.std(values),
                                                   np.median(values)/paving],3),
              'median RGB',np.rint(np.median(samples[key],axis=(0,1))).astype(int))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference',type=Path)
    parser.add_argument('--render',type=Path,nargs='+')
    args = parser.parse_args()
    if not args.reference and not args.render:
        parser.error('Specify --reference or --render')
    if args.reference:
        measure(args.reference,True)
    for item in args.render or []:
        measure(item,False)
