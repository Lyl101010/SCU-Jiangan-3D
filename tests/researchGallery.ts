import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {research} from '../src/model/research'
import type {Materials} from '../src/world/materials'
import study from '../data/research-elevation.json'

export function checkResearchGallery(data:Campus){
  const b=data.buildings.find(b=>b.id===study.building)!
  const [a,c]=b.plan[0]
  const f=frame(a,Math.atan2(a[1]-c[1],c[0]-a[0]))
  const {eye,aim,fov,roll,shift}=views.researchPhoto
  const [w,h]=study.size
  const camera=new T.PerspectiveCamera(fov,w/h,.06,720)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.rotateZ(T.MathUtils.degToRad(roll!))
  shiftLens(camera,shift)
  camera.updateMatrixWorld()
  const ray=new T.Raycaster()
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const g=study.gallery,errors:number[]=[]
  let rays=0
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material} as unknown as Materials)
    batch.sign=()=>{}
    research(batch,b,detail)
    const group=batch.build(b.id)
    group.updateMatrixWorld()
    const hit=(from:Vec,to:Vec,name:string)=>{
      const start=new T.Vector3(...f.p(...from)),end=new T.Vector3(...f.p(...to))
      ray.set(start,end.clone().sub(start).normalize())
      const pt=ray.intersectObject(group,true)[0]
      assert.equal(pt?.object.name.replace(/-instances$/,''),name,JSON.stringify({detail,to,found:pt?.object.name}))
      assert.ok(pt.point.distanceTo(end)<.001,JSON.stringify({detail,to,pt:pt.point,dist:pt.point.distanceTo(end)}))
      rays++
      return pt.point
    }
    const look=(x:number,y:number,z:number,kind='metal')=>hit([x,y,z+1],[x,y,z],kind)
    const project=(xyz:Vec,[u,v]:number[])=>{
      const p=new T.Vector3(...f.p(...xyz)).project(camera)
      const d=Math.hypot((p.x+1)*.5*w-u,(1-p.y)*.5*h-v)
      assert.ok(d<3.25&&p.z>0&&p.z<1,JSON.stringify({xyz,u,v,d}))
      errors.push(d)
    }
    // Recess, fascia, rails, sills and lintels. All source points are
    // separate from the control windows that determined this camera.
    look(20.28,9.54,.227,'stone')
    hit([22,10.6,-1.7],[22,10.02,-1.7],'stone')
    look(22.122,11.138,.229)
    project([19.79,18.271,.259],g.recess[0])
    project([19.79,10.02,.256],g.recess[1])
    project([27.18,10.02,.256],g.recess[2])
    project([19.79,11.138,.229],g.guard[0])
    project([27.18,11.138,.229],g.guard[1])
    const pitch=1.312,rear=-4.04+.053,front=-2.65+.053
    for(const [i,v] of g.back.entries()){
      const x=i===5?27.09:21.14+pitch*i
      look(x,16.23,rear+(i===5?.088:.043))
      project([x,17.87,rear],v)
    }
    for(const [i,y] of [16.97,14.60,13.54,12.26].entries()){
      look(22.94,y,rear+.033)
      project([22.452,y,rear+.033],g.transoms[i])
    }
    for(const [i,ind] of [0,1,3,4].entries()){
      const x=21.14+ind*pitch
      look(x+(i%2?-.08:.08),12.129,rear+.112)
      project([x,12.129,rear+.112],g.doors[i])
    }
    for(const [i,v] of g.right.entries()){
      const x=27.78+i*pitch
      look(x,17.25,front+.043)
      project([x,18.235,front+.043],v)
    }
    for(const [i,v] of g.band.entries()){
      const x=27.78+i%2*pitch*6
      project([x,i<2?14.592:13.684,front+.025],v)
    }
    look(30,14.06,front+.025)
    if(detail){
      for(const [i,x] of [21.76,25.54].entries()){
        hit([x,16,-1.64],[x,18.232,-1.64],'lit')
        project([x,18.232,-1.64],g.soffitLamps[i])
      }
      for(let i=0;i<8;i++)look(19.842+(i+.5)*(27.18-19.79-.104)/8,10.625,.193,'skylight')
      const interval=Math.hypot(c[0]-a[0],c[1]-a[1])/9.123
      for(let row=0;row<8;row++){
        const low=row>=6,step=low?19.42/3.83:interval
        const head=46.2-.425-row*4.62+(low?.113:0)
        for(let i=0;i<(low?4:9);i++){
          const x=step*(i+.195)
          for(const dy of row?[1.408,2.607]:[1.12,2.39])look(x,head-dy,.127)
          look(x,head-.44,.051,(3+19*i+7*(low?8-row:5-row))%31<3?'lit':'glass')
        }
      }
    }
    release(group)
  }
  material.dispose()
  const mean=errors.reduce((a,b)=>a+b)/errors.length
  console.log('Research gallery, rays / marks / mean / max px',rays,errors.length,mean.toFixed(2),Math.max(...errors).toFixed(2))
}
