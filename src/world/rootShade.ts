import * as T from 'three'
import {shuimingFront,understorey} from '../model/shuimingPlan'
import {archTree} from '../model/archGardenPlan'
import type {Plant} from './planting'
import {daylight} from './twilight'

// The 1 m campus light map contains the broad canopy, not the contact
// between the bottom of a trunk and the ground. A walking view needs
// finer sampling only in its immediate surroundings.
const span=48, step=8, density=8, size=span*density
const pad=3
const labStems:Plant[]=understorey.fans.map(([u,v,h])=>[...shuimingFront.q(u,v),h,0])
const dx=daylight.x/Math.hypot(daylight.x,daylight.z)
const dz=daylight.z/Math.hypot(daylight.x,daylight.z)

type Tile={shrubs?:Plant[]}
type Scale=(x:number,z:number)=>number
type Source={trees:Map<string,Plant[]>,tiles:Map<string,Tile>,base:Scale,scale:Scale}
const fall=(s:number)=>s<0?1:s>=1?0:1-s*s*(3-2*s)

function patch(){
  const tex=new T.DataTexture(new Uint8Array(4*size*size),size,size)
  tex.name='近处植株 · 树脚与草地'
  tex.magFilter=tex.minFilter=T.LinearFilter
  return tex
}

export class RootShade{
  readonly field={plantPatch:{value:null as T.DataTexture|null},plantFrame:{value:new T.Vector4(0,0,0,0)}}
  private source?:Source
  private dirty=true
  configure(source:Source){this.source=source;this.dirty=true}
  invalidate(){this.dirty=true}
  update(eye:T.Vector3,shrubs:boolean){
    const {plantFrame,plantPatch}=this.field,frame=plantFrame.value
    if(!this.source||eye.y>=19){
      frame.z=0
      if(eye.y>54&&plantPatch.value){
        plantPatch.value.dispose()
        plantPatch.value=null
      }
      return
    }
    const x=step*Math.round(eye.x/step),z=step*Math.round(eye.z/step)
    frame.z=1
    frame.w=+shrubs
    if(plantPatch.value&&!this.dirty&&frame.x===x&&frame.y===z)return
    frame.x=x;frame.y=z
    const texture=plantPatch.value??=patch()
    const pixels=texture.image.data
    pixels.fill(0)
    const {trees,tiles,base,scale}=this.source
    const half=span/2+pad
    const stamp=(group:Plant[]|undefined,bush:boolean,stem=0)=>{
      if(!group)return
      for(const [a,b,h] of group){
        if(Math.abs(a-x)>half||Math.abs(b-z)>half||Math.abs(base(a,b))>.145)continue
        // Gate trunks start below a raised turf mound to avoid a gap.
        // Its rim and trunk shadow are already drawn in the plaza map.
        if(!bush&&archTree(a,b))continue
        // Positions are in the campus frame. Remapping the camera changes
        // the texel indices by whole numbers and leaves the samples fixed.
        const u=(a-x)*density+size/2-.5,v=(b-z)*density+size/2-.5
        const trunk=stem||Math.min(.29,Math.max(.074,h*scale(a,b)*.011))
        const width=Math.max(.39,Math.min(1.75,bush?h*.76:trunk*4.8+.29))
        const side=bush?width:Math.max(width,2.41)
        const phase=a*5.13+b*3.47
        for(let j=Math.max(0,Math.ceil(v-side*density));j<=Math.min(size-1,v+side*density);j++){
          for(let i=Math.max(0,Math.ceil(u-side*density));i<=Math.min(size-1,u+side*density);i++){
            const k=4*(j*size+i),s=(i-u)/density,t=(j-v)/density
            const q=s*s+t*t
            if(q<width*width){
              const r=Math.sqrt(q)
              if(bush){
                pixels[k+3]=Math.max(pixels[k+3],Math.round(211*fall(r/width)))
                continue
              }
              const foot=.59*fall((r-.76*trunk)/(trunk+.178))+.33*fall(r/width)
              pixels[k]=Math.max(pixels[k],Math.round(255*foot))
              const soil=r+.045*Math.sin(19*s+phase)*Math.cos(23*t)+.063*Math.sin(8*t+phase+5*s)
              pixels[k+1]=Math.max(pixels[k+1],Math.round(255*fall((soil-trunk-.047)/(.23+.76*trunk))))
            }
            if(bush)continue
            // Only the first part of the sunny projection is thin enough
            // to need this. The campus light map supplies the crown.
            const along=-s*dx-t*dz,across=Math.abs(t*dx-s*dz)
            if(along<=0||along>(stem?h*.83:2.22)||across>trunk+.29)continue
            const shadow=fall((across-.52*trunk)/(.13+.083*along))*
              fall(Math.max(0,(along-.62)/1.6))
            pixels[k+2]=Math.max(pixels[k+2],Math.round(210*shadow))
          }
        }
      }
    }
    for(let i=Math.floor((x-half)/320);i<=Math.floor((x+half)/320);i++)
      for(let j=Math.floor((z-half)/320);j<=Math.floor((z+half)/320);j++){
        const key=i+'_'+j
        stamp(trees.get(key),false)
        stamp(tiles.get(key)?.shrubs,true)
      }
    stamp(labStems,false,.16)
    this.dirty=false
    texture.needsUpdate=true
  }
}

export const rootLight=/* glsl */`
uniform sampler2D plantPatch;
uniform vec4 plantFrame;
vec3 plantFoot(vec3 p,bool lawn,float sun){
  if(plantFrame.z==0.||abs(p.y)>.18)return vec3(1.);
  vec3 eye=p-cameraPosition;
  float d=dot(eye,eye);
  if(d>=324.)return vec3(1.);
  vec2 uv=(p.xz-plantFrame.xy)*(1./48.)+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.49)return vec3(1.);
  vec4 local=textureLod(plantPatch,uv,0.);
  float contact=max(local.r,local.a*plantFrame.w);
  vec3 base=lawn?mix(vec3(1.),vec3(1.21,.485,.548),local.g):vec3(1.);
  vec3 lit=mix(vec3(1.),vec3(.396,.508,.66),local.b*sun);
  vec3 dim=base*lit*(1.-.915*contact);
  return mix(dim,vec3(1.),max(smoothstep(121.,324.,d),smoothstep(.114,.18,abs(p.y))));
}
`
