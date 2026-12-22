import {bridgeYaw,bridgeLinks,crossingHalfSpan,bridgeSill} from '../model/axialPlan'
import {casePoint,forePosts,gripY,mast,railAxis,railBars} from '../model/bridgeHardware'
import {daylight} from './twilight'
import type {Vec} from '../core/types'

// Orthographic projection onto the two decks. Work in bridge metres, in
// directions +u and -v, relative to a southern pole. The sun is fixed in
// the sunny preset. Do not use its shadows under the night or dusk sky.
const co=Math.cos(bridgeYaw),si=Math.sin(bridgeYaw)
export const along=(daylight.x*co-daylight.z*si)/daylight.y
export const across=(daylight.x*si+daylight.z*co)/daylight.y
type Pair=[number,number]
const project=([x,y,inward]:Vec):Pair=>[x-y*along,inward+y*across]
const f=(n:number)=>n.toFixed(6)
const vec=(p:Pair)=>'vec2('+p.map(f).join(',')+')'
const min=(values:string[])=>values.reduce((a,b)=>'min('+a+','+b+')')

// Supporting lines of the eight projected corners of the tilted lamp
// housing. Keep only exposed edges, pointing their normals outwards.
// No hull search, array indexing or lamp loop in the pixel shader.
const corners=[-.139,.149].flatMap(h=>[0,1,2,3].map(i=>project(casePoint(i,h))))
export const boxEdges=corners.flatMap(([x,y])=>corners.flatMap(([u,v])=>{
  const length=Math.hypot(u-x,v-y)
  if(length<1e-7)return []
  const a=(v-y)/length,b=(x-u)/length,c=a*x+b*y
  if(corners.some(([s,t])=>a*s+b*t>c+1e-7))return []
  return [{a,b,c}]
}))
const housing=boxEdges.map(({a,b,c})=>'dot(q,'+vec([a,b])+')-('+f(c)+')')
  .reduce((a,b)=>'max('+a+','+b+')')
const crossing=min(bridgeLinks.map(u=>'abs(s-('+f(u)+'))'))
const stud=min(forePosts.map(u=>'abs(t-('+f(u)+'))'))
const bars=min(railBars.map(h=>'abs(d-'+f(h*across)+')'))

export const bridgeSun=/* glsl */`
float thinBar(float d,float radius,float blur){
  float extent=radius+blur;
  return (1.-smoothstep(max(0.,radius-blur),extent,d))*min(1.,radius/blur);
}
float beamShade(vec2 p,vec2 a,vec2 b,vec2 radii,float blur){
  vec2 ab=b-a;
  float h=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
  return thinBar(length(p-a-ab*h),mix(radii.x,radii.y,h),blur);
}
float lampCell(float s){
  return ${f(mast.first)}-${f(mast.pitch)}*clamp(floor((${f(mast.first)}-s)/${f(mast.pitch)}+.5),0.,${f(mast.count-1)});
}
float deckShade(vec3 point,float sky){
  // Shift the receiver as well as the caster. The patterned squares sit
  // thirteen millimetres above the granite strips between them.
  vec2 p=bridgeUV(point)-vec2(${f(along)},${f(across)})*(point.y-${f(bridgeSill)});
  vec2 pixel=max(fwidth(p),vec2(.001));
  if(sky<.001||point.y<.17||point.y>.2||p.x< -379.||p.x>.01)return 0.;
  float d=p.y>0.?${f(railAxis)}-p.y:-3.33-p.y;
  float weight=sky*(1.-smoothstep(32.,61.,distance(point,cameraPosition)));
  if(d<.04||d>3.46||weight<.001)return 0.;
  float cover=0.;
  if(d<.81){
    // Intersect the light ray with the uprights. Across the inner
    // openings the rail ends 12 cm into each cross-bridge.
    float s=p.x+d*${f(along/across)};
    float gap=p.y<0.?${crossing}:${f(crossingHalfSpan+1)};
    if(gap>${f(crossingHalfSpan-.12)}&&s<0.){
      float w=.008+.47*pixel.y;
      cover=thinBar(${bars},${f(.021*Math.hypot(1,across))},w);
      cover=max(cover,thinBar(abs(d-${f(gripY*across)}),${f(.055*Math.hypot(1,across))},w+.004));
      if(p.y>0.){
        float t=s-lampCell(s);
        float post=thinBar(${stud},.196,.025+.47*(pixel.x+pixel.y*${f(along/across)}));
        cover=max(cover,post*(1.-smoothstep(.56,.632,d)));
      }
    }
    // The top of the stone kerb projects a very short shadow.
    if(gap>${f(crossingHalfSpan-.12)}&&p.x> -378.84)
      cover=max(cover,1.-smoothstep(.193-.54*pixel.y,.198+.54*pixel.y,d));
  }
  if(p.y>0.){
    vec2 q=vec2(p.x-lampCell(p.x),${f(mast.v)}-p.y);
    float pen=.012+.44*(.426*pixel.x+.904*pixel.y);
    cover=max(cover,beamShade(q,${vec(project([0,.17,0]))},${vec(project([0,mast.height,0]))},vec2(.073,.055),pen));
    if(q.y>1.93&&q.x< -3.64){
      float soft=.028+.48*max(pixel.x,pixel.y);
      float panel=${housing};
      cover=max(cover,1.-smoothstep(-soft,soft,panel));
      cover=max(cover,beamShade(q,${vec(project([0,mast.arm,0]))},${vec(project([0,mast.arm+.074,.627]))},vec2(.046),.018+.5*pixel.x));
    }
  }
  return weight*cover;
}
`
