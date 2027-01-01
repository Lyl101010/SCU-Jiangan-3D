import * as T from 'three'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'
import {frame} from '../model/api'
import {WindowProfile} from './windowProfile'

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
  constructor(data:Campus,plants:Plant[],light:T.Vector3,atlas:T.Texture){
    this.tower=survey(data,plants,light,'e-nw-research',[-866.48,-391.7],false,atlas)
    this.west=survey(data,plants,light,'w914372357',[-919.08,-361.51],true,atlas)
  }
  get pending(){return this.tower.profile.pending||this.west.profile.pending}
  detail(camera:T.PerspectiveCamera,frustum:T.Frustum,changed:()=>void){
    this.tower.profile.detail(camera,frustum,changed)
    this.west.profile.detail(camera,frustum,changed)
  }
}

// Vertical glazing. Reflection direction and the crown and roof profiles
// are shared by the normal pass and the lightweight motion pass.
export const researchGlass=/* glsl */`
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
  pane*=mix(.706,1.004,skyOpening);
  vec3 screen=mix(vec3(.028,.053,.071),vec3(.135,.161,.173),fall);
  screen*=1.+.21*cos(y*94.)*louvre*fall;
  float recess=front*(1.-wing)*step(19.,p.x)*step(p.y,-1.)*step(y,18.6);
  // The canopy can only be reflected in the glazed strip just inside
  // the entrance. Intersect the reflected ray with its ribbed soffit.
  float edge=y+slope*(3.02-p.y)/max(.13,r.y);
  float door=front*(1.-smoothstep(4.05,4.5,abs(p.x-23.55)))*(1.-wing)*(1.-step(4.23,y));
  float underside=door*smoothstep(4.09,4.16,edge);
  exterior=mix(exterior,vec3(.017,.021,.025)*(1.+.36*louvre*cos(edge*62.)),underside);
  float spandrel=1.-smoothstep(.03,.142,abs(row-.908));
  float floorEdge=1.-smoothstep(.015,.135,abs(row-.10));
  float shadow=1.-.27*spandrel-.06*floorEdge-.21*recess;
  vec3 reflection=(exterior*(pane+.03*wet)+screen*.53)*shadow;
  reflection*=1.-.24*wet;
  float evening=timeOfDay.w;
  vec3 day=mix(base,reflection,.87-.19*fall);
  day=mix(day,reflection*.18+base*.71,evening);
  return mix(day,base,max(darkness,smoothstep(.1,.6,abs(normalWorld.y))));
}
`
