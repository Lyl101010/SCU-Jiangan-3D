"""Read-only scene audit. Optional --navigation uses the actual TypeScript
collision, court and road marking code in a headless Node process.
See docs/GEOMETRY_AUDIT.md for interpretation and the date of the last run.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import shapely as sh


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'public' / 'data'


def point(g):
    return tuple(round(x, 2) for x in g.centroid.coords[0])


def read_scene():
    scene = json.loads((DATA / 'layout.json').read_bytes())
    objects = defaultdict(list)
    invalid = []
    for item in scene['buildings'] + scene['areas']:
        ring, *holes = item['plan']
        geom = sh.Polygon(ring, holes)
        if not geom.is_valid or geom.is_empty:
            invalid.append((item['id'], sh.is_valid_reason(geom)))
        objects[item.get('layer', 'building')].append((item['id'], geom))
    lines = [(w['id'], sh.LineString(w['path']), w['width']) for w in scene['ways']]
    for fid, line, width in lines:
        if not line.is_valid or not line.length or width <= 0:
            invalid.append((fid, 'invalid line or width'))
    print(f"读取 {len(scene['buildings'])} 个建筑面、{len(scene['areas'])} 个地表面、{len(lines)} 条路径、"
          f"{len(scene.get('paint', []))} 段道路标线。")
    if invalid:
        raise ValueError(f'Invalid geometry: {invalid}')
    layers = {key: sh.union_all([g for _, g in items]) for key, items in objects.items()}
    return objects, layers, lines


def geometry(objects, layers, lines):
    same_layer = {key: round(sum(g.area for _, g in items) - layers[key].area, 3)
                  for key, items in objects.items()}
    print('同层面重复面积超过 0.01 平方米的图层', {k: a for k, a in same_layer.items() if a > .01})
    water, bridge = layers['water'], layers['bridge']
    separated = [(g.distance(layers['building']), fid) for fid, g in objects['water']
                 if g.disjoint(layers['building'])]
    if separated:
        print(f"水面 {len(objects['water'])} 块，{len(separated)} 块与建筑分离，"
              f"其中最近的 {min(separated)[1]} 相距 {min(separated)[0]:.2f} 米。")
    for k in ('path', 'plaza', 'curb', 'sport'):
        overlap = layers['road'].intersection(layers[k])
        print(f"路面与 {k} 投影交叠 {overlap.area:.3f} 平方米，"
              f"内缩 1 厘米后剩余 {overlap.buffer(-.01).area:.3f} 平方米。")
    print(f"运动区与路缘铺装交叠 {layers['sport'].intersection(layers['curb']).area:.3f} 平方米。")
    wet = water.difference(bridge)
    for name in ('building', 'sport', 'road', 'path', 'plaza', 'curb'):
        g = layers[name]
        print(f"{name} 与水体交叠 {g.intersection(water).area:.3f} 平方米，"
              f"扣除桥板后 {g.intersection(wet).area:.3f} 平方米。")
    for fid, g in objects['building']:
        overlap = g.intersection(water)
        if overlap.area <= .01:
            continue
        print(f"  {fid} 与水面交叠 {overlap.area:.3f} 平方米，中心 {point(overlap)}。")
        if fid == 'w604436540':
            # The registered OSM ring follows qiming_position.quay. Its
            # third and fourth vertices are the two suspended corners.
            ring = np.asarray(g.exterior.coords[:-1])
            assert len(ring) == 9
            base = sh.Polygon(ring[[0, 1, 4, 5, 6, 7, 8]])
            assert base.is_valid and base.disjoint(water)
            print(f"  启明楼 A 座去掉悬挑角后，与水面交叠 {base.intersection(water).area:.3f} 平方米。")
    for key in ('road', 'path', 'sport', 'bridge', 'curb'):
        print(f"{key} 与建筑轮廓交叠 {layers[key].intersection(layers['building']).area:.3f} 平方米。")
    for fid, g in objects['sport']:
        road, curb = (g.intersection(layers[k]).area for k in ('road', 'curb'))
        if max(road, curb) > .01:
            print(f"  场地 {fid} 与路面交叠 {road:.2f} 平方米，与路缘交叠 {curb:.2f} 平方米。")
    for name in ('building', 'sport', '未架桥水面'):
        targets = objects[name] if name != '未架桥水面' else [('water', wet)]
        pairs = []
        for wid, line, _ in lines:
            for fid, target in targets:
                if not target.intersects(line):
                    continue
                overlap = line.intersection(target)
                if overlap.length > .05:
                    pairs.append((wid, fid, round(overlap.length, 2), point(overlap)))
        print(f"中心线进入 {name} 超过 0.05 米的记录", pairs)
    for fid, g in objects['bridge']:
        if fid == 'roaddeck':
            continue
        print(f"{fid} 桥面投影 {g.area:.2f} 平方米，水面上方 {g.intersection(water).area:.2f} 平方米，"
              f"道路上方 {g.intersection(layers['road']).area:.2f} 平方米。")
        if fid == 'e-south-bridge':
            # Local longitudinal axis and column offsets in world/terrain.ts.
            axis = np.asarray([45., 59.]) / np.hypot(45., 59.)
            origin = np.asarray([738.5, 94.5])
            spans = (sh.get_coordinates(g.intersection(layers['road'])) - origin) @ axis
            if spans.size:
                piers = [sh.Point(origin + u * axis) for u in (-17, 17)]
                distances = [round(p.distance(layers['road']), 2) for p in piers]
                print(f"  道路位于天桥纵轴 {spans.min():.2f} 至 {spans.max():.2f} 米，"
                      f"两桥墩中心距车行路面 {distances} 米。")
    locations = [point(g) for fid, g in objects['bridge']
                 if fid == 'roaddeck' and g.intersection(water).area < .01]
    print(f"普通桥板 {sum(fid == 'roaddeck' for fid, _ in objects['bridge'])} 块，未压水面的中心", locations)
    for fid, line, _ in lines:
        if fid.startswith('e-'):
            outside = line.difference(layers['campus'])
            if outside.length > .05:
                print(f"补绘路段 {fid} 越出校界 {outside.length:.2f} 米，中心 {point(outside)}。")
    trees = np.asarray(json.loads((DATA / 'canopy.json').read_bytes()))[:, :2]
    trunks = sh.points(trees)
    print(f"检查 {len(trees)} 棵树的中心。")
    for name in ('water', 'building', 'sport', 'bridge', 'road', 'path'):
        sh.prepare(layers[name])
        selected = trees[sh.contains_xy(layers[name], trees[:, 0], trees[:, 1])]
        near = trees[sh.dwithin(layers[name], trunks, .49)]
        examples = f"，前八处 {near[:8].tolist()}" if len(near) else ''
        print(f"  {name} 内部 {len(selected)} 棵，含 0.49 米碰撞范围 {len(near)} 棵{examples}")
        # The old river polygon includes rebuilt banks. Keep the water
        # diagnostic separate from Ground's dry obstacle clearance.
        if name != 'water':
            assert not len(near), (name, near[:8].tolist())


# esbuild and Node exchange this probe through stdin. No output files, WebGL
# context, screenshots or asset downloads are needed for these measurements.
PROBE = r"""
import {readFileSync} from 'node:fs'
import {MeshBasicMaterial,Vector3} from 'three'
import {Ground} from './src/navigation/ground'
import {inside,Triangles} from './src/core/geometry'
import {frame} from './src/model/api'
import {bridgeFrame,gateFrame,gatePiers} from './src/model/axial'
import {Batch} from './src/model/batch'
import {courtBarriers,courts} from './src/model/courts'
import {publicBarriers} from './src/model/landscape'
import {marketBarriers} from './src/model/market'
import {hanyaBarriers} from './src/model/hanya'
import {caseFeet} from './src/model/qimingCasePlan'
import {screens} from './src/model/qimingReturnPlan'
import {walkPosts} from './src/model/qimingWalkPlan'
import {qimingBarriers} from './src/model/qimingArcade'
import {teachingBarriers} from './src/model/wings'
import {lakeLanding} from './src/model/wingLanding'
import {serviceRun} from './src/model/wingService'
import {terrain} from './src/world/terrain'

