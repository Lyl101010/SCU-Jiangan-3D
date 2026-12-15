"""Grade land towards Mingyuan Lake while retaining the mapped water edge.

Stationing uses the centimetre grid already exported for rendering. Profiles
are visual estimates from the cited photographs. They are not survey data.
"""
import json
import math
from pathlib import Path

import shapely as sh
from shapely import Polygon

controls = json.loads((Path(__file__).resolve().parents[2]/'data/shore.json').read_text())
hard_layers = {'road','path','curb','paving','plaza','bridge','sport'}


def interpolate(a,b,t):
    return [a[i]+(b[i]-a[i])*t for i in range(len(a))]


def samples(ring,lines):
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
            count = math.ceil(step/5.8)
            for k in range(count):
                dist = t+step*k/count
                yield interpolate(x,y,k/count),interpolate(a,b,dist/length),along+dist
            t += step
        along += length
    yield pt(lines[-1][0]),lines[-1][1:],along


def section(ring,spec):
    # u and v are the original inland limit. Fit the lower grade inside
    # that width. Taper it where it meets a deck, terrace or retaining wall.
    data = list(samples(ring,spec['controls']))
    total = data[-1][2]
    seed = spec['seed']
    left,right,rows = [],[],[]
    for (x,z),(u,v,h),along in data:
        run = math.hypot(u-x,v-z)
        dx,dz = (u-x)/run,(v-z)/run
        wave = .6*math.sin(.193*along+seed)+.4*math.sin(.398*along+.7*seed)
        taper = min(1.,along/11,(total-along)/11)
        width = min(run*(.428+.044*wave),4.32+.56*wave)*taper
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
    assert 5100 < natural.difference(polygon(lake)).area < 5150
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
