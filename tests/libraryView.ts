import { strict as assert } from 'node:assert'
import * as T from 'three'
import type { Campus, Vec } from '../src/core/types'
import { views } from '../src/core/views'
import { Batch } from '../src/model/batch'
import { qimingFrame } from '../src/model/qimingArcade'
import { library } from '../src/model/library'
import { forecourt, LibraryView } from '../src/world/libraryView'
import type { Materials } from '../src/world/materials'
import type { Plant } from '../src/world/planting'
import { bearings,projectWindows } from '../src/world/windowProfile'

// Intercept the real, vertical panes. Open sashes have their own normals
// and are deliberately excluded. Count the west wing from left to right.
export function wingFaces(data:Campus){
  const result:{x:number,mid:T.Vector3,normal:T.Vector3}[]=[]
  const m=new Batch({} as Materials)
  const local=(v:Vec)=>forecourt.frame.local([v[0],v[2]])
  m.sign=()=>{}
  m.quad=(a,b,c,_d,_color,surface)=>{
    if(surface!=='glass'&&surface!=='lit'||a[1]>17||c[1]<17)return
    const [x,z]=local(a),[u,v]=local(b)
    if(z< -17.94||v< -17.94||z> -14||v> -14||u-x<.5)return
    const first=new T.Vector3(...a),second=new T.Vector3(...b)
    const normal=new T.Triangle(first,second,new T.Vector3(...c)).getNormal(new T.Vector3())
    if(Math.abs(normal.y)>.01)return
    result.push({x:(x+u)*.5,mid:first.lerp(second,.5).setY(17),normal})
  }
  library(m,data.buildings.find(b=>b.kind==='library')!,true)
  result.sort((a,b)=>a.x-b.x)
  assert.equal(result.length,41)
  return result
}

export function direction(face:ReturnType<typeof wingFaces>[number],eye:T.Vector3){
  const dir=face.mid.clone().sub(eye).normalize().reflect(face.normal)
  const local=dir.clone().applyAxisAngle(new T.Vector3(0,1,0),-forecourt.yaw)
  const azimuth=Math.atan2(local.x,local.z)
  const horizontal=dir.clone().setY(0).normalize()
  return {x:face.x,eyeY:eye.y,ray:new T.Ray(face.mid.clone().setY(0),horizontal),azimuth,
    slope:dir.y/Math.hypot(dir.x,dir.z)}
}

// Independent segment/ray intersections against the unrounded footprint.
// No dependency on the angle bins or encoded depths in the profile.
export function firstWall(data:Campus,ray:T.Ray){
  let range=Infinity,height=0,id=''
  const hit=new T.Vector3()
  for(const b of data.buildings){
    if(b.kind==='library')continue
    const ring=b.plan[0]
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
      const d=ray.distanceSqToSegment(new T.Vector3(x,0,z),new T.Vector3(u,0,v),hit)
      const r=hit.distanceTo(ray.origin)
      if(d>1e-5||r<1||r>1200||r>=range)continue
      range=r;height=b.height;id=b.id
    }
  }
  return {range,height,id}
}

// Match WebGL's linear filtering in the two coordinates, then decode
// depth and the 16-bit elevation. Keep the discontinuities in the test.
export function profileAt(tex:T.DataTexture,ray:ReturnType<typeof direction>,layer:number){
  const {width,height,data}=tex.image
  assert.equal(width,bearings)
  const samples=height/4
  const x=T.MathUtils.clamp((ray.azimuth/Math.PI+.5)*width-.5,0,width-1)
  const y=T.MathUtils.clamp((ray.x-forecourt.a)/(forecourt.b-forecourt.a),0,1)*(samples-1)
  const u=Math.min(width-2,Math.floor(x)),v=Math.min(samples-2,Math.floor(y))
  function channel(k:number){
    const row=(i:number)=>{
      const at=(width*(i+layer*samples)+u)*4+k
      return T.MathUtils.lerp(data[at],data[at+4],x-u)
    }
    return T.MathUtils.lerp(row(v),row(v+1),y-v)/255
  }
  const depth=channel(1)
  const range=depth?110*(1/depth-1):Infinity
  const incline=Math.tan(Math.PI*(channel(0)+channel(3)/256-.5))/4
  return {range,incline,lit:channel(2),height:forecourt.height+range*incline}
}

export function profileGrid(data:Campus,trees:Plant[],samples:number){
  const steps=projectWindows(data,trees,forecourt,samples)
  for(;;){
    const step=steps.next()
    if(step.done)return step.value
  }
}

