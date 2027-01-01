import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {research} from '../src/model/research'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import entry from '../data/research-entry.json'
import study from '../data/research-porch.json'

export function checkResearchPorch(data:Campus,ground:Ground){
  const b=data.buildings.find(b=>b.id==='e-nw-research')!
  const [a,c]=b.plan[0]
  const f=frame(a,Math.atan2(a[1]-c[1],c[0]-a[0]))
  const {centre:x,glass,offset,height,step,landing}=entry
  const H=height+step,face=glass+offset
  const walls=new OrbitWalls(data)
  assert.ok(!walls.clear(f.p(x,1.67,1.5)))
  assert.ok(!walls.clear(f.p(x-2,4.295,3.84)))
  assert.ok(walls.clear(f.p(x-2,1.67,3.84)))
  let walks=0
  for(const u of [20.74,22.38,x,24.63,26.07]){
    const start=f.q(u,13.8),end=f.q(u,0)
    const last=ground.move(start,end[0]-start[0],end[1]-start[1])
    const [U,V]=f.local(last),edge=u===x?face+.025:glass+.14
    assert.ok(Math.abs(u-U)<.002&&Math.abs(V-edge-.315)<.002,'end of walk '+[u,U,V].join())
    assert.equal(ground.at(...last),step)
    if(u===x)continue
    for(let i=0;i<=114;i++){
      const v=.648+i*.05
      const h=v<=3.89?.56:v<=4.27?.42:v<=4.65?.28:v<=5.03?.14:.07
      const actual=ground.at(...f.q(u,v))
      assert.ok(actual!==null&&Math.abs(actual-h)<.002,'main steps '+[u,v,h,actual].join())
      walks++
    }
  }
  const ray=new T.Raycaster(),errors:number[]=[]
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  let rays=0
  for(const detail of [false,true]){
    const m=new Batch({use:()=>material} as unknown as Materials)
    let sign:Vec|undefined
    m.sign=(label,v)=>{if(label.replaceAll('\n','')==='网络空间安全学院')sign=v}
    research(m,b,detail)
    assert.ok(sign&&Math.abs(f.local([sign[0],sign[2]])[1]-face-.029)<.001)
    const group=m.build(b.id)
    group.updateMatrixWorld()
    const test=(origin:Vec,target:Vec,name:string)=>{
      const eye=new T.Vector3(...origin),aim=new T.Vector3(...target)
      ray.set(eye,aim.clone().sub(eye).normalize())
      const hit=ray.intersectObject(group,true)[0]
      assert.equal(hit?.object.name.replace(/-instances$/,''),name,JSON.stringify({detail,target,hit:hit?.object.name}))
      assert.ok(hit.point.distanceTo(aim)<.001,JSON.stringify({detail,target,at:hit.point}))
      rays++
      return hit.point
    }
    const hit=(u:number,y:number,z:number,surface:string)=>test(f.p(u,y,6.52),f.p(u,y,z),surface)
    hit(x,2.12,face+.025,'ashlar')
    hit(x+.353,2.12,face,'ashlar')
    hit(x-1.34,2.78,glass,'darkGlass')
    for(const dx of entry.runners){
      const u=x+dx
      test(f.p(u,1.7,2.74),f.p(u,H,2.74),'ashlar')
      test(f.p(u+.24,1.7,2.74),f.p(u+.24,H+.045,2.74),'ashlar')
    }
    for(let j=0;j<4;j++){
      const z=landing+j*.38-.115
      test(f.p(x+2,2,z),f.p(x+2,step-j*.14,z),'ashlar')
    }
    for(const [i,name] of ['researchPorch','researchPlaque'].entries()){
      const photo=study.photos[i], [w,h]=photo.size
      const {eye,aim,fov,roll}=views[name]
      const camera=new T.PerspectiveCamera(fov,w/h,.06,120)
      camera.position.fromArray(eye)
      camera.lookAt(...aim)
      camera.rotateZ(T.MathUtils.degToRad(roll!))
      camera.updateMatrixWorld()
      const compare=(point:T.Vector3,u:number,v:number,limit:number)=>{
        const p=point.clone().project(camera)
        const delta=Math.hypot((1+p.x)*w/2-u,(1-p.y)*h/2-v)
        assert.ok(delta<limit&&p.z>0&&p.z<1,[name,u,v,delta].join(' '))
        errors.push(delta)
      }
      for(const [j,u,v] of photo.mullions){
        const a=x+entry.shift+j*entry.pitch
        // Test the centres of the metal faces, not just the glass plane.
        const point=hit(a,step+entry.sill,glass+.011,'metal')
        compare(point,u,v,3.5)
      }
      const bars=[...entry.frontRow,...entry.backRow]
      for(const [j,[u,v]] of photo.lamps.entries()){
        const a=x+bars[j],z=glass+(j<3?entry.frontDepth:entry.backDepth)
        const point=test(f.p(a,1.,z),f.p(a,H-.007,z),'lit')
        compare(point,u,v,3.)
      }
      for(const [u,v] of photo.stepEdge){
        const dir=new T.Vector3(2*u/w-1,1-2*v/h,0).unproject(camera).sub(camera.position)
        const p=camera.position.clone().addScaledVector(dir,(step-eye[1])/dir.y)
        const local=f.local([p.x,p.z])
        assert.ok(Math.abs(local[1]-landing)<.023)
      }
    }
    release(group)
  }
  material.dispose()
  console.log('Research porch',walks,'walk samples,',rays,'rays,',errors.length,'photo comparisons, peak px',Math.max(...errors).toFixed(3))
}
