import {caseBase,caseFrame,casePosts,caseShaft} from '../model/qimingCasePlan'
import {daylight} from './twilight'

// Local s along the end wall, d away from it. The square posts line
// up on s=0 here. The short arms under the head stay above the path.
const {q,local,yaw}=caseFrame
const front=casePosts[0]
const centre=q(front.s,0)
// Project a direction, not the row position. q(s,d) uses an absolute
// origin, so first move from q(0,0) by the sunlight displacement.
const [x,z]=q(0,0)
const [sx,sd]=local([x-daylight.x/daylight.y,z-daylight.z/daylight.y])
const slope=sd/sx
const across=1/Math.hypot(1,slope)
const toGL=(p:number[])=>p.map(k=>k.toFixed(7)).join(',')
const stations=casePosts.map(p=>p.d)

export const endPaving=/* glsl */`
float nearestPost(float d){
  vec4 a=abs(vec4(d)-vec4(${toGL(stations.slice(0,4))}));
  vec3 b=abs(vec3(d)-vec3(${toGL(stations.slice(4))}));
  a.xyz=min(a.xyz,b);
  return min(min(a.x,a.y),min(a.z,a.w));
}
vec3 endFootShade(vec3 p,float pixel,float sunny){
  vec2 off=p.xz-vec2(${toGL(centre)});
  if(dot(off,off)>115.||pixel>.24)return vec3(1.);
  vec2 axis=vec2(${toGL([Math.cos(yaw),-Math.sin(yaw)])});
  vec2 q=vec2(dot(axis,off),dot(vec2(-axis.y,axis.x),off));
  vec2 box=max(abs(q-vec2(${toGL([caseBase.s-front.s,caseBase.d])}))-
               vec2(${toGL([caseBase.w/2,caseBase.l/2])}),0.);
  vec2 foot=max(vec2(abs(q.x),nearestPost(q.y))-${front.w/2},0.);
  float shade=max(.55*(1.-smoothstep(.0,.032,dot(foot,foot))),
                  .51*(1.-smoothstep(.0,.128,dot(box,box))));
  // Limit the projected shaft to the part above the paving. The sun
  // moves the *shadow* towards +s and back towards the building.
  float d=nearestPost(q.y-q.x*(${slope}))*${across};
  float aa=.014+.58*pixel;
  float edge=max(-q.x,q.x-${sx}*(${front.top}-p.y));
  float coverage=1.-smoothstep(-aa,aa,max(edge,d-${caseShaft*.5*(1+Math.abs(slope))*across}));
  vec3 light=mix(vec3(1.),vec3(.45,.54,.69),sunny*coverage);
  return mix(light*(1.-shade),vec3(1.),smoothstep(.064,.24,pixel));
}
`