const data=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
const model=new Ground(data,[trees])
const site=data.areas.find(a=>a.layer==='campus').plan
const gardens={legs:0,extra:0,centre:0,edges:0,blocked:0,incomplete:0,worst:0}
for(const [court,main,line] of __GARDEN_LINES__)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)
  if(d<.01)continue
  gardens.legs++
  if(!main)gardens.extra++
  const steps=Math.ceil(d/.1)
  for(const offset of main?[0]:[0,-.78,.78]){
    const [u,v]=[a,b].map(([x,z])=>[x+offset*dz/d,z-offset*dx/d])
    for(const [p,q] of [[u,v],[v,u]]){
      const end=model.move(p,q[0]-p[0],q[1]-p[1])
      const error=Math.hypot(end[0]-q[0],end[1]-q[1])
      if(error>.01)gardens.incomplete++
      gardens.worst=Math.max(error,gardens.worst)
    }
    for(let j=0;j<=steps;j++){
      gardens[offset===0?'centre':'edges']++
      if(model.at(u[0]+dx*j/steps,u[1]+dz*j/steps)===null)gardens.blocked++
    }
  }
}
const routeCheck={runs:0,points:0,rejected:0,miss:0,step:0,failures:[]}
for(const [name,offset,line] of __STREET_CHECKS__){
  for(const path of [line,[...line].reverse()]){
    routeCheck.runs++
    let previous=null
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j],dx=b[0]-a[0],dz=b[1]-a[1]
      const n=Math.ceil(Math.hypot(dx,dz)/.08)
      const end=model.move(a,dx,dz)
      const miss=Math.hypot(end[0]-b[0],end[1]-b[1])
      routeCheck.miss=Math.max(routeCheck.miss,miss)
      if(miss>.01)routeCheck.failures.push([name,offset,a,b,miss])
      for(let k=0;k<=n;k++){
        const y=model.at(a[0]+dx*k/n,a[1]+dz*k/n)
        routeCheck.points++
        if(y===null)routeCheck.rejected++
        else if(previous!==null)routeCheck.step=Math.max(routeCheck.step,Math.abs(y-previous))
        previous=y
      }
    }
  }
}
const hits=[], archivedHits=[], equipment=[], steps=[]
let samples=0
for(const w of [...data.ways,...__ARCHIVED__]){
  const original=w.id.startsWith('archive:')
  let distance=0, first, lastY=null
  const roadBelow=w.id==='w219872348'||w.id==='w539235898'
  const finish=()=>{
    if(first) (original?archivedHits:hits).push([w.id,first,distance])
    distance=0
    first=undefined
  }
  for(let j=1;j<w.path.length;j++){
    const [x,z]=w.path[j-1],dx=w.path[j][0]-x,dz=w.path[j][1]-z
    const length=Math.hypot(dx,dz),n=Math.ceil(length/.2)
    for(let k=0;k<n;k++){
      const p=[x+k/n*dx,z+k/n*dz]
      if(!inside(p,site)){finish();lastY=null;continue}
      if(!original)samples++
      const y=model.at(...p,roadBelow?0:undefined)
      if(y===null){
        distance+=length/n
        if(!first)first=p
      }else finish()
      if(!original&&lastY!==null&&y!==null&&Math.abs(y-lastY)>.35)steps.push([w.id,p,y-lastY])
      lastY=y
    }
  }
  finish()
}
const blocked=(basis,start,end,offset,across=false)=>{
  let count=0
  for(let i=0;i<=Math.round((end-start)*10);i++){
    const u=start+.1*i
    const point=across?basis.q(offset,u):basis.q(u,offset)
    if(model.at(...point)===null)count++
  }
  return count
}
const bridge=[-8.5,8.5].map(v=>blocked(bridgeFrame,-379,0,v))
const links=[-376,-288.35,-201.9,-148.65,-118.45,-78.05,-39.2]
const cross=links.map(u=>blocked(bridgeFrame,-8.5,8.5,u,true))
const ramp=frame([738.5,94.5],Math.atan2(-59,45))
const south=blocked(ramp,-37,37,0)
// Both levels share the same x,z coordinates. A ground-level traveller on
// Chuanda Road should pass underneath. Ascending a ramp should stay above.
const piers=[-17,17].map(u=>model.at(...ramp.q(u,0),0)===null)
const levels=[model.at(...ramp.q(0,0),0), model.at(...ramp.q(0,0))]
const residual=(from,to)=>{
  const [x,z]=model.move(from,to[0]-from[0],to[1]-from[1],0)
  return Math.hypot(x-to[0],z-to[1])
}
const deckWalk=[-1,1].map(s=>residual(ramp.q(s*38,0),ramp.q(-s*38,0)))
const roadWalk=[-5,5].flatMap(u=>[-1,1].map(s=>residual(ramp.q(u,s*8),ramp.q(u,-s*8))))
const southGate=frame([37.42,458.06],Math.atan(.25))
// Stop just inside the campus edge at the south gate.
const southPass=[-12.75,-9.02,9.02,12.75].map(u=>blocked(southGate,-6,-.5,u,true))
const eastPass=[-6.94,0,6.94].map(u=>blocked(gateFrame,-6,6,u,true))
const wingB=data.buildings.find(b=>b.id==='w604436543').plan[0]
const extra={qiming:qimingBarriers(data.buildings.find(b=>b.kind==='qiming')),east:gatePiers,public:publicBarriers(data),market:marketBarriers(data.buildings),art:hanyaBarriers(),teaching:[...caseFeet.map(p=>p.plan),...screens.map(p=>p.plan),...walkPosts.map(p=>p.plan),...teachingBarriers(data.buildings),serviceRun(wingB).plan,...lakeLanding(wingB).guards.map(g=>g.shape)]}
// Turn before the bench at bridge station (22.1,-6.63). Check the
// shoulders and the full displacement both ways on each leg.
const headBypass=[-8.5,8.5].flatMap(v=>[-.8,0,.8].map(offset=>{
  const pts=[[-2,v],[16,v],[20,-3.4],[35,-3.4]].map(([u,w])=>bridgeFrame.q(u,w+offset))
  let closed=0,miss=0
  for(let j=1;j<pts.length;j++){
    const a=pts[j-1],b=pts[j],dx=b[0]-a[0],dz=b[1]-a[1]
    miss=Math.max(miss,residual(a,b),residual(b,a))
    const n=Math.ceil(Math.hypot(dx,dz)/.10)
    for(let k=0;k<=n;k++)
      if(model.at(a[0]+k/n*dx,a[1]+k/n*dz)===null)closed++
  }
  return {closed,miss}
}))
for(const a of data.areas.filter(a=>a.layer==='sport')){
  const one={...data,areas:[a]}, mats=[]
  // Collect flat court paint and pads only. Other primitives are modelled
  // independently by the ground-level barrier function.
  const proxy=new Proxy({quad(...args){
    const vertices=args.slice(0,4)
    if(vertices.every(p=>p[1]===vertices[0][1])&&vertices[0][1]<.18)
      mats.push(vertices.map(([x,y,z])=>[x,z]))
  }},{get:(obj,k)=>obj[k]||(()=>undefined)})
  courts(proxy,one)
  equipment.push([a.id,courtBarriers(one),mats])
}
// This isolated process needs no DOM or WebGL. Skip canvas-based lettering.
Batch.prototype.sign=()=>{}
const material=new MeshBasicMaterial()
const island={value:new Vector3()}
const node=terrain(data,[],{floor:()=>material,use:()=>material,island}).land.getObjectByName('路面标识')
const markings=[]
if(node){
  const geom=node.geometry, pos=geom.getAttribute('position'), ix=geom.getIndex()
  for(let i=0;i<(ix?ix.count:pos.count);i+=3){
    const triangle=[]
    for(let j=i;j<i+3;j++){
      const k=ix?ix.getX(j):j
      triangle.push([pos.getX(k),pos.getZ(k)])
    }
    markings.push(triangle)
  }
}
const earth=JSON.parse(readFileSync('public/data/earth.json','utf8'))
const plans=[...data.areas,...data.buildings].map(a=>a.plan).concat(earth)
const surfaces=plans.map(plan=>{
  const g=new Triangles()
  g.face(plan,.079,0xffffff)
  const buffer=g.bake()
  const v=buffer.getAttribute('position')
  const points=Array.from({length:v.count},(_,i)=>[v.getX(i),v.getZ(i)])
  return [points,Array.from(buffer.index.array)]
})
process.stdout.write(JSON.stringify({island:island.value.toArray(),surfaces,gardens,routeCheck,hits,archivedHits,samples,steps,bridge,cross,south,headBypass,southPass,eastPass,equipment,markings,extra,piers,levels,deckWalk,roadWalk}))
"""


def street_checks():
    """Compare source conflicts with current, independently walkable sections."""
    from additions import base
    from streets import MARKET, SOUTH_GATE, GROVE_LINKS, LOW_LINKS
    archived = [dict(id='archive:'+key, path=np.round(sh.get_coordinates(base[key]), 2).tolist())
                for key in (MARKET, SOUTH_GATE, 'w484339152')]
    walk = []
    for way in json.loads((DATA / 'layout.json').read_bytes())['ways']:
        key, w = way['id'], way['width']
        if key.startswith(MARKET):
            walk.append((key, sh.LineString(way['path']), min(1.2, w*.5-.34)))
        elif key.startswith(SOUTH_GATE+'-pass'):
            # The 0.315 m body radius plus 0.32 m offset tests 1 cm
            # beyond the nominal edge on both sides of each reader lane.
            assert w == 1.25, key
            walk.append((key, sh.LineString(way['path']), .32))
    assert len(walk) == 9
    # Test the existing northern and southern detours. These are sample
    # walks through the simulation, never exported as extra roads.
    west = [(-771.18,379.72),(-798.67,337.59),(-803.98,327.11),(-806.82,315.70),
            (-841.73,341.07),(-857.98,351.01),(-881.65,358.06),(-862.92,425.26),
            (-857.97,445.78),(-856.16,451.90),(-852.93,462.77),(-847.05,461.11),
            (-760.85,436.72),(-739.53,423.75)]
    youth = [(-739.53,423.75),(-642.11,357.44),(-619.24,349.69),(-615,358),(-610,362),
             (-609,367),(-612.98,371.39),(-615.52,378.83),(-615.26,384.27),
             (-612.3,396.58),(-696,427.76),(-713.07,454.94)]
    walk.extend([('via-west', sh.LineString(west), 1.2), ('via-youth', sh.LineString(youth), .91)])
    for n, points in enumerate((*GROVE_LINKS, *LOW_LINKS.values())):
        # Leave the last 1.2 m in front of each doorway as stopping distance.
        start = sh.LineString(points).interpolate(1.2)
        walk.append((f'grove-{n}', sh.LineString([start.coords[0], *points[1:]]), .7))
    probes = []
    for name, line, shift in walk:
        for offset in (-shift, 0, shift):
            sample = line.offset_curve(offset, join_style='mitre') if offset else line
            assert sample.geom_type == 'LineString'
            probes.append([name, offset, list(sample.coords)])
    return archived, probes


def surface_check(surfaces):
    """Use the exact Float32 buffer positions, including all interior rings."""
    data = json.loads((DATA / 'layout.json').read_bytes())
    plans = [(a['id'], a['plan']) for a in data['areas'] + data['buildings']]
    plans.extend(('earth', plan) for plan in json.loads((DATA / 'earth.json').read_bytes()))
    assert len(plans) == len(surfaces)
    worst = np.zeros(3)
    count = 0
    for (name, plan), (positions, indices) in zip(plans, surfaces, strict=True):
        rings = [np.array(r, dtype=np.float32).astype(float) for r in plan]
        target = sh.Polygon(rings[0], rings[1:])
        assert target.is_valid and np.array_equal(np.concatenate(rings), positions), name
        vertices = np.asarray(positions)[np.array(indices).reshape(-1, 3)]
        triangles = sh.polygons(vertices)
        areas = sh.area(triangles)
        cover = sh.union_all(triangles[areas > 1e-11])
        errors = np.array([cover.difference(target).area, target.difference(cover).area,
                           max(0., areas.sum() - cover.area)])
        assert max(errors) < .001, (name, errors)
        worst = np.maximum(worst, errors)
        count += len(triangles)
    print(f"实际浮点地面网格 {len(plans)} 面、{count} 个三角形，单面最大越界、漏面、"
          f"重复面积分别为 {worst[0]:.7f}、{worst[1]:.7f}、{worst[2]:.7f} 平方米。")


def navigation(objects, layers):
    command = [ROOT / 'node_modules' / '.bin' / 'esbuild', '--bundle', '--loader=ts',
               '--platform=node', '--format=esm', '--log-level=error']
    if not command[0].is_file():
        raise SystemExit('The optional --navigation check uses the npm ci dependencies.')
    sys.path.insert(0, str(ROOT / 'scripts'))
    from west_gardens import garden_lines
    archived, checks = street_checks()
    code = PROBE.replace('__GARDEN_LINES__', json.dumps(list(garden_lines())))
    code = code.replace('__ARCHIVED__', json.dumps(archived)).replace('__STREET_CHECKS__', json.dumps(checks))
    bundle = subprocess.run(command, input=code, cwd=ROOT, text=True,
                            stdout=subprocess.PIPE, check=True)
    process = subprocess.run(['node', '--input-type=module'], input=bundle.stdout,
                             cwd=ROOT, text=True, stdout=subprocess.PIPE, check=True)
    result = json.loads(process.stdout)
    # Ground grading and the visible ring share one island uniform.
    # Recover the centre and mean radius independently from the mapped turf.
    circle = next(g for items in objects.values() for fid, g in items if fid == 'grass-circle')
    centre = np.array(circle.centroid.coords[0])
    rim = np.asarray(circle.exterior.coords)[:-1]
    radius = np.linalg.norm(rim-centre, axis=1).mean()
    expected = np.r_[centre, radius]
    np.testing.assert_allclose(result['island'], expected, atol=1e-5, rtol=0)
    print('环岛草坪中心及平均半径（米）', np.round(expected, 3))
    surface_check(result['surfaces'])
    g = result['gardens']
    print(f"西园院门与院内 {g['legs']} 段，含新增 {g['extra']} 段。中心 {g['centre']} 点，"
          f"两侧 {g['edges']} 点，拦截 {g['blocked']} 点。往返终点偏差最大 {g['worst']:.5f} 米。")
    assert g['legs'] == 182 and g['extra'] == 125 and not g['blocked'] and not g['incomplete']
    rc = result['routeCheck']
    print(f"西园、南门和启智路 {rc['runs']} 次试走，含双向和两侧，共 {rc['points']} 点，"
          f"受阻 {rc['rejected']} 点，最大终点偏差 {rc['miss']:.5f} 米，最大相邻高差 {rc['step']:.3f} 米。")
    assert rc['runs'] == 114 and not rc['rejected'] and rc['miss'] < .01 and rc['step'] < .35, rc['failures'][:3]
    for fid, p, distance in result['archivedHits']:
        print(f"原始图线 {fid[8:]} 从 ({p[0]:.2f}, {p[1]:.2f}) 起受阻约 {distance:.2f} 米。")
    assert len(result['archivedHits']) == 4
    assert any(fid == 'archive:w484339152' and 8 < d < 8.4 for fid, _, d in result['archivedHits'])
    qiming = sh.union_all([sh.Polygon(p[0], p[1:]) for p in result['extra']['qiming']])
    print(f"启明楼 A 座实际地面碰撞体距水面 {qiming.distance(layers['water']):.3f} 米。")
    assert qiming.is_valid and qiming.disjoint(layers['water'])
    print(f"实际 Ground 校内中心线采样 {result['samples']} 次，连续拦截区间 {len(result['hits'])} 段。")
    for fid, p, distance in sorted(result['hits'], key=lambda h: -h[2]):
        print(f"  {fid} 从 ({p[0]:.2f}, {p[1]:.2f}) 起连续拦截约 {distance:.2f} 米。")
    print(f"同一中心线相邻通行采样点高差超过 0.35 米的次数 {len(result['steps'])}。")
    for fid, p, delta in result['steps'][:8]:
        print(f"  {fid} 在 ({p[0]:.2f}, {p[1]:.2f}) 附近高度变化 {delta:.2f} 米。")
    assert not result['hits'] and not result['steps']
    print('长桥双幅、横接段、南区天桥的拦截点数', result['bridge'], result['cross'], result['south'])
    print('天桥中心下层、上层地面高度', result['levels'], '两处桥墩是否阻挡下层穿行', result['piers'])
    for key, label in (('deckWalk', '天桥上下坡'), ('roadWalk', '桥下两车道')):
        print(f"  Ground.move {label}往返终点偏差（米）", [round(d, 4) for d in result[key]])
        assert max(result[key]) < .01
    assert all(result['piers']) and result['levels'] == [.05, 5.96]
    assert not any(result['bridge'] + result['cross'] + [result['south']])
    bypass = result['headBypass']
    print('长桥东头两侧绕花池，中线与边线拦截点数', [r['closed'] for r in bypass])
    assert len(bypass) == 6 and all(r['closed'] == 0 and r['miss'] < .01 for r in bypass)
    assert not any(result['southPass'] + result['eastPass'])
    print('南门校内四条通道、东门三条通道的拦截点数', result['southPass'], result['eastPass'])
    sports = dict(objects['sport'])
    count, nearest, offsite = 0, float('inf'), 0.0
    for fid, barriers, mats in result['equipment']:
        count += len(barriers)
        obstacles = [sh.Polygon(p[0], p[1:]) for p in barriers]
        paint = [sh.Polygon(r) for r in mats]
        geom = sh.union_all([sh.make_valid(p) for p in obstacles + paint if p.area > 1e-6])
        distance = geom.distance(layers['road'])
        nearest = min(distance, nearest)
        outside = geom.difference(sports[fid]).area
        offsite += outside
        if outside > .01 or distance < 3:
            print(f"  {fid} 器材与场线越界 {outside:.2f} 平方米，距路面 {distance:.2f} 米。")
    print(f"场地障碍 {count} 个，连同平面标线越界 {offsite:.3f} 平方米，距路面最小 {nearest:.2f} 米。")
    assert result['markings'], '未找到路面标识几何，请检查地面模型。'
    triangles = sh.polygons(np.asarray(result['markings']))
    paved = layers['road'].union(layers['bridge'])
    sh.prepare(paved)
    exterior = sh.union_all(triangles[~sh.covers(paved, triangles)]).difference(paved)
    print(f"标线 {len(triangles)} 个三角面，超出车行路面与桥板 {exterior.area:.3f} 平方米。")
    # Some mapped drives are paved in stone. Check the meshes against
    # that finish too, even when the underlying layer is still "road".
    court = sh.union_all([g for items in objects.values() for key,g in items
                          if key in ('east-setts','east-lane','east-band','east-border','east-rim')])
    assert not court.is_empty
    masks = {'东园院口石面': court, '未架桥水面': layers['water'].difference(layers['bridge']),
             '楼体': layers['building'], '运动场': layers['sport']}
    for kind, plans in result['extra'].items():
        obstacles = sh.union_all([sh.make_valid(sh.Polygon(p[0], p[1:])) for p in plans])
        masks[f'附属构件({kind})'] = obstacles
        for key in ('road', 'path'):
            footprint = obstacles.intersection(layers[key])
            if footprint.area > .01:
                largest = max(sh.get_parts(footprint), key=lambda part: part.area)
                print(f"  {kind} 构件与 {key} 交叠 {footprint.area:.2f} 平方米，"
                      f"最大交叠块中心 {point(largest)}。")
    for name, mask in masks.items():
        sh.prepare(mask)
        selected = triangles[sh.intersects(mask, triangles)]
        g = sh.union_all(selected).intersection(mask)
        location = f"中心 {point(g)}" if g.area >= .001 else ''
        print(f"实际标线与{name}投影交叠 {g.area:.3f} 平方米。{location}")
        assert g.area < .001, name


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--navigation', action='store_true',
                        help='Also evaluate current Ground, court and road marking code')
    args = parser.parse_args()
    files = [DATA / 'layout.json', DATA / 'canopy.json']
    if args.navigation:
        files += [ROOT / 'src' / f'{k}.ts' for k in (
            'navigation/ground', 'core/geometry', 'world/terrain', 'world/planting',
            'model/plazaIsland', 'model/streetFurniture', 'model/axial', 'model/courts', 'model/landscape', 'model/hanya',
            'model/qimingArcade', 'model/auditoriumPlan', 'model/eastEntry', 'model/market', 'model/marketStudio', 'model/youthPlan', 'model/api', 'model/library', 'model/wings', 'model/wingFrame', 'model/wingService', 'model/wingLanding',
            'model/westLamps', 'model/westTurf', 'model/westLanePlan', 'model/westDrainage', 'model/westMargins',
            'model/shuimingPlan', 'model/qizhiPlan', 'model/hydraulics', 'model/westHalls', 'model/westCourts')]
        files += [DATA / 'earth.json', ROOT / 'data' / 'street-furniture.json',
                  ROOT / 'data' / 'west-lane.json', ROOT / 'data' / 'shuiming-garden.json', ROOT / 'data' / 'qizhi-garden.json',
                  ROOT / 'scripts' / 'west_gardens.py', ROOT / 'scripts' / 'geo' / 'streets.py',
                  ROOT / 'data' / 'east-entrance.json', ROOT / 'data' / 'geo' / 'campus.geojson']
    digests = [hashlib.sha256(f.read_bytes()).hexdigest() for f in files]
    print('检查版本', ' '.join(f'{f.name} {h[:12]}' for f, h in zip(files[:2], digests)))
    if args.navigation:
        print('导航及地面代码指纹', hashlib.sha256(''.join(digests[2:]).encode()).hexdigest()[:12])
    objects, layers, lines = read_scene()
    geometry(objects, layers, lines)
    if args.navigation:
        navigation(objects, layers)
    changed = [f.name for f, h in zip(files, digests) if hashlib.sha256(f.read_bytes()).hexdigest() != h]
    if changed:
        raise SystemExit(f'Scene changed during audit ({changed}). Run again after data generation.')
