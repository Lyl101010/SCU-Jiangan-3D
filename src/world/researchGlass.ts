import * as T from 'three'
import entry from '../../data/research-entry.json'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'
import {frame} from '../model/api'
import {WindowProfile} from './windowProfile'
import {DoorMirror} from './doorMirror'

const samples=19,height=5,rowCapacity=12
// Profile the lake-facing bays independently. The low court projects
// about 19 m farther south, so a shared plane gives the wrong parallax.
function survey(data:Campus,plants:Plant[],light:T.Vector3,id:string,anchor:Point,wing:boolean,atlas:T.Texture){
  const plan=data.buildings.find(b=>b.id===id)!.plan[0]
  const dist=(q:Point)=>Math.hypot(q[0]-anchor[0],q[1]-anchor[1])
  const i=plan.reduce((a,p,j)=>dist(p)<dist(plan[a])?j:a,0)
  const start=plan[i],next=plan[(i+1)%plan.length],prev=plan[(i+plan.length-1)%plan.length]
  const end=next[0]>prev[0]?next:prev
  const dx=end[0]-start[0],dz=end[1]-start[1],width=Math.hypot(dx,dz)
  const yaw=Math.atan2(-dz,dx)
  // Project individual street trees where their gaps and trunks are
  // visible across the lower windows. Leave the others in the skyline.
  const wall=frame(start,yaw)
  const separateTrees=new Set<Plant>()
  const row:T.Vector4[]=[]
  for(const plant of plants){
    const [x,z,h,k]=plant
    if(k!==4||Math.abs(x-start[0])>85||Math.abs(z-start[1])>52)continue
    const [u,v]=wall.local([x,z])
    if(v<3||v>36||u< -18||u>width+18)continue
    row.push(new T.Vector4(u,v,h,1/(.78*h)))
    separateTrees.add(plant)
    if(row.length===rowCapacity)break
  }
  row.sort((a,b)=>b.y-a.y)
  while(row.length<rowCapacity)row.push(new T.Vector4(0,0,0,0))
  const profile=new WindowProfile(data,plants,{
    name:wing?'多学科西翼 · 树列':'多学科主楼 · 河岸',exclude:id,
    frame:wall,separateTrees,yaw,light,a:0,b:width,height,depth:.08,
    tilt:0,radius:wing?26:39,samples,treeSplit:78
  })
  return {profile,uniforms:{
    researchLine:profile.texture,
    researchTrees:{value:atlas},researchRow:{value:row},
    researchAxis:{value:new T.Vector4(start[0],start[1],dx/width,-dz/width)},
    researchWidth:{value:width}
  }}
}

export class ResearchViews {
  readonly tower
  readonly west
  readonly mirror:DoorMirror
  constructor(data:Campus,plants:Plant[],light:T.Vector3,atlas:T.Texture){
    this.tower=survey(data,plants,light,'e-nw-research',[-866.48,-391.7],false,atlas)
    const axis=this.tower.uniforms.researchAxis.value
    const yaw=Math.atan2(axis.w,axis.z)
    const point=frame([axis.x,axis.y],yaw).p(entry.centre,entry.step+entry.height*.5,entry.glass)
    this.mirror=new DoorMirror(new T.Vector3(...point),yaw,entry.halfSpan*2,entry.height)
    this.west=survey(data,plants,light,'w914372357',[-919.08,-361.51],true,atlas)
  }
  get pending(){return this.tower.profile.pending||this.west.profile.pending}
  detail(camera:T.PerspectiveCamera,frustum:T.Frustum,changed:()=>void){
    this.tower.profile.detail(camera,frustum,changed)
    this.west.profile.detail(camera,frustum,changed)
  }
}

// Metres from the centre of the lake doors. The same six strip
// positions drive their reflections and the spill on the landing.
const ceiling=/* glsl */`
float entryStrip(vec2 p,vec3 row,float z){
  vec3 d=abs(p.x-row);
  float x=min(min(d.x,d.y),d.z);
  return length(vec2(max(0.,x-.426),p.y-z));
}
float entryLights(vec2 p){
  float a=entryStrip(p,vec3(${entry.frontRow.join(',')}),${entry.frontDepth});
  float b=entryStrip(p,vec3(${entry.backRow.join(',')}),${entry.backDepth});
  float c=entryStrip(p,vec3(${entry.reflectedRow.join(',')},${entry.reflectedRow[1]}),${entry.frontDepth});
  return min(min(a,b),c);
}
float entryRibs(float z,float span){
  return .53+.47*cos(z*119.)*(1.-smoothstep(.013,.049,span));
}
`

