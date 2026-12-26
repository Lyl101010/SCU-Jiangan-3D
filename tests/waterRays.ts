// Optional geometric cross-check, independent of WaterSight's bands,
// subdivision and movement bounds. See docs/PERFORMANCE.md for usage.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {views,frameView} from '../src/core/views'
import type {Campus,Polygon} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import {Lake} from '../src/world/water'
import {pose} from './waterSight'
import {WaterPlanes} from '../src/core/elevation'
import {LakeSnapshot} from '../src/world/lakeSnapshot'
import {mirrorCamera} from '../src/world/reflections'
import {insideRing} from '../src/core/polygon'

const earth:Polygon[]=JSON.parse(readFileSync('public/data/earth.json','utf8'))
const {areas}:Campus=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const bare={env:{}} as unknown as Materials
const old=new Lake(areas,bare,false),next=new Lake(areas,bare,false,earth)
const planes=new WaterPlanes(areas)
const {geometry}=next.mesh,index=geometry.index!.array

const holes=earth[0].slice(1).map(ring=>{
  // Compare with the single-precision wall coordinates on the GPU.
  const r=ring.map(([x,z]):[number,number]=>[Math.fround(x),Math.fround(z)])
  const x=r.map(p=>p[0]),z=r.map(p=>p[1])
  const edges=r.map(([x,z],i)=>{
    const [u,w]=r[(i+1)%r.length]
    return {x,z,dx:u-x,dz:w-z,x0:Math.min(x,u),x1:Math.max(x,u),z0:Math.min(z,w),z1:Math.max(z,w)}
  })
  return {r,edges,x0:Math.min(...x),x1:Math.max(...x),z0:Math.min(...z),z1:Math.max(...z)}
})

const corners=Array.from({length:geometry.attributes.position.count},(_,i)=>new T.Vector3().fromBufferAttribute(geometry.attributes.position,i))
type Sample={x:number,y:number,z:number,shore:typeof holes[number]}
const samples:Sample[]=[]
for(let k=0;k<index.length;k+=3){
  const tri=Array.from(index.slice(k,k+3)).map(i=>corners[i])
  const mid=tri[0].clone().add(tri[1]).add(tri[2]).multiplyScalar(1/3)
  for(const p of [mid,...tri.map(v=>mid.clone().lerp(v,.955))]){
    const {x,y,z}=p
    const shore=holes.find(h=>h.x0<=x&&x<=h.x1&&h.z0<=z&&z<=h.z1&&insideRing([x,z],h.r))
    assert(shore,'Water target outside the soil openings')
    samples.push({x,y,z,shore})
  }
}
console.log('Water samples',samples.length)

function clear(p:Sample,c:T.Vector3){
  const {x,y,z,shore:h}=p
  const t=-y/(c.y-y)
  const dx=(c.x-x)*t,dz=(c.z-z)*t,u=x+dx,w=z+dz
  if(u<h.x0||u>h.x1||w<h.z0||w>h.z1)return false
  // Intersect actual walls, from a point below ground to grade.
  for(const e of h.edges){
    if(x<e.x0&&u<e.x0||x>e.x1&&u>e.x1||z<e.z0&&w<e.z0||z>e.z1&&w>e.z1)continue
    const cross=dx*e.dz-dz*e.dx
    if(Math.abs(cross)<1e-10)continue
    const a=((e.x-x)*e.dz-(e.z-z)*e.dx)/cross
    if(a<0||a>1)continue
    const b=((e.x-x)*dz-(e.z-z)*dx)/cross
    if(b>=0&&b<=1)return false
  }
  return true
}

// Current observer and 98% of the reuse radius at eight bearings,
// close to the upper and lower limits of the allowed height change.
const steps:([number,number,number]|null)[]=[null]
for(let i=0;i<8;i++)for(const lift of [-.98,.98])steps.push([.98*Math.cos(i*Math.PI/4),.98*Math.sin(i*Math.PI/4),lift])
const out=new T.Vector4(),mirror=new T.PerspectiveCamera(),mat=new T.Matrix4(),shot=new LakeSnapshot()
let inImage=0,omitted=0,keep=0,skip=0,positive=0,moving=0
const additional=new Set<string>()
for(const ratio of [4/3,390/844,16/9]){
  for(const [id,base] of Object.entries(views)){
    const {camera,f}=pose(frameView(id,ratio)??base,ratio),c=camera.position
    if(old.preparePrograms(camera,'medium',f)===undefined||c.y<1.45||c.y>18||camera.near>2)continue
    const possible=next.preparePrograms(camera,'medium',f)!==undefined
    if(possible)keep++;else skip++
    const level=planes.nearest(c.x,c.z)
    const a=c.y-level
    let present=false
    for(const step of steps){
      const movingEye=c.clone()
      if(step){
        const [dx,dz,dy]=step
        movingEye.x+=dx*Math.min(62,5+.54*a)
        movingEye.z+=dz*Math.min(62,5+.54*a)
        movingEye.y+=dy*(.55+.17*a)
        shot.capture(c,level,2,1)
        assert(shot.reuse(movingEye,3)>0)
        mirrorCamera(mirror,camera,level)
        mat.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      }else mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      for(const p of samples){
        if(!possible)omitted++
        if(step){
          const d=movingEye.y-p.y,h=p.y-level,{x,y,z,w}=shot.sample
          if(Math.abs(h)/d>=.35)continue
          out.set(p.x+(w+h)*(x+z*(p.x-movingEye.x)/d),2*level-p.y,p.z+(w+h)*(y+z*(p.z-movingEye.z)/d),1)
        }else out.set(p.x,p.y,p.z,1)
        out.applyMatrix4(mat)
        if(out.w<=.01||Math.abs(out.x)>=out.w||Math.abs(out.y)>=out.w||!step&&Math.abs(out.z)>out.w)continue
        if(!possible)inImage++
        if(!clear(p,movingEye))continue
        assert(possible,JSON.stringify({ratio,id,step,x:p.x,y:p.y,z:p.z}))
        if(!step)positive++
        else {additional.add(id);moving++}
        present=true
        break
      }
      if(present)break
    }
  }
}

console.log('Water ray controls',{keep,skip,omitted,inImage,positive,moving})
assert(skip>150&&positive>350&&moving>30)
assert(additional.has('westLane'),'A turn from West Lane can use the old reflection')
