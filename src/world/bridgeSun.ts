import {bridgeYaw,bridgeLinks,crossingHalfSpan,bridgeSill} from '../model/axialPlan'
import {casePoint,forePosts,gripY,mast,railAxis,railBars} from '../model/bridgeHardware'
import {daylight,sunrise} from './twilight'
import type {Vec} from '../core/types'

// Orthographic projection in bridge metres. Use the real along/across
// angles for each preset. Do not use either under the night or dusk sky.
const co=Math.cos(bridgeYaw),si=Math.sin(bridgeYaw)
type Pair=[number,number]
const f=(n:number)=>n.toFixed(6)
const vec=(p:Pair)=>'vec2('+p.map(f).join(',')+')'
const min=(values:string[])=>values.reduce((a,b)=>'min('+a+','+b+')')
const crossing=min(bridgeLinks.map(u=>'abs(s-('+f(u)+'))'))
const stud=min(forePosts.map(u=>'abs(t-('+f(u)+'))'))
const bars=min(railBars.map(h=>'abs(d-'+f(h)+'*slope.y)'))

// Precompute support lines of the projected housing for each light.
export function deckProjection(light:typeof daylight){
  const along=(light.x*co-light.z*si)/light.y
  const across=(light.x*si+light.z*co)/light.y
  const project=([x,y,inward]:Vec):Pair=>[x-y*along,inward+y*across]
  const corners=[-.139,.149].flatMap(h=>[0,1,2,3].map(i=>project(casePoint(i,h))))
  const edges=corners.flatMap(([x,y])=>corners.flatMap(([u,v])=>{
    const length=Math.hypot(u-x,v-y)
    if(length<1e-7)return []
    const a=(v-y)/length,b=(x-u)/length,c=a*x+b*y
    if(corners.some(([s,t])=>a*s+b*t>c+1e-7))return []
    return [{a,b,c}]
  }))
  const housing=edges.map(({a,b,c})=>'dot(q,'+vec([a,b])+')-('+f(c)+')')
    .reduce((a,b)=>'max('+a+','+b+')')
  const bottom=Math.min(...corners.map(p=>p[1]),mast.arm*across)
  const extent=Math.max(...corners.map(p=>p[1]),mast.height*across)+railAxis-mast.v
  return {along,across,project,corners,edges,housing,bottom,extent}
}
const base=deckProjection(daylight),rise=deckProjection(sunrise)
const slope=(p:typeof base)=>vec([p.along,p.across])
const projected=(point:Vec)=>'mix('+vec(base.project(point))+','+vec(rise.project(point))+',morning)'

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
float deckShade(vec3 point,float sky,float morning){
  // The squares sit 13 mm above the granite. Both the projected height
  // and the direction matter at a grazing angle.
  vec2 slope=mix(${slope(base)},${slope(rise)},morning);
  vec2 p=bridgeUV(point)-slope*(point.y-${f(bridgeSill)});
  vec2 pixel=max(fwidth(p),vec2(.001));
  if(sky<.001||point.y<.17||point.y>.2||p.x< -379.||p.x>.01)return 0.;
  float d=p.y>0.?${f(railAxis)}-p.y:-3.33-p.y;
  float weight=sky*(1.-smoothstep(32.,61.,distance(point,cameraPosition)));
  if(d<.04||d>mix(${f(base.extent+.14)},${f(rise.extent+.14)},morning)||weight<.001)return 0.;
  float cover=0.;
  float tangent=slope.x/slope.y;
  float barLength=length(vec2(1.,slope.y));
  if(d<${f(gripY)}*slope.y+.21){
    // Trace back to the rail plane before testing the seven openings.
    float s=p.x+d*tangent;
    float gap=p.y<0.?${crossing}:${f(crossingHalfSpan+1)};
    if(gap>${f(crossingHalfSpan-.12)}&&s<0.){
      float w=.008+.47*pixel.y+morning*.010*d;
      cover=thinBar(${bars},.021*barLength,w);
      cover=max(cover,thinBar(abs(d-${f(gripY)}*slope.y),.055*barLength,w+.004));
      if(p.y>0.){
        float t=s-lampCell(s);
        float post=thinBar(${stud},.047+.071*tangent,.025+.47*(pixel.x+pixel.y*tangent));
        float end=${f(gripY)}*slope.y;
        cover=max(cover,post*(1.-smoothstep(end-.021,end+.051,d)));
      }
    }
    float kerb=.1185+.17*slope.y;
    if(gap>${f(crossingHalfSpan-.12)}&&p.x> -378.84)
      cover=max(cover,1.-smoothstep(kerb-.003-.54*pixel.y,kerb+.003+.54*pixel.y,d));
  }
  if(p.y>0.){
    // A low-sun shadow can span two lamp intervals. Recover the source
    // at the pole line instead of looking for the lamp nearest the pixel.
    float inward=${f(mast.v)}-p.y;
    vec2 q=vec2(p.x-lampCell(p.x+inward*tangent),inward);
    vec2 acrossBeam=normalize(slope.yx);
    float pen=.012+.44*dot(acrossBeam,pixel)+morning*max(0.,inward-.2)*.025;
    cover=max(cover,beamShade(q,${projected([0,.17,0])},${projected([0,mast.height,0])},vec2(.073,.055),pen));
    if(q.y>mix(${f(base.bottom-.11)},${f(rise.bottom-.11)},morning)){
      // The projecting arm is not in the mast plane. At low sun the
      // difference exceeds half a bay, so select by the height here.
      q.x=p.x-lampCell(p.x+${f(mast.box)}*slope.x);
      float soft=.028+.48*max(pixel.x,pixel.y)+.064*morning;
      float panel=morning>.5?(${rise.housing}):(${base.housing});
      cover=max(cover,1.-smoothstep(-soft,soft,panel));
      q.x=p.x-lampCell(p.x+${f(mast.arm)}*slope.x);
      cover=max(cover,beamShade(q,${projected([0,mast.arm,0])},${projected([0,mast.arm+.074,.627])},vec2(.046),soft));
    }
  }
  return weight*cover;
}
`
