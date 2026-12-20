"""Compare open water, shoulders and outer vegetation across the river.
This is an inspection of native 10 m samples, not a water mask generator.
"""
from pathlib import Path
import argparse
import json
import numpy as np
import shapely as sh

from extract import ROOT
from plaza_signal import centres
from vegetation import META,SOURCE,window


# Consecutive sides of the 2020-05-31 river polygon, kept explicit to
# avoid accidentally mixing the inner and outer banks around the bend.
sections = {
    'south bend west':(97,111),'south bend east':(1,17),
    'bridge east north':(17,24),'bridge east south':(94,97),
    'bridge west north':(24,30),'bridge west south':(89,94),
    'hill outer':(76,89),'hill inner':(30,43),
    'labs outer':(69,76),'labs inner':(43,51),
    'north west':(62,69),'north east':(51,58),
}


def samples():
    data = json.loads((ROOT/'public/data/layout.json').read_text())
    def polygon(a):
        return sh.Polygon(a['plan'][0],a['plan'][1:])
    river, = [polygon(a) for a in data['areas'] if a['id']=='w291753949']
    bridges = sh.union_all([polygon(a) for a in data['areas'] if a['layer']=='bridge'])
    x,z = centres()
    assert len(river.exterior.coords)==114
    station = np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.array(river.exterior.coords),axis=0),axis=1))]
    # Keep the exclusion mask fixed in native cells for all shifts.
    near = sh.contains_xy(river.buffer(23),x,z)&~sh.contains_xy(bridges.buffer(9),x,z)
    return x[near],z[near],near,station,river


def sources(cache,near):
    for scene in META['scenes']:
        assert scene['earthsearch:boa_offset_applied']
        green,red,nir,scl = (window(scene,k,cache).astype(float)
                             for k in ('B03','B04','B08','SCL'))
        ok = np.isin(scl,SOURCE['validSCL']).repeat(2,axis=0).repeat(2,axis=1)
        ok &= (green>0)&(nir>0)&(red>0)
        ndwi = (green-nir)/np.maximum(green+nir,1.)
        ndvi = (nir-red)/np.maximum(nir+red,1.)
        yield scene['date'][:10],ok[near],ndwi[near],ndvi[near]


def classify(x,z,station,river):
    points = sh.points(x,z)
    bank = river.exterior
    along = sh.line_locate_point(bank,points)
    inside = sh.contains_xy(river,x,z)
    depth = sh.distance(bank,points)*np.where(inside,1.,-1.)
    for label,(a,b) in sections.items():
        yield label,(along>=station[a])&(along<station[b]),depth



def examine(cache):
    x,z,near,station,river = samples()
    scenes = list(sources(cache,near))
    bins = [(-15,-3),(0,8),(8,16),(16,80)]
    print('section,depth,centres,valid by date,NDWI,NDVI,shift NDWI min,max,shift NDVI min,max')
    grid = [dict((label,(active,depth)) for label,active,depth in
                 classify(x+dx,z+dz,station,river)) for dz in (-5,0,5) for dx in (-5,0,5)]
    for label in sections:
        for lo,hi in bins:
            rows = []
            for i,cell in enumerate(grid):
                active,depth = cell[label]
                m = active&(depth>=lo)&(depth<hi)
                counts = [(m&ok).sum() for _,ok,w,v in scenes]
                if i==4:
                    size,valid = m.sum(),counts
                dates = [[np.median(w[m&ok]),np.median(v[m&ok])]
                         for _,ok,w,v in scenes if np.any(m&ok)]
                rows.append(np.median(dates,axis=0) if dates else [np.nan,np.nan])
            if not sum(valid):
                continue
            low,high = np.nanmin(rows,axis=0),np.nanmax(rows,axis=0)
            print(label,f'{lo}..{hi}',size,'/'.join(map(str,valid)),
                  *[f'{v:.3f}' for v in (*rows[4],low[0],high[0],low[1],high[1])],sep=',')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--upstream',action='store_true',help='read the twelve small source windows')
    source.add_argument('--cache',type=Path,help='directory with the same verified .npy arrays')
    examine(parser.parse_args().cache)
