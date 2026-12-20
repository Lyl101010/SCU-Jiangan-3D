import * as T from 'three'
import assert from 'node:assert/strict'
import study from '../data/shuiming-front.json'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {shuiming} from '../src/model/labs'
import type {Campus} from '../src/core/types'
import type {Materials} from '../src/world/materials'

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
  const {p}=frame([-37.06,-29.38],Math.atan2(-40.97,30.63))
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const near of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>{}
    shuiming(m,b,near)
    const root=m.build(b.id)
    root.updateMatrixWorld()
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
    release(root)
  }
  mat.dispose()
}
