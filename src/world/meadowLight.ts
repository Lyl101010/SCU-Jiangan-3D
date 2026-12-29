import * as T from 'three'
import type {Campus} from '../core/types'
import {bankPlants,type BankPlant} from '../model/bankPlants'
import {shoreSlopes} from '../model/shore'
import {hillBeds} from '../model/hillBeds'
import {frame} from '../model/api'
import {hillFrame,hillSpec,hillYaw} from '../model/hillPlan'
import {afternoonSun,daylight} from './twilight'

// Keep the reading room, the hill and the west bank in one two-channel
// map. Each region uses a different scale, with the long axis across it.
const west=-242,southStart=86,width=128,depth=64,scale=4
const w=width*scale,h=depth*scale
const north=-109,left=-628,sw=16,sh=10
// The two halves here receive light from opposite sides of the lake.
const bendX=-374,bendZ=42,bendW=16,bendD=36
const bl=w/bendD,bs=h/2/bendW
function* bendPlants(data:Campus){
  for(const bank of shoreSlopes(data))
    if([22,23,25,26].includes(bank.profile.seed))yield* bankPlants(bank)
}
export function meadowShade(data:Campus,fringe:Iterable<BankPlant>=bendPlants(data)){
  const pixels=new Uint8Array(w*h*6)
  function dot(u:number,v:number,ru:number,rv:number,amount:number,channel:number,y0:number,rows=h){
    for(let b=Math.max(0,Math.ceil(v-rv));b<=Math.min(rows-1,v+rv);b++){
      for(let a=Math.max(0,Math.ceil(u-ru));a<=Math.min(w-1,u+ru);a++){
        const f=1-((a-u)/ru)**2-((b-v)/rv)**2
        if(f<=0)continue
        const k=((y0+b)*w+a)*2+channel
        pixels[k]+=Math.round((255-pixels[k])*amount*f*f)
      }
    }
  }
  const stamp=(x:number,z:number,r:number,opacity:number,channel:number)=>
    dot((x-west)*scale-.5,(z-southStart)*scale-.5,r*scale,r*scale,opacity,channel,0)
  const banks=shoreSlopes(data)
  const field=banks.find(s=>s.profile.seed===1)!
  for(const [x,,z,size,,,,type] of bankPlants(field)){
    if(z<southStart+2)continue
    const bush=type<3
    const r=.17+size*(bush?.94:.72)
    stamp(x,z,r,bush?.68:.48,0)
    const d=size*.59/daylight.y
    stamp(x-daylight.x*d,z-daylight.z*d,r*1.15,bush?.76:.5,1)
  }
  const foot=(x:number,z:number,r:number,opacity:number,channel:number)=>
    dot((z-north)*sw-.5,(x-left)*sh-.5,r*sw,r*sh,opacity,channel,h)
  for(const [x,,z,size,,,,k] of hillBeds()){
    const r=.037+size*.742
    const l=size*.352/daylight.y
    foot(x,z,r,k<3?.354:.21,0)
    foot(x-daylight.x*l,z-daylight.z*l,r*1.2,k<3?.483:.25,1)
  }
  // Resolve the contact line and a penumbra for the larger stones, grass
  // lamp, pole and tree trunks. The global map still supplies the crowns.
  function project(x:number,z:number,r:number,height:number){
    foot(x,z,r+.193,.836,0)
    const count=Math.ceil(5*height)
    for(let i=0;i<=count;i++){
      const t=i/count,d=t*height/daylight.y
      foot(x-daylight.x*d,z-daylight.z*d,r+.143,.595*(1-.18*t),1)
    }
  }
  for(const [u,v] of hillSpec.palms)project(...hillFrame.q(u,v),.175,4.06)
  for(const [u,v,height] of hillSpec.cycads)project(...hillFrame.q(u,v),.186,height)
  project(...hillFrame.q(hillSpec.low[0],hillSpec.low[1]),.138,.655)
  project(...hillFrame.q(hillSpec.pole[0],hillSpec.pole[1]),.081,3.4)
  for(const [u,v,yaw] of [hillSpec.slab,hillSpec.stem]){
    const tall=u===hillSpec.stem[0]
    const f=frame(hillFrame.q(u,v),hillYaw+yaw)
    for(let j=-4;j<=4;j++){
      const k=j*.25
      const [x,z]=f.q(k*(tall?.68:.886),tall?-.538:-.06)
      project(x,z,(tall?.52:.565)-.241*k*k,tall?4.14-.65*Math.abs(k+.23):.72-.233*k)
    }
  }
  // Project the clumps on either side of the stone rail. Intersect a ray
  // from the middle of each tuft with its own inclined ground plane. Bound
  // the cast near grazing incidence and fade both stamps at the atlas edge.
  const lights=[daylight,afternoonSun]
  for(const [x,y,z,size,,dx,dz,kind] of fringe){
    const u=(z-bendZ)*bl-.5,v=(x-bendX)*bs-.5
    const guard=Math.min((u-2)/bl,(w-u-3)/bl,(v-2)/bs,(h/2-v-3)/bs)
    if(guard<=0||y< -1.83)continue
    const radius=.047+size*(kind<3?.707:kind===6?.474:.584)
    const buffer=.06+size*2.07
    if(guard<=buffer)continue
    const intensity=T.MathUtils.smoothstep(guard,buffer,buffer+1.12)
    for(const [i,sun] of lights.entries()){
      const offset=h*2+i*h/2
      dot(u,v,radius*bl,radius*bs,intensity*(kind<3?.66:.49),0,offset,h/2)
      const angle=sun.y-sun.x*dx-sun.z*dz
      if(angle<=0)continue
      const t=Math.min(1.19,(kind===6?.219:.338)/angle)*size
      const alpha=intensity*(kind===6?.38:.57)*T.MathUtils.smoothstep(angle,0,.41)
      dot(u-sun.z*t*bl,v-sun.x*t*bs,radius*bl,radius*bs*1.19,alpha,1,offset,h/2)
    }
  }
  const texture=new T.DataTexture(pixels,w,h*3,T.RGFormat)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipMapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export const meadowLight=/* glsl */`
uniform sampler2D meadow;
uniform float libraryBank;
vec3 knollGrass(vec3 grass,vec2 p,sampler2D pattern){
  float r=min(distance(p,vec2(-614.,-94.)),distance(p,vec2(-366.,59.)));
  vec2 dx=dFdx(p),dz=dFdy(p);
  if(r>=24.)return grass;
  float blade=1.-smoothstep(.019,.097,max(length(dx),length(dz)));
  float mixIn=(1.-smoothstep(14.,24.,r))*blade*(p.x> -450.?.46:1.);
  vec3 grain=textureGrad(pattern,p*.18,dx*.18,dz*.18).rgb;
  vec3 flecks=textureGrad(pattern,p*.034,dx*.034,dz*.034).rgb;
  float growth=.73*grain.g+.27*flecks.r;
  vec3 hue=mix(vec3(.63,.812,.54),vec3(1.734,1.399,1.37),growth);
  hue*=vec3(.897,1.039,.821)+.617*(grain.b-.5);
  return grass*mix(vec3(1.),hue,mixIn);
}
float grassShade(vec2 point,float sunlight,float westSun){
  vec2 uv=(point-vec2(${west}.,${southStart}.))/vec2(${width}.,${depth}.);
  bool hill=point.x< -510.;
  if(hill)uv=(point.yx-vec2(${north}.,${left}.))*vec2(${sw/w},${sh/h});
  bool bank=point.x< -310.&&!hill;
  if(bank)uv=(point.yx-vec2(${bendZ}.,${bendX}.))/vec2(${bendD}.,${bendW}.);
  float row=bank?2.+.5*(uv.y+westSun):uv.y+(hill?1.:0.);
  vec2 shade=texture2D(meadow,vec2(uv.x,row/3.)).rg;
  if(bank)sunlight+=westSun;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>=.5)return 1.;
  return (1.-.55*shade.r)*(1.-.64*sunlight*shade.g);
}`

// The first terrain pass covers the whole campus, including hidden turf
// beneath streets and raised beds. Shade only the actual sloping turf and
// wells during a gesture. Mipmaps attenuate blade detail at grazing angles.
export const meadowMotion=/* glsl */`
uniform sampler2D knollNoise,meadow;
vec3 movingLawn(vec2 p,float sunlight){
  vec2 uv=(p.yx-vec2(${north}.,${left}.))*vec2(${sw/w},${sh/h});
  vec2 shade=texture2D(meadow,vec2(uv.x,(uv.y+1.)/3.)).rg;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>=.5)shade=vec2(0.);
  vec3 flecks=texture2D(knollNoise,p*.034).rgb;
  vec3 grain=texture2D(knollNoise,p*.18).rgb;
  vec3 tint=vec3(1.052,1.149,.785)+.617*(grain.b-.5);
  tint+=vec3(1.,.57,.73)*(.73*grain.g+.27*flecks.r-.5);
  float fade=1.-smoothstep(11.,22.,distance(cameraPosition.xz,p));
  return mix(vec3(1.),tint,fade)*(1.-.55*shade.r)*(1.-.64*sunlight*shade.g);
}`
