import type {Texture,Vector3} from 'three'
import {gateFrame,eastGateCenter} from '../model/axialPlan'
import {archWells} from '../model/archGardenPlan'
import {daylight,sunrise} from './twilight'

// The unused upper right strip of the plaza atlas contains two orthographic
// projections at the plane of the arch. Directions are expressed in metres
// of displacement per metre of height above the ground.
const front=2.08,centre=960,scale=10
function light(sun:Vector3,y:number){
  const [x,z]=eastGateCenter
  const [u,v]=gateFrame.local([x+sun.x/sun.y,z+sun.z/sun.y])
  const length=Math.hypot(u,v)
  return {u,v,y,across:length/v,lean:u/(length*v)}
}
export const archSuns=[light(daylight,264),light(sunrise,648)] as const
type Sun=typeof archSuns[number]

export function onGate(s:Sun,u:number,v:number,h:number){
  // Points along one light ray share an atlas location, including a ray
  // that grazes the vault and hits the opposite face of the same opening.
  const t=(v-front)/s.v
  return [centre+scale*(u-t*s.u),s.y-scale*(h-t)]
}

export function paintGateTrees(ctx:CanvasRenderingContext2D,texture:Texture){
  const img=texture.image as HTMLImageElement,tile=img.width/4
  for(const sun of archSuns){
    ctx.save()
    ctx.setTransform(1,0,0,1,0,0)
    const top=sun.y-248
    ctx.beginPath()
    ctx.rect(784,top,352,352)
    ctx.clip()
    ctx.clearRect(784,top,352,352)
    for(const {u,v,h,kind,width,sparse} of archWells){
      if(v<=2.39)continue
      const [x,y]=onGate(sun,u,v,0)
      const span=h*width*(kind===4?.78:.965)
      ctx.save()
      ctx.setTransform(scale*sun.across,-scale*sun.lean,0,scale,x,y)
      // Width runs perpendicular to the sun in plan. Exclude portions of
      // a crown behind the front mouldings even if the stem is in front.
      const edge=(2.39-v)*Math.hypot(sun.u,sun.v)/-sun.u
      if(edge> -span/2){
        ctx.beginPath()
        ctx.rect(edge,-h,span,h)
        ctx.clip()
      }
      ctx.globalAlpha=sparse?.43:.91
      ctx.drawImage(img,kind%4*tile,Math.floor(kind/4)*tile,tile,tile,-span/2,-h,span,h)
      ctx.restore()
    }
    ctx.globalCompositeOperation='source-in'
    ctx.fillStyle='#000'
    ctx.fillRect(784,top,352,352)
    ctx.globalCompositeOperation='destination-over'
    ctx.fillStyle='#fff'
    ctx.fillRect(784,top,352,352)
    ctx.restore()
  }
}

const vector=({u,v,y}:Sun)=>'vec3('+(u/v).toFixed(7)+','+(1/v).toFixed(7)+','+y+'.)'
export const gateTreeLight=/* glsl */`
uniform sampler2D archMap;
float gateTransmission(vec3 q,float clearDay,float dawnHere){
  float strength=max(clearDay,dawnHere);
  if(strength<.001||abs(q.x)>10.71||abs(q.z)>2.39||q.y<.04||q.y>12.5)return 1.;
  vec3 axis=dawnHere>.5?${vector(archSuns[1])}:${vector(archSuns[0])};
  vec2 spot=q.xy-(q.z-${front})*axis.xy;
  vec2 uv=(vec2(${centre}.,1116.-axis.z)+${scale}.*spot)/vec2(1152.,1116.);
  float cover=1.-textureLod(archMap,uv,.52).r;
  return 1.-.94*strength*cover;
}
`
