import {hillSpec,hillYaw,hillFrame} from '../model/hillPlan'
import {pavingPattern} from './whiteLight'

const treeRow=hillSpec.wells.map(([u,v])=>{
  const [x,z]=hillFrame.q(u,v)
  return 'distance(p,vec2('+x.toFixed(2)+','+z.toFixed(2)+'))<.11'
})
export const hillLime=/* glsl */`
bool hillAvenue(vec2 p){return ${treeRow.join('||')};}
const float whiteLine=1.28;
`

/** Pebble margins, darker individual pavers and a transverse red line.
 * Match the intervals in the entrance photograph. The long axis of each
 * pale brick lies across the walk. Smooth the joints before subpixel size. */
export const hillPaving=pavingPattern+/* glsl */`
uniform sampler2D hillNoise,hillShade;
vec2 hillUV(vec3 point){
  vec2 v=point.xz-vec2(${hillSpec.origin.join(',')});
  vec2 axis=vec2(${Math.cos(hillYaw).toFixed(9)},-${Math.sin(hillYaw).toFixed(9)});
  return vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
}
vec3 hillFinish(vec3 rgb,vec3 colour,vec3 point,vec3 tint,float dark,float wet,float overcast,float lowSun){
  vec2 uv=hillUV(point);
  vec3 shade=texture2D(hillShade,point.xz/vec2(3072.,-2048.)+.5).rgb;
  float focus=1.-smoothstep(11.,42.,distance(cameraPosition,point));
  vec3 fine=texture2D(hillNoise,uv*.38).rgb;
  vec3 marks=texture2D(hillNoise,uv*.045).rgb;
  if(tint.r<.18){
    rgb*=kerbPebbles(uv)*(1.08+(marks.b-.5)*.32+(fine.r-.5)*.53);
  }else{
    // One red band in roughly 28 rows, with a short row of narrow
    // square tiles at the grass edge and around each planting pit.
    float red=step(tint.g*1.9,tint.r);
    float trim=1.-step(.43,tint.r);
    vec2 cell=(uv-vec2(17.51,-9.858))/vec2(.224,.448);
    float band=1.-step(.5,mod(floor(cell.x),28.));
    cell.y*=1.+max(band,red);
    cell.y+=.5*mod(floor(cell.x),2.);
    cell=mix(cell,vec2(uv.x/.51,.5),trim);
    float gap=pavingJoints(cell,vec2(.017,.009));
    vec2 key=floor(cell);
    float b=fract(dot(key,vec2(.1814,.6739)));
    float j=fract(dot(key,vec2(.591,.351)));
    vec3 tone=mix(vec3(.86,.838,.872),vec3(1.21,1.198,1.16),b);
    tone*=mix(vec3(1.0),vec3(1.07,.818,.797),step(.76,j));
    tone=mix(tone,vec3(.987,.276,.236),band*(1.-max(red,trim)));
    rgb*=mix(vec3(1.),tone,focus)*(1.-focus*.71*gap);
    rgb*=1.+.188*(fine.b-.5)+.22*(marks.r-.5);
  }
  float sun=1.-(1.-shade.g)*(1.-dark)*(1.-lowSun)*(1.-.81*overcast);
  rgb*=mix(vec3(.289,.357,.48),vec3(1.),sun);
  rgb*=mix(.72,1.,shade.r)*(1.-.153*wet);
  rgb+=dark*shade.b*vec3(1.21,.711,.364)*(.074+colour);
  return rgb;
}
`

/** Bedding planes run continuously across the hand-built edges. The
 * flecks on the cut stone should stay in place as the camera circles. */
export const hillRock=/* glsl */`
uniform sampler2D outcrop;
vec3 hillSand(vec3 rgb,vec3 point,vec3 paint,vec3 normal,float wet,float dark){
  vec3 p=point+vec3(615.186,-.711,100.237);
  vec3 a=normal*normal;
  vec3 w=a*a;
  w/=max(.001,w.x+w.y+w.z);
  vec3 mark=texture2D(outcrop,p.zy*.019).rgb*w.x+
            texture2D(outcrop,p.xz*.019).rgb*w.y+
            texture2D(outcrop,p.xy*.019).rgb*w.z;
  vec2 v=p.xy*vec2(.81,1.)+p.z*vec2(-.68,.116);
  vec3 texture1=texture2D(outcrop,v*.067).rgb;
  vec3 texture2=texture2D(outcrop,v*.221).rgb;
  float stain=texture2D(outcrop,v*vec2(.021,.0049)).g;
  float rough=.51*mark.r+.28*texture1.g+.21*texture2.b;
  float layer=texture2D(outcrop,
    vec2(v.x*.003,(v.y-.067*p.x)*.038)+.0017*vec2(mark.g,rough)).a;
  float lines=smoothstep(.696,.89,layer*.77+.23*texture1.b);
  float height=p.y+(rough-.54)*.51;
  float shade=1.-smoothstep(.023,.626,height);
  float grit=smoothstep(.62,.89,texture2.r*.62+texture1.g*.23+mark.g*.15);
  float patina=smoothstep(.54,.866,stain*.58+rough*.42);
  float lichen=smoothstep(.36,.756,rough+.14*texture2.r)*shade;
  vec3 mineral=mix(vec3(.92,.87,.804),vec3(1.126,1.17,1.19),mark.b);
  mineral*=mix(vec3(1.),vec3(.65,.46,.308),patina);
  mineral*=mix(vec3(1.),vec3(.33,.416,.114),lichen);
  mineral*=(.77+.42*rough+.26*(texture2.g-.35))*(1.-.317*grit-.17*lines);
  float letters=step(paint.g*4.3,paint.r);
  rgb*=mix(mineral,vec3(1.05+.28*texture2.r),letters);
  rgb*=1.-.354*shade-.229*wet;
  return rgb+vec3(.019,.012,.006)*paint*dark;
}
`

