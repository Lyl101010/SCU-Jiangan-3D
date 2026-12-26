import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Point,Vec} from '../src/core/types'
import {inside} from '../src/core/polygon'
import {footprint,shortEnd} from '../src/core/buildingPlan'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import study from '../data/west-lane-study.json'

export function checkWestLow(data:Campus,ground:Ground){
  const walls=new OrbitWalls(data)
  const ray=new T.Raycaster(),mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const idx of [0,3]){
    const b=data.buildings.find(b=>b.id===study.buildings[idx])!
    const i=idx===0?5:7,r=b.plan[0],a=r[i],c=r[(i+1)%r.length]
    const {p}=frame(a,Math.atan2(a[1]-c[1],c[0]-a[0]))
    assert.ok(!walls.clear(p(4,8,.76))&&walls.clear(p(4,8,1.09)))
    assert.ok(!walls.clear(p(5.8,21.52,-5.2))&&walls.clear(p(5.8,22.6,-5.2)))
    if(idx===3){
      assert.ok(!walls.clear(p(-1.21,11,-5.43)))
      assert.ok(walls.clear(p(-1.21,2,-5.43)))
    }
  }
  let hits=0,stops=0
  for(const idx of [1,2]){
    const b=data.buildings.find(b=>b.id===study.buildings[idx])!
    const {a,six,H}=shortEnd(b)!
    assert.equal(a.length,six?7:4)
    const edge=(j:number)=>{
      const p=a[j],q=a[j+1]
      return frame(p,Math.atan2(p[1]-q[1],q[0]-p[0]))
    }
    const south=edge(six?1:2),front=edge(six?4:2)
    const at:Point=six?[6.62,1.41]:[2.94,1.57]
    const click=south.q(at[0],-at[1])
    assert.ok(inside(click,footprint(b)))
    assert.equal(inside(click,b.plan),!six)
    assert.equal(ground.at(...click),null)
    assert.ok(!walls.clear([click[0],H-.1,click[1]]))
    assert.ok(walls.clear([click[0],H+.66,click[1]]))
    for(const [f,cols] of [[south,six?[1.26,2.74,5.01,6.62]:[2.94,4.94,6.95,8.96]],
        [front,six?[1.25,3.88,6.59,7.66]:[1.35,3.92,5.86]]] as const){
      for(const x of cols){
        const start=f.q(x,1.27),target=f.q(x,-.31)
        assert.ok(ground.at(...start)!==null)
        const stop=ground.move(start,target[0]-start[0],target[1]-start[1])
        const [u,z]=f.local(stop)
        assert.ok(Math.abs(u-x)<.04&&z>=.314&&z<.414,b.id+' stop '+x+' '+[u,z])
        assert.ok(walls.clear(f.p(x,1.69,.8)))
        assert.ok(!walls.clear(f.p(x,1.69,.22)))
        stops++
      }
    }
    for(const detail of [true,false]){
      const batch=new Batch({use:()=>mat} as unknown as Materials)
      batch.sign=()=>{}
      residence(batch,b,detail)
      const root=batch.build('homes-west')
      root.updateMatrixWorld(true)
      function visible(start:Vec,end:Vec,material:RegExp){
        const p=new T.Vector3(...start),q=new T.Vector3(...end)
        ray.set(p,q.clone().sub(p).normalize())
        ray.far=p.distanceTo(q)+.015
        const first=ray.intersectObject(root,true)[0],where=b.id+' '+end
        assert.match(first?.object.name??'',material,where)
        assert.ok(first.point.distanceTo(q)<.002,where+' '+first.point.toArray())
        hits++
      }
      const pane=detail?/^westGlass$/:/^darkGlass$/
      for(const x of six?[2.74,6.62]:[2.94,4.94,6.95,8.96]){
        const y=six?2.01:5.53
        for(const dx of [-.21,.19]){
          visible(south.p(x+dx,y,1),south.p(x+dx,y,.074),pane)
          if(!six)visible(south.p(x+dx,2.78,1),south.p(x+dx,2.78,.074),pane)
        }
        if(!six&&detail)visible(south.p(x,y,1),south.p(x,y,.122),/^metal/)
      }
      if(six){
        const step=edge(3)
        visible(step.p(.75,2.84,1),step.p(.75,2.84,.074),pane)
        visible(front.p(1.25,1.61,1),front.p(1.25,1.61,.069),/^metal/)
        for(const x of [3.88,6.59,7.66])visible(front.p(x,2.41,1),front.p(x,2.41,.074),pane)
      }
      visible(south.p(at[0],H+1,-.062),south.p(at[0],H+.0005,-.062),/^plaster/)
      release(root)
    }
  }
  mat.dispose()
  assert.equal(stops,15)
  assert.equal(hits,58)
  console.log('West 6/7 low wings',hits,'rays,',stops,'walk and camera stops')
}
