import * as T from 'three'
import type {Ring} from '../core/types'

type Roads=[number,Ring][]
const W=1300,H=950,step=4

// The road class is encoded as an estimated width in context.json.
// This is a pattern of light on the ground, not surveyed lamp positions.
// Carry distance through the bends instead of restarting on each chord.
export function alongStreets(roads:Roads,add:(x:number,z:number,power:number)=>void){
  for(const [width,path] of roads){
    if(width<5||path.length<2)continue
    const wide=width>=10
    const spacing=wide?32:width>=7?38:44
    const strength=wide?.96:width>=7?.57:width>=6?.36:.15
    const length=(i:number)=>Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
    let total=0
    for(let i=1;i<path.length;i++)total+=length(i)
    const count=Math.round(total/spacing)
    if(!count)continue
    const pitch=total/count
    let walked=0,j=0
    for(let i=1;i<path.length&&j<count;i++){
      const d=length(i)
      if(!d)continue
      const [x,z]=path[i-1]
      const dx=(path[i][0]-x)/d,dz=(path[i][1]-z)/d
      while(j<count&&(j+.5)*pitch<=walked+d){
        const t=(j+.5)*pitch-walked
        const offset=(j%2?1:-1)*width*.27
        add(x+dx*t-dz*offset,z+dz*t+dx*offset,strength)
        j++
      }
      walked+=d
    }
  }
}

/** Stamp a tight pool and a softer verge into a single-channel buffer.
 * The roads are already present. No lamp meshes or external image.
 * DataTexture has flipY=false, so the first row is negative world Z. */
export function streetField(roads:Roads){
  const pixels=new Uint8Array(W*H)
  // Reuse 1 m centres within a 4 m texel. Precompute the soft profile
  // once for each road class instead of evaluating it per pixel per lamp.
  const kernels=new Map<number,Uint8Array>()
  alongStreets(roads,(x,z,strength)=>{
    const u=Math.round(x+W*step/2-step*.5),v=Math.round(z+H*step/2-step*.5)
    const sx=u&3,sz=v&3
    const key=100*strength*16+sz*4+sx
    let stamp=kernels.get(key)
    if(!stamp){
      stamp=new Uint8Array(14*14)
      let at=0
      for(let j=-6;j<=7;j++)for(let i=-6;i<=7;i++){
        const r=(i*step-sx)**2+(j*step-sz)**2
        // Broader, slightly fainter pools on the major roads. Keep
        // the interval between poles readable at the aerial pixel size.
        const profile=strength>.8?.46*Math.exp(-r/68)+.365*Math.exp(-r/336):
          .732*Math.exp(-r/51)+.268*Math.exp(-r/222)
        stamp[at++]=255*strength*profile
      }
      kernels.set(key,stamp)
    }
    const x0=(u>>2)-6,z0=(v>>2)-6
    const first=Math.max(0,-x0),end=Math.min(14,W-x0)
    const last=Math.min(14,H-z0)
    for(let j=Math.max(0,-z0);j<last;j++){
      let p=(z0+j)*W+x0+first,k=14*j+first
      // At junctions do not add the same light twice.
      for(let i=first;i<end;i++,p++,k++)if(stamp[k]>pixels[p])pixels[p]=stamp[k]
    }
  })
  const light=new T.DataTexture(pixels,W,H,T.RedFormat)
  light.name='周边道路 · 夜间路面估算'
  light.magFilter=T.LinearFilter
  light.minFilter=T.LinearMipmapLinearFilter
  light.generateMipmaps=true
  light.needsUpdate=true
  return light
}

export class StreetLight {
  readonly map={value:null as T.DataTexture|null}
  roads?:Roads
  update(y:number,night:boolean){
    if(!night||y<121){
      this.map.value?.dispose()
      this.map.value=null
    }else if(y>=142&&!this.map.value&&this.roads){
      this.map.value=streetField(this.roads)
    }
  }
}
