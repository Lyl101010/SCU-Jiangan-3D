import * as T from 'three'
import type {Point,Vec} from '../core/types'
import {frame} from '../model/api'
import {westBike} from '../model/westBike'
import {parkedCycle} from '../model/arenaCycles'
import {stadium,parkedBikes,arenaYaw} from '../model/arenaPlan'
import {dining,diningYaw,yellowCycles} from '../model/youthPlan'
import {labBikes} from '../model/shuimingPlan'
import {marketCycles} from '../model/marketLane'
import {jingxingCycles} from '../model/jingxingPlan'
import {bridgeYaw} from '../model/axialPlan'
import {vergeMapping,vergeUV} from './vergeUV'
import {daylight} from './twilight'

type Cycle={origin:Point,yaw:number,color:number,scale?:number}
export const rows:Record<string,Cycle[]>={
  'arena-entry':parkedBikes.map(([u,v,t,color])=>({origin:stadium.q(u,v),yaw:arenaYaw+t,color})),
  'cafe-entry':yellowCycles.map(([u,v,t,color])=>({origin:dining.q(u,v),yaw:diningYaw+t,color})),
  'office-entry':labBikes,
  'market-entry':marketCycles,
  'knowledge-entry':jingxingCycles,
  'west-park':[westBike]
}

export const texelsPerMetre=44
// The large parking area shares a single small contact map. The other
// rows cover at most a few metres and keep their previous sampling rate.
export const rowScale=(row:Cycle[])=>row===jingxingCycles?24:texelsPerMetre
// Draw the actual projected tubes into a common mask. Overlapping rims,
// baskets, kickstands and handlebars should only block direct sun once.
export function projectedRow(row:Cycle[]){
  const scale=rowScale(row)
  const pack=row===jingxingCycles?vergeUV:(point:Point)=>point
  const lines:{a:Point,b:Point,stroke:number}[]=[]
  const tyres:Point[]=[]
  const project=([x,y,z]:Vec):Point=>pack([x-y*daylight.x/daylight.y,z-y*daylight.z/daylight.y])
  for(const {origin,yaw,color,scale:size=1} of row){
    const {q}=frame(origin,yaw)
    for(const z of [-.527,.527])tyres.push(pack(q(0,z*size)))
    parkedCycle({
      beam(from,to,w,h){
        const d=Math.hypot(w,h)*.78
        lines.push({a:project(from),b:project(to),stroke:d})
      },
      box([x,y,z],[w,h,d],_,turn=0){
        const at=frame([x,z],turn)
        const wide=w>d
        const ends=(s:number)=>project(at.p(wide?s*w/2:0,y,wide?0:s*d/2))
        lines.push({a:ends(-1),b:ends(1),stroke:Math.hypot(h,Math.min(w,d))})
      }
    },true,origin,0,yaw,color,size)
  }
  const pts=lines.flatMap(l=>[l.a,l.b]).concat(tyres)
  const extent=(axis:number)=>{
    const values=pts.map(t=>t[axis])
    const min=Math.min(...values)-.67
    const size=Math.ceil((Math.max(...values)+.67-min)*scale)
    return {min,size}
  }
  const {min:x,size:width}=extent(0)
  const {min:z,size:height}=extent(1)
  return {lines,tyres,x,z,width,height,pack}
}

// Red is ambient contact, green is the projection along the daylight ray.
// Canvas y increases south, so texture v also increases south.
export function cycleMap(site:string){
  const row=rows[site],scale=rowScale(row)
  const {lines,tyres,x,z,width,height,pack}=projectedRow(row)
  const angle=row===jingxingCycles?bridgeYaw:0
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{alpha:false})!
  ctx.scale(scale,scale)
  ctx.translate(-x,-z)
  const spot=([x,z]:Point,angle:number,w:number,d:number,v:number)=>{
    ctx.save()
    ctx.translate(x,z)
    ctx.rotate(-angle)
    ctx.scale(w,d)
    const fade=ctx.createRadialGradient(0,0,0,0,0,1)
    fade.addColorStop(0,'rgb('+v+',0,0)')
    fade.addColorStop(1,'rgba(255,0,0,0)')
    ctx.fillStyle=fade
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  for(const {origin,yaw,scale:k=1} of row)spot(pack(origin),yaw-angle,.408*k,1.04*k,132)
  ctx.globalCompositeOperation='lighter'
  for(const [i,p] of tyres.entries()){
    const {yaw,scale:k=1}=row[i>>1]
    spot(p,yaw-angle,.122*k,.286*k,213)
  }
  ctx.lineCap='round'
  ctx.strokeStyle='#00ff00'
  for(const {a,b,stroke} of lines){
    ctx.lineWidth=stroke
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.name=site+'-cycles'
  map.flipY=false
  map.anisotropy=2
  return {cycleMask:{value:map},cycleUV:{value:new T.Vector4(x,z,scale/width,scale/height)}}
}

export function cycleShade(site:string){
  const park=site==='knowledge-entry'
  return /* glsl */`
uniform sampler2D cycleMask;
uniform vec4 cycleUV;
vec3 parkedShade(vec3 p,float sun){
  ${park?vergeMapping:'vec2 packedPos=p.xz;'}
  vec2 uv=(packedPos-cycleUV.xy)*cycleUV.zw;
  if(any(greaterThan(abs(uv-.5),vec2(.5)))||p.y>.13)return vec3(1.);
  vec2 shade=${park?'textureGrad(cycleMask,uv,dx,dy)':'texture2D(cycleMask,uv)'}.rg;
  float fade=1.-smoothstep(${park?'165.,182.':'42.,84.'},distance(cameraPosition,p));
  return mix(vec3(1.),(1.-.745*shade.r)*(1.-sun*vec3(.53,.477,.414)*shade.g),fade);
}
`
}
