import * as T from 'three'
import {officePanes,groveEnd,fieldWidth,fieldDepth} from './officeGlass'
import {linkGlass} from './skywayLight'
import {officeFrame,officeOrigin,officeYaw,lobbyHeight,lampU,lampV,uplights} from '../model/mingyuanPlaza'
import type {Campus,Layer} from '../core/types'
import type {Plant} from './planting'

/** Two shallow layers of reflected planting. Project the same tree atlas and
 * positions used by the scene, looking out from the entrance. Nearby trees
 * move faster than the background as the viewer walks past the doors. */
function officeTrees(trees:Plant[],atlas:T.Texture){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const ctx=canvas.getContext('2d')!
  const img=atlas.image as HTMLImageElement,t=img.width/4
  const candidates=trees.filter(([x,z])=>x>-295&&x<260&&z>214&&z<705)
    .map(([x,z,h,k])=>{
      const [u,v]=officeFrame.local([x,z])
      return {u,v,h,k}
    }).filter(({u,v,k})=>k<6&&v>=18&&v<groveEnd&&Math.abs(u-7.7)<v*1.78+13)
    .sort((a,b)=>b.v-a.v)
  for(const near of [true,false]){
    const floor=near?128:256
    const ppm=1024/(near?104:360)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,floor-128,1024,128)
    ctx.clip()
    for(const {u,v,h,k} of candidates){
      if((v<61)!==near)continue
      const scale=(near?24:132)/v
      const x=512+(u-7.7)*scale*ppm
      const y=floor-(lobbyHeight+(h-lobbyHeight)*scale)*ppm
      const height=h*scale*ppm
      const w=height*(k===2?.433:k===3?1.15:k===4?.78:.965)
      ctx.drawImage(img,k%4*t,Math.floor(k/4)*t,t,t,x-w*.5,y,w,height)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

const corners=[-fieldWidth/2,fieldWidth/2].flatMap(u=>[0,fieldDepth].map(v=>officeFrame.q(u,v)))
const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1])
const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
/** Top-down colour in metres. Positions use the same basis as the two
 * reflected rows. Preserve islands and paving cutouts when filling a ring. */
export function officeMaps(data:Campus,trees:Plant[],atlas:T.Texture){
  const canvas=document.createElement('canvas')
  canvas.width=fieldWidth
  canvas.height=fieldDepth
  const ctx=canvas.getContext('2d')!
  ctx.translate(fieldWidth/2,0)
  ctx.fillStyle='#2e5146'
  ctx.fillRect(-fieldWidth/2,0,fieldWidth,fieldDepth)
  const colours:Partial<Record<Layer,string>>={water:'#345c68',curb:'#61676b',road:'#3a4349',path:'#5f6566',plaza:'#616c77'}
  for(const a of data.areas){
    const colour=colours[a.id==='mingyuan-drive'?'plaza':a.layer]
    if(!colour)continue
    // Skip areas entirely outside the square, before converting the holes.
    const path=a.plan[0]
    if(path.every(([x])=>x<x0)||path.every(([x])=>x>x1)||
      path.every(([,z])=>z<z0)||path.every(([,z])=>z>z1))continue
    ctx.fillStyle=colour
    ctx.beginPath()
    for(const ring of a.plan){
      const [x,z]=officeFrame.local(ring[0])
      ctx.moveTo(x,z)
      for(let i=1;i<ring.length;i++){
        const [u,v]=officeFrame.local(ring[i])
        ctx.lineTo(u,v)
      }
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
  // Contact shade stays under each crown in all weather.
  for(const [x,z,h,k] of trees){
    if(k>=6||x<x0-h||x>x1+h||z<z0-h||z>z1+h)continue
    const [u,v]=officeFrame.local([x,z])
    const radius=h*(k===2 ? .213 : .47)
    if(Math.abs(u)>fieldWidth/2+radius||v<0||v>fieldDepth+radius)continue
    const shade=ctx.createRadialGradient(u,v,0,u,v,radius)
    shade.addColorStop(0,'rgba(4,18,22,.84)')
    shade.addColorStop(.47,'rgba(4,18,22,.43)')
    shade.addColorStop(1,'rgba(4,18,22,0)')
    ctx.fillStyle=shade
    ctx.fillRect(u-radius,v-radius,2*radius,2*radius)
  }
  const field=new T.CanvasTexture(canvas)
  field.colorSpace=T.SRGBColorSpace
  field.name='明远楼 · 入口玻璃里的广场'
  return {squareTrees:{value:officeTrees(trees,atlas)},squareField:{value:field}}
}

export const officeLocal=/* glsl */`
vec3 officeAxes(vec3 r){
  const vec2 u=vec2(${Math.cos(officeYaw).toFixed(8)},${(-Math.sin(officeYaw)).toFixed(8)});
  return vec3(dot(r.xz,u),r.y,dot(r.xz,vec2(-u.y,u.x)));
}
vec3 officePosition(vec3 p){
  return officeAxes(p-vec3(${officeOrigin[0]},0.,${officeOrigin[1]}));
}
`

export const officeGlass=linkGlass+'\n'+officePanes

export const officeSpill=/* glsl */`
vec3 officeLights(vec3 pos){
  vec3 p=officePosition(pos);
  if(p.z<-.93||p.y>9.2)return vec3(0.);
  float facade=1.-smoothstep(6.4,9.3,abs(p.x-7.73));
  float distanceZ=max(0.,p.z-2.29);
  float entry=facade*exp(-.022*distanceZ*distanceZ)*(.28+.72*(1.-smoothstep(2.13,7.14,p.y)));
  float pool=exp(-.32*pow(abs(p.z-5.82),2.))*exp(-.069*pow(abs(p.x-7.81),2.));
  vec2 street=p.xz-vec2(${lampU},${(lampV+.72).toFixed(2)});
  float silver=exp(-.038*dot(street,street))*(1.-smoothstep(5.48,8.11,p.y));
  float beam=0.;
  if(p.z>4.&&p.y<2.3){
    vec2 off;
    ${uplights.map(x=>'off=p.xz-vec2('+x+',8.52);beam+=exp(-.65*dot(off,off));').join('\n    ')}
  }
  return (entry*.516+pool*.093)*vec3(1.,.693,.382)
    +silver*vec3(.184,.162,.115)+beam*vec3(.142,.123,.094);
}
`
