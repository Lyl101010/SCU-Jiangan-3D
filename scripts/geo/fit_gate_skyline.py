"""Estimate upper bounds for the roofline behind the southern gate.

Use only lines of sight in both panoramas and untagged WSF estimates.
The same roof may be behind a nearer building. The apparent angle sets
a ceiling, not an identification, and never licenses a height increase.
"""
from collections import defaultdict
from contextlib import redirect_stdout
import gzip
import io
import json

import numpy as np
import shapely as sh

with redirect_stdout(io.StringIO()):
    from fit_south_gate import a, b, axes, camera, centre, origin, project, root

folder = root/'data/geo/context'
read = lambda name: json.loads(gzip.decompress((folder/name).read_bytes()))
study = json.loads((folder/'gate.json').read_text())
source = read('source.json.gz')['buildings']
evidence = read('provenance.json.gz')['buildings']
city = json.loads((root/'public/data/context.json').read_text())
known = {key:(previous,current) for key,previous,current in study['heights']}
sites = []
for j,(height,ring) in enumerate(city['buildings']):
    index,basis = evidence[j]
    gid,_,_,explicit,floors,_ = source[index]
    poly = sh.Polygon((np.array(ring)-origin)@axes.T)
    if poly.bounds[3]<=5 or poly.distance(sh.Point(0,0))>=450:
        continue
    if gid in known:
        assert height in known[gid] and not explicit and not floors
        height = known[gid][0]
    sites.append((j,gid,height,poly,basis))


def constraints(p,marks):
    eye,d,r,down,f = camera(p)
    start = eye[[0,2]]
    result = defaultdict(list)
    for px,py in marks:
        direction = d+(px-centre[0])/f*r+(py-centre[1])/f*down
        ray = direction[[0,2]]
        line = sh.LineString([start,start+550*ray])
        for _,gid,_,shape,basis in sites:
            if not basis.startswith('estimate+WSF') or not shape.intersects(line):
                continue
            distance = line.intersection(shape).distance(sh.Point(start))/np.linalg.norm(ray)
            result[gid].append(eye[1]+distance*direction[1])
    return result


def skyline(p,marks,adjust):
    # Compare flat roof envelopes at the same image columns. This step
    # does not use the dark roof caps added later for the browser.
    columns,target = np.array(marks).T
    upper = np.full(len(columns),np.inf)
    for _,gid,height,shape,_ in sites:
        if adjust and gid in known:
            height = known[gid][1]
        top = project(p,[[x,height,z] for x,z in shape.exterior.coords])
        for (x,y),(u,v) in zip(top,top[1:]):
            if abs(x-u)<1e-6:
                continue
            t = (columns-x)/(u-x)
            upper = np.minimum(upper,np.where((t>=0)&(t<=1),y+t*(v-y),np.inf))
    ok = np.isfinite(upper)
    diff = np.abs(upper[ok]-target[ok])
    return len(diff),round(float(diff.mean()),2),round(float(diff.max()),2)


near = constraints(a,study['near'])
far = constraints(b,study['far'])
found = {}
for i,gid,height,_,_ in sites:
    if min(len(near[gid]),len(far[gid]))<3:
        continue
    value = [np.median(samples[gid]) for samples in (near,far)]
    if height-max(value)<1.5:
        continue
    estimate = round(float(np.mean(value)))
    found[gid] = (height,estimate)
    print(i, [len(near[gid]),len(far[gid])],np.round(value,2),height,'->',estimate)
assert known==found,found
for name,pose in [('near',a),('far',b)]:
    print(name,'count, mean and max pixel error',skyline(pose,study[name],False),
          '->',skyline(pose,study[name],True))
