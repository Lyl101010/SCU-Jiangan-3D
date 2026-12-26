import {strict as assert} from 'node:assert'
import {DoubleSide,MeshBasicMaterial,Raycaster,Texture,Vector2,Vector3} from 'three'
import {inside} from '../src/core/polygon'
import type {Campus,Point} from '../src/core/types'
import {laneBeds,laneLocal,lanePoint,laneTree,laneTrees,westLane} from '../src/model/westLanePlan'
import {Batch,release} from '../src/model/batch'
import {westGarden} from '../src/model/westGarden'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {canopyProfile,crownScale,plantRoots} from '../src/world/planting'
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
  const base=plantRoots(data)
  for(const row of selected){
    const [x,z]=row,t=laneTree(x,z)!
    assert.deepEqual(row,[...t.root,t.h,t.kind])
    assert.equal(base(x,z),t.raised?westLane.soil:0)
    assert.equal(canopyProfile(x,z),t.sheet)
    assert.equal(crownScale(x,z),t.width)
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
  for(const s of [8.88,14.36]){
    walk([.5,s],[18.69,s])
    walk([18.69,s],[.5,s])
  }
  walk([11.19,5.85],[11.19,18.15])
  walk([11.19,18.15],[11.19,5.85])
  checkBeds(data,ground)
  console.log('West 6–7, paving samples',surfaces,'two-way runs',walks)
}

function checkBeds(data:Campus,ground:Ground){
  const walls=new OrbitWalls(data)
  let rays=0,stops=0
  const material=new MeshBasicMaterial({side:DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    westGarden(batch,detail)
    const root=batch.build('homes-west')
    root.updateMatrixWorld(true)
    const ray=new Raycaster()
    const height=([x,z]:Point)=>{
      ray.set(new Vector3(x,1.2,z),new Vector3(0,-1,0))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit,'missing seat or soil '+[x,z])
      rays++
      return hit.point.y
    }
    for(const {a,b,p,q,top,root:stem} of laneBeds){
      assert.ok(!walls.clear(p(0,top+.27,0)))
      assert.ok(walls.clear(p(0,top+.58,0)))
      assert.ok(Math.abs(height(stem)-westLane.soil)<.01)
      for(const sign of [1,-1]){
        for(const side of [true,false]){
          const reach=side?a:b
          const at=(t:number,d:number)=>side?q(sign*(a-d),t):q(t,sign*(b-d))
          for(const t of [-.73,-.29,.09,.61,.85]){
            if(detail){
              const start=at(t,-.89),end=at(t,.14)
              assert.notEqual(ground.at(...start),null)
              const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
              const [u,v]=laneLocal(stop),[i,j]=laneLocal(at(t,reach))
              assert.ok(Math.abs(sign*(side?u-i:j-v)-reach-.315)<.008)
              stops++
            }
            for(const d of [.035,.148,.214,.366,.406]){
              assert.ok(Math.abs(height(at(t,d))-top)<.001,'stone cap at '+[t,d])
            }
            assert.ok(height(at(t,.49))>=westLane.soil-.001)
          }
        }
      }
    }
    release(root)
  }
  material.dispose()
  console.log('West seats, near/far vertical rays',rays,'walking stops',stops)
}
