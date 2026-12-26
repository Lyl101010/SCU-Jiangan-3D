import assert from 'node:assert/strict'
import * as T from 'three'
import type {Ground} from '../src/navigation/ground'
import {views} from '../src/core/views'
import {hallFrame} from '../src/model/auditoriumPlan'
import {rearPoint} from '../src/model/qimingReturnPlan'
import walk from '../data/qiming-walk-study.json'
import photo from '../data/qiming-return-study.json'

export function checkRear(root:T.Group,ground:Ground){
  const view=views.wingAutumn,[w,h]=walk.size
  const camera=new T.PerspectiveCamera(view.fov,w/h,.08,4600)
  camera.position.fromArray(view.eye)
  camera.lookAt(...view.aim)
  camera.rotateZ(T.MathUtils.degToRad(view.roll!))
  camera.updateMatrixWorld()
  const screen=(p:T.Vector3)=>{
    const {x,y}=p.clone().project(camera)
    return [(x+1)*w*.5,(1-y)*h*.5]
  }
  const skin=(root.getObjectByName('facingPanel') as T.Mesh).geometry
  const {position:pos,color:col}=skin.attributes
  const slots=new Map<number,T.Vector3[]>()
  for(let i=0;i<pos.count;i++){
    if(col.getX(i)<col.getY(i)*3.1)continue
    const pt=new T.Vector3().fromBufferAttribute(pos,i)
    const [u,v]=hallFrame.local([pt.x,pt.z])
    if(u<29.82||u>94.5||Math.abs(v+23.13+(u-9.08)*.01925)>.004)continue
    const index=Math.floor((pt.y-.01)/4.2)
    if(Math.abs(pt.y-(index*4.2+(index?1.1:.695)))>.002)continue
    const row=slots.get(index)??[]
    row.push(pt)
    slots.set(index,row)
  }
  // Read all four edges of each pair on the outer face of the mesh.
  // The image could not constrain the back of the glass independently.
  const ordered=[...slots.entries()].sort(([a],[b])=>a-b)
  assert.deepEqual(ordered.map(([,pts])=>pts.length),[54,54,52,44])
  const ray=new T.Raycaster(undefined,undefined,0,1.64)
  const windows=root.children.filter(o=>/^(glass|lit|darkGlass|facingPanel|plaster)$/.test(o.name))
  let n=0
  const d=new T.Vector3(...hallFrame.p(0,0,1)).sub(new T.Vector3(...hallFrame.p(0,0,0))).normalize()
  for(const [j,pts] of ordered){
    pts.sort((a,b)=>hallFrame.local([a.x,a.z])[0]-hallFrame.local([b.x,b.z])[0])
    for(let i=0;i<pts.length;i+=2){
      const span=pts[i].distanceTo(pts[i+1])
      const wide=((i+(j<2?2:0))%4===0)===(j%2===1)
      assert.equal(span>1.5,wide)
      const origin=pts[i].clone().lerp(pts[i+1],.33).addScaledVector(d,-.83)
      origin.y+=1.37
      ray.set(origin,d)
      const hit=ray.intersectObjects(windows,false)[0]
      assert.ok(hit&&/^(glass|lit|darkGlass)$/.test(hit.object.name),'blocked pane '+[j,i,hit?.object.name])
      assert.ok(hit.distance>.53&&hit.distance<1.32)
      n++
    }
  }
  // Independent marks at the extreme right of the photograph. The
  // cropped end of the ground opening must project past the image.
  const edgeX=(corner:T.Vector3,y:number)=>{
    const [a,b]=screen(corner),[x1,y1]=screen(corner.clone().setY(corner.y+2.7))
    return a+(x1-a)*(y-b)/(y1-b)
  }
  const [groundEnd,secondFar,secondNear,crop]=photo.endReturns
  for(const [j,i,[x,y]] of [[0,1,groundEnd],[1,1,secondFar],[1,0,secondNear]] as const){
    const error=Math.abs(edgeX(ordered[j][1][i],y)-x)
    assert.ok(error<1.1,'D end window '+[x,y,error])
  }
  assert.ok(edgeX(ordered[0][1][0],crop[1])>crop[0])
  const mids=ordered[1][1].slice(2)
  const errors=[...walk.wall.red,photo.edge].reverse().map(([x,y],i)=>{
    const corner=mids[i*4]
    const [a,b]=screen(corner)
    const [c,d]=screen(corner.clone().setY(8.4))
    return Math.abs(a+(c-a)*(y-b)/(d-b)-x)
  })
  assert.ok(Math.max(...errors)<1.9,'window edges '+errors)
  const louvreErrors=[]
  for(const [i,u] of [42,56,75,93].entries()){
    const [x,z]=rearPoint(u,0)
    const [px,pz]=rearPoint(u,2)
    ray.set(new T.Vector3(px,1.701,pz),new T.Vector3(x-px,0,z-pz).normalize())
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit?.object.name.startsWith('metal')&&hit.distance>1.01&&hit.distance<1.26)
    assert.equal(ground.at(...rearPoint(u,.52)),null)
    assert.notEqual(ground.at(...rearPoint(u,1.35)),null)
    louvreErrors.push(Math.abs(screen(hit.point)[1]-photo.grillesTop[i][1]))
  }
  assert.ok(Math.max(...louvreErrors)<3.6,'screen top '+louvreErrors)
  console.log('Rear panes',n,'width references',errors.length,'max px',
    Math.max(...errors).toFixed(2),'louvres',Math.max(...louvreErrors).toFixed(2))
}
