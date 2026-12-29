import assert from 'node:assert/strict'
import * as T from 'three'
import {frameView,homeView,views} from '../src/core/views'
import type {Campus,Vec} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {bridgeHeight,bridgeFrame} from '../src/model/axial'
import {aerialAnchors} from '../src/ui/anchors'

export function checkHome(data:Campus){
  const library=data.buildings.find(b=>b.id==='w599647565')!
  const lake=data.areas.find(a=>a.id==='r9454822')!
  const samples:Vec[]=library.plan[0].flatMap(([x,z])=>[[x,0,z] as Vec,[x,10,z] as Vec])
  samples.push([-136,37,65],[-127,3,94])
  for(const aspect of [.46,1.62]){
    for(const [x,,z] of aerialAnchors(library.id,aspect,90)!)assert.ok(inside([x,z],library.plan))
    for(const [x,,z] of aerialAnchors('long',aspect,90)!)assert.notEqual(bridgeHeight(x,z),undefined)
    for(const [x,,z] of aerialAnchors('r9454822',aspect,90)!)assert.ok(inside([x,z],lake.plan))
  }
  const camera=new T.PerspectiveCamera(60,1,.15,6250)
  const ndc=new T.Vector3()
  const xy=(point:Vec)=>{
    ndc.fromArray(point).project(camera)
    assert.ok(ndc.z>-1&&ndc.z<1)
    return [(ndc.x+1)/2,(1-ndc.y)/2]
  }
  let previous:Vec|undefined,checks=0
  for(let i=35;i<=240;i++){
    const ratio=i/100
    const {eye,aim,fov}=homeView(ratio)
    camera.aspect=ratio
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.fov=fov!
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if(previous)assert.ok(camera.position.distanceTo(ndc.fromArray(previous))<2.2,'jump at '+ratio)
    previous=eye
    for(const pt of samples){
      const [u,v]=xy(pt)
      assert.ok(u>.017&&u<.99&&v>.17&&v<.78,'cropped library at '+[ratio,pt,u,v])
    }
    const [u,v]=xy(bridgeFrame.p(-4,.18,0))
    assert.ok(u>.2&&u<.86&&v>.5&&v<.90,'bridge landing '+[ratio,u,v])
    for(const id of ['long','r9454822']){
      assert.ok(aerialAnchors(id,ratio,eye[1])!.some(point=>{
        const [x,y]=xy(point)
        return x>.138&&x<.86&&y>.21&&y<.78
      }),id+' outside frame at '+ratio)
    }
    for(const height of [320,480,600,700]){
      if(height*ratio<320)continue
      const short=homeView(ratio,height)
      assert.deepEqual(short.eye,eye)
      assert.deepEqual(short.aim,aim)
      assert.ok(short.fov!>=fov!&&short.fov!<=91)
      assert.deepEqual(frameView('home',ratio,height),short)
      if(height>=700||ratio<=.58||ratio>=1.72)assert.equal(short.fov,fov)
    }
    checks++
  }
  console.log('Home',checks,'aspect ratios, library plan, bridge landing and anchors')
}

/** Check what the browser actually projects, independent of the fit script.
 * The first 59 points follow the perimeter in sequence for the area test. */
export function checkOverview(data:Campus){
  const boundary=data.areas.find(p=>p.layer==='campus')!.plan[0]
  const samples=boundary.map(([x,z])=>new T.Vector3(x,0,z))
  for(const b of data.buildings)for(const [x,z] of b.plan[0]){
    samples.push(new T.Vector3(x,0,z),new T.Vector3(x,b.height,z))
  }
  const camera=new T.PerspectiveCamera(45,1,34,6400)
  const q=new T.Vector3()
  const previous=new T.Vector3()
  let checks=0,minX=1,minY=1
  const project=(ratio:number,step=false)=>{
    const pose=frameView('overview',ratio)!
    camera.position.fromArray(pose.eye)
    camera.aspect=ratio
    camera.fov=pose.fov!
    camera.lookAt(...pose.aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if(step&&checks)assert.ok(previous.distanceTo(camera.position)<81,'camera jump at '+ratio)
    previous.copy(camera.position)
    let x0=0,y0=0,px=0,py=0,twice=0
    for(const [i,p] of samples.entries()){
      q.copy(p).project(camera)
      assert(q.z>0&&q.z<1)
      const u=.5+.5*q.x,v=.5-.5*q.y
      minX=Math.min(minX,u,1-u)
      minY=Math.min(minY,v,1-v)
      if(i<boundary.length){
        if(i===0){x0=u;y0=v}
        else twice+=px*v-py*u
        px=u;py=v
      }
    }
    checks++
    return Math.abs(twice+px*y0-py*x0)/2
  }
  for(let n=70;n<=480;n++)project(n/200,true)
  assert.deepEqual(frameView('overview',1.6),views.overview)
  const phone=project(390/844),tablet=project(768/1024)
  assert(phone>.36&&tablet>.30)
  assert(minX>.035&&minY>.102,'overview margins '+[minX,minY])
  console.log('Overview',checks,'aspect ratios,',samples.length,'samples. Margins',minX.toFixed(4),minY.toFixed(4),
    'Campus area phone and tablet',phone.toFixed(4),tablet.toFixed(4))
}
