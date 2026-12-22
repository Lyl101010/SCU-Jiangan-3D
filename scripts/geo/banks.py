"""Grade land towards Mingyuan Lake while retaining the mapped water edge.

Stationing uses the centimetre grid already exported for rendering. Profiles
are visual estimates from the cited photographs. They are not survey data.
"""
import json
import math
from pathlib import Path

import shapely as sh
from shapely import Polygon, Point

controls = json.loads((Path(__file__).resolve().parents[2]/'data/shore.json').read_text())
terrace = json.loads((Path(__file__).resolve().parents[2]/'data/library-terrace.json').read_text())
hard_layers = {'road','path','curb','paving','plaza','bridge','sport'}


def interpolate(a,b,t):
    return [a[i]+(b[i]-a[i])*t for i in range(len(a))]


def samples(ring,lines,spacing=5.8):
    """Keep every shoreline bend, including across the island ring seam."""
    n = len(ring)

    def pt(i):
        k = math.floor(i)
        return interpolate(ring[k % n],ring[(k+1) % n],i-k)

    along = 0.
    for (lo,*a),(hi,*b) in zip(lines,lines[1:]):
        edge = [pt(lo),*[pt(i) for i in range(math.floor(lo)+1,math.ceil(hi))],pt(hi)]
        length = sum(math.dist(x,y) for x,y in zip(edge,edge[1:]))
        t = 0.
        for x,y in zip(edge,edge[1:]):
            step = math.dist(x,y)
            count = math.ceil(step/spacing)
            for k in range(count):
                dist = t+step*k/count
                yield interpolate(x,y,k/count),interpolate(a,b,dist/length),along+dist
            t += step
        along += length
    yield pt(lines[-1][0]),lines[-1][1:],along


def terrace_width(x,z,dx,dz):
    """Intersect a bank profile with the back edge of the top stone."""
    x0,z0,s,c = terrace['axis']
    norm = math.hypot(s,c)
    v = ((x-x0)*s+(z-z0)*c)/norm
    dv = (dx*s+dz*c)/norm
    back = terrace['front'] + sum(terrace['runs'])
    assert dv > .84 and v < terrace['front']-.35
    return (back-v)/dv


def section(ring,spec,notch=True,join=True):
    # u and v are the original inland limit. Fit the lower grade inside
    # that width. Taper it where it meets a deck, terrace or retaining wall.
    data = list(samples(ring,spec['controls'],spec.get('spacing',5.8)))
    total = data[-1][2]
    seed = spec['seed']
    left,right,rows = [],[],[]
    for (x,z),(u,v,h,*width_at_station),along in data:
        run = math.hypot(u-x,v-z)
        dx,dz = (u-x)/run,(v-z)/run
        wave = .6*math.sin(.193*along+seed)+.4*math.sin(.398*along+.7*seed)
        taper = min(1.,along/11,(total-along)/11)
        width = min(run*(.428+.044*wave),4.32+.56*wave)*taper
        # Return the grass bank into the side of the retaining wall
        # instead of collapsing its width on a still-natural corner.
        if width_at_station:
            width, = width_at_station
        elif join:
            width += max(0.,1-along/11)*spec.get('startWidth',0.)
            width += max(0.,1-(total-along)/11)*spec.get('endWidth',0.)
        first,last = terrace['rows']
        if notch and seed==terrace['bank'] and first<=len(rows)<=last:
            width = terrace_width(x,z,dx,dz)
        if spec.get('slot'):
            # The ends run under the inner edge of both decks. No taper.
            width = run*(.854+.034*wave)
        assert 0 <= width < run-.18
        rows.append([round(a,3) for a in (x,z,u,v,h,along,width)])
        # Extend into water to cut through centimetre rounding discrepancies,
        # and stop slightly behind the zero contour, under the rising grass.
        left.append((x-.115*dx,z-.115*dz))
        right.append((x+(width+.028)*dx,z+(width+.028)*dz))
    cut = Polygon(left+right[::-1])
    assert cut.is_valid, (seed,sh.is_valid_reason(cut))
    profile = dict(zone=spec['zone'],seed=seed,rows=rows)
    if spec.get('slot'):
        profile['slot'] = True
    return profile,cut