export const entryFinish=/* glsl */`
uniform vec4 researchAxis;
${ceiling}
float mineral(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1791,.1283,.1977));
  a+=dot(a,a.zxy+22.36);
  return fract((a.x+a.y)*a.z);
}
float banding(vec2 p){
  vec2 u=fract(p),c=floor(p);
  u=u*u*(3.-2.*u);
  float a=mix(mineral(c),mineral(c+vec2(1.,0.)),u.x);
  float b=mix(mineral(c+vec2(0.,1.)),mineral(c+1.),u.x);
  return mix(a,b,u.y);
}
vec3 researchFinish(vec3 rgb,vec3 tint,vec3 pos,float dark,float dusk,float wet){
  vec2 v=pos.xz-researchAxis.xy;
  vec2 p=vec2(dot(v,researchAxis.zw*vec2(1.,-1.)),dot(v,researchAxis.wz));
  p-=vec2(${entry.centre},${entry.glass});
  float h=pos.y-${entry.step};
  float a=abs(p.x);
  float z=p.y;
  vec2 grad=fwidth(p);
  float size=max(grad.x,max(grad.y,fwidth(pos.y)));
  float lamp=max(dark,.43*dusk);
  if(pos.y>17.95){
    vec2 q=vec2(min(abs(p.x+1.79),abs(p.x-1.99)),z+1.8);
    float halo=exp(-length(q)*2.1);
    return mix(vec3(.044,.052,.068)*(.52+.18*halo),vec3(.012,.014,.019),lamp)+
      vec3(.166,.089,.039)*halo*(.15+.85*lamp);
  }
  float radius=entryLights(p);
  float level=1./(1.+radius*radius);
  float course=step(.002,h)*step(h,3.558)*step(a,.434)*step(.75,z)*step(z,1.587);
  float signFace=course*step(1.564,z);
  vec3 color=rgb;
  if(course>.0){
    // Fine mineral grains and a softly lit metal plate, without lettering.
    vec2 cell=floor(vec2(p.x+z*1.7,h)*363.);
    vec3 j=fract(cell.xyx*vec3(.14369,.26117,.10749));
    j+=dot(j,j.yzx+19.19);
    float grain=(fract((j.x+j.y)*j.z)-.5)*(1.-smoothstep(.004,.016,size));
    vec3 stone=vec3(.223,.222,.197)*(1.+grain*1.49);
    vec3 plate=vec3(.516,.448,.371)*(.88+.142*cos(h*3.2)+grain*.08);
    vec3 body=mix(stone,plate,signFace);
    float capShade=smoothstep(.0,.47,3.56-h);
    color=mix(rgb,body*(.69+.22*capShade),.81);
    color=mix(color,body*vec3(.55,.41,.275)*(.66+.23*capShade+.15*level),lamp);
  }else if(h>3.54){
    float rib=entryRibs(z,grad.y);
    float pale=smoothstep(.23,.41,tint.r);
    // A slightly warmer lip catches daylight. Vary adjacent strips
    // without introducing a screen-space pattern while walking.
    float groove=banding(vec2(p.x*.36,19.*z));
    float wash=.68+.32*smoothstep(.0,3.3,z);
    float pop=.96+.17*groove+.095*cos(1.54*p.x+z);
    vec3 ceilingTint=mix(vec3(.077,.078,.079),vec3(.124,.117,.094),z*.218);
    color=mix(ceilingTint*(.56+.91*rib),vec3(.441,.419,.359),pale)*wash*pop;
    color=mix(color,color*vec3(.39,.31,.274)*(.7+level),lamp);
    color+=lamp*vec3(.165,.081,.026)*exp(-radius*4.3);
  }else{
    vec2 slab=vec2(p.x+.817,z-3.73)/vec2(1.52,1.06);
    vec2 edge=abs(fract(slab+.5)-.5)/max(vec2(.0001),fwidth(slab));
    float joint=1.-smoothstep(.0,1.,min(edge.x,edge.y));
    vec2 st=p+8.*floor(slab);
    float drift=banding(st*2.7)+.52*banding(st*8.7)+.31*banding(st*28.7);
    float vein=1.-smoothstep(.004,.032+min(.063,size),abs(drift-.93));
    vein*=1.-smoothstep(.012,.033,size);
    float mineralGlow=mineral(floor(p*236.))-.5;
    vec3 floorLight=vec3(1.,.693,.438)*(.034+.13*level);
    color+=mix(tint*.22, floorLight*(.35+tint*2.),lamp);
    color*=(1.-.34*joint)*(.87+vein*(.36+.22*wet)+drift*.132+mineralGlow*.108);
  }
  return color;
}
`

