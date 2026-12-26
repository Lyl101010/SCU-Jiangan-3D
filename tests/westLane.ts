import {strict as assert} from 'node:assert'
import {Texture,Vector2} from 'three'
import {inside} from '../src/core/polygon'
import type {Campus,Point} from '../src/core/types'
import {laneLocal,lanePoint,laneTree,laneTrees,westLane} from '../src/model/westLanePlan'
import {seats} from '../src/model/streetFurniture'
import type {Ground} from '../src/navigation/ground'
import {alignWest} from '../src/world/westPaving'

export function checkWestLane(data:Campus,ground:Ground,trees:number[][]){
  const way=data.ways.find(w=>w.id==='w484351210')!
  assert.deepEqual(way.path.slice(0,2),[westLane.origin,westLane.end])
  assert.equal(way.width,8.8)
  const forecourt=data.areas.find(a=>a.id==='west-yard')!
  const lane=data.areas.find(a=>a.id==='west-lane')!
  const paved=data.areas.filter(a=>['path','plaza','curb','road','sport'].includes(a.layer))
  assert.ok(forecourt.layer==='path'&&lane.layer==='path')
  for(const front of [true,false]){
    const tex=alignWest(new Texture(),front)
    const [w,h]=front?westLane.tiles:westLane.pavers
    const uv=(u:number,s:number)=>new Vector2(...lanePoint(u,s)).applyMatrix3(tex.matrix)
    const delta=uv(w,h).sub(uv(0,0))
    const expected=front?new Vector2(1/24,-1/24):new Vector2(1/20,-1/10)
    assert.ok(delta.distanceTo(expected)<1e-10)
    tex.dispose()
  }
  for(const [x,z,u,v] of data.paint){
    const [r,s]=laneLocal([(x+u)/2,(z+v)/2])
    assert.ok(Math.abs(r)>4.59||s<4.66||s>82.12,'paint crossing West 6–7')
  }
  assert.equal(forecourt.plan.length,3)
  const selected=trees.filter(([x,z])=>laneTree(x,z))
  assert.equal(selected.length,laneTrees.length)
  for(const row of selected){
    const [x,z]=row,t=laneTree(x,z)!
    assert.deepEqual(row,[...t.root,t.h,t.kind])
    assert.ok(paved.every(a=>!inside([x,z],a.plan)),'trees in paving '+[x,z])
    assert.equal(ground.at(x,z),null)
  }
  const [u,s]=westLane.bench,[a,b]=lanePoint(u,s)
  assert.ok(seats.some(([x,z])=>Math.hypot(x-a,z-b)<.01))
  assert.equal(ground.at(a,b),null)
  let surfaces=0,walks=0
  for(const s of [4.5,4.82,13,18.02,18.8,22,38,42,77,81,82.02,82.23]){
    for(const u of [-3.08,-2.2,-.13,.5,2.68,3.08]){
      const q=lanePoint(u,s)
      const covering=paved.filter(item=>inside(q,item.plan))
      assert.equal(covering.length,1,'double or missing paving at '+[u,s])
      const [area]=covering
      if(s<4.66||s>82.12)assert.equal(area.layer,'road')
      else assert.equal(area,s<18.22?forecourt:lane)
      surfaces++
    }
  }
  function walk(a:Point,b:Point){
    const start=lanePoint(...a),end=lanePoint(...b)
    const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
    assert.ok(Math.hypot(stop[0]-end[0],stop[1]-end[1])<.001,
      'West walk '+a+' to '+b+' stopped at '+laneLocal(stop))
    walks++
  }
  for(const u of [-2.74,-1.34,0,1.34,2.74]){
    walk([u,1.38],[u,85.88])
    walk([u,85.88],[u,1.38])
  }
  for(const [x,s] of [[-12,37.8],[12,42.28]]){
    for(const d of [-1.52,0,1.52]){
      walk([0,s+d],[x,s+d])
      walk([x,s+d],[0,s+d])
    }
  }
  for(const s of [20.3,20.76,21.22]){
    walk([0,s],[-6.35,s])
    walk([-6.35,s],[0,s])
    for(let i=1;i<=65;i++){
      const p=lanePoint(-i/10,s)
      assert.ok((ground.at(...p)??0)>.07)
    }
  }
  console.log('West 6–7, paving samples',surfaces,'two-way runs',walks)
}
