import * as T from 'three'
import assert from 'node:assert/strict'
import study from '../data/shuiming-front.json'
import roof from '../data/shuiming-roof.json'
import {inside} from '../src/core/geometry'
import type {Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'
import {entranceRail,labBikes,shuimingFront,shuimingSlab,treeWells} from '../src/model/shuimingPlan'
import {frameView,views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {shuiming} from '../src/model/labs'
import type {Campus} from '../src/core/types'
import type {Materials} from '../src/world/materials'

// Shoot the built mesh, including the view through the shadow of the
// cap. Verify each opening against the edges as well as its centre.
function checkRoof(root:T.Object3D,h:number,near:boolean){
  const {p}=frame([-57.72,-42.47],Math.atan2(55.02,70.90))
  const r=roof.model
  const at=(x:number,y:number,z:number)=>new T.Vector3(...p(x,h+y,z))
  const front=(z:number,y:number)=>{
    const origin=at(13.52,y,z)
    const hit=new T.Raycaster(origin,at(15.52,y,z).sub(origin).normalize(),0,1.35).intersectObject(root,true)[0]
    assert.ok(hit,'missing Shuiming roof face at '+[z,y])
    return hit.distance
  }
  const down=(x:number,z:number)=>{
    const hit=new T.Raycaster(at(x,4,z),new T.Vector3(0,-1,0),0,4.1).intersectObject(root,true)[0]
    assert.ok(hit,'unsupported Shuiming cap at '+[x,z])
    return hit.point.y-h
  }
  for(const obs of roof.observations)assert.equal(obs.slots.length,8)
  for(let i=0;i<8;i++){
    const z=r.first+i*r.step
    for(const a of [-.29,0,.29])for(const y of [-.60,0,.60]){
      assert.ok(Math.abs(front(z+a,r.height+y)-1.16)<.001,'lost recess at '+i)
    }
    for(const side of [-1,1]){
      assert.ok(Math.abs(front(z+.47*side,r.height)-1)<.001,'missing jamb')
      assert.ok(Math.abs(front(z,r.height+.93*side)-1)<.001,'missing sill or head')
    }
  }
  for(let i=0;i<=24;i++){
    const z=r.start+r.width*i/24
    for(const x of [14.57,17.42,20.25])assert.ok(Math.abs(down(x,z)-2.88)<.001)
    for(const x of [14.02,20.86])assert.ok(Math.abs(down(x,z))<.001,'base roof clearance')
  }
  for(const z of [r.start-.36,r.start+r.width+.36]){
    assert.ok(Math.abs(down(17.42,z))<.001,'roof room spans too far')
  }
  for(const [width,height] of [[320,920],[360,800],[390,844],[768,1024],[900,850],[880,800],[960,600],[1140,657],[1920,810]]){
    const {eye,aim,fov,roll,shift}=frameView('shuimingRoof',width/height,height)??views.shuimingRoof
    const lens=new T.PerspectiveCamera(fov,width/height,.1,4800)
    lens.position.fromArray(eye)
    lens.lookAt(...aim)
    lens.rotateZ(roll??0)
    lens.updateMatrixWorld()
    shiftLens(lens,shift)
    let previous=0
    for(let i=0;i<8;i++){
      const centre=at(14.68,r.height,r.first+i*r.step)
      const delta=centre.clone().sub(lens.position)
      const hit=new T.Raycaster(lens.position,delta.clone().normalize()).intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.distance-delta.length())<.002,'blocked Shuiming opening '+i)
      const screen=centre.project(lens)
      const ux=(screen.x+1)/2, uy=(1-screen.y)/2
      assert.ok(ux>.12&&ux<.88&&uy>.23&&uy<.64&&screen.z>0&&screen.z<1)
      assert.ok((ux-previous)*width>13,'roof slots merge on screen')
      previous=ux
    }
  }
  console.log('Shuiming roof',near?'near':'far','8 recesses, 104 front, 127 vertical and 72 camera rays')
}

/** Test the built mesh. The first surface behind each hole should be
 * recessed while each separating panel should reach the front plane. */
