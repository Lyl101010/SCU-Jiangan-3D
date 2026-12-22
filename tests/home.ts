import assert from 'node:assert/strict'
import * as T from 'three'
import {nearClip} from '../src/core/depth'
import {homeView,frameView} from '../src/core/views'
import type {Campus,Vec} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {bridgeHeight,bridgeFrame} from '../src/model/axial'
import {aerialAnchors} from '../src/ui/anchors'

export function checkHome(data:Campus){
  for(const ratio of [.35,.46,.999,1,1.6,2.4]){
    const {eye,aim,fov=48}=frameView('overview',ratio)!
    const distance=new T.Vector3(...eye).distanceTo(new T.Vector3(...aim))
    const near=nearClip(eye[1],distance,fov,ratio)
    const far=Math.max(4700,distance+3300)
    // 24-bit depth precision in metres at the middle of the campus.
    const step=distance**2*(1/near-1/far)/(2**24-1)
    assert(step<.0015,'aerial depth precision '+step)
    const corner=near*Math.sqrt(1+(1+ratio**2)*Math.tan(fov*Math.PI/360)**2)
    assert(eye[1]-corner>128,'aerial clearance')
    for(const pitch of [40,69,82])assert.equal(nearClip(1.64,12,pitch,ratio),.13)
    assert.equal(nearClip(66,234,55,ratio),66*.039)
  }
  const library=data.buildings.find(b=>b.id==='w599647565')!
  const lake=data.areas.find(a=>a.id==='r9454822')!
  const samples:Vec[]=library.plan[0].flatMap(([x,z])=>[[x,0,z] as Vec,[x,10,z] as Vec])
  samples.push([-136,37,65],[-127,3,94])
  for(const [x,,z] of aerialAnchors('long',1.62,90)!)assert.notEqual(bridgeHeight(x,z),undefined)
  for(const [x,,z] of aerialAnchors('r9454822',1.62,90)!)assert.ok(inside([x,z],lake.plan))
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
    checks++
  }
  console.log('Home',checks,'aspect ratios, library plan, bridge landing and anchors')
}
