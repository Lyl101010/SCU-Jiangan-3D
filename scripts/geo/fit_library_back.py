"""Estimate four library glazing lines using two calibrated images.

The screen widths say very little about depth. Use broad curvature
assumptions and check against the ground outline and the second view.
All dimensions are approximate. No images or calibration secrets needed.
"""
from pathlib import Path
import json
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from shapely import Point, Polygon
from fit_library_ring import north, image

root=Path(__file__).resolve().parents[2]
study=north.study
extra=json.loads((root/'data/library-back-study.json').read_text())
building=next(b for b in north.layout['buildings'] if b['id']=='w599647565')
outline=Polygon([north.local(x,0,z)[[0,2]] for x,z in building['plan'][0]])


def stations(camera,marks,guess,fix):
    """Interpolate the hidden dimension, then match the visible columns.
    Smooth the readings slightly so a bright reflection or a branch
    interrupting a mullion doesn't become a physical kink in the wall."""
    guide=np.array(guess)
    line=CubicSpline(guide[:,0],guide[:,1:])(np.arange(len(marks)))
    def column(points):
        return image(camera,points)[:,0]
    step=np.eye(3)[2-fix]*.01
    for _ in range(3):
        gain=column(line+step)-column(line)
        delta=(marks-column(line))/gain
        line+=step*delta[:,None]
    # Taper smoothing to zero at both corners. Keep the first and last
    # points tied to the screen coordinates of the returns.
    smoothed=gaussian_filter1d(line,.91,axis=0,mode='nearest')
    return np.round(np.vstack([line[0],smoothed[1:-1],line[-1]]),3)


def model():
    # Across the lake, u runs from right to left. Several closely spaced
    # window bars near the waist suggest a shallow reverse curve. Set
    # v first, then adjust u on the ray. In the perpendicular view the
    # upper return is hidden behind the upper shoulder of the east wing.
    middle=stations('north',study['upperMiddleBars'],[
        (0,4.7,24.95,-74.65),(4,.9,25.01,-72.63),
        (7,-1.4,25.09,-72.93),(10,-4.2,25.17,-74.92),
        (13,-6.4,25.24,-77.07),(16,-9.1,25.27,-78.02),
        (21,-15,25.23,-78.89),(26,-21,25.20,-79.00)],2)
    right=stations('north',study['upperRightBars'],[
        (0,-21.69,28.11,-79.38),(4,-26.5,27.91,-77.48),
        (9,-30.5,27.69,-75.38),(14,-34.3,27.55,-71.71),
        (18,-37.22,27.43,-69.03)],2)
    # In the eastern view the main curved nose is narrower at the top.
    # Keep the two curves independent. The exposed shelf ends well back
    # from the middle wall in plan. The last short facet is lower still.
    east=extra['east']
    upper=stations('east',east['upperBars'],[
        (0,17.26,26.33,-65.13),(3,15.24,26.49,-67.83),
        (7,12.08,26.43,-71.47),(10,9.23,26.33,-73.64),
        (12,6.64,26.25,-74.36)],0)
    lower=stations('east',east['lowerBars'],[
        (0,24.74,20.06,-64.18),(4,22.16,20.14,-67.75),
        (8,18.24,20.14,-72.08),(11,15.21,19.99,-74.63),
        (15,9.32,19.64,-79.53)],0)
    return {k:v.tolist() for k,v in dict(upper=upper,lower=lower,middle=middle,right=right).items()}


def report(lines):
    for name,marks in [('upper',extra['east']['upperBars']),('lower',extra['east']['lowerBars']),
                       ('middle',study['upperMiddleBars']),('right',study['upperRightBars'])]:
        cam='east' if name in ('upper','lower') else 'north'
        p=np.array(lines[name])
        cols=image(cam,p)[:,0]
        err=np.abs(cols-marks)
        widths=np.linalg.norm(np.diff(p,axis=0),axis=1)
        spill=max(outline.distance(Point(x,z)) for x,_,z in p)
        print(name,len(p),'x mean/max',np.round([err.mean(),err.max()],2),
              'width',np.round([widths.min(),widths.max()],2),'outside',round(spill,3))
        assert widths.min()>.6 and spill<.32


if __name__=='__main__':
    result=model()
    report(result)
    dest=root/'data/library-back.json'
    dest.write_text('{\n'+',\n'.join('  "'+k+'": [\n'+',\n'.join(
        '    '+json.dumps(p,separators=(',',':')) for p in seq)+'\n  ]' for k,seq in result.items())+'\n}\n')