export function checkShuiming(data:Campus){
  const b=data.buildings.find(o=>o.id==='r9454823')!
  const [width,height]=study.viewport
  const {eye,aim,fov}=views.shuimingFront
  assert.deepEqual([eye,aim,fov],[study.eye,study.aim,study.fov])
  const cam=new T.PerspectiveCamera(fov,width/height,.1,4800)
  cam.position.fromArray(eye)
  cam.lookAt(...aim)
  cam.updateMatrixWorld()
  const {p}=shuimingFront
  const apron=data.areas.find(a=>a.id==='shuiming-apron')!.plan
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const near of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>{}
    shuiming(m,b,near)
    const root=m.build(b.id)
    root.updateMatrixWorld()
    checkRoof(root,b.height,near)
    const portal=(u:number,y:number)=>{
      const at=(z:number)=>new T.Vector3(...p(u,y,z))
      const src=at(2.75)
      const hit=new T.Raycaster(src,at(0).sub(src).normalize(),0,1.02).intersectObject(root,true)[0]
      assert.ok(hit,'missing surface at '+[u,y])
      return hit
    }
    const [first,step,off,y]=study.windowsFit
    const face:number[]=[],glass:number[]=[]
    for(const [j,[x0,y0]] of study.windows.entries()){
      const u=first+Math.floor(j/2)*step+(j%2?off:-off)
      const pane=portal(u,y)
      assert.ok(Math.abs(pane.distance-.73)<.001,'recessed pane')
      assert.ok(portal(u,y-.94).distance<=.591,'sill panel')
      if(j%2===0)assert.ok(portal(u+off,y).distance<=.591,'between windows')
      for(const [i,point] of [new T.Vector3(...p(u,y,2.26)),pane.point].entries()){
        const q=point.project(cam)
        const err=Math.hypot((q.x+1)*width*.5-x0,(1-q.y)*height*.5-y0)
        ;(i?glass:face).push(err)
      }
    }
    const mean=(a:number[])=>a.reduce((t,e)=>t+e,0)/a.length
    assert.ok(face.length===12&&mean(face)<1.5&&Math.max(...face)<2.3)
    assert.ok(glass.length===12&&mean(glass)<1.8&&Math.max(...glass)<3)
    console.log('Shuiming',near?'near':'far','12 windows, face / glass mean & max px',
      ...[mean(face),Math.max(...face),mean(glass),Math.max(...glass)].map(n=>n.toFixed(2)))
    for(const {origin,yaw} of labBikes){
      const at=frame(origin,yaw)
      for(const z of [-.527,.527]){
        assert.ok(inside(at.q(0,z),apron))
        const ray=new T.Raycaster(new T.Vector3(...at.p(0,shuimingSlab+.09,z)),new T.Vector3(0,-1,0),0,.12)
        assert.ok(ray.intersectObject(root,true).some(h=>
          h.object.name==='metal-instances'&&Math.abs(h.point.y-shuimingSlab)<.008),'tyre off plaza')
      }
    }
    release(root)
  }
  mat.dispose()
}

export function checkShuimingGarden(data:Campus,ground:Ground,trees:Plant[]){
  const {q}=shuimingFront
  const pad=data.areas.filter(a=>a.id==='shuiming-apron')
  assert.equal(pad.length,1)
  assert.equal(treeWells.length,3)
  assert.equal(labBikes.length,8)
  for(const [u,v,w,d,h,k] of treeWells){
    const [x,z]=q(u,v)
    assert.equal(trees.filter(t=>Math.hypot(t[0]-x,t[1]-z)<.08&&t[2]===h&&t[3]===k).length,1)
    for(const du of [-.5,.5])for(const dv of [-.5,.5]){
      const pt=q(u+w*du,v+d*dv)
      assert.ok(inside(pt,pad[0].plan))
      assert.equal(ground.at(...pt),null)
    }
  }
  for(const {origin,yaw} of labBikes){
    const at=frame(origin,yaw)
    for(const z of [-.79,0,.79])assert.equal(ground.at(...at.q(0,z)),null)
  }
  const [a,b,v]=entranceRail
  for(let u=a;u<=b;u+=.23)assert.equal(ground.at(...q(u,v)),null)
  for(const u of [15.08,16.36,24.56,32.76,34.12])assert.equal(ground.at(...q(u,.83)),null)
  assert.equal(ground.at(-36,1),.07,'entry teleport')
  let probes=0,walks=0
  function segment(from:Point,to:Point,offset=0){
    const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz)
    const start:Point=[from[0]-dz/length*offset,from[1]+dx/length*offset]
    const end:Point=[start[0]+dx,start[1]+dz]
    const n=Math.ceil(length/.11)
    for(let i=0;i<=n;i++){
      const x=start[0]+i*dx/n,z=start[1]+i*dz/n
      assert.notEqual(ground.at(x,z),null,'obstructed '+shuimingFront.local([x,z]))
      probes++
    }
    for(const [left,right] of [[start,end],[end,start]]){
      const arrived=ground.move(left,right[0]-left[0],right[1]-left[1])
      assert.ok(Math.hypot(arrived[0]-right[0],arrived[1]-right[1])<1e-5)
      walks++
    }
  }
  const ways=data.ways.filter(a=>['w604442359','w604442360'].includes(a.id))
  assert.equal(ways.length,2)
  for(const {path} of ways)for(let i=1;i<path.length;i++)
    for(const offset of [-1.22,0,1.22])segment(path[i-1],path[i],offset)
  for(const u of [21.3,26.22]){
    segment(q(24.54,45.4),q(u,4.32))
    segment(q(u,4.32),q(u,1.15))
    assert.equal(ground.at(...q(u,1.15)),.8)
  }
  console.log('Shuiming plaza',treeWells.length,'wells',labBikes.length,'bikes',probes,'clear samples',walks,'traversals')
}
