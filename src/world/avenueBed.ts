import {centre,lamps,sides} from '../../data/qiming-avenue.json'
import {avenueLight,clearSky} from './avenueLight'
import {teachingFrame} from './qimingLight'
import {seasonUniform} from './foliage'
import {contactLight} from './contact'
import {crownOcclusion} from './crownShade'

// Four narrow beds in the teaching street. Ground occlusion, low-angle
// tree shadows, trunk positions and the actual bollards use world metres.
// Do not multiply a projected crown, a baked crown, and a shadow map.
const lights=lamps.map(x=>x.toFixed(4))
export const soil=seasonUniform+teachingFrame+avenueLight+contactLight+crownOcclusion+/* glsl */`
uniform sampler2D soilGrain,soilShade,soilGrass;
uniform vec3 groundSky,groundBeam;
const float pathLamps[${lamps.length}]=float[${lamps.length}](${lights.join(',')});
float pathBulb(vec2 pt){
  int i=0,b=${lamps.length-1};
  for(int j=0;j<${Math.ceil(Math.log2(lamps.length))};j++){
    int mid=(i+b)/2;
    if(pt.x>=pathLamps[mid])i=mid;
    else b=mid;
  }
  float x=min(abs(pt.x-pathLamps[i]),abs(pt.x-pathLamps[b]));
  float y=min(abs(pt.y-(${sides[0]})),abs(pt.y-(${sides[1]})));
  return x*x+y*y;
}

// One fallen fan, two lobes, a fine cleft and a short stalk. Generate
// from the existing noise table, fixed to the ground as the view moves.
// The lobes become area coverage when narrower than the projected pixel.
vec3 fallenFan(vec3 colour,vec2 cell,float size,float density){
  vec3 distant=mix(colour,vec3(.746,.392,.021),.058*density);
  if(size>=.75||density<=.0)return distant;
  vec4 seed=textureLod(soilGrain,(floor(cell)+.5)/256.,0.);
  float angle=seed.r*6.283185;
  float reach=.174+.104*seed.g;
  vec3 leaf=mix(vec3(.482,.204,.019),vec3(.967,.683,.036),seed.b);
  vec2 offset=fract(seed.rg*vec2(31.67,47.83))-.5;
  vec2 d=fract(cell)-.5-offset*.537;
  vec2 u=vec2(cos(angle),sin(angle));
  vec2 q=vec2(dot(d,u),dot(d,vec2(-u.y,u.x)))/reach;
  q.y+=.335;
  float edge=clamp(size/reach,.019,.57);
  float notch=1.-smoothstep(0.,.15,abs(q.x));
  float blade=max(length(q)-.97+.166*notch,abs(q.x)*.71-q.y);
  float stem=max(abs(q.x)-.025,abs(q.y+.212)-.236);
  float dag=1.-smoothstep(-edge,edge,min(blade,stem));
  float shadow=1.-smoothstep(-edge,edge,blade-.085);
  float ribs=sin(26.*atan(q.x,max(.025,q.y)));
  vec3 tint=leaf*(.91+.082*ribs*(1.-smoothstep(.028,.108,edge)));
  float present=step(seed.a,density);
  vec3 close=mix(colour*(1.-.29*shadow*present),tint,dag*present);
  return mix(close,distant,smoothstep(.14,.75,size));
}
vec3 gardenLight(vec3 pos,vec3 sunRay,float sunlit,
                 float day,float nightTime,float wet,float low){
  vec3 a=teachingPoint(pos);
  vec2 pt=vec2(a.x,a.z-(${centre[0]}+${centre[1]}*a.x));
  int left=aisleIndex(a.x);
  float dist=min(distance(a.xz,rowRoots[left].xy),distance(a.xz,rowRoots[left+1].xy));
  vec4 wild=texture2D(soilGrain,pt*.0022);
  vec4 fine=texture2D(soilGrain,pt*.034);
  vec4 seed=texture2D(soilGrain,pt*.163);
  float grass=texture2D(soilGrass,pos.xz*.27).g;
  vec2 grid=mat2(.943,.332,-.332,.943)*pt*5.71;
  float blur=max(length(dFdx(grid)),length(dFdy(grid)));
  float fringe=smoothstep(.39,1.14,dist+.18*(fine.g-.5));
  float sod=smoothstep(.28,.71,.56*wild.b+.28*fine.b+.16*seed.b)*fringe;
  vec3 clay=vec3(.135,.080,.043);
  vec3 turf=mix(vec3(.064,.145,.028),vec3(.195,.157,.021),autumn);
  vec3 albedo=mix(clay,turf,sod)*(.658+.58*grass);
  albedo*=.596+.394*fine.r+.433*seed.a;
  if(autumn>.001){
    float scatter=clamp(.67+1.14*(wild.a-.5)+.42*(fine.b-.5),.0,.99);
    vec3 fallen=fallenFan(albedo,grid,blur,scatter);
    albedo=mix(albedo,fallen,autumn);
  }
  vec3 sh=texture2D(soilShade,pos.xz/vec2(3072.,-2048.)+.5).rgb;
  float ambient=(.72+.28*sh.r)*(.49+.51*smoothstep(.18,.83,dist));
  float branch=day>.001?ginkgoShade(a):.0;
  float canopy=(1.-smoothstep(.3,3.57,dist))*(.7+.3*wild.r);
  float shadows=max(branch,max(.84*canopy,1.-sh.g))*(.86+.24*fine.b);
  float shade=mix(1.,1.-min(1.,shadows),day);
  if(low>.5)shade=1.-treeShadow(pos);
  float shaft=min(shade,.248+.752*sunlit);
  float direct=max(.0,sunRay.y)*shaft;
  vec3 colour=albedo*(groundSky*ambient+groundBeam*direct)*.31831;
  float lamp=pathBulb(pt);
  colour+=nightTime*(.028+albedo)*vec3(1.49,.786,.334)*
    (1.07/(.794+lamp)+sh.b*.18);
  colour*=.59+.41*smoothstep(.016,.136,lamp);
  return colour*(1.-wet*.284)*groundContact(pos);
}
`

export const sunlitBed=/* glsl */`
  float beam=groundBeam.g*max(sun.y,.0);
  float cover=beam<.002?1.:clamp((outgoingLight.g*3.14159/max(.001,diffuseColor.g)-groundSky.g)/beam,0.,1.);
  outgoingLight=gardenLight(vCampusPos,sun,cover,${clearSky},
    night,rain,max(max(afternoon,dawn),golden));
`

// Gestures use the same leaf positions, ambient and beam colours.
export const movingBed=soil+/* glsl */`
#include <fog_pars_fragment>
#include <tonemapping_pars_fragment>
uniform vec3 sunDirection;
uniform float night,clouds,rain,twilight,dawn,afternoon,golden;
varying vec3 surfacePos;
void main(){
  vec3 rgb=gardenLight(surfacePos,sunDirection,1.,${clearSky},
    night,rain,max(max(afternoon,dawn),golden));
  gl_FragColor=vec4(ACESFilmicToneMapping(rgb),1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
