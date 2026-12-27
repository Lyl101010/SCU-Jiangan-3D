"""Trace the temporary art display and bound the path through the court.

The north hedge end is partly lost in the viewer strip. Picks under that
strip have larger uncertainty. None of the original images is needed.
"""
import argparse
import json
import numpy as np
from shapely.geometry import LineString, Point
from fit_art_gallery import Gallery, ORIGIN, fit as gallery_fit
from fit_art_passage import fit, ROOT

DATA = json.loads((ROOT / 'data/art-forecourt.json').read_text())
MODEL = DATA['plan']


def vertical(c, bottom, top, ground):
    foot = c.point(bottom, 1, ground)
    d = c.direction(top)
    return np.r_[foot[::2], c.eye[1]+d[1]*np.linalg.norm(foot[::2]-c.eye[::2])/np.linalg.norm(d[::2])]


def matrix(s):
    return np.stack([(1-s)**3,3*(1-s)**2*s,3*(1-s)*s**2,s**3], -1)


def main(check):
    c = fit()
    points = np.array(DATA['display'])
    datum = MODEL['datum']
    for level in [datum-.1,datum+.1,datum]:
        # Approximate the upper and lower edge at the same column.
        base = np.array([vertical(c,[x,y],[x,h],level) for x,y,h in points])
        chain = np.r_[0,np.cumsum(np.linalg.norm(np.diff(base[:,:2], axis=0), axis=1))]
        a = matrix(chain/chain[-1])
        controls = np.linalg.lstsq(a,base,rcond=None)[0]
        print('Ground, m',round(level,3),'chord length',round(chain[-1],3),
              'high and low top',base[[0,-1],2].round(2))
    print('Approximate controls',controls.round(3))
    residual = np.abs(a @ MODEL['curve'] - base)
    # Compare the two outlines at equal image columns, not at equal
    # positions along the curve. Verticals lean because the lens looks up.
    # Match the exact panel vertices, including the shaded end visible
    # at the top left just outside the bottom edge of the frame.
    dense = matrix(np.arange(-2,33)/32) @ MODEL['curve']
    def edge_error(bottom):
        x,z,h = dense.T
        if bottom:
            h = np.full_like(h,datum)
        trace = c.pixel(np.c_[x,h,z])
        assert np.all(np.diff(trace[:,0])>0)
        seen = points[:,1 if bottom else 2]
        return np.interp(points[:,0],trace[:,0],trace[:,1])-seen
    pixels = np.r_[edge_error(True),edge_error(False)]
    print('Model outline RMS and peak px',round(np.mean(pixels**2)**.5,2),round(abs(pixels).max(),2))
    print('Model max XYZ (X, Z, height) m',np.max(residual,axis=0).round(3))
    screen = dense
    hedge = np.array([c.point(pt,1,datum)[::2] for pt in DATA['hedge']])
    print('Hedge end and lamp', hedge.round(2),vertical(c,*DATA['lamp'],datum).round(2))
    kerb = LineString(MODEL['hedge'])
    df = LineString(screen[:,:2])
    # Two-metre network stations through the bend. The whole segment
    # must clear the display and kerb, including between stations.
    test = LineString([[-562,184],[-552,184],[-550,186],[-548,186],[-546,184]])
    print('Sample route, minimum clearances',round(df.distance(test),3),
          round(kerb.distance(test),3),'opening',round(df.distance(kerb),3))
    cam = Gallery(gallery_fit(),0)
    for group in ['walkLeft','walkRight','planting']:
        feet = [cam.intersect(p,1,.126)+ORIGIN for p in DATA[group]]
        print(group, np.array(feet)[:,::2].round(2).tolist())
    if check:
        assert np.all(residual.max(axis=0) < [.17,.31,.055])
        assert np.mean(pixels**2)**.5 < 8 and abs(pixels).max() < 17
        assert df.distance(test)>.595 and kerb.distance(test)>.595
        assert df.distance(kerb)>1.18
        assert all(Point(*p).distance(kerb)<.53 for p in hedge)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    main(parser.parse_args().check)
