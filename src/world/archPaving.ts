import * as T from 'three'
import {seeded} from '../core/geometry'
import {archBands,archWells,archStones} from '../model/archGardenPlan'
import {eastGateCenter,gateFrame,gateYaw} from '../model/axialPlan'
import {entranceShade,porchLight} from './entryShade'
import {daylight} from './twilight'
import {paintGateTrees} from './archCanopy'

/** Six stone lengths and ten courses fit the five-metre square. A canvas
 * starts at the top, so the first masonry row is the last canvas row. */
export const courseSpan=5
export function archCourses(map:T.Texture){
  map.repeat.setScalar(1/courseSpan)
  const [a,b]=gateFrame.local([0,0])
  map.rotation=-gateYaw
  map.offset.set((a+25/3)/courseSpan,(b-2.49)/courseSpan)
  map.updateMatrix()
}

export function granite(ctx:CanvasRenderingContext2D,n:number){
  const random=seeded(3816)
  const w=n/6,h=n/10
  ctx.fillStyle='#918675'
  ctx.fillRect(0,0,n,n)
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){
    const x0=(i-(1-j%2)*.5)*w,y=j*h
    const value=235+Math.round((random()+random()-1)*22)
    const warmth=Math.round((random()-.5)*11)
    const face='rgb('+[value+warmth,value,value-warmth].join(',')+')'
    for(const x of x0<0?[x0,x0+n]:[x0]){
      ctx.fillStyle=face
      ctx.fillRect(x+.43,y+.49,w-.85,h-.98)
      ctx.fillStyle='rgba(255,255,239,.65)'
      ctx.fillRect(x+.75,y+.57,w-1.55,.65)
      ctx.fillRect(x+.58,y+.57,.61,h-1.4)
      ctx.fillStyle='rgba(88,73,67,.12)'
      ctx.fillRect(x+.9,y+h-1.27,w-1.8,.78)
    }
  }
  const im=ctx.getImageData(0,0,n,n)
  for(let i=0;i<im.data.length;i+=4){
    const fleck=random(),tone=(random()+random()-1)*18-(fleck<.008?55:0)
    for(let k=0;k<3;k++)im.data[i+k]+=tone
  }
  ctx.putImageData(im,0,0)
}

/** A single local texture for short-range contact, projected tree shapes
 * and discoloured stone. R = ambient, G = sunlight, B = clean surface.
 * No downloaded mask. The source is the existing cutout atlas. */
export function archShade(trees:T.Texture){
  const c=document.createElement('canvas')
  // Keep the original 768 x 768 arch tile at its native resolution.
  // Below it, the wider street-front strip uses nine pixels per metre.
  c.width=1152
  c.height=1116
  // Hundreds of small darken operations. Rasterise once on the CPU before upload.
  const ctx=c.getContext('2d',{willReadFrequently:true})!
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,768,768)
  ctx.clip()
  const img=trees.image as HTMLImageElement,tile=img.width/4
  const [x,z]=eastGateCenter
  const [du,dv]=gateFrame.local([x-daylight.x/daylight.y,z-daylight.z/daylight.y])
  const inv=1/Math.hypot(du,dv)
  // In canvas space one metre runs across 12 pixels, v increasing down.
  ctx.setTransform(12,0,0,12,384,192)
  for(const {u,v,h,kind:k,width,sparse} of archWells){
    const span=h*width*(k===4?.78:.965)
    ctx.save()
    ctx.globalAlpha=sparse?.42:.84
    ctx.translate(u,v)
    ctx.transform(-dv*inv,du*inv,-du,-dv,0,0)
    ctx.drawImage(img,k%4*tile,Math.floor(k/4)*tile,tile,tile,-span/2,-h,span,h)
    ctx.restore()
  }
  ctx.globalCompositeOperation='source-in'
  ctx.fillStyle='rgb(255,62,255)'
  ctx.fillRect(-32,-16,64,64)
  ctx.globalCompositeOperation='destination-over'
  ctx.fillStyle='white'
  ctx.fillRect(-32,-16,64,64)
  ctx.globalCompositeOperation='multiply'
  function patch(u:number,v:number,r:number,inner:number,tone:string){
    const gradient=ctx.createRadialGradient(u,v,inner,u,v,r)
    gradient.addColorStop(0,tone)
    gradient.addColorStop(1,'white')
    ctx.fillStyle=gradient
    ctx.fillRect(u-r,v-r,2*r,2*r)
  }
  for(const {u,v,r} of archWells){
    patch(u,v,r+.24,r-.044,'rgb(87,255,124)')
    patch(u-.24,v+.18,r+1.06,r*.65,'rgb(255,255,18)')
  }
  for(const [u,v] of archStones){
    patch(u+.367*du,v+.367*dv,.446,.207,'rgb(255,79,255)')
    patch(u,v,.486,.276,'rgb(54,247,231)')
  }
  // Thin contact shadows beneath pier skirts, pots and sloping books.
  function contact(u:number,v:number,w:number,d:number){
    for(let j=0;j<6;j++){
      const e=.033+j*.044
      ctx.fillStyle='rgb(222,255,245)'
      ctx.fillRect(u-w/2-e,v-d/2-e,w+2*e,d+2*e)
    }
  }
  for(const s of [-1,1]){
    contact(18.64*s,-1.24,10.48,2.22)
    contact(22.29*s,8.31,10.48,2.22)
    for(const [u,w] of [[3.47,3.14],[9.71,1.74]]){
      contact(u*s,0,w,4.7)
      contact(u*s,2.755,w,.7)
    }
  }
  ctx.restore()
  ctx.fillStyle='#fff'
  ctx.fillRect(768,0,384,768)
  ctx.fillRect(0,768,1152,348)
  entranceShade(ctx,du,dv)
  paintGateTrees(ctx,trees)
  const texture=new T.CanvasTexture(c)
  texture.anisotropy=2
  return texture
}

