import assert from 'node:assert/strict'
import type {Campus,Point} from '../src/core/types'
import {views} from '../src/core/views'
import {inside} from '../src/core/polygon'
import {frame,type Model} from '../src/model/api'
import {hillGarden,hillBulb} from '../src/model/hillGarden'
import {hillFrame,hillGround,hillYaw,hillSlope,hillSpec as spec,hillWalk,startU,endU} from '../src/model/hillPlan'
import {hillLawn,hillPavers} from '../src/model/hillSurface'
import {whiteWalks,whiteFrame} from '../src/model/whitePlan'
import {lamps} from '../src/model/streetFurniture'
import {plantRoots,type Plant} from '../src/world/planting'
import type {Ground} from '../src/navigation/ground'

const {q,local}=hillFrame
const dist=([x,z]:number[],[u,v]:number[])=>Math.hypot(x-u,z-v)

export function checkHill(data:Campus,ground:Ground,trees:Plant[]){
  const road=data.ways.find(w=>w.id===spec.road)!
  const [north,end]=road.path.slice(-2)
  assert.deepEqual(end,spec.origin)
  assert.ok(dist(north,q(Math.hypot(...spec.edge),0))<.001)
  const lawn=hillLawn()
  const {floor,beds}=hillPavers()
  const routes=data.areas.filter(a=>a.layer==='path'||a.layer==='road').filter(a=>
    a.plan[0].some(([x,z])=>x< -580&&x> -656&&z< -58&&z> -140))
  const verdure=plantRoots(data)
  let delta=0,samples=0,walkable=0
  // Test every grass triangle. Points under the surrounding ground are
  // expected at the rim. Palms and stones will obstruct some walking rays.
  for(let i=0;i<lawn.indices.length;i+=3){
    const [a,b,c]=lawn.indices.slice(i,i+3).map(j=>3*j)
    const mean=(j:number)=>(lawn.positions[a+j]+lawn.positions[b+j]+lawn.positions[c+j])/3
    const x=mean(0),y=mean(1),z=mean(2)
    const h=hillGround(x,z)
    delta=Math.max(delta,Math.abs(Math.max(0,y)-h))
    assert.ok(!routes.some(area=>inside([x,z],area.plan)))
    assert.ok(Math.abs(h-verdure(x,z))<.001)
    const rise=ground.at(x,z)
    if(rise!==null){
      assert.ok(Math.abs(rise-h)<.002)
      walkable++
    }
    samples++
  }
  assert.ok(delta<.012&&samples>5000&&walkable>samples*.76)
  for(const [set,count] of [[floor,160],[beds,4]] as const){
    assert.ok(set.indices.length>=count*3)
    assert.ok(set.positions.every(Number.isFinite))
    for(let i=0;i<set.positions.length;i+=3){
      const [x,y,z]=set.positions.slice(i,i+3)
      if(y>=hillWalk-.005)assert.ok(Math.abs(hillGround(x,z)-hillWalk)<.003)
    }
  }
  for(const [u,v] of spec.wells){
    const root=q(u,v)
    const match=trees.filter(t=>dist(t,root)<.01)
    assert.equal(match.length,1)
    assert.equal(ground.at(...root),null)
    assert.ok(Math.abs(verdure(...root)-hillWalk)<.003)
  }
  for(const [u,v] of spec.lamps){
    const root=q(u,v)
    assert.equal(lamps.filter(t=>dist(t,root)<.01).length,1)
    assert.equal(ground.at(...root),null)
  }
  for(const v of [-7.88,-8.09,-8.515,-8.79]){
    const a=q(5,v),b=q(30,v)
    for(const [start,end] of [[a,b],[b,a]]){
      const p=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(dist(p,end)<.001,'Hill entrance blocked at '+local(p))
    }
  }
  const last=whiteWalks[0].at(-1)!
  for(const ratio of [.42,.5,.58,.64]){
    const bridge=whiteFrame.q(last[0],last[1]+ratio*(last[2]-last[1]))
    assert.ok(Math.abs(local(bridge)[0]-startU)<.1)
    const middle=q(endU-.4,-7.94)
    for(const [from,to] of [[bridge,middle],[middle,bridge]]){
      const through=ground.move(from,to[0]-from[0],to[1]-from[1])
      assert.ok(dist(through,to)<.001,'Bridge exit blocked at '+local(through))
    }
  }
  checkStone(ground)
  for(const name of ['hillWalk','hillCarving','hillPhoto','hillStone','hillNorth','hillSouth','hillEast']){
    const [x,y,z]=views[name].eye
    assert.ok(Math.abs(y-ground.at(x,z)!-1.64)<.001)
  }
  console.log('Bugaoshan slope',samples,'triangles, walkable',walkable,'max height error',delta.toFixed(4))
}

function checkStone(ground:Ground){
  const [u,v,r,expectedHeight]=spec.stem
  const f=frame(q(u,v),hillYaw+r)
  const [x,,z]=views.hillWalk.eye
  const a:Point=[x,z],b=f.q(0,0)
  const forward=ground.move(a,(b[0]-x)*1.26,(b[1]-z)*1.26)
  const [offset,front]=f.local(forward)
  assert.ok(Math.abs(offset)<.092&&front>.315&&front<.45)
  assert.ok(ground.at(...forward)!>.59)
  const back=ground.move(forward,x-forward[0],z-forward[1])
  assert.ok(dist(back,a)<.001)
  for(const [s,t] of [spec.stem,spec.slab,spec.pole,spec.low])assert.equal(ground.at(...q(s,t)),null)
  for(const detail of [false,true]){
    const letters=new Set<number>()
    let peak=0,stone=0,lights=0
    const cutoff=hillSlope(u,v)
    const m:Pick<Model,'box'|'beam'|'cylinder'|'quad'>={
      box(){},beam(){},
      cylinder(p,_r,_d,_c,k){
        if(k==='lit'){assert.deepEqual(p,hillBulb);lights++}
      },
      quad(a,b,c,d,t,k){
        if(k!=='plaster')return
        for(const [x,h,z] of [a,b,c,d]){
          const [i,j]=f.local([x,z])
          if(i< -1.5){stone=Math.max(stone,h);continue}
          peak=Math.max(peak,h)
          if(t!==0xd51e19)continue
          assert(Math.abs(i)<.354&&j>.007&&j<.028)
          const y=h-cutoff
          const index=[[.74,1.29],[1.49,2.51],[2.77,3.45]].findIndex(([lo,hi])=>y>lo&&y<hi)
          assert(index>=0)
          letters.add(index)
        }
      }
    }
    hillGarden(m as Model,detail)
    assert.equal(lights,1)
    assert.equal(letters.size,3)
    assert(Math.abs(peak-cutoff-expectedHeight)<.02)
    assert(stone>1.49&&stone<1.68)
  }
}