/** Only the ends of the leaves rotate in a gust. The whole rachis
 * remains attached to the crown and all adjoining folds share a bend. */
export const frondVertex=/* glsl */`
varying vec2 rib;
uniform float rain,clock;
`
export const frondMotion=/* glsl */`
#include <begin_vertex>
rib=uv;
#ifdef USE_INSTANCING
  vec3 root=instanceMatrix[3].xyz;
  float time=dot(root.xz,vec2(.566,.719))+clock*1.629;
  float bend=rib.y*rib.y*(.014+.029*rain);
  transformed.y+=bend*(sin(time)+.4*cos(time*1.744+root.y));
  transformed.x+=bend*sin(time*.847);
#endif
`
export const frondLight=/* glsl */`
varying vec2 rib;
uniform sampler2D palmNoise,palmGround;
vec3 palmShade(vec3 rgb,vec3 point,vec3 colour,vec3 dir,vec3 light,float cloudy,float dark,float wet,float dusk){
  vec3 shadow=texture2D(palmGround,point.xz/vec2(3072.,-2048.)+.5).rgb;
  float twist=dot(dir,light);
  float thin=clamp(.3+rib.y*.56,0.,1.);
  float lit=thin*(.44+.56*abs(twist))*(1.-.58*cloudy);
  float crosslight=1.-.93*dark-.67*dusk;
  float near=1.-smoothstep(9.,33.,distance(cameraPosition,point));
  float vein=1.-smoothstep(.004,.089,abs(fract(5.32*rib.x+.49)-.5));
  float dust=texture2D(palmNoise,(point.xz+point.y*vec2(.52,-.32))*.238).r;
  float grain=1.+near*(.146*vein+.26*(dust-.5));
  float inner=smoothstep(.0,.81,rib.y);
  vec3 fill=vec3(.229,.277,.126)+vec3(.38,.326,.205)*lit;
  fill*=mix(vec3(1.),vec3(1.39,.61,.206),dusk);
  rgb=rgb*(.686+.281*inner)+fill*crosslight*colour*(.21+.726*inner);
  rgb+=vec3(.521,.295,.116)*shadow.b*colour*dark*(1.-smoothstep(1.,4.,point.y));
  return rgb*grain*(1.-.133*wet);
}
`

export const palmBark=/* glsl */`
uniform sampler2D palmNoise;
varying vec2 rind;
vec3 palmScars(vec3 rgb,vec3 point,float wet){
  vec2 p=vec2(rind.x,rind.y);
  vec3 rough=texture2D(palmNoise,(point.xz+point.y*vec2(.51,-.38))*.164).rgb;
  vec2 fibre=texture2D(palmNoise,p*vec2(.344,.022)).rg;
  float groove=abs(fract(6.57*p.y+sin(12.566*p.x)*.085+rough.g*.11)-.5);
  float scale=abs(fract(11.*p.x+.5*floor(8.94*p.y))-.5);
  float scar=1.-smoothstep(.025,.096,groove+.172*scale);
  float shade=.81+.318*fibre.r+.272*(rough.b-.54);
  float ridges=.112*smoothstep(.27,.35,groove)-.37*scar;
  float near=1.-smoothstep(8.,32.,distance(cameraPosition,point));
  return rgb*(shade+ridges*near)*(1.-.241*wet);
}
`

// Keep the same two dominant grain scales as hillSand. At 512 x 341 the
// finer strata contribute little, but the warm face, moss line and flecks
// remain visible as the visitor stops in front of the inscription.
export const hillSandMotion=/* glsl */`
uniform sampler2D outcrop;
vec3 hillMoving(vec3 rgb,vec3 point,vec3 paint,float wet,float dark){
  vec3 p=point+vec3(615.186,-.711,100.237);
  vec2 v=p.xy*vec2(.81,1.)+p.z*vec2(-.68,.116);
  vec3 coarse=texture2D(outcrop,v*.067).rgb;
  vec3 fine=texture2D(outcrop,v*.221).rgb;
  float rough=.255+.28*coarse.g+.21*fine.b;
  float shade=1.-smoothstep(.023,.626,p.y+(rough-.54)*.51);
  float grit=smoothstep(.62,.89,fine.r*.62+coarse.g*.23+.075);
  float lichen=smoothstep(.36,.756,rough+.14*fine.r)*shade;
  vec3 mineral=mix(vec3(.979,.964,.936),vec3(.33,.416,.114),lichen);
  mineral*=(.77+.42*rough+.26*(fine.g-.35))*(1.-.317*grit);
  rgb*=mix(mineral,vec3(1.05+.28*fine.r),step(paint.g*4.3,paint.r));
  return rgb*(1.-.354*shade-.229*wet)+vec3(.019,.012,.006)*paint*dark;
}`
