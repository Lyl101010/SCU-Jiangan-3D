import {hallYaw} from '../model/auditoriumPlan'
import {rowProjection} from './returnGlass'
import {centre} from '../../data/qiming-avenue.json'
import {pathLights} from './pathLamp'
import {daylight} from './twilight'

// Fixed solar direction of the clear sky, rotated into A's local frame.
const c=Math.cos(hallYaw),s=-Math.sin(hallYaw)
const dir=[c*daylight.x+s*daylight.z,daylight.y,c*daylight.z-s*daylight.x]
const f=(v:number)=>v.toFixed(8)
export const avenueLight=rowProjection+/* glsl */`
// Project the very same trunks and leaf silhouettes towards the sun.
// Widths are in the plane perpendicular to the horizontal light vector.
float veil(vec3 p,vec3 ray,vec4 tree){
  vec2 d=tree.xy-p.xz;
  vec2 r=normalize(ray.xz);
  float run=dot(r,d);
  float h=p.y+run*ray.y/length(ray.xz);
  float side=dot(d,vec2(-r.y,r.x))/tree.w;
  // The sun can hit the edge of the canopy before crossing the plane
  // through the trunk. Estimate the chord through its horizontal section.
  if(run<.0||abs(side)>.5||h<.0)return .0;
  float depth=sqrt(max(0.,.25-side*side))*tree.w;
  float offset=min(depth*.87,run)*smoothstep(.25,.55,h/tree.z);
  vec2 uv=vec2(.5+side,(h-offset*ray.y/length(ray.xz))/tree.z);
  if(uv.y>1.)return .0;
  vec2 shape=ginkgoShape(aisleSeed(tree));
  vec2 at=clamp(ginkgoView(uv,shape),.006,.994)*vec2(.25,.5);
  // The solar disk softens the silhouette as distance to the receiver grows.
  vec4 tap=textureLod(rowImage,at,clamp(log2(.97+(run-offset)*.142),.1,2.9));
  float light=smoothstep(.035,.44,tap.g);
  return smoothstep(.016,.935,tap.a)*(.982-.74*light);
}
float ginkgoShade(vec3 p){
  const vec3 ray=vec3(${dir.map(f).join(',')});
  float z=p.z-(${f(centre[0])}+${f(centre[1])}*p.x);
  if(z<.0||z>15.||p.y>18.)return .0;
  float x=p.x-ray.x*z/(ray.z-(${f(centre[1])}*ray.x));
  if(x<8.||x>188.)return .0;
  int i=aisleIndex(x);
  float a=veil(p,ray,rowRoots[i]);
  float d=veil(p,ray,rowRoots[i+1]);
  return 1.-(1.-a)*(1.-d);
}
`

export const avenueStone=avenueLight+pathLights+/* glsl */`
vec3 avenueTiles(vec3 rgb,vec3 p,float sunny){
  float z=p.z-(${f(centre[0])}+${f(centre[1])}*p.x);
  float edge=smoothstep(10.,16.,p.x)*(1.-smoothstep(176.,181.,p.x))*
    smoothstep(1.8,2.75,z)*(1.-smoothstep(10.6,12.,z));
  if(edge<.001||sunny<.01)return rgb;
  float shadow=ginkgoShade(p);
  vec3 light=rgb*vec3(1.27,1.22,1.25)+vec3(.222,.172,.202);
  light*=mix(vec3(1.),vec3(.64,.65,.69),shadow);
  return mix(rgb,light,edge*sunny);
}
`

export const clearSky='(1.-smoothstep(.04,.66,max(max(night,clouds),max(max(dawn,afternoon),max(twilight,golden)))))'
