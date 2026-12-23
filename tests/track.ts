import assert from 'node:assert/strict'
import * as T from 'three'
import {views} from '../src/core/views'
import {inside,nearSegment} from '../src/core/geometry'
import type {Campus,Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {track,trackAxes} from '../src/model/trackPlan'
import study from '../data/track-turn.json'

export function checkTrack(data:Campus,ground:Ground){
  const {p,q,local}=trackAxes
  const {straight,inner,width,line,paintHeight,lightX,lightZ,lightTop,foot}=track
  const [w,h]=study.viewport,v=views.trackTurn
  const camera=new T.PerspectiveCamera(v.fov,w/h,.1,1600)
  camera.position.set(...v.eye)
  camera.lookAt(...v.aim)
  camera.rotateZ(T.MathUtils.degToRad(v.roll!))
  camera.updateMatrixWorld()
  const groundAt=(x:number,y:number)=>{
    const a=new T.Vector3(2*x/w-1,1-2*y/h,.5).unproject(camera).sub(camera.position)
    const b=a.multiplyScalar((paintHeight-v.eye[1])/a.y).add(camera.position)
    return local([b.x,b.z])
  }
  function projected(x:number,y:number,z:number,[u,v]:number[]){
    const a=new T.Vector3(...p(x,y,z)).project(camera)
    return Math.hypot((a.x+1)*w/2-u,(1-a.y)*h/2-v)
  }
  const gap=(x:number,z:number)=>Math.hypot(x,Math.max(0,Math.abs(z)-straight))-inner
  const pixels=([u,v,k]:number[],dash=false)=>{
    const value=(a:number,b:number)=>{
      const [x,z]=groundAt(u+a,v+b)
      return (dash?x-inner:gap(x,z))-k*width
    }
    const slope=5*Math.hypot(value(.1,0)-value(-.1,0),value(0,.1)-value(0,-.1))
    return Math.abs(value(0,0))/slope
  }
  const continuous=[
    ...study.columns.flatMap(([x,k,...row])=>row.map((y,i)=>pixels([x,y,k+i]))),
    ...study.rows.flatMap(([y,k,...col])=>col.map((x,i)=>pixels([x,y,k+i])))
  ]
  const dashes=study.dashes.map(mark=>{
    // A line with the right direction but the wrong gap still fails.
    const t=(groundAt(mark[0],mark[1])[1]-straight)/width
    const along=(t-track.dashStart)%track.dashPitch
    assert(t>0&&t<track.dashEnd&&along>=0&&along<=track.dashLength,'unpainted at '+mark)
    return pixels(mark,true)
  })
  const yellow=study.yellow.map((mark,i)=>projected(inner+(i+1+track.tickOffset)*width,paintHeight,straight+track.tick*width,mark))
  const lamp=study.light.map((mark,i)=>projected(lightX,i?lightTop:paintHeight,-lightZ,mark))
  for(const [name,points,limit] of [['continuous',continuous,1.36],['dashed',dashes,1.36],['yellow',yellow,6.5],['post',lamp,8]] as const){
    const mean=points.reduce((a,b)=>a+b,0)/points.length
    console.log('Track',name,points.length,'mean / max px',mean.toFixed(3),Math.max(...points).toFixed(3))
    assert(Math.max(...points)<limit,name)
  }
  const {plan}=data.areas.find(a=>a.id==='w599640325')!
  function within([x,z]:Point,clearance:number){
    assert(inside([x,z],plan),'outside parcel at '+[x,z])
    for(const ring of plan)for(let i=0,j=ring.length-1;i<ring.length;j=i++)
      assert(!nearSegment(x,z,ring[i],ring[j],clearance),'parcel edge at '+[x,z])
  }
  const walk=(pt:Point)=>assert(ground.at(...pt)!==null,'lane blocked at '+pt)
  for(const d of [-1,1]){
    for(let i=0;i<=360;i++){
      const angle=(d===1?i:i+360)*Math.PI/360
      const arch=(r:number)=>q(r*Math.cos(angle),d*straight+r*Math.sin(angle))
      const z=(i/180-1)*straight
      within(arch(inner+8*width),.25+line/2)
      within(q(d*(inner+8*width),z),.25+line/2)
      for(let j=0;j<8;j++){
        const radius=inner+(j+.5)*width
        walk(arch(radius))
        walk(q(d*radius,z))
      }
    }
    for(const e of [-1,1]){
      const x=d*lightX,z=e*lightZ
      assert.equal(ground.at(...q(x,z)),null)
      for(const a of [-1,1])for(const b of [-1,1]){
        const u=x+a*foot*.5,v=z+b*foot*.5
        within(q(u,v),.35)
        assert(gap(u,v)>8*width+line/2+.35)
      }
    }
  }
  for(let k=0;k<=8;k++)for(let i=0;i<=100;i++)
    within(q(inner+k*width,straight+track.dashEnd*width*i/100),.25+line/2)
}