const tx=Math.cos(gateYaw).toFixed(8),tz=(-Math.sin(gateYaw)).toFixed(8)
export const archGround=porchLight+/* glsl */`
uniform sampler2D archMap;
vec2 archLocal(vec3 p){
  vec2 rel=p.xz-vec2(${eastGateCenter.join(',')});
  vec2 axis=vec2(${tx},${tz});
  return vec2(dot(rel,axis),dot(rel,vec2(-axis.y,axis.x)));
}
// Distance to the centreline of the two strips and their return.
// Blend the gloss across one pixel, including at the inside corners.
float archPolish(vec3 p){
  vec2 q=archLocal(p);
  float u=abs(q.x),v=q.y-${archBands.bend.toFixed(3)};
  float outer=${archBands.outer.toFixed(3)},inner=${archBands.near.toFixed(3)};
  float a=max(abs(u-inner),v),b=max(abs(u-outer),-v);
  float edge=min(min(a,b),max(abs(v),max(outer-u,u-inner)))-${(archBands.width/2).toFixed(3)};
  float aa=max(.001,min(.24,abs(fwidth(edge))*.5));
  float extent=step(${archBands.back.toFixed(3)},q.y)*step(q.y,${archBands.front.toFixed(3)});
  return extent*(1.-smoothstep(-aa,aa,edge));
}
// The horizontal stone reflects a little sky even when the solar disc
// misses it. At a grazing angle the bright part of the horizon shifts
// with the eye and the same low western light that illuminates the arch.
uniform vec3 groundSky,groundBeam;
vec3 archHaze(vec3 eye,vec3 light,float strip,float wet,float cover){
  float f=1.-clamp(eye.y,0.,1.);
  float low=1.-smoothstep(.08,.38,light.y);
  float horizon=smoothstep(.47,.98,dot(vec3(-eye.x,eye.y,-eye.z),light));
  vec3 sky=groundSky*.009+groundBeam*(.032*low*horizon*(1.-cover));
  return sky*strip*f*f*f*(1.-wet);
}
vec3 plazaShade(vec3 p){
  vec2 q=archLocal(p);
  vec2 pixel=q.y<47.?vec2(384.,192.)+12.*q:vec2(576.,348.)+9.*q;
  return texture2D(archMap,vec2(pixel.x,1116.-pixel.y)/vec2(1152.,1116.)).rgb;
}
vec2 archContact(vec2 shade,vec2 cover){
  return vec2(mix(1.,shade.r,.42)*(.48+.52*cover.r),min(.71+.29*shade.g,cover.g));
}
`
export const archFloor=/* glsl */`
  vec3 cover=plazaShade(vCampusPos);
  float moss=smoothstep(.27,.77,detail+.27*(texture2D(noiseMap,uvWorld*.007).r-.54))*(1.-cover.b);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.91,.32),moss);
  sh.rg=archContact(sh.rg,cover.rg);
`