// Compare five upper viewpoints and three storeys. The dense reference
// uses the same canopy approximation. It measures sampling error only.
export function compareWindows(data:Campus,trees:Plant[]){
  const faces=wingFaces(data)
  const rays=[views.sun.eye,...[-31,-9,12,38].map(x=>forecourt.frame.p(x,23,103))].flatMap(e=>
    faces.map(f=>direction(f,new T.Vector3(...e))))
  const dense=profileGrid(data,trees,91)
  const ranges=rays.map(r=>firstWall(data,r.ray).range)
  const heights=[12,17,22]
  function visible(tex:T.DataTexture,r:ReturnType<typeof direction>,y:number){
    const slope=r.slope*(y-r.eyeY)/(17-r.eyeY)
    const hits=[0,1,2,3].map(i=>{
      const q=profileAt(tex,r,i)
      const level=y+slope*q.range
      return level>=0&&level<=q.height?q.range:Infinity
    })
    const front=Math.min(hits[0],hits[1]),tree=Math.min(hits[2],hits[3])
    return tree<front?2:Number.isFinite(front)?1:0
  }
  const ref=rays.map(r=>heights.map(y=>visible(dense,r,y)))
  for(const samples of [5,9,13,17,21,25,33,41]){
    const tex=profileGrid(data,trees,samples)
    let different=0,correct=0
    for(const [i,r] of rays.entries()){
      const {range}=profileAt(tex,r,1)
      const distance=ranges[i]
      if(range===distance||Number.isFinite(distance)&&Math.abs(range-distance)<Math.max(9,distance*.06))
        correct++
      for(const [k,h] of heights.entries()){
        if(visible(tex,r,h)!==ref[i][k])different++
      }
    }
    console.log('Window samples',samples,tex.image.data.byteLength/1024,'KiB, nearest facade',
      correct+'/'+rays.length,'scene class changes',different+'/'+(rays.length*heights.length))
    tex.dispose()
  }
  dense.dispose()
}

/** Confirm that the real profile is lazy, the sunlit facade falls in
 * the right five panes, and the two wings have different foregrounds. */
export async function checkLibraryView(data:Campus,trees:Plant[]){
  const view=new LibraryView(data,trees)
  let changes=0
  function update(name='sun',enabled=true,reverse=false){
    const v=views[name]
    const cam=new T.PerspectiveCamera(v.fov,1.5,.1,4000)
    cam.position.fromArray(v.eye)
    cam.lookAt(new T.Vector3(...v.aim))
    if(reverse)cam.rotateY(Math.PI)
    cam.updateMatrixWorld()
    const clip=new T.Frustum().setFromProjectionMatrix(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse))
    view.detail(cam,clip,()=>{changes++},enabled)
  }
  update('sun',false)
  update('sun',true,true)
  update('overview')
  assert.ok(!view.pending&&!view.texture.value)
  update()
  update('sun',false)
  update()
  const end=performance.now()+6000
  while(view.pending){
    assert.ok(performance.now()<end,'library reflection never finished')
    await new Promise(f=>setTimeout(f,6))
  }
  const read=()=>view.texture.value
  const tex=read()
  assert.ok(tex&&changes>0)
  assert.equal(tex.image.data.byteLength,409600)
  assert.equal(tex.generateMipmaps,false)
  const eye=new T.Vector3(...views.sun.eye)
  const rays=wingFaces(data).map(face=>direction(face,eye))
  let matched=0
  for(const [i,r] of rays.entries()){
    const actual=firstWall(data,r.ray)
    const wall=profileAt(tex,r,1)
    if(wall.range===actual.range||Number.isFinite(actual.range)&&Math.abs(actual.range-wall.range)<Math.max(9,.06*actual.range))matched++
    if(i>=6&&i<11){
      assert.equal(actual.id,'w604436540')
      const hit=r.ray.at(actual.range,new T.Vector3())
      const [u,v]=qimingFrame.local([hit.x,hit.z])
      // The bay sequence reverses as the curtain wall bends back.
      assert.ok(Math.abs(v)<.05&&Math.abs(u-[24.85,38.44,40.56,31.24,12.73][i-6])<.22)
      assert.ok(Math.abs(17+r.slope*actual.range-11.42)<.21)
      assert.ok(Math.abs(actual.range-wall.range)<2.2)
      assert.ok(Math.abs(wall.height-26)<.22&&wall.lit>.54)
      assert.ok(r.slope<wall.incline&&r.slope*wall.range+17>0)
    }
    if(i===30||i===31){
      assert.equal(actual.id,'r9454823')
      assert.ok(Math.abs(actual.range-wall.range)<3)
    }
  }
  assert.ok(matched>=37)
  let freed=0
  tex.addEventListener('dispose',()=>{freed++})
  update('overview')
  assert.equal(freed,1)
  assert.equal(read(),null)
  const version=tex.version
  update()
  assert.ok(tex.version>version)
  assert.strictEqual(read(),tex)
  update('sun',false)
  assert.equal(freed,2)
  assert.equal(read(),null)
  console.log('Library entrance, 400 KiB, first wall',matched+'/41, Qiming and Shuiming, eviction and weather')
}
