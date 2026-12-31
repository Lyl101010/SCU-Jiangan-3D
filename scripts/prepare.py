"""Turn the archived WGS84 base map into metre-scale render and walk surfaces.
All operations are offline. See DATA_SOURCES.md for confidence and licensing.
"""
from __future__ import annotations
import json, math
from pathlib import Path
import shapely as sh
from shapely import affinity as af
from shapely.geometry import shape, Polygon, Point, LineString, box
from shapely.ops import unary_union
from geo.streets import surface_spec, surface_line, sections, MARKET, GROVE_LINKS, LOW_LINKS
from geo.qiming_square import qiming_square
from geo.qiming_position import register as locate_qiming, quay as auditorium_shore
from geo.wing_courts import boundary as wing_boundary, wings as wing_specs
from geo.library_walk import arc_surfaces, finishes, east_surface
from west_gardens import west_courts, garden_paths, entrance_aprons

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public'/'data'
OUT.mkdir(parents=True,exist_ok=True)
raw=json.loads((ROOT/'data/geo/campus.geojson').read_text())
extra=json.loads((ROOT/'data/geo/additions.geojson').read_text())
raw['features'].extend(extra['features'])
official=json.loads((ROOT/'data/official.json').read_text())
P=raw['local']
def encode(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n'
def project(g):
    return af.affine_transform(g,[P['xk'],0,0,-P['zk'],-P['lon0']*P['xk'],P['lat0']*P['zk']])
def parts(g,dim=2):
    if g.is_empty:return
    if hasattr(g,'geoms'):
        for e in g.geoms: yield from parts(e,dim)
    elif sh.get_dimensions(g)==dim: yield g
def xy(p):return [round(p[0],2),round(p[1],2)]
def plan(g):
    return [[xy(p) for p in r.coords[:-1]] for r in (g.exterior,*g.interiors)]
def strip(path,width):
    return LineString(path).buffer(width/2,quad_segs=3,join_style='round')
def rect(cx,cz,w,d,yaw=0):
    return af.rotate(box(cx-w/2,cz-d/2,cx+w/2,cz+d/2),-yaw)
def disk(x,z,r):return Point(x,z).buffer(r,quad_segs=14)

geoms={f['id']:project(shape(f['geometry'])) for f in raw['features']}
tags={f['id']:f['properties'] for f in raw['features']}
def ids(layer):return [i for i,t in tags.items() if t['layerName']==layer]
campus=geoms['w342761481']
# The confidence of the plan and the height are deliberately independent.
# Floor estimates describe the rendering, not surveyed storey counts.
arena_roof=json.loads((ROOT/'data/arena-roof.json').read_text())
law=json.loads((ROOT/'data/law.json').read_text())
wen=json.loads((ROOT/'data/wenxiang.json').read_text())
special={
    'w1054316582':('lab',3,12.2),'w599534384':('lab',3,15.4),
    'w599534385':('lab',2,8.6),'w599534387':('lab',2,8.0),
    'w681334496':('lab',3,12.85),
    'w599652564':('lab',2,9.6),'w599652565':('lab',3,12.85),'w599652563':('lab',1,5.5),
    'w599535948':('lab',1,7.2),'w599535949':('lab',1,7.0),'w599535950':('lab',1,7.8),
    'w599535951':('lab',2,8.2),'w599537883':('lab',1,13.6),'w599537884':('lab',1,4.8),
    'w599652567':('lab',2,12.4),'w337931367':('lab',2,9.4),'w599652561':('lab',2,8.85),
    'w950228545':('shop',1,4.85),'w950230939':('shop',1,4.6),'w599652893':('shop',2,10.8),
    'w599534382':('lab',1,9.0),'w599534383':('lab',1,6.3),
    'w599537885':('lab',1,8.4),'w599537886':('lab',1,8.4),'w599537887':('lab',1,5.8),
    'w599562714':('lab',2,12.5),'w599640332':('lab',2,9.8),'w923747041':('lab',2,9.8),
    'w599534386':('lab',5,21.5),
    'w337931363':('lab',2,12.0),'w337931369':('lab',2,12.0),
    'w337931371':('lab',2,12.5),'w914372357':('lab',3,14.0),
    'w599647565':('library',6,37.0),'w604436540':('qiming',6,26.0),
    'w604436541':('wing',5,21.5),'w604436542':('wing',5,21.5),'w604436543':('wing',5,21.5),
    'w604461376':('tower',11,37.6),'w604461377':('college',5,20.26),
    'w604461378':('qizhi',4,20.6),'r9454823':('shuiming',5,22.4),
    'r12537516':('design',6,24.9),'w604434193':('art',4,16.5),
    law['id']:('law',7,law['high']['height']),'w604433536':('arts',1,4.65),
    'w604433537':('arts',6,24.85),wen['tall']['id']:('arts',7,wen['tall']['height']),
    **{f'w{i}':('arts',5,22.5) for i in range(604433539,604433542)},
    wen['short']['id']:('arts',6,wen['short']['height']),
    'w573621755':('arena',3,max(y for _,y,_ in arena_roof['tips'])),'w599562724':('tennis',1,16.5),
    'w914373394':('canteen',4,18.0),'w599571305':('canteen',3,14.2),
    'w599579626':('canteen',3,13.0),'w599573415':('clinic',4,14.6),
    'w1174250744':('aquatic',2,18.0),
}
def building(i,g,t):
    meta=official.get(i,official.get(t.get('siteId'),{}))
    raw_name=t.get('name','')
    name=meta.get('name',raw_name)
    if t.get('building')=='dormitory' or ('东园' in name and '舍' in name):
        east='东园' in name or (not name and g.centroid.x>0)
        tower=east and i not in {'w573626705','w573626727','w604433995'}
        kind='east' if east else 'west'
        floors=17 if i=='w923118807' else int(t.get('building:levels',16 if tower else 6))
        height=round(floors*(3.08 if tower else 3.2)+0.9,2)
    elif i in special: kind,floors,height=special[i]
    elif 'kind' in t:
        kind=t['kind']
        floors=int(t.get('floors',4))
        height=round(floors*(3.22 if kind=='dorm' else 4.05)+.7,2)
    else:
        kind='arts' if '文襄' in name else 'shop' if '商业街' in name else 'lab'
        floors=int(t.get('building:levels',6 if kind=='arts' else 2 if kind=='shop' else 5 if g.area>1700 else 4 if g.area>900 else 3 if g.area>400 else 2))
        height=round(floors*(4.0 if kind!='shop' else 3.6)+.85,2)
    height=t.get('designRidge',t.get('roofEstimate',height))
    category= ('生活服务' if kind in ['west','east','canteen','clinic','shop','dorm'] or name in ['收发室','菜鸟驿站'] else
               '图书文博' if kind in ['library','art'] else '行政办公' if kind=='tower' else
               '体育运动' if kind in ['arena','tennis','aquatic'] else '教学科研')
    evidence='公开层数·估高' if 'building:levels' in t else '照片推断·估高' if kind in ['qiming','east','library','arena','aquatic','tower','qizhi','shuiming','canteen','art','design','law','college','clinic','tennis'] else '层高估算'
    if i.startswith('e-security-'):category='行政办公'
    if kind=='arts' and 'building:levels' not in t:evidence='照片推断·估高'
    if kind=='law':evidence='照片推断·分段估高'
    if i=='w604433536':evidence='图示推断·估高'
    if i in ('w337931363','w337931369','w337931371','w914372357'):evidence='照片推断·估高'
    if kind=='qiming':evidence='校图与照片校位·估高'
    if kind=='wing':evidence='照片与图示补绘·估高'
    if i in ('w923118807','w914373394'):evidence='校方层数·估高'
    if i=='w599647565':evidence='设计方层数·估高'
    if i.startswith('e-') or i=='w1174250744':evidence='轮廓与高度估算'
    if i in ('w599652567','w337931367'):evidence='校方资料与图示·估高'
    if i in ('w599652561','w950230939','w599652893'):evidence='图示推断·估高'
    if i=='w599534386':evidence='照片推断·估高'
    if i in ('w599534382','w599534383','w599537885','w599537886','w599537887'):evidence='图示与楼影推断·估高'
    if i in ('w1054316582','w599534384','w599534385','w599534387'):evidence='图示与楼影推断·估高'
    if i in ('e-east-grove-w','e-east-grove-e'):evidence='图示与补绘·层数及高度估算'
    if i=='w681334496':evidence='院内低翼·层数与高度估算'
    if i in ('w599652564','w599652565'):evidence='校方组团与图示·估高'
    if i in ('w599535948','w599535949','w599535950','w599535951','w599537883'):evidence='图示与楼影推断·估高'
    if i=='e-north-workshop':evidence='图示与楼影·轮廓与高度估算'
    if i in ('w599652563','w599537884'):evidence='低矮体量假设·现状待核'
    if i in ('e-nw-hall','e-nw-a','e-nw-b','e-west-a','e-west-b','e-west-services'):
        evidence='多期影像与补绘·层数和屋面估高'
    if i=='e-nw-annex':evidence='楼群候选·轮廓与高度估算'
    if i in ('w599562714','w599640332','w923747041'):evidence='照片与图示推断·估高'
    if i=='w599640332':category='体育运动'
    if i=='e-nw-c':evidence='扩建候选·轮廓与高度估算'
    if 'designRidge' in t:evidence='方案屋脊·层数估算'
    if 'minFloors' in t:evidence=f"校方至少{t['minFloors']}层·估高"
    aliases=list(dict.fromkeys(a for a in meta.get('aliases',[])+[raw_name,meta.get('group','')] if a and a!=name and a!='体院馆'))
    if i=='e-nw-research':aliases += ['网安学院','网络空间安全学院']
    if i=='e-art-center':
        aliases += ['艺术中心','艺术教育中心','多学科交叉融合平台']
        evidence='卫星估高·层数估算'
    return dict(id=i,name=name,aliases=aliases,kind=kind,category=category,certainty=meta.get('certainty','inferred' if name else 'unnamed'),
                center=xy(g.centroid.coords[0]),plan=plan(g),height=height,floors=floors,evidence=evidence)
buildings=[]
areas=[]
ways=[]
planting_ways=[]
def emit(i,layer,geom):
    # Remove slivers from clipping and snap the result to a centimetre grid.
    for g in parts(sh.set_precision(geom,0.01)):
        if g.area>.15:areas.append(dict(id=i,layer=layer,plan=plan(g)))

structure_ids=ids('building')
planting_hall=geoms['w604436540']
locate_qiming(geoms)
# Preserve the gallery edge and street frontage while filling three glazed courts.
for i,spec in wing_specs.items():
    geoms[i]=wing_boundary(geoms[i],spec)
# Only the site is mapped. Keep its approach paving, but use the estimated
# terrace envelope from the two photo views for the building and mini-map.
swim_site=geoms['w1174250744']
swim_plaza=swim_site.buffer(-3,join_style='mitre').buffer(7.75,join_style='mitre')
geoms['w1174250744']=rect(507.2,-178.39,78.6,59.8,math.degrees(-.938))
assert swim_site.covers(geoms['w1174250744'])
structure_ids.append('w1174250744')
for i in structure_ids:
    for j,g in enumerate(parts(geoms[i])):
        r=building(i,g,tags[i])
        if j:r['id']+='.'+str(j)
        buildings.append(r)
shells=unary_union([geoms[i] for i in structure_ids])
emit('w342761481','campus',campus)
for i in ids('sport'):
    if i!='w1174250744': emit(i,'sport',geoms[i])
# The OSM lake edge detours around the elevated lecture hall roof.
# The school's lake view shows water beneath it. Extend only the rendered
# shore under the cantilever. The archived geometry stays untouched.
# Seed along the same historic polyline so the random sequence on the
# islands and in unrelated districts is independent of this local edit.
planting_lake=geoms['r9454822'].union(Polygon([(-173,253),(-174.9,274.5),(-195.9,289.9),(-215,285),(-213,261)]))
geoms['r9454822']=auditorium_shore(geoms)
water_ids=ids('water')+ids('fountain')
# OSM supplies the narrow streams as lines. Avoid rendering covered culverts.
streams=[]
for i in ids('waterway'):
    t=tags[i]
    if t.get('tunnel') or t['waterway']=='river' or not campus.intersects(geoms[i]):continue
    streams.append(geoms[i].intersection(campus).buffer(2.65 if t['waterway']=='canal' else 1.8,quad_segs=2))
stream=unary_union(streams).difference(unary_union([geoms[i] for i in water_ids]).buffer(.02)).difference(shells)
emit('streams','water',stream)
for i in water_ids:emit(i,'water',geoms[i])
water=unary_union([geoms[i] for i in water_ids]+[stream])
# Service shops in the southern sunken square are below the open plaza.
# The opening and lip use the same frame as src/model/southLiving.ts.
well=rect(922.692,270.103,27,12,32)
assert geoms['e-south-terrace'].covers(well) and well.disjoint(shells)
# Vegetation outlines include ponds and stream beds. Cut all banks into the
# vegetation too so that water is never hidden by an overlapping park polygon.
for i in ids('green'):
    if i=='w920925179':continue
    emit(i,'wood' if tags[i].get('natural')=='wood' or tags[i].get('landuse')=='forest' else 'grass',geoms[i].difference(water).difference(well))
bridge_ids={'w681334499','w681334500'} | {f'w{n}' for n in range(925892658,925892669)}
def bridgePoint(u,v):
    c=1/math.sqrt(1.0625)
    return (-121.7+u*c+v*c*.25,184.3+v*c-u*c*.25)
def bridgeRect(a,b,c,d):
    return Polygon([bridgePoint(u,v) for u,v in ((a,c),(b,c),(b,d),(a,d))])
bridges=[bridgeRect(-379,0,v-5.3,v+5.3) for v in [-8.5,8.5]]
bridges+=[bridgeRect(u-3,u+3,-3.2,3.2) for u in (-376,-288.35,-201.9,-148.65,-118.45,-78.05,-39.2)]
emit('long','bridge',unary_union(bridges))
if 'e-south-bridge' in geoms:emit('e-south-bridge','bridge',geoms['e-south-bridge'].buffer(3,cap_style='flat'))
def apron(x,z,c,s,lo,hi,back,front):
    return Polygon([(x+u*c+v*s,z-u*s+v*c) for u,v in [(lo,back),(hi,back),(hi,front),(lo,front)]])
plazas=[
        # Estimated forecourts, clipped to keep the original wall outlines.
        apron(-464.78,392.85,.94145447,.33714016,-.6,30.1,-.025,6.32),
        apron(-464.78,392.85,.94145447,.33714016,6.2,20.15,5.93,11.12),
        strip([(-838.23,31.27),(-839.61,20.16)],4.25),
        Polygon([(-965.45,-226.40),(-952.97,-223.33),(-950.58,-233.04),(-963.06,-236.11)]),
        strip([[-847.17, -458.52], [-846.06, -451.01]],5),
        strip([[-852.62, -510.38], [-861.33, -508.63]],3.2),
        strip([[-1043.75, -147.52], [-1046.19, -138.36]],4.2),
        strip([[-997.67, -138.07], [-999.57, -130.42]],4.2),
        strip([[-1020.91, -144.87], [-1023.19, -135.67]],3.5),
        # Approximate entrances to three teaching labs, clipped against
        # the mapped building outlines and road edges below.
        apron(-486.58,-255.65,.79038912,.61260512,16.02,20.40,-.05,20.12),
        apron(-502.05,-300.27,.80153430,.59794880,23.05,29.24,-.05,4.2),
        apron(-281.93,-403.35,.60780856,-.79408360,25.16,32.82,-.05,5.1),
        strip([(-267.0,-378.26),(-295.16,-378.68)],3.3),
        # Mailroom and riverside lodge.
        apron(-332.93,564.35,-.96673801,-.25576868,-15.55,15.72,-.05,9.92),
        apron(-629.29,-256.67,.98244444,.18655542,-8.35,8.55,-.05,7.95),
        strip([(-635.42,-251.43),(-641.32,-250.32),(-646.17,-244.74)],3.25),
        # Energy institute, with a separate west landing on the candidate wing.
        Polygon([(-772.98,-386.31),(-771.07,-376.60),(-743.60,-381.99),(-745.50,-391.71)]),
        strip([(-759.92,-379.81),(-755.08,-355.14)],3.6),
        Polygon([(-746.39,-443.12),(-752.23,-442.32),(-749.93,-425.48),(-744.09,-426.28)]),
        # Training centre and the offset shopfronts on the west pedestrian street.
        apron(-390.08,-310.49,.61131262,-.79138921,10.45,19.70,-.05,22.9),
        apron(-946.54,475.30,.97111544,.23861013,.2,50.38,-.05,9.15),
        apron(-946.54,475.30,.97111544,.23861013,50.36,86.65,-4.17,9.15),
        # Short links along the inner workshop courtyard.
        apron(-326.09,-369.61,.79461314,.60711610,-8.30,25.0,1.52,4.5),
        apron(-326.09,-369.61,.79461314,.60711610,23.5,32.1,-.05,12.95),
        apron(-268.44,-293.57,.79842443,.60209503,-8.65,30.6,-36.51,-33.05),
        apron(-268.44,-293.57,.79842443,.60209503,26.0,41.05,-39.70,-31.59),
        # Local axes agree with src/model/colleges.ts. The courtyards are
        # estimates from public photographs and the region's building plans.
        apron(-133.49,-170.94,.61491788,-.78859115,.6,46,.1,43),
        apron(213.35,-250.68,.61269282,-.79032114,27,62,-.1,13),
        apron(87.2,307.73,.60047351,-.79964465,-.2,25,0,10.2),
        strip([(-601,182.5),(-580,182),(-549,181.4),(-533,175)],7.8),
        strip([(-619,150),(-578,144.9)],6.3),
        Polygon([(-58.7,214.7),(-205,327),(-193.6,346),(-37,228)]),
        # South gate: the central title wall occupies the mapped road axis.
        # The forecourt and two short access branches follow the openings.
        rect(40.68,471.16,55,39,14.036),
        rect(-873.2,590.19,58,5.5,14),rect(-813.64,570.75,55,5.5,14),
        strip([(-845.09,669.86),(-829.57,665.99),(-817.23,657.6),(-790.94,651.46),(-782.27,640.74),(-762.87,635.91)],4.8),
        strip([(-883.73,568.65),(-876.95,595.82)],4.3),
        strip([(-816.52,532.31),(-806.12,574.03)],4.3),
        rect(220.1,-535.61,23,56,37),
        # Entrance aprons from the university panoramas. Leave the avenue
        # and adjoining campus roads untouched by clipping them below.
        Polygon([(219,-470),(246,-439),(253,-426),(213,-410),(193,-444)]),
        Polygon([(114,342),(134,368),(112,379),(95,357)]),
        rect(385,-147,29,25,37),
        rect(-25,-6,34,18,-53),rect(324,228,32,21,37),
        swim_plaza,Polygon([(434,-188),(444,-169),(415,-136),(381,-109),(379,-82),(355,-64),(331,-99)]),geoms['w604526845'].buffer(4.25,join_style='mitre'),geoms['w953475819'].buffer(4.25,join_style='mitre'),bridgeRect(-422,-378,-16,16),bridgeRect(-1,28,-18,18),
        Polygon([(-145,115),(-79,43),(-23,86),(-37,159),(-97,194),(-125,199),(-122,171)]),
        rect(-24,238,42,210,14), rect(24,394,97,99,14),
        rect(538,-328,60,76,37), disk(-24,97,47), disk(-589,305,39)]
plazas += [geoms[i] for i in ids('plaza')+ids('parking') if i!='w920925179']
road_decks=[geoms[i] for i in ids('bridge')+ids('dam')]
drives=[];footways=[]
for i in ids('road'):
    if i in bridge_ids or i=='e-south-bridge':continue
    t=tags[i]
    width,side=surface_spec(i,t)
    for g in parts(geoms[i],1):
        g=surface_line(i,g)
        isbridge=t.get('bridge')=='yes'
        # The planting sequence follows the long uninterrupted avenues,
        # independent of how a street is split into display sections.
        planting_ways.append(dict(id=i,path=list(map(xy,g.coords)),width=width,bridge=isbridge,side=side))
        for suffix,segment,w,walk,paved_already in sections(i,g,width,side):
            ways.append(dict(id=i+suffix,name=official.get(i,{}).get('name',''),path=list(map(xy,segment.coords)),
                             width=w,bridge=isbridge,side=walk))
            if paved_already:continue
            surface=segment.buffer(w/2,quad_segs=3,cap_style='flat' if i==MARKET and walk else 'round')
            if isbridge:road_decks.append(surface.buffer(1.2,quad_segs=2))
            # End the asphalt before the stone bridge abutments.
            if i not in ('w931709482','w931709483'):
                (footways if walk else drives).append(surface)
# Estimated apron strips between the mapped wings and the courtyard paths.
for width, coords in [
    (2.6, [[262.72,-230.39], [265.1,-227.37]]),  # wx536
    (2.3, [[358.81,-308.91], [377.37,-323.15]]),  # wx537
    (3, [[403.41,-369.51], [418.76,-349.5]]),  # wx539
    (3.2, [[449.41,-404.73], [452.8,-401.12], [471.4,-382.25], [473.59,-379.39]]),  # wx540
    (2.8, [[452.8,-401.12], [470.76,-414.9]]),  # wx541
]:
    footways.append(LineString(coords).buffer(width/2, cap_style='flat', quad_segs=2))
# Connecting strips, based on OSM courtyard edges and proposed entries.
for width, coords in [
    (2.7, [(73,-403),(66.27,-389.64),(98.08,-347.25),(105.05,-333.72),
           (126.34,-305.94),(133.75,-300.25),(153.64,-313.24),(159.74,-311.52)]),
    (2.75, [(86.5,-362.63),(145.12,-406.8)]),
    (2.8, [(108.69,-328.95),(169.5,-374.77)]),
    (2.8, [(132.22,-397.08),(128.13,-402.51)]),
    (2.8, [(118.61,-386.82),(124.15,-379.48)]),
    (3.2, [(175.67,-330.65),(172.36,-335.04)]),
    (3.0, [(60.55,-468.85),(48.9,-484.3)]),
    (3.0, [(66.64,-550.24),(47.26,-557.86)]),
    (3.1, [(120.36,-530.52),(122.23,-531.98),(137.49,-512.18),(127.22,-502.33)]),
]:
    link=strip(coords,width)
    assert campus.covers(link) and link.disjoint(water) and link.disjoint(shells)
    footways.append(link)
court_walks=unary_union([strip(coords,2.8) for coords in west_courts.values()])
court_walks=court_walks.union(garden_paths(west_courts))
entry_stones={n:g.difference(shells.buffer(.034,quad_segs=1)) for n,g in entrance_aprons(west_courts)}
entry_footprints=unary_union(list(entry_stones.values()))
assert entry_footprints.is_valid and len(entry_footprints.geoms)==2
court_walks=court_walks.union(entry_footprints)
assert campus.covers(court_walks) and court_walks.disjoint(water) and court_walks.disjoint(shells)
# Additional proposed garden paths connect the four low halls and the
# centre's open-sided courtyard to the existing network.
# Estimated transverse approaches end at the original rendered door axes.
plazas += [
    strip([(-321.44,-488.26),(-323.61,-482.66)],4.6),
    strip([(-271.85,-464.14),(-272.57,-462.38)],3.6),
    strip([(-446.98,-531.775),(-445.29,-532.22)],5.6),
    strip([(-445.095,-558.70),(-447.67,-558.085)],5.6)
]
site_walks=unary_union([
    *(strip(line,2.2) for line in GROVE_LINKS),
    *(strip(line,2.25) for line in LOW_LINKS.values()),
    # Approaches inferred from open gaps in the northwest compounds.
    strip([(-978.72,-372.67),(-959.24,-375.99),(-961.08,-385.82)],3.1),
    strip([(-723.54,-478.54),(-739.18,-478.51),(-750.94,-476.21),(-770.54,-472.37),
           (-765.98,-449.91),(-754.74,-449.16),(-750.45,-441.94)],3.25),
    strip([(-752.29,-482.72),(-750.38,-472.99)],3.15),
    strip([(-747.97,-478.11),(-746.26,-469.75)],3.15),
    strip([(-770.15,-450.22),(-766.16,-451.0)],3),
    # Estimated walk across the tree gap to w1490039901 (NORTHWEST_LABS.md).
    strip([(-619.67,-412.185),(-612.915,-384.025)],3.2),
    strip([(-495.1,-479.5),(-498.6,-520.38),(-506.3,-556),(-511.4,-589.25)],3.2),
    strip([(-519.855,-586.645),(-511.4,-589.25)],4),
    strip([(-513.26,-554.5),(-506.3,-556)],4),
    strip([(-507.02,-518.73),(-498.6,-520.38)],4),
    strip([(-499.35,-561.41),(-506.78,-559.38)],4),
    strip([(-954.69,-228.90),(-954.84,-185.21)],3.4),
    strip([(-1046.19,-138.36),(-1030.8,-136.5),(-1023.19,-135.67),
           (-999.57,-130.42),(-983,-127.9),(-977,-126),(-965.96,-145.63)],3.2),
    strip([(441.71,-515.35),(424.77,-501.72),(436.15,-487.58),(418.76,-473.59)],2.8)
])
# The outer double door of 542 is visible from the arch. Build a
# short path across the grass between the two existing pavement strips.
def wen_walk():
    p=wen['short']
    door=p['entry']
    b=next(b for b in buildings if b['id']==p['id'])
    a,c=b['plan'][0][1:3]
    width=math.dist(a,c)
    x=p['first']+(p['last']-p['first'])*(door['bay']+.5)/6
    half=door['path']/2
    return apron(*a,(c[0]-a[0])/width,(a[1]-c[1])/width,x-half,x+half,-.1,door['reach'])


site_walks=site_walks.union(wen_walk())
assert campus.covers(site_walks) and site_walks.disjoint(water)
court_walks=court_walks.union(site_walks.difference(shells))
# Any open stream crossing receives a short deck, never the road texture alone.
road_decks.append(unary_union(drives+footways).intersection(stream).buffer(.9))
deck=unary_union(road_decks).difference(shells)
emit('roaddeck','bridge',deck)
clear=shells.buffer(.12,quad_segs=1)
fields=unary_union([geoms[i] for i in ids('sport') if i!='w1174250744'])
asphalt=unary_union(drives).difference(clear).difference(water.difference(deck).buffer(.019,quad_segs=1)).difference(fields.buffer(.019,quad_segs=1))
base_walks=unary_union(footways).difference(water.union(clear)).difference(asphalt)
path=base_walks.union(court_walks.difference(water.union(clear)).difference(asphalt))
# Link the promenades to the waterfront and school courtyards.
plazas += [rect(-66,131,99,105,13.9),rect(-85,182,44,62,13.9)]
# Photos of the research building show a stone forecourt at its main door.
plazas += [
    Polygon([(-865.05,-373.79),(-868.52,-390.59),(-819.09,-399.94),(-815.79,-383.97)]),
    strip([(-843.89,-380.1),(-841.85,-370.23)],5),
    strip([(-881.52,-398.31),(-876.5,-399.29)],3.2),
]
# Short entrance aprons on the presumed campus-facing side of each
# residential tower, clipped against the shared lane and footprint masks.
plazas += [
    rect(857.13,315.12,12,9,18),strip([(858.49,319.30),(852.65,301.33),(890.12,289.15)],5.4),
    rect(987.31,340.15,12,9,38),strip([(990.02,343.62),(968.64,316.26)],5.4),
    rect(1049.64,295.55,12,9,37.875),strip([(1052.35,299.03),(1029.43,269.57)],5.4),
]
# The old rectangles left a narrow grass slot in the plaza between the
# corner of Qiming A and the road. Restore the paving before clipping it.
plazas.append(bridgeRect(52,65,12,53.5))
# SCU 35705 and 1700 show continuous pavement back to both landward
# rails. Continue to the outside of the last pair of triangular beds at
# the Qiming end. Leave the actual shore, building and road cuts below.
plazas += [bridgeRect(-.38,14.5,17.8,33.12),bridgeRect(-.38,3.05,-35,-17.8)]
# Preserve the circular lawn even where an estimated forecourt overlaps it.
square_lawn=geoms['w920925179']
plaza=unary_union(plazas).difference(water.buffer(.016,quad_segs=1).union(clear)).difference(asphalt).difference(square_lawn)
# Paving around the blocks and both sides of arterial roads.
paved=unary_union([geom.buffer(3.4 if geom.area>2800 else 1.8,quad_segs=2) for geom in (geoms[i] for i in structure_ids)])
# Fill thin leftover lawns between the two former road approaches and
# the adjoining arcades. Keep this outside the modelled through-routes.
for approach in ways:
    if approach['id'] in (MARKET+'-court-n', MARKET+'-court-s'):
        paved=paved.union(strip(approach['path'],approach['width']+3.2))
paved=paved.union(asphalt.buffer(2.1,quad_segs=2)).difference(water).difference(shells).difference(asphalt).difference(plaza).difference(path).difference(square_lawn)
# A last trim AFTER simplification prevents straightened curves from clipping
# into corners. Leave a narrow tolerance for centimetre-grid quantisation.
protected=unary_union([water,shells,asphalt,plaza,fields,path]).buffer(.022,quad_segs=1)
paved=paved.simplify(.16,preserve_topology=True).difference(protected)
# Visible northeast half of the east court on the university axonometric.
# End at a transverse joint, well before the two trees in the other half.
annex=geoms['w681334496']
lab=geoms['r9454823']
court=next(Polygon(r) for r in lab.interiors if Polygon(r).covers(annex.centroid))
assert abs(lab.intersection(annex).area)<.001 and 50<lab.intersection(annex).length<51
court_region=rect(88.89+20*.6245-16.9*.781,-125.99+20*.781+16.9*.6245,53,33.8,-51.35)
terracotta=court.intersection(court_region).difference(shells.buffer(.03,quad_segs=1))
assert terracotta.disjoint(path.union(asphalt).union(water)) and 765<terracotta.area<935
emit('east-lab-court','plaza',terracotta)
# The stone field continues in front of the railing up to Yiming Hall.
# Keep the original plaza in the seeded campus planting pass, then clear
# only this extended area. See docs/MINGYUAN.md for the single-view limits.
tower_length=math.hypot(18.58,24.45)
def office_strip(a,b,v,w):
    return apron(113.62,343.66,18.58/tower_length,-24.45/tower_length,a,b,v,w)
office_front=office_strip(-20.61,31.44,-.46,12.87)
office_road=office_strip(-12.94,31.44,10.42,21.86)
office_pad=office_front.difference(asphalt.union(clear))
assert office_front.disjoint(water.union(path))
emit('curb','curb',paved.difference(terracotta.buffer(.022,quad_segs=1)).difference(office_pad.buffer(.022,quad_segs=1)))
# Partition at the material boundary, so the old narrow walkway never
# competes at almost the same depth with the new grey brick fields.
entries={n:sh.set_precision(region.intersection(path),.01) for n,region in entry_stones.items()}
# Node the road too. Rounding only the ends of the new tiled edge put a
# sliver of the approach about 2 mm onto the old, uninterrupted road edge.
drive_surface=sh.set_precision(asphalt,.01).difference(entries[8])
assert drive_surface.boundary.intersection(entries[8].boundary).length>6.9
# Partition the same road, maintaining the original navigable width and
# topology. Stop before the existing zebra crossing by the western junction.
stone_drive=drive_surface.intersection(office_road)
bitumen=drive_surface.difference(stone_drive)
assert 382<stone_drive.area<395 and stone_drive.geom_type=='Polygon'
assert stone_drive.intersection(bitumen).area<1e-6
# Four snapped cut points lie on two long, oblique carriageway edges.
# Bound both the edge displacement and area affected by cm rounding.
raw_drive=sh.set_precision(drive_surface,0)
retiled=sh.set_precision(bitumen,0).union(sh.set_precision(stone_drive,0))
assert retiled.symmetric_difference(raw_drive).area<.65
assert all(raw_drive.boundary.distance(Point(p))<.0071 for p in stone_drive.exterior.coords)
emit('drive','road',bitumen)
emit('mingyuan-drive','road',stone_drive)
for n,entry in entries.items():
    assert 80<entry.area<210 and entry.intersection(drive_surface).area<1e-6
    emit('west-entry-'+str(n),'path',entry)
# Paving inside the mapped west walk only, partitioned into three finishes.
arc,links,brick=arc_surfaces(geoms['w604437740'],shells,water)
library_garden=sh.set_precision(arc.difference(path.union(paved).buffer(.017,quad_segs=1)),.01)
assert library_garden.disjoint(water.union(shells).union(asphalt).union(plaza))
for name,region in finishes(library_garden,links,brick).items():
    emit(name,'path',region)
east_garden=east_surface(paved,plaza,water,asphalt,path,shells)
emit('library-lane','path',east_garden)
# Retain the walking lines w604437740 and w484339154 in the map and
# route data. On the actual plaza one continuous stone surface covers
# the quayside path and its turn towards the large circular lawn.
quay_walk=bridgeRect(.01,15.35,-35,33.12)
plaza_walk=bridgeRect(15.3,85,-6.2,-1.4)
emit('path','path',path.difference(entry_footprints).difference(plaza_walk).difference(quay_walk))
# From the school's oblique 35705 photo, the narrow zigzags run nearly
# parallel to the bridge. Trace in the deck frame, then clip before display.
forecourt=plaza.intersection(bridgeRect(0,100,-107,61))
bands=[]
# Paired stone inlays from 35705, 1702 and the school's aerial view, see docs/PLAZA.md.
for u,v,x,z in json.loads((ROOT/'data/plaza-inlays.json').read_text()):
    for d in (-.33,.33):
        bands.append(LineString([bridgePoint(u,v+d),bridgePoint(x,z+d)]).buffer(.27,cap_style='flat'))
ribbon=unary_union(bands).intersection(forecourt.buffer(-.4))
emit('zigzag','paving',ribbon)
# The library apron used to sit 9 mm over a complete plaza. On distant
# views, the depth bias on the base paving hid parts of its pale arc.
# Partition the base and share these exact centimetre-grid cuts with both
# LODs and the small map. Leave the planting and routing masks unchanged.
door_angle=math.atan2(60.63,62.72)
def library_xy(u,v):
    c,s=math.cos(door_angle),math.sin(door_angle)
    return (-107.5+u*c+v*s,88.225+v*c-u*s)
us=[43.555*(i/32-1) for i in range(65)]
library_front=sh.set_precision(Polygon([library_xy(us[0],3.65)]+
    [library_xy(u,24.4-.00864*(u+4.2)**2) for u in us]+[library_xy(us[-1],3.65)]),.01)
assert len(library_front.exterior.coords)==68 and library_front.difference(plaza).area<.01
assert library_front.disjoint(ribbon)
garden=json.loads((ROOT/'data/qiming-garden.json').read_text())
patch=qiming_square(garden,bridgePoint,bridgeRect,forecourt,clear,ribbon,emit)
assert patch.disjoint(library_front)
remaining=sh.set_precision(forecourt.difference(library_front),.01)
emit('knowledge','plaza',remaining.difference(patch))
# Node the long straight back edge where the two plaza polygons meet.
# The very same rounded vertex must belong to all three polygons.
apron_parts=[sh.set_precision(g,.01) for g in (
    sh.set_precision(library_front,0).intersection(forecourt),
    sh.set_precision(library_front,0).difference(forecourt))]
emit('library-apron','plaza',sh.union_all(apron_parts))
assert all(g.disjoint(well) for g in (water,asphalt,path,paved,fields))
# Union the two former front plazas with the newly verified stone strip.
# Leave every unrelated plaza on its original precision grid.
squares=plaza.difference(forecourt).difference(well).difference(library_front)
# Continue the pale walk through the spaces between the ten pairs of
# planters. Its rear edge follows the park side, just past the last kerb.
row=garden['verge']
start=row['u']-row['width']/2-.8
stop=row['u']+row['width']/2+row['stepU']*(row['rows']-1)+.128
rear=row['v']+row['stepV']*(row['rows']-1)+row['length']/2+.315
park_lane=sh.set_precision(bridgeRect(start,stop,-.32,rear),.01)
assert park_lane.disjoint(unary_union([clear,asphalt,path,paved,water,forecourt]))
joined=0
pads=[sh.set_precision(office_front.difference(clear),.01)]
for g in parts(sh.set_precision(squares,.01)):
    if g.area<=.15:continue
    if g.intersects(park_lane):
        # Keep the original square order and all unrelated gridded edges.
        edge=g.union(park_lane)
        assert edge.geom_type=='Polygon' and 459<edge.area-g.area<463
        g=edge
        joined+=1
    if g.intersects(office_front):
        pads.append(g)
    elif g.covers(Point(468.89,-150.64)):
        assert swim_plaza.buffer(.03).covers(g)
        areas.append(dict(id='swim-apron',layer='plaza',plan=plan(g)))
    elif g.covers(Point(379.036,-140.149)):
        assert 3550 < g.area < 3730
        areas.append(dict(id='arena-apron',layer='plaza',plan=plan(g)))
    else:areas.append(dict(id='square',layer='plaza',plan=plan(g)))
assert sum(a['id']=='arena-apron' for a in areas)==1
assert sum(a['id']=='swim-apron' for a in areas)==1
assert len(pads)==3 and joined==1
stone_front=sh.union_all(pads).difference(stone_drive).difference(bitumen)
assert stone_front.geom_type=='Polygon' and 780<stone_front.area<921
assert stone_front.intersection(stone_drive).area<1e-6
common_edge=sh.set_precision(stone_front,0).boundary.intersection(sh.set_precision(stone_drive,0).boundary)
assert common_edge.length>44, common_edge.wkt
emit('mingyuan-apron','plaza',stone_front)
emit('grass-circle','grass',geoms['w920925179'])
from markings import strokes
from geo.east_court import paint_cut, resurface
from geo.south_gate import crossing, south_forecourt, resurface as south_stone
# The straight approach markings stop before the circular finish. Merely
# skipping the roundabout's centreline leaves the other roads' edge lines
# cutting across it. Share the grass centroid and mean radius with plazaIsland.
pole=square_lawn.centroid
radii=[math.hypot(x-pole.x,z-pole.y) for x,z in square_lawn.exterior.coords[:-1]]
circle=pole.buffer(sum(radii)/len(radii)+15.90,quad_segs=48)
striped=asphalt.difference(office_road).difference(paint_cut).difference(crossing).difference(circle)
paint=strokes(ways,striped,deck,unary_union([geoms[i] for i in ids('sport')]),shells,water,campus,tags)
from geo.banks import banks,polygon
profiles,slope_cut=banks(areas)
# The replacement mesh spans this cut from the original water line to
# the old paths. Keep the vegetation layout and the water rings intact.
original_areas,areas=areas,[]
for a in original_areas:
    if a['layer'] in ('grass','wood') and slope_cut.intersects(polygon(a)):
        emit(a['id'],a['layer'],polygon(a).difference(slope_cut))
    else:
        areas.append(a)
# Local material partitions only. Keep the original path/road masks for
# the seeded planting generator and preserve the archived centre lines.
resurface(areas,emit,clear,campus)
from geo.east_eight import paving as eight_approach
eight_approach(areas,ways,emit,campus,water,shells)
from geo.east_seven import paving as seven_walk
seven_walk(areas,plan,campus,water,shells)
from geo.east_third_walk import paving as third_walk
third_walk(areas,buildings,plan,campus,water,shells)
from geo.lab_courts import resurface as labs_resurface, qizhi_apron
labs_resurface(areas,emit,clear,campus)
south_stone(areas,emit,water,shells)
qizhi_apron(areas,emit,campus,clear)
from geo.office_court import pave as pave_office
pave_office(areas,emit,clear,campus)
from geo.decks import deck_finish
deck_finish(areas,ways,paint)
from geo.canal_garden import pave as canal_pave
canal_pave(areas,ways,emit,campus)
from geo.entrance_apron import pave as entrance_apron
entrance_apron(areas,ways,paint,emit,campus,water,shells)
south_forecourt(areas)
from geo.wing_plaza import pave as wing_pave
from geo.qiming_position import ground_plan
lecture_hall=geoms['w604436540']
wing_terrace=wing_pave(areas,emit,campus,water,shells.difference(lecture_hall).union(ground_plan(lecture_hall)))
from geo.west_return import end_paving
end_paving(buildings,areas,emit,campus,water)
from geo.west_lane import pave as pave_west_lane, lawns as west_lawns
pave_west_lane(areas,ways,paint,emit,campus,water,shells)
west_lawns(areas,emit,campus,water,buildings)
from geo.canal_mouth import pave as mouth_pave
mouth_pave(areas,emit,campus,shells)
# Keep the existing seeded forest. Revise the visible and navigable
# roadway only within the bend by the display.
planting_areas=areas[:]
from geo.canal_lane import pave as wood_lane
wood_lane(areas,ways,paint,plan)
from geo.river import river_channel
channel=river_channel(areas)
# Retain the mapped river boundary for field holes and plant exclusion.
# Use only the exposed portion for light and shore shelter on open water.
visible_water=unary_union([channel if i=='w291753949' else geoms[i] for i in water_ids]+[stream])
export=dict(buildings=buildings,areas=areas,ways=ways,paint=paint,banks=profiles)
print(len(paint),'clipped road markings,',sum(1 for a in paint if a[4]%3==2),'crossing stripes')
(OUT/'layout.json').write_text(encode(export))
print(f"{len(buildings)} building parts, {len(areas)} surfaces, {len(ways)} road paths. Plan area {shells.area:.0f} m²")

# Auxiliary base for the landscape renderer. The field has actual water holes.
# Only layout.json is needed to inspect the white model.
field=box(-3400,-3200,3400,3200).difference(water).difference(well).difference(slope_cut)
land=[plan(g) for g in parts(sh.set_precision(field,.01)) if g.area>.1]
(OUT/'earth.json').write_text(encode(land))
