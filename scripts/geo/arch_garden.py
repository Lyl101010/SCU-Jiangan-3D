"""Plant the ceremonial arch forecourt from the shared layout."""
import json
from math import hypot
from pathlib import Path
from shapely.geometry import Point

from .canal_garden import point

root = Path(__file__).resolve().parents[2]
spec = json.loads((root/'data/arch-garden.json').read_text())
centre = json.loads((root/'data/wenxiang-study.json').read_text())['arch']['centre']


def place(u,v,n=1):
    return tuple(round(a,n) for a in point(centre[0]+v,centre[1]-u))


def planting(canopy,lights,seats,old,paths,shells,water,plaza):
    # Retain the rejection sampling footprint and RNG order of all
    # unrelated avenues. Replace only known placeholders at the end.
    assert len(old)==32 and sum(tuple(p[:2]) in old for p in canopy)==32
    canopy[:]=[p for p in canopy if tuple(p[:2]) not in old]
    for anchor,uv in zip([(554.92,-334.19),(556.88,-358.45)],spec['lights'],strict=True):
        pole,=[p for p in lights if tuple(round(a,2) for a in p[:2])==anchor]
        pole[:2]=place(*uv,2)
    spread={}
    for u,v,h,k,factor,r in spec['wells']:
        x,z=place(u,v)
        p=Point(x,z)
        assert plaza.covers(p.buffer(r)), (u,v)
        assert min(p.distance(m) for m in [paths,shells,water])>r,(u,v)
        assert min(hypot(a-x,b-z) for a,b,*_ in canopy)>3.5,(u,v)
        assert min(hypot(a-x,b-z) for a,b,*_ in lights+seats)>r+.21,(u,v)
        canopy.append([x,z,h,k])
        spread[x,z]=factor
    return spread
