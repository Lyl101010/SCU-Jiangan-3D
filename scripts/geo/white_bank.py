"""Estimate sensitivity to assumed water level, post interval and projection.

The photograph is at the north side of the river, east of the bridge.
Occluded points on the left, the waterline and post heights are approximate.
"""
import json
import numpy as np
import shapely as sh
from fit_white_bridge import a,along,east,end,centre,data,basis,root,solve


def sight(p,marks):
    x,y = np.array([data['northernBank'][k] for k in ('columns',marks)])
    rays = np.stack([(x-centre[0])/p[5], (y-centre[1])/p[5],np.ones_like(x)],axis=1) @ basis(p).T
    return rays[:,0:1]*east + rays[:,2:3]*along,rays[:,1]


def inspect():
    areas = json.loads((root/'public/data/layout.json').read_text())['areas']
    bank = next(m['plan'][0] for m in areas if m['id']=='w291753949')
    north = sh.LineString(bank[15:25])
    print('bays,visible cap index,assumed y,min inward,median inward,max inward')
    for n,k in [(50,22),(56,25),(58,26),(60,27),(64,27)]:
        p = solve(n,k).x
        start = a+east*p[1]+along*(end-p[0])
        rays,drop = sight(p,'water')
        for y in (-2.1,-3,-4,-5):
            pos = start+((y-p[2])/drop)[:,None]*rays
            d = sh.distance(north,sh.points(pos))
            print(n,k,y,*np.round([d.min(),np.median(d),d.max()],2),sep=',')
    p = solve(56,25).x
    start = a+east*p[1]+along*(end-p[0])
    def meet(key,inward):
        rays,drop = sight(p,key)
        transects = sh.linestrings(np.stack([np.broadcast_to(start,rays.shape),start+100*rays],axis=1))
        pts = sh.intersection(transects,north.offset_curve(-inward))
        assert np.all(sh.get_type_id(pts)==0) and not sh.is_empty(pts).any()
        along = sh.distance(sh.Point(start),pts)/np.linalg.norm(rays,axis=1)
        return (p[2]+drop*along),sh.get_coordinates(pts)
    print('fixed 56 bays,posts 2 m inland of water,median across five sample columns')
    print('inward,implied water y,post foot y,height,spacing')
    for d in (0,5,8,11,13,16,19):
        water,_ = meet('water',d)
        base,posts = meet('postBase',d-2)
        top,_ = meet('postTop',d-2)
        gaps = np.linalg.norm(np.diff(posts,axis=0),axis=1)
        print(d,*[round(np.median(g),2) for g in (water,base,top-base,gaps)],sep=',')


def both_banks():
    """Keep the published deck in place. Test what the side rays imply."""
    from bridge_views import solve as multi, camera, candidate
    q = multi(candidate)
    p = camera(q,candidate,'east')
    base = a+east*p[1]+along*(end-p[0])
    areas = json.loads((root/'public/data/layout.json').read_text())['areas']
    ring = next(m['plan'][0] for m in areas if m['id']=='w291753949')
    print('multi-view estimate at the near bank, with +u north and +v east')
    print('bank,level,median u,median v,median inward from map')
    for side,indices in [('wn',(15,25)),('ws',(93,99))]:
        # Only the portion within about 45 m of bridge centre. At the far
        # bend a few pixels vertically move the hit by several metres.
        marks = np.array(data['riverView'][side][:5])
        border = sh.LineString(ring[slice(*indices)])
        rays = np.column_stack([(marks-centre)/p[5],np.ones(len(marks))]) @ basis(p).T
        for y in (-2.1,-3.1,-4.1):
            uv = (y-p[2])/rays[:,1:2]*rays[:,[2,0]]
            pts = base+uv[:,:1]*along+uv[:,1:]*east
            d = sh.distance(border,sh.points(pts))*np.where(sh.contains_xy(sh.Polygon(ring),*pts.T),1,-1)
            u,v = np.median(uv,axis=0)+[end-p[0],p[1]]
            print(side,y,*np.round([u,v,np.median(d)],2),sep=',')
    print('spacing if post feet are 1.3 m above assumed water level')
    for side in ('n','s'):
        marks = np.array(data['riverView'][side])
        marks = marks[:4] if side=='n' else marks[:6]
        rays = np.column_stack([(marks[:,[0,2]]-centre)/p[5],np.ones(len(marks))]) @ basis(p).T
        pos = (-.8-p[2])/rays[:,1:2]*rays[:,[2,0]]
        print(side,np.linalg.norm(np.diff(pos,axis=0),axis=1).round(2))


if __name__=='__main__':
    inspect()
    both_banks()