// Vertical glazing. Reflection direction and the crown and roof profiles
// are shared by the normal pass and the lightweight motion pass.
export const researchGlass=/* glsl */`
${ceiling}
#ifndef RESEARCH_GLASS
uniform sampler2D doorScene;
uniform float doorGain;
#endif
uniform sampler2D researchLine;
uniform sampler2D researchTrees;
uniform vec4 researchRow[${rowCapacity}];
uniform vec4 researchAxis;
uniform float researchWidth;
vec2 researchLocal(vec2 p){
  return vec2(dot(p,researchAxis.zw*vec2(1.,-1.)),dot(p,researchAxis.wz));
}
float researchMask(vec4 hit,float slope,float h,float filterWidth){
  float invD=hit.g/(110.*max(.006,1.-hit.g));
  float top=hit.r+hit.a/256.;
  float a=.5+atan(4.*(slope+(h-${height}.)*invD))*.318309886;
  float above=smoothstep(-.012,.008,slope+h*invD);
  return smoothstep(.018,.064,hit.g)*smoothstep(-filterWidth,filterWidth,top-a)*above;
}
vec3 researchWindow(vec3 base,vec3 pos,vec3 normalWorld,vec3 gaze,vec3 ray,
                    vec3 weather,vec4 timeOfDay){
  vec2 p=researchLocal(pos.xz-researchAxis.xy);
  vec2 n=researchLocal(normalWorld.xz),r=researchLocal(ray.xz);
  float slope=ray.y/max(.001,length(r));
  float spread=max(length(fwidth(r)),fwidth(slope));
  float az=.5+atan(r.x,max(.001,r.y))*.318309886;
  float y=pos.y,haze=weather.x,wet=weather.y,darkness=weather.z;
  float floorY=y/4.62;
  float side=step(abs(n.y),abs(n.x));
  float col=mix(p.x,p.y,side);
  float detail=clamp(fwidth(col)*6.5,.015,1.);
  float blur=clamp(.004+fwidth(slope)*.6,.005,.029);
  // A few open shades, a shallow interior and the tops of mullions
  // interrupt the clear sky reflected by the rest of each double pane.
  float wing=1.-step(44.,researchWidth);
  float grouping=mix(5.089,3.38,wing);
  vec2 cell=vec2(floor(col/grouping),floor(floorY));
  float rnd=textureLod(skyNoise,(cell*vec2(7.,11.)+30.5)/256.,0.).r;
  float lift=textureLod(skyNoise,(floor(vec2(col*1.34,y*.216))+17.5)/256.,0.).g;
  float row=fract(floorY);
  float louvre=1.-smoothstep(.14,.67,detail);
  float fall=step(.68,lift)*smoothstep(.32,.37,rnd)*smoothstep(.58,.63,row);
  float ripple=.014*sin(.62*col+12.9*rnd)+.004*cos(1.7*y+11.*lift);
  float heightAbove=max(0.,ray.y+ripple);
  float skyLevel=exp(-3.2*heightAbove);
  vec3 clear=mix(vec3(.097,.237,.542),vec3(.413,.535,.696),skyLevel);
  vec3 sky=mix(clear,vec3(.315,.396,.454),haze*.86);
  sky=mix(sky,vec3(.27,.25,.232)+clear*.37,timeOfDay.z);
  sky=mix(sky,clear*vec3(.79,.75,.67),timeOfDay.x);
  vec3 floorTint=vec3(.067,.097,.148)+vec3(.088,.091,.083)*smoothstep(.06,.35,-slope);
  vec3 exterior=mix(floorTint,sky,smoothstep(-.014,.018,slope));
  float front=(1.-smoothstep(.14,.43,abs(n.x)))*smoothstep(.03,.17,r.y);
  if(front>.001&&slope<.40){
    float t=clamp((p.x-p.y*r.x/max(.12,r.y))/researchWidth,0.,1.);
    vec2 uv=vec2(az,(.5+t*${samples-1}.)/${4*samples}.);
    vec4 high=textureLod(researchLine,uv,0.);
    vec4 wall=textureLod(researchLine,uv+vec2(0.,.25),0.);
    vec4 grove=textureLod(researchLine,uv+vec2(0.,.5),0.);
    vec4 trees=textureLod(researchLine,uv+vec2(0.,.75),0.);
    float nearWall=researchMask(wall,slope,y,blur);
    float building=max(nearWall,researchMask(high,slope,y,blur));
    float distanceKey=building*mix(high.g,wall.g,nearWall);
    float wallLight=mix(high.b,wall.b,nearWall);
    float farLeaf=researchMask(trees,slope,y,blur+.008)*smoothstep(-.009,.014,trees.g-distanceKey);
    float nearLeaf=researchMask(grove,slope,y,blur+.005)*smoothstep(-.009,.014,grove.g-distanceKey);
    float reach=110.*(1./max(.1,distanceKey)-1.);
    float deck=.5+.5*cos((y+slope*reach)*1.69);
    vec3 facing=vec3(.063,.076,.083)+vec3(.28,.234,.18)*wallLight*(.42+.64*deck);
    exterior=mix(exterior,facing,building*front);
    float distanceTree=110.*(1./max(.13,mix(trees.g,grove.g,nearLeaf))-1.);
    vec2 point=pos.xz+ray.xz*distanceTree;
    float spots=textureLod(skyNoise,point*.012+vec2(0.,y*.011),1.).g;
    float crown=mix(trees.b,grove.b,nearLeaf);
    float height=y+slope*distanceTree;
    float treeBase=smoothstep(.7,4.5,height);
    float gap=textureLod(skyNoise,point*.044+vec2(0.,height*.021),.9).b;
    float cover=smoothstep(.14,.59,gap+.25*spots)*(.53+.42*spots);
    vec3 green=vec3(.015,.033,.048)+vec3(.045,.112,.059)*crown*(.24+1.22*spots);
    exterior=mix(exterior,green,max(nearLeaf,farLeaf)*front*treeBase*cover);
    // The rows use cell 4 of the same 4 x 2 tree atlas as the street.
    // Sample a camera-facing slice through each trunk, far to near.
    if(y<12.1||slope<0.){
      vec2 axis=normalize(r);
      for(int j=0;j<${rowCapacity};j++){
        vec4 tree=researchRow[j];
        if(tree.z<=0.)break;
        vec2 gap=tree.xy-p;
        float d=dot(axis,gap);
        float above=y+d*slope;
        float u=.5+dot(gap,vec2(axis.y,-axis.x))*tree.w;
        if(d>0.&&u>.001&&u<.999&&above>.01&&above<tree.z&&distanceKey*(110.+d)<111.){
          vec2 tc=vec2(u,above/tree.z)*vec2(.25,.5);
          float level=clamp(log2(max(1.,400.*spread*d*tree.w))-.5,0.,4.);
          vec4 leaf=textureLod(researchTrees,tc,level);
          vec3 foliage=vec3(.009,.017,.024)+leaf.rgb*vec3(.38,.41,.48);
          exterior=mix(exterior,foliage,front*smoothstep(.025,.84,leaf.a));
        }
      }
    }
  }
  float rim=1.-clamp(abs(dot(gaze,normalWorld)),0.,1.);
  float pane=.49+.364*lift+.364*rnd+.17*rim*rim;
  float skyOpening=smoothstep(34.,42.,y);
  // Sky and pale stone returned by the projecting edge of the slab.
  float lip=(1.-wing)*front*smoothstep(17.6,19.,y)*(1.-smoothstep(24.,31.2,y));
  pane*=mix(.706,1.004,skyOpening)+.045*lip;
  pane*=1.+.078*(1.-wing)*front*smoothstep(.48,.57,fract(p.x/5.089))*smoothstep(18.,19.,y);
  vec3 screen=mix(vec3(.028,.053,.071),vec3(.135,.161,.173),fall);
  screen*=1.+.21*cos(y*94.)*louvre*fall;
  float recess=front*(1.-wing)*step(19.,p.x)*step(p.y,-1.)*step(y,18.6);
  // Hit the ceiling along the reflected ray. Its front edge reveals
  // sky outside, with a crossing beam and the strip lights in front.
  float door=front*(1.-wing)*step(abs(p.x-${entry.centre}),${entry.halfSpan})*step(y,4.12);
  float forward=max(.006,slope);
  float dz=(4.12-y)*r.y/(forward*max(.001,length(r)));
  vec2 hit=p-vec2(${entry.centre},${entry.glass})+r*(dz/max(.01,r.y));
  float softness=clamp(fwidth(hit.y),.008,.19);
  float cover=door*smoothstep(.002,.009,slope)*(1.-smoothstep(${entry.depth}-.04,${entry.depth}+.04,hit.y))*
    (1.-smoothstep(${entry.canopyHalfWidth}-.11,${entry.canopyHalfWidth},abs(hit.x)));
  float light=0.;
  if(cover>.0){
    float crossBeam=abs(hit.y-${entry.offset}+.09);
    vec3 gaps=abs(hit.x-vec3(${entry.runners.join(',')}));
    float ribPos=min(min(gaps.x,gaps.z),gaps.y-.03);
    float ribEdge=min(crossBeam,max(ribPos,${entry.offset}-hit.y));
    float beam=1.-smoothstep(.081,.111+softness*.6,ribEdge);
    light=1.-smoothstep(.032,.066+softness*.45,entryLights(hit));
    vec3 shade=vec3(.009,.011,.012)*(.225+entryRibs(hit.y,softness));
    shade=mix(shade,vec3(.041,.044,.043),beam);
    exterior=mix(exterior,mix(shade,vec3(.004,.006,.007),light),cover);
  }
  float spandrel=1.-smoothstep(.03,.142,abs(row-.908));
  float floorEdge=1.-smoothstep(.015,.135,abs(row-.10));
  float shadow=1.-.27*spandrel-.06*floorEdge-.21*recess;
  vec3 reflection=(exterior*(pane+.03*wet)+screen*.53)*shadow;
  reflection*=1.-.24*wet;
  float evening=timeOfDay.w;
  vec3 day=mix(base,reflection,.87-.19*fall);
  day=mix(day,reflection*.18+base*.71,evening);
  day=mix(day,exterior*.73+vec3(.011,.012,.012),cover*.89);
  vec3 inside=vec3(.037,.034,.03)+vec3(.151,.089,.032)*smoothstep(.07,.93,rnd);
  inside*=.64+.27*cos(.74*p.x)+.21*clamp(y*.52,0.,1.);
  vec3 mirror=mix(inside,vec3(.022,.023,.025)+vec3(.67,.465,.23)*light,cover);
  vec3 unlit=mix(base,mirror,door*.925);
#ifndef RESEARCH_GLASS
  if(doorGain>0.&&door>.01&&abs(p.y-${entry.glass})<.008){
    vec2 uv=vec2(.5-(p.x-${entry.centre})/${entry.halfSpan*2},(y-${entry.step})/${entry.height});
    vec3 outside=textureLod(doorScene,uv,.34).rgb;
    vec3 inner=mix(vec3(.018,.023,.029),inside*.78,darkness);
    vec3 tint=mix(vec3(.459,.583,.672),vec3(.728,.654,.49),darkness);
    float openSky=smoothstep(.01,.135,outside.b-outside.r)*smoothstep(.23,.54,outside.g);
    float roofShade=cover*(1.-darkness);
    tint*=1.+vec3(.62,.46,.38)*openSky*(1.-haze*.68);
    // Glazing suppresses greens under the canopy. Supplement the
    // coarse mirror with antialiased ribs at the ray-ceiling hit.
    float rib=entryRibs(hit.y,softness);
    vec3 grey=vec3(dot(outside,vec3(.23,.66,.11)));
    outside=mix(outside,grey,.23*(1.-openSky)*(1.-darkness));
    vec3 actual=outside*tint*(1.-.67*roofShade)+inner*(1.-.64*roofShade);
    actual+=vec3(.023,.021,.019)*roofShade*(rib-.1);
    // The lower part of an uncoated pane also transmits a little
    // interior light. Keep the steps legible through the reflection.
    float lower=1.-smoothstep(.08,.52,uv.y);
    actual=mix(actual,vec3(.023,.036,.053),lower*.27*(1.-darkness));
    day=mix(day,actual,doorGain*.942);
    unlit=mix(unlit,actual,doorGain*.917);
  }
#endif
  // A sheltered landing, two doors and indirect light from the
  // fittings under the balcony slab. Keep the corner glazing dark.
  if(wing<.5&&p.y< -3.67&&p.y> -4.23&&y>9.96&&y<18.24&&p.x>19.7&&p.x<27.1){
    float centre=min(abs(p.x-21.796),abs(p.x-25.732));
    float reveal=1.-smoothstep(.49,.68,centre);
    float insideLight=.38+.27*reveal+.28*(1.-smoothstep(20.,26.,p.x));
    float transom=smoothstep(12.13,12.24,y)*(1.-smoothstep(12.33,12.48,y));
    float topGlow=exp(-abs(y-16.94)*1.36)*(.32+.67*reveal);
    float landing=1.-smoothstep(12.22,13.76,y);
    vec3 interior=vec3(.253,.162,.087)*insideLight*(.17+.71*landing+.17*transom+.12*reveal);
    interior+=vec3(.167,.111,.064)*topGlow;
    float blind=1.-.13*cos(y*93.79)*louvre*smoothstep(13.69,14.61,y);
    unlit=mix(unlit,interior*blind+.049*exterior,.89);
    day+=interior*(.46*evening+.19*timeOfDay.x);
  }
  return mix(day,unlit,max(darkness,smoothstep(.1,.6,abs(normalWorld.y))));
}
`
