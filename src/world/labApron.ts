import type {Triangles} from '../core/geometry'
import type {Polygon} from '../core/types'
import {officeFrame,officeOrigin,officeYaw} from '../model/mingyuanPlaza'
import {entranceRail,shuimingFront,shuimingSlab,shuimingYaw,treeWells} from '../model/shuimingPlan'
import garden from '../../data/shuiming-garden.json'

const {stone}=garden
const {joint:[u0,v0],repeat:[width,depth],paint:[line,band,begin,end]}=stone

// Fit a shared 8 × 8 stone map to the lab axes. A major joint spans two
// columns and three courses. Leave other plazas' metre UVs intact.
export function paveLab(g:Triangles,plan:Polygon,y:number){
  const first=g.uvs.length
  g.face(plan,y,0xffdec2)
  for(let i=first;i<g.uvs.length;i+=2){
    const [u,v]=shuimingFront.local([g.uvs[i],g.uvs[i+1]])
    const [x,z]=officeFrame.q(.45+(u-u0)*1.30/width,.20+(v-v0)*1.95/depth)
    g.uvs[i]=x
    g.uvs[i+1]=z
  }
}

const f=(x:number)=>String(+x.toFixed(7))+(Number.isInteger(+x.toFixed(7))?'.':'')
const xy=(u:number,v:number)=>'vec2('+f(u)+','+f(v)+')'
function axes(yaw:number){
  const c=f(Math.cos(yaw)),s=f(Math.sin(yaw))
  return 'mat2('+[c,s,f(-Math.sin(yaw)),c].join(',')+')'
}
const {length,feet,yaw,upper,lower}=entranceRail

