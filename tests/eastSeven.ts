import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Point} from '../src/core/types'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {eastResidence,eastSevenSteps} from '../src/model/eastResidences'
import type {Ground} from '../src/navigation/ground'
import {catalog} from '../src/navigation/places'
import type {Materials} from '../src/world/materials'
import type {Plant} from '../src/world/planting'
import spec from '../data/east-seven.json'
import {destination} from '../src/navigation/destination'

export function checkEastSeven(data:Campus,ground:Ground,trees:Plant[]){
  const b=data.buildings.find(b=>b.id===spec.model)!
  const a=b.plan[0][4],[dx,dz]=spec.edge,x=Math.hypot(dx,dz)/2
  assert.deepEqual(a,spec.origin)
  const {q,local}=frame(a,Math.atan2(-dz,dx))
  const end=q(2*x,0)
  assert.ok(end.every((v,i)=>Math.abs(v-b.plan[0][5][i])<1e-6))
  assert.equal(eastSevenSteps(data.buildings.filter(c=>c!==b)).length,0)
  const door=catalog(data).find(p=>p.id===b.id)!
  const [u,v]=local(door.walk!),[tx,tz]=local(door.look!)
  assert.ok(Math.hypot(tx-x,tz)<.01)
  const endPoint=destination(door),[eu,ev]=local(endPoint)
  assert.ok(Math.abs(eu-x)<.73&&ev>3.85&&ev<4.03)
  assert.ok([.075,.08].includes(ground.at(...endPoint)!))

  // Head straight from the unchanged landing, and come back down.
  let samples=0
  function route(start:Point,finish:Point,n:number){
    let pos=start
    for(let i=0;i<=n;i++){
      const p:Point=[start[0]+(finish[0]-start[0])*i/n,start[1]+(finish[1]-start[1])*i/n]
      const y=ground.at(...p)
      assert.ok(y===.075||y===.08||y===.1365||y===.19,'grass or obstruction at '+p)
      pos=ground.move(pos,p[0]-pos[0],p[1]-pos[1])
      assert.ok(Math.hypot(pos[0]-p[0],pos[1]-p[1])<.001,'step blocked at '+p)
      samples++
    }
  }
  for(const offset of [-1,0,1]){
    const start=q(u+offset,v),finish=q(tx+offset+(u-tx)*(1.1-tz)/(v-tz),1.1)
    route(start,finish,160)
    assert.equal(ground.at(...finish),.19)
    const hit=ground.move(finish,door.look![0]-finish[0],door.look![1]-finish[1])
    assert.ok(Math.abs(local(hit)[1]-1.055)<.002,'closed entrance')
    route(finish,start,160)
  }
  // Oblique W input after reaching a closed door must keep the tangent
  // component, stop the normal component and never carry us inside.
  const slope=(u-tx)/(v-tz),start=q(tx+(1.1-tz)*slope,1.1)
  for(const run of [.045,.215,.62,1.24,2.1]){
    const along=tx+(1.1-run-tz)*slope,goal=q(along,1.1-run)
    const [a,b]=local(ground.move(start,goal[0]-start[0],goal[1]-start[1]))
    assert.ok(Math.abs(a-along)<.001&&Math.abs(b-1.055)<.001,'door tangent '+run)
  }
  route(q(10,6),q(57,6),470)
  route(q(53,6),q(53,2.25),38)
  for(const [u,v,h] of spec.trees){
    const [a,b]=q(u,v).map(x=>Math.round(x*10)/10)
    assert.equal(trees.filter(([x,z,y])=>x===a&&z===b&&h===y).length,1)
    assert.equal(ground.at(a,b),null)
    assert.equal(ground.at(a+.8,b),0)
  }
  // Compare each tread with both streamed building meshes.
  let rays=0
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    eastResidence(batch,b,detail)
    const root=batch.build(b.id)
    root.updateMatrixWorld(true)
    for(const offset of [-3.24,-1.6,0,1.6,3.24]){
      for(const [v,y] of [[1.11,.19],[1.23,.19],[1.25,.1365],[1.61,.1365]]){
        const [a,b]=q(x+offset,v)
        assert.equal(ground.at(a,b),y)
        const ray=new T.Raycaster(new T.Vector3(a,1,b),new T.Vector3(0,-1,0))
        const hit=ray.intersectObject(root,true)[0]
        assert.ok(Math.abs(hit.point.y-y)<.0001,'floor disagrees with tread')
        rays++
      }
    }
    release(root)
    mat.dispose()
  }
  for(const s of [-1,1])assert.equal(ground.at(...q(x+s*3.31,1.2)),.08)
  const {eye,aim,fov}=views.eastSevenCourt
  const camera=new T.PerspectiveCamera(fov,1.6,.1,400)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.updateMatrixWorld()
  for(const tower of [b,data.buildings.find(c=>c.id==='w956998276')!]){
    for(const [a,b] of tower.plan[0])for(const h of [0,tower.height+2]){
      const pt=new T.Vector3(a,h,b).project(camera)
      assert.ok(Math.max(Math.abs(pt.x),Math.abs(pt.y))<.93&&Math.abs(pt.z)<1)
    }
  }
  console.log('East 7 courtyard',samples,'walk samples,',rays,'tread rays')
}
