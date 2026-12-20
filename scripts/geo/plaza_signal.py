"""Inspect three dates at the basins, not a classifier or a water survey.

Use the same checked Copernicus Sentinel-2 L2A sources as vegetation.py.
The 20 m shortwave band is particularly sensitive to mixed shoreline pixels.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from pyproj import Transformer
import shapely as sh

from extract import LAT0, LON0, ROOT, XK, ZK
from vegetation import META, SOURCE, window


def centres():
    y, x = np.mgrid[:SOURCE['heightMetres']//10, :SOURCE['widthMetres']//10]
    east = SOURCE['west']+10*x+5
    north = SOURCE['north']-10*y-5
    trans = Transformer.from_crs(SOURCE['projection'], 4326, always_xy=True)
    lon, lat = trans.transform(east, north)
    return (lon-LON0)*XK, (LAT0-lat)*ZK


def bilinear(band):
    # Sample the 20 m cells at the centres of the 10 m grid; no sharpening.
    def interpolate(data):
        before = np.concatenate([data[:1],data[:-1]])
        after = np.concatenate([data[1:],data[-1:]])
        return np.stack([.75*data+.25*before,.75*data+.25*after],axis=1).reshape(-1,data.shape[1])
    return interpolate(interpolate(band.T).T)


def examine(cache):
    data = json.loads((ROOT/'public/data/layout.json').read_text())
    def shape(key):
        rings, = [a['plan'] for a in data['areas'] if a['id']==key]
        return sh.Polygon(rings[0],rings[1:])
    areas = {
        'west':shape('w604463305'),
        'east':shape('w604463309'),
        'fountain':shape('w604463312'),
        'lake':shape('r9454822').buffer(-10),
        'canal':shape('w604526845'),
    }
    x, z = centres()
    masks = {name:[sh.contains_xy(g,x+dx,z+dz) for dz in (-5,0,5)
                   for dx in (-5,0,5)] for name,g in areas.items()}
    print('date,area,valid,total,green-NIR,green-SWIR,shifted NIR min,max')
    for entry in META['scenes']:
        assert entry['earthsearch:boa_offset_applied']
        green,nir,swir,scl = (window(entry,k,cache).astype(float)
                              for k in ('B03','B08','B11','SCL'))
        swir = bilinear(swir)
        ok = np.isin(scl,SOURCE['validSCL']).repeat(2,axis=0).repeat(2,axis=1)
        ok &= (green>0)&(nir>0)&(swir>0)
        water = (green-nir)/np.maximum(green+nir,1)
        modified = (green-swir)/np.maximum(green+swir,1)
        for name,options in masks.items():
            original = options[4]
            valid = original&ok
            shifted = [np.median(water[m&ok]) for m in options if (m&ok).any()]
            if not valid.any():
                raise ValueError(f'No valid pixels for {entry["id"]} at {name}')
            print(entry['date'][:10],name,valid.sum(),original.sum(),
                  *[f'{v:.3f}' for v in (np.median(water[valid]),np.median(modified[valid]),
                                          min(shifted),max(shifted))],sep=',')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--upstream',action='store_true',help='read the twelve small source windows')
    source.add_argument('--cache',type=Path,help='directory with the same verified .npy arrays')
    examine(parser.parse_args().cache)
