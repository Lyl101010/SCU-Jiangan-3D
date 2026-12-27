"""Reproject the young trees and bound the uncertainties between two views.

Camera fits are taken from art-gallery.json. The wide photo sets the
crown heights. Keep the close view's different pruning as a comparison
only. Dates, exact species, and the stone sitter's identity are unknown.
"""
import argparse
import json
import math

import numpy as np
from shapely.geometry import LineString, Point, Polygon

from fit_art_gallery import College, DATA, LENSES, PHOTOS, ROOT

GARDEN = json.loads((ROOT/'data/art-gallery-garden.json').read_text())
COURT = json.loads((ROOT/'data/art-forecourt.json').read_text())['plan']


def camera(index):
    d = DATA['lenses'][LENSES[index]]
    eye = np.array(d['eye'])
    f = np.array(d['aim'])-eye
    w, h = DATA[PHOTOS[index]]['size']
    c = College(np.r_[eye, math.atan2(f[2],f[0]), math.asin(f[1]/np.linalg.norm(f)),
                      math.radians(d['roll']), .5*h/math.tan(math.radians(d['fov']/2))])
    c.centre = np.array([w,h])*(.5+np.array(d['shift']))
    return c


def compare(cam, name, item):
    x,z,top = item['position']
    u,v,h = item[name]
    delta = np.array([x,GARDEN['ground'],z])-cam.eye
    residual = cam.project(delta)-[u,v]
    crown = cam.project(np.array([x,top,z])-cam.eye)[1]-h
    return np.r_[residual,crown]


def main(check):
    beds = [Polygon(p) for p in GARDEN['beds']]
    rows = GARDEN['trees']
    curbs = [LineString(COURT[k]) for k in ('walkLeft','walkRight')]
    q = GARDEN['portrait']
    wide, close = camera(0), camera(1)
    a = np.array([compare(wide,'wide',t) for t in rows])
    b = np.array([compare(close,'close',t) for t in rows if 'close' in t])
    s = compare(close,'close',q)
    print('Wide layout RMS (u, v, tip) px',np.sqrt((a*a).mean(axis=0)).round(2))
    print('Close base RMS (u,v) px',np.sqrt((b[:,:2]**2).mean(axis=0)).round(2))
    print('Change at tips vs close photo px',b[:,2].round(2),'portrait px',s.round(2))
    gaps = [min(c.distance(Point(t['position'][:2])) for c in curbs) for t in rows+[q]]
    print('Nearest path edge, measured from stem/centre m',np.round(gaps,2))
    if check:
        assert len(rows) == 10 and len(b) == 3
        assert abs(a).max() < 15 and abs(b[:,:2]).max() < 24
        assert abs(s).max() < 2 and min(gaps) > .83
        assert all(bed.is_valid and not any(c.intersects(bed) for c in curbs) for bed in beds)
        assert all(not any(p.intersects(Point(t['position'][:2])) for p in beds)
                   for t in rows[:3]+rows[5:]+[q])
        print('PASS two gallery views, supporting stakes fit clear of both curbs')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    main(parser.parse_args().check)
