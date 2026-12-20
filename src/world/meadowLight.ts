import * as T from 'three'
import type {Campus} from '../core/types'
import {bankPlants} from '../model/bankPlants'
import {shoreSlopes} from '../model/shore'
import {daylight} from './twilight'

// The south meadow is smaller than one detail tile. The campus light map
// stores one sample per metre and cannot resolve these short stems.
const west=-242,southStart=86,width=128,depth=64,scale=4
const w=width*scale,h=depth*scale
export function meadowShade(data:Campus){
  const pixels=new Uint8Array(w*h*2)
  function stamp(x:number,z:number,r:number,opacity:number,channel:number){
    const u=(x-west)*scale-.5,v=(z-southStart)*scale-.5
    const radius=r*scale
    for(let b=Math.max(0,Math.ceil(v-radius));b<=Math.min(h-1,v+radius);b++){
      for(let a=Math.max(0,Math.ceil(u-radius));a<=Math.min(w-1,u+radius);a++){
        const f=1-((a-u)**2+(b-v)**2)/(radius*radius)
        if(f<=0)continue
        const k=(b*w+a)*2+channel
        pixels[k]+=Math.round((255-pixels[k])*opacity*f*f)
      }
    }
  }
  const field=shoreSlopes(data).find(s=>s.profile.seed===1)!
  for(const [x,,z,size,,,,type] of bankPlants(field)){
    if(z<southStart+2)continue
    const bush=type<3
    const r=.17+size*(bush?.94:.72)
    stamp(x,z,r,bush?.68:.48,0)
    const d=size*.59/daylight.y
    stamp(x-daylight.x*d,z-daylight.z*d,r*1.15,bush?.76:.5,1)
  }
  const texture=new T.DataTexture(pixels,w,h,T.RGFormat)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipMapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export const meadowLight=/* glsl */`
uniform sampler2D meadow;
float grassShade(vec2 point,float sunlight){
  vec2 uv=(point-vec2(${west}.,${southStart}.))/vec2(${width}.,${depth}.);
  vec2 shade=texture2D(meadow,uv).rg;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>=.5)return 1.;
  return (1.-.55*shade.r)*(1.-.64*sunlight*shade.g);
}`
