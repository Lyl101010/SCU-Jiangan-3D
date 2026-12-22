import * as T from 'three'
import {loadMap} from '../core/assets'

/** Late and optional. The campus view and ordinary walking do not need
 * the surrounding district's land cover. Keep the two thresholds apart
 * to avoid thrashing on wheel events at the boundary. */
export class District {
  readonly field={value:null as T.Texture|null}
  private high=false
  private loading=false
  private missed=false
  get pending(){return this.high&&this.loading}
  constructor(private fetch=()=>loadMap('district.webp'),private deadline=14000){}
  detail(y:number,redraw:()=>void){
    if(y<121){
      this.high=this.missed=false
      this.field.value?.dispose()
      this.field.value=null
      return
    }
    if(y<142)return
    this.high=true
    if(this.loading||this.field.value||this.missed)return
    this.loading=true
    let expired=false
    const miss=()=>{
      expired=true
      this.loading=false
      this.missed=this.high
      if(this.high)redraw()
    }
    const timer=setTimeout(miss,this.deadline)
    this.fetch().then(tex=>{
      if(expired){tex.dispose();return}
      clearTimeout(timer)
      this.loading=false
      if(!this.high){tex.dispose();return}
      tex.name='周边街区 · 绿量、日影和墙脚'
      tex.anisotropy=1
      this.field.value=tex
      redraw()
    },()=>{
      clearTimeout(timer)
      if(!expired)miss()
    })
  }
}

// One texel covers four metres. Zero blue protects the surveyed campus.
// The red channel is the vegetation index. Green carries the projection
// of the nearby buildings for the sunny preset. Blue stores contact shade.
export const districtLight=/* glsl */`
uniform sampler2D districtMap;
vec3 districtScale(vec2 pos,float direct,float groundCover){
  float altitude=smoothstep(145.,314.,cameraPosition.y);
  if(altitude<=.001)return vec3(1.);
  vec2 p=pos/vec2(5200.,-3800.);
  vec3 q=texture2D(districtMap,p+.5).rgb;
  float city=smoothstep(.172,.494,q.b)*altitude;
  float inside=1.-smoothstep(.455,.501,max(abs(p.x),abs(p.y)));
  float cover=smoothstep(.028,.884,q.r);
  vec3 summer=mix(vec3(1.247,.695,1.532),vec3(.307,.433,.496),cover);
  vec3 tint=mix(vec3(1.),summer,groundCover);
  vec3 shadow=vec3(1.)-vec3(1.04,.882,.582)*direct*clamp(1.-q.g,0.,.55);
  float ambient=clamp(q.b,.59,1.);
  return mix(vec3(1.),tint*shadow*ambient,city*inside);
}
`
export const districtSun='(1.-max(max(dawn,twilight),max(night,clouds)))'