// Both materials use this function. RGB multiplies the existing stone
// colour, W controls rain film pooling (zero on dry surfaces).
export const labFinish=/* glsl */`
float labBox(vec2 q,vec2 halfSize){
  return length(max(abs(q)-halfSize,0.));
}
float labStripe(float centreDistance,float radius,float span){
  float halfPx=max(.001,.5*span);
  return clamp((radius+halfPx-abs(centreDistance))/(2.*halfPx),0.,min(1.,radius/halfPx));
}
vec4 labPavers(vec3 stone,vec3 point,sampler2D grain,vec3 light,float sunlit,float wet){
  // At Mingyuan the apron and the drive form one continuous field of
  // dressed stone. Reuse the base slab map. Near the camera its baked
  // mortar line spans several pixels. Replace the broad centre with
  // a finer, coverage-filtered joint along the same .65 m module.
  vec2 tile=${axes(officeYaw)}*(point.xz-${xy(...officeOrigin)});
  vec2 tileSpan=fwidth(tile);
  if(tile.y>0.){
    float reach=smoothstep(0.,5.,tile.y);
    vec2 gap=abs(fract((tile-vec2(.45,.20))/.65+.5)-.5)*.65;
    vec2 close=1.-smoothstep(vec2(.008),vec2(.025),tileSpan);
    vec2 mortar=vec2(labStripe(gap.x,.00245,tileSpan.x),labStripe(gap.y,.00245,tileSpan.y))*close;
    vec2 soft=(1.-smoothstep(vec2(.002),vec2(.019),gap))*close;
    vec2 speck=texture2D(grain,point.xz*.31).rg-.5;
    float grainScale=1.+.49*speck.x+.18*speck.y;
    float joint=(1.+.43*max(soft.x,soft.y))*(1.-.74*max(mortar.x,mortar.y));
    vec3 tint=vec3(1.16,1.08,1.043)*grainScale*joint;
    return vec4(mix(vec3(1.),tint,reach),0.);
  }
  mat2 axes=${axes(shuimingYaw)};
  vec2 q=axes*(point.xz-${xy(garden.origin[0],garden.origin[1])});
  if(any(greaterThan(abs(q-vec2(25.,24.)),vec2(27.,25.))))return vec4(1.,1.,1.,0.);
  vec2 pixel=fwidth(q);
  vec4 wash=texture2D(grain,q*.00242);
  vec4 grit=texture2D(grain,q*.0261);
  vec4 fine=texture2D(grain,q*.192);
  vec2 repeatSize=${xy(width,depth)};
  vec2 cell=(q-${xy(u0,v0)})/repeatSize;
  vec2 gap=abs(fract(cell+.5)-.5)*repeatSize;
  // Slight differences in mineral colour between batches of stone.
  vec2 slab=cell*vec2(2.,3.);
  vec2 batch=textureLod(grain,(floor(slab)+.5)/256.,0.).gb-.5;
  float localColour=1.-smoothstep(.24,.93,max(pixel.x,pixel.y));
  float w=.004+.002*grit.b;
  float seam=max(labStripe(gap.x,w,pixel.x),labStripe(gap.y,w,pixel.y));
  float edge=1.-smoothstep(0.,.065,min(gap.x,gap.y));
  float scale=1.+.396*(wash.r-.5)+.315*(grit.g-.5)+.48*(fine.a-.5);
  scale*=1.-.49*seam-.052*edge;
  float speck=smoothstep(.72,.95,grit.r*.48+fine.g*.52);
  scale*=1.-.41*speck;
  scale*=1.+.34*batch.r*localColour;
  // Use the approach to the parked row for a broad, irregular worn area.
  // Leave the transient dark patches to the rain film.
  float wearPath=1.-smoothstep(.24,1.19,length((q-vec2(18.,28.))/vec2(8.,11.))+.48*(wash.a-.5));
  scale*=1.-wearPath*(.235+.25*(grit.b-.5)+.27*(wash.g-.5));

  // Broken white paint along the bike stands. Only the three near
  // intervals are visible in the reference. Soften the uncertain end.
  float paint=labStripe(q.x-${f(line)}+(grit.a-.5)*.025,${f(band*.5)},pixel.x);
  float v=q.y+.085*(grit.b-.5);
  float reach=smoothstep(${f(begin)},${f(begin+.1)},v)*(1.-smoothstep(${f(end-.04)},${f(end+.01)},v));
  float chip=max(labStripe(v-36.09,.103,pixel.y),labStripe(v-37.16,.202,pixel.y));
  float wear=mix(.254,.989,smoothstep(34.83,35.16,v))*(1.-.77*smoothstep(.61,.91,grit.b*.67+fine.r*.33));
  vec3 tone=mix(scale*(1.+vec3(.08,.035,-.076)*batch.g*localColour),vec3(1.275,1.26,1.16)/max(stone,vec3(.11)),paint*reach*(1.-chip)*wear);

  // Soft contact at the raised beds and the rail bases. The two narrow
  // directional shadows use the actual posts' local frame and elevations.
  float bed=100.;
  ${treeWells.map(([u,v,w,d])=>'bed=min(bed,labBox(q-'+xy(u,v)+','+xy(w*.5,d*.5)+'));').join('\n  ')}
  mat2 railAxes=${axes(yaw-shuimingYaw)};
  vec2 r=railAxes*(q-${xy(garden.rail.start[0],garden.rail.start[1])});
  float foot=100.;
  ${feet.map(u=>'foot=min(foot,labBox(r-'+xy(u,0)+',vec2(.19,.17)));').join('\n  ')}
  tone*=1.-.42*exp(-6.*bed)-.12*exp(-1.45*bed);
  tone*=1.-.64*exp(-15.*foot)-.15*exp(-3.5*foot);
  vec2 ray=railAxes*axes*light.xz/max(.13,light.y);
  float span=fwidth(r.y);
  float railShade=0.;
  ${[upper,lower].map((h,i)=>'vec2 p'+i+'=r+'+f(h-shuimingSlab)+'*ray;\n  railShade=max(railShade,labStripe(p'+i+'.y,.038,span+.018)*step(0.,p'+i+'.x)*step(p'+i+'.x,'+f(length)+'));').join('\n  ')}
  tone*=mix(vec3(1.),vec3(.37,.463,.622),railShade*sunlit*smoothstep(0.,.12,light.y));

  float water=0.;
  if(wet>.001){
    float pool=100.;
    ${stone.rain.map(([u,v,w,d])=>'pool=min(pool,length((q-'+xy(u,v)+')/'+xy(w,d)+'));').join('\n    ')}
    // Let the thinner film break up into little tributaries near
    // depressions and darken the channels between neighbouring slabs.
    vec2 textureVariation=texture2D(grain,q*.0091).rg-.5;
    float depth=pool+.69*(grit.b-.5)+1.13*textureVariation.r+.43*(wash.a-.5)-.11*edge;
    float rim=1.-smoothstep(.44,1.33,depth+.27*(fine.b-.5));
    float basin=1.-smoothstep(.14,.88,depth+textureVariation.g*.54);
    water=wet*(rim*.243+basin*.21-.034+.07*edge);
    tone*=1.-wet*(.264*rim+.135*basin+.14*seam);
  }
  return vec4(tone,water);
}
`
