import {lakeGate,bridgeYaw,bridgeLinks,crossingHalfSpan,bridgeSill} from '../model/axialPlan'
import {casePoint,forePosts,gripY,mast,railAxis,railBars} from '../model/bridgeHardware'
import {daylight,sunrise,afternoonSun,westSun} from './twilight'
import {courseHeight,treeStrip as strip} from '../model/bridgeBeds'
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
  // Measure inward from the sunward edge. Low afternoon light reaches
  // the northern parapet first. The along-deck component stays signed.
  const lateral=(light.x*si+light.z*co)/light.y
  const across=Math.abs(lateral),side=Math.sign(lateral)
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
  return {along,across,side,project,corners,edges,housing,bottom,extent}
}
const base=deckProjection(daylight),rise=deckProjection(sunrise)
const afternoon=deckProjection(afternoonSun),west=deckProjection(westSun)
const slope=(p:typeof base)=>vec([p.along,p.across])
const projected=(point:Vec)=>'(afternoon>.5?'+vec(afternoon.project(point))+':late>.5?'+vec(west.project(point))+':mix('+vec(base.project(point))+','+vec(rise.project(point))+',morning))'

export const bridgeSun=/* glsl */`
// Only the flat band through the eight tree wells. The bridge deck shares
// the program, so use the same bounds and elevation as the solid itself.
// Sample fixed world distances. The mip levels follow projected metres,
// including at grazing angles and when detail is switched on or off.
float treeCourse(vec3 p,sampler2D grains,float lowSun){
  vec2 uv=bridgeUV(p);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  if(abs(p.y-${f(courseHeight)})>.0008||
     uv.x<${f(strip[0]-.002)}||uv.x>${f(strip[1]+.002)}||
     uv.y<${f(strip[2]-.002)}||uv.y>${f(strip[3]+.002)})return -1.;
  vec3 bed=textureGrad(grains,uv*.005,dx*.005,dy*.005).rgb-.5;
  vec4 stone=textureGrad(grains,uv*.026,dx*.026,dy*.026)-.5;
  vec4 chip=textureGrad(grains,uv*.055,dx*.055,dy*.055)-.5;
  vec2 grit=textureGrad(grains,uv*.183,dx*.183,dy*.183).rg-.5;
  // Reference views show broken tones, with no clear rectangular grid.
  // Give the close path small irregular pieces. Blend their projected
  // edges out before they would flash between single-pixel samples.
  vec2 pixel=abs(dx)+abs(dy);
  float footprint=max(pixel.x,pixel.y);
  float detail=1.-smoothstep(.019,.082,footprint);
  float group=.18*bed.x+.13*bed.y+.31*stone.b+.21*stone.a;
  float tone=1.21*chip.x+.83*chip.y+.81*stone.r;
  if(detail>.001){
    vec2 cell=uv/vec2(.108,.098)+.12*stone.gb+.068*chip.yz;
    vec2 origin=floor(cell);
    vec2 dist=vec2(8.);
    float grey=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 key=origin+vec2(float(i),float(j));
      vec3 h=fract(key.xyx*vec3(.1133,.1079,.1577));
      h+=dot(h,h.zyx+27.31);
      h=fract((h.xxy+h.yzz)*h.zyx);
      vec2 delta=cell-key-.5-.797*(h.xy-.5);
      float d=dot(delta,delta);
      if(d<dist.x){dist=vec2(d,dist.x);grey=h.z;}
      else dist.y=min(d,dist.y);
    }
    float blur=clamp(footprint*7.5,.016,.24);
    float edge=sqrt(dist.y)-sqrt(dist.x);
    float joint=1.-smoothstep(.057-blur,.057+blur,edge+.031*grit.y);
    float tint=.51*(grey-.5)+.19*chip.z-.405*joint+.038;
    tone=mix(tone,tint,detail);
  }
  float finish=clamp(1.+group+tone+.37*grit.y,.26,2.47);
  return finish*mix(.396,.917,lowSun);
}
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
// SCU 1700. Under clear daylight the pale stone picks up more blue
// skylight along the deck than looking straight down. Use the underlying
// shading, so the pale bands, inset tiles and rail shadows stay distinct.
vec3 deckDay(vec3 rgb,vec3 p,float clearLight,bool moving){
  if(clearLight<.001||abs(p.y-.1865)>.007)return rgb;
  vec2 q=bridgeUV(p);
  if(q.x< -379.001||q.x>.001)return rgb;
  float h=clamp(normalize(cameraPosition-p).y,0.,1.);
  float amount=clearLight*(1.-.33*smoothstep(.32,.84,h));
  // Motion uses a different film curve and cheaper lighting. Match its
  // response to the still deck, easing back where aerial haze dominates.
  if(moving)rgb*=1.+clearLight*mix(.335,.241,smoothstep(75.,208.,distance(cameraPosition,p)));
  return rgb*(1.+amount*vec3(.134,.396,.87));
}
// Separate the broad reflection from the glint. Project the gaze
// onto a horizontal slab, keeping the centre on the reflected sun
// even while crossing the bridge or turning away from the library.
vec3 pavedGlint(vec3 point,vec3 light,float sunlit,vec3 tile){
  if(point.y<.17||point.y>.2)return vec3(0.);
  vec3 gaze=normalize(cameraPosition-point);
  float h=clamp(gaze.y,0.,1.);
  float west=clamp(dot(normalize(-gaze.xz+.00001),normalize(light.xz)),0.,1.);
  float height=h-light.y;
  // The bright core narrows across the line of sight at grazing
  // angles. Use the same directional response on both decks.
  float ratio=clamp(mix(1.,light.y/max(h,.05),.84),.60,2.);
  float sheen=.335*pow(west,6.)*smoothstep(.068,.26,h);
  float halo=.55*pow(west,52.)*exp(-height*height*46.)*smoothstep(.123,.224,h);
  float peak=pow(west,2675.*ratio*ratio)*exp(-height*height*85.)*smoothstep(.087,.20,h);
  // The larger inset fields are more reflective than the narrow stone
  // bands between them. Average their coverage in the distance.
  vec2 q=bridgeUV(point);
  float pitch=379./118.;
  vec2 st=vec2(q.x+379.,abs(q.y)-8.5+.5*pitch);
  vec2 cell=abs(fract(st/pitch)-.5)*pitch;
  float d=distance(point,cameraPosition);
  float w=clamp(.0013*d,.014,.55);
  float inset=(1.-smoothstep(1.241-w,1.241+w,max(cell.x,cell.y)))*step(3.68,abs(q.y));
  float polish=mix(.149+.851*inset,.682,smoothstep(78.,196.,d));
  float shift=clamp(.545+dot(tile,vec3(.313,.715,.116)),.72,1.22);
  // Let the granite reflect skylight while keeping the joints
  // readable inside the broad shoulder of the specular highlight.
  vec3 broad=vec3(1.,1.019,.43)*(sheen+halo)*(.28+1.05*polish);
  vec3 core=vec3(1.,.78,.40)*(13.3*peak*polish);
  return (broad+core)*shift*sunlit*(1.-smoothstep(.35,.94,h));
}
float deckShade(vec3 point,float sky,float morning,float late,float afternoon){
  // The squares sit 13 mm above the granite. Both the projected height
  // and the direction matter at a grazing angle.
  float reversed=max(late,afternoon);
  vec2 slope=afternoon>.5?${slope(afternoon)}:late>.5?${slope(west)}:mix(${slope(base)},${slope(rise)},morning);
  vec2 p=bridgeUV(point)*vec2(1.,1.-2.*reversed)-slope*(point.y-${f(bridgeSill)});
  float grazing=max(morning,late);
  vec2 pixel=max(fwidth(p),vec2(.001));
  if(sky<.001||point.y<.17||point.y>.2||p.x< -379.||p.x>.01)return 0.;
  float d=p.y>0.?${f(railAxis)}-p.y:-3.33-p.y;
  float weight=sky*(1.-smoothstep(32.+late*29.,61.+late*46.,distance(point,cameraPosition)));
  float limit=afternoon>.5?${f(afternoon.extent+.14)}:late>.5?${f(west.extent+.14)}:mix(${f(base.extent+.14)},${f(rise.extent+.14)},morning);
  if(d<.04||d>limit||weight<.001)return 0.;
  float cover=0.;
  float tangent=slope.x/slope.y;
  float barLength=length(vec2(1.,slope.y));
  if(d<${f(gripY)}*slope.y+.21){
    // Trace back to the rail plane before testing the seven openings.
    float s=p.x+d*tangent;
    float gap=p.y<0.?${crossing}:${f(crossingHalfSpan+1)};
    if(reversed>.5&&p.y>0.&&s>${f(lakeGate[0])}&&s<${f(lakeGate[1])})gap=0.;
    if(gap>${f(crossingHalfSpan-.12)}&&s<0.&&s> -379.){
      float w=.008+.47*pixel.y+grazing*.010*d;
      cover=thinBar(${bars},.021*barLength,w);
      cover=max(cover,thinBar(abs(d-${f(gripY)}*slope.y),.055*barLength,w+.004));
      if(p.y>0.){
        float t=s-lampCell(s);
        float post=thinBar(${stud},.047+.071*abs(tangent),.025+.47*(pixel.x+pixel.y*abs(tangent)));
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
    vec2 acrossBeam=normalize(abs(slope.yx));
    float pen=.012+.44*dot(acrossBeam,pixel)+grazing*max(0.,inward-.2)*.025;
    cover=max(cover,beamShade(q,${projected([0,.17,0])},${projected([0,mast.height,0])},vec2(.073,.055),pen));
    float baseY=afternoon>.5?${f(afternoon.bottom-.11)}:late>.5?${f(west.bottom-.11)}:mix(${f(base.bottom-.11)},${f(rise.bottom-.11)},morning);
    if(q.y>baseY){
      // The projecting arm is not in the mast plane. At low sun the
      // difference exceeds half a bay, so select by the height here.
      q.x=p.x-lampCell(p.x+${f(mast.box)}*slope.x);
      float soft=.028+.48*max(pixel.x,pixel.y)+.064*grazing;
      float panel=afternoon>.5?(${afternoon.housing}):late>.5?(${west.housing}):morning>.5?(${rise.housing}):(${base.housing});
      cover=max(cover,1.-smoothstep(-soft,soft,panel));
      q.x=p.x-lampCell(p.x+${f(mast.arm)}*slope.x);
      cover=max(cover,beamShade(q,${projected([0,mast.arm,0])},${projected([0,mast.arm+.074,.627])},vec2(.046),soft));
    }
  }
  return weight*cover;
}
`