def polygon(a):
    return Polygon(a['plan'][0],a['plan'][1:])


def banks(areas):
    lake = next(a for a in areas if a['id']=='r9454822')
    rings = lake['plan']
    assert [len(r) for r in rings]==[295,26,23]
    rows,cuts = zip(*(section(rings[s['ring']],s) for s in controls))
    cut = sh.union_all(cuts)
    assert abs(cut.area-sum(p.area for p in cuts)) < .001
    natural = sh.union_all([p for row,p in zip(rows,cuts) if not row.get('slot')])
    slots = [p for row,p in zip(rows,cuts) if row.get('slot')]
    paving = [a for a in areas if a['layer'] in hard_layers]
    # Check the original 12 strips and the shallow extension on land at
    # the library stair independently of both sides of the stone lookout.
    by_seed = {r['seed']:(r['rows'],p) for r,p in zip(rows,cuts)}
    stone = sh.box(-362.166,53.49,-358.881,64.91)
    wings = sh.union_all([by_seed[k][1] for k in (23,25)])
    assert 34.12 < wings.difference(polygon(lake)).area < 34.16
    for k,near,i in [(23,22,0),(25,26,-1)]:
        samples_here = by_seed[k][0]
        joint = by_seed[near][0][-1-i]
        assert samples_here[i][:5] == joint[:5] and samples_here[i][-1] == joint[-1]
        assert min(row[-1] for row in samples_here) > 2.5
        land = Polygon([q[:2] for q in samples_here]+[q[2:4] for q in samples_here[::-1]])
        assert land.is_valid and stone.distance(land) >= .109
    print('Lookout land cut',round(wings.difference(polygon(lake)).area,3),'m²')
    j = next(i for i,row in enumerate(rows) if row['seed']==terrace['bank'])
    old = section(rings[controls[j]['ring']],controls[j],False)[1]
    previous = sh.union_all([section(rings[s['ring']],s,join=False)[1]
                             for s in controls if s['seed'] in (22,26)])
    pair = sh.union_all([by_seed[k][1] for k in (22,23,25,26)])
    delta = pair.difference(previous).difference(polygon(lake))
    assert 66.85 < delta.area < 66.91 and previous.difference(pair).area < .001
    # Keep the first six metres from the walkable view on dry land.
    heading = math.atan2(59-49, -144+373)
    forward = Point(-373+6*math.cos(heading),49+6*math.sin(heading))
    assert forward.distance(pair) > .4
    print('Lookout and adjoining bends',round(delta.area,3),'m²')
    prior = natural.difference(pair).union(previous).difference(cuts[j]).union(old)
    assert 5100 < prior.difference(polygon(lake)).area < 5150
    notch = cuts[j].difference(old)
    assert old.difference(cuts[j]).area < .001
    assert notch.disjoint(polygon(lake))
    assert 55.38 < notch.area < 55.43 and Point(-205,10).buffer(32).covers(notch)
    print('Library terrace extra land cut',round(notch.area,3),'m², total',
          round(natural.difference(polygon(lake)).area,3),'m²')
    assert min(natural.distance(polygon(a)) for a in paving)>1.6
    # Two ramps inside the closed gap overlap only the two deck lips.
    assert len(slots) == 2
    deck = sh.union_all([polygon(a) for a in paving if a['id']=='long'])
    for p in slots:
        assert 5.1 < p.intersection(deck).area < 5.5
        assert min(p.distance(polygon(a)) for a in paving if a['id']!='long')>1.6
    print('Lake slopes:',len(rows),'reaches,',sum(len(s['rows']) for s in rows),'profiles,',
          round(sum(s['rows'][-1][-2] for s in rows),1),'m')
    return rows,cut
