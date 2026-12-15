import {bayAngle,diningCenter,diningYaw} from '../model/youthPlan'

/** The reflected ray meets either of the two planted strips flanking the
 * plaza. Read the same species and atlas as the eight trees outside. */
export const diningAxes=/* glsl */`
vec3 cafeAxes(vec3 d) {
  const vec2 u=vec2(${Math.cos(diningYaw).toFixed(8)},${(-Math.sin(diningYaw)).toFixed(8)});
  return vec3(dot(d.xz,u),d.y,dot(d.xz,vec2(-u.y,u.x)));
}
vec3 cafePoint(vec3 p) {
  return cafeAxes(p-vec3(${diningCenter[0].toFixed(3)},0.,${diningCenter[1].toFixed(3)}));
}
`

export const diningPane=/* glsl */`
uniform sampler2D cafeTrees;
uniform float autumn;
vec4 cafeRow(vec3 o, vec3 v, float s) {
  float t=(s*16.1-o.x)/(abs(v.x)<.0001?.0001:v.x);
  vec2 hit=o.zy+t*v.zy;
  float i=clamp(floor((hit.x-34.3)/9.88+.5),0.,3.);
  vec4 height=s<0.?vec4(10.9,10.9,10.5,10.6):vec4(9.5,9.1,9.6,10.5);
  float h=height[int(i)];
  vec2 uv=vec2(.5+s*(hit.x-34.3-i*9.88)/(.78*h),hit.y/h);
  vec4 leaf=texture2D(cafeTrees,clamp(uv,.005,.995)*vec2(.25,.5));
  leaf.a*=step(.02,t)*step(t,69.)*step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
  leaf.rgb=mix(leaf.rgb,vec3(1.8,1.04,.19)*leaf.g,autumn*.87);
  return leaf;
}
`

export const diningFresnel=/* glsl */`
  vec3 eye=normalize(vCampusPos-cameraPosition);
  vec3 outward=inverseTransformDirection(normal,viewMatrix);
  vec3 v=cafeAxes(reflect(eye,outward));
  vec3 o=cafePoint(vCampusPos);
  vec4 a=cafeRow(o,v,-1.),b=cafeRow(o,v,1.);
  vec4 tree=mix(a,b,step(a.a,b.a));
  vec2 horizon=normalize(v.xz+vec2(.0001));
  float row=texture2D(skyNoise,horizon*.16).r;
  float sky=smoothstep(.005,.093,v.y-(row-.46)*.11);
  float veil=texture2D(skyNoise,v.xz*.037+v.y*.026).g;
  float rim=pow(1.-clamp(dot(-eye,outward),0.,1.),3.);
  float warmth=pow(max(0.,dot(horizon,normalize(cafeAxes(sun).xz))),13.);
  vec3 pavement=mix(vec3(.011,.026,.025),vec3(.272,.21,.134),smoothstep(.02,.34,-v.y));
  vec3 blue=mix(vec3(.063,.174,.315),vec3(.39,.56,.62),exp(-abs(v.y)*4.6));
  vec3 daylight=mix(blue,vec3(.417,.497,.56),clouds*.8)*(.72+.51*veil);
  daylight+=vec3(2.24,1.9,1.33)*pow(max(0.,dot(v,cafeAxes(sun))),128.)*(1.-clouds);
  vec3 reflection=mix(pavement,daylight,sky);
  reflection=mix(reflection,tree.rgb*vec3(.57,.77,.73),tree.a*.94);
  reflection*=mix(vec3(.76,.98,.98),vec3(.032,.072,.156),night);
  reflection+=vec3(.75,.21,.057)*twilight*sky*(.23+warmth)*exp(-abs(v.y)*4.)*(1.-tree.a);
  outgoingLight=reflection+outgoingLight*.095;
  float strength=mix(.313,.15,night)+rim*.49+tree.a*(.35-.22*night);
  diffuseColor.a=clamp(strength*(.84+.35*diffuseColor.g),.11,.87);
`

/** Occlusion at gallery slabs and supplemental warm lighting behind glass. */
export const diningRoom=/* glsl */`
  vec3 pos=cafePoint(vCampusPos);
  float r=length(pos.xz);
  float exterior=smoothstep(10.,24.,r);
  float ankle=smoothstep(.37,1.07,pos.y);
  float drop=1.-.53*smoothstep(4.89,6.10,pos.y)*(1.-step(6.34,pos.y))*(1.-smoothstep(18.,20.,r));
  drop*=1.-.42*smoothstep(9.67,10.64,pos.y)*(1.-step(10.67,pos.y))*smoothstep(20.,23.,r);
  vec3 shade=mix(vec3(.70,.77,.78),vec3(.99,1.15,1.14),exterior);
  float lamps=.34+.26*exterior+.19*smoothstep(7.1,8.2,pos.y);
  float sector=atan(pos.x,max(pos.z,.01));
  float lens=smoothstep(.08,.93,.5+.5*cos(22.53*sector));
  float ring=exp(-abs(r-18.3)*.423);
  float ceiling=exp(-abs(pos.y-5.73)*.52)+exp(-abs(pos.y-11.54)*.42);
  lamps*=.67+.33*lens;
  lamps+=ring*ceiling*(.21+1.47*lens);
  float radial=dot(normalize(pos.xz),cafeAxes(inverseTransformDirection(normal,viewMatrix)).xz);
  lamps*=.913+.23*radial;
  vec3 glow=night*vec3(1.16,.717,.357)*lamps;
  outgoingLight=(outgoingLight*shade+diffuseColor.rgb*(glow+.09*(1.-night)))*drop*(.71+.29*ankle);
`

/** Five door lights on the tangent canopies, a soft wash on the
 * vertical sign and four lower fixtures along the facing tree beds. */
export const diningSpill=/* glsl */`
vec3 cafeLight(vec3 position){
  vec3 p=cafePoint(position);
  float d=length(p.xz);
  float yaw=atan(p.x,max(p.z,.01));
  const float gap=${(6*bayAngle).toFixed(8)};
  float door=clamp(floor(yaw/gap+.5),-2.,2.)*gap;
  vec2 n=vec2(sin(door),cos(door));
  vec2 offset=vec2(dot(p.xz,n)-26.49,dot(p.xz,vec2(n.y,-n.x)));
  float below=1.-smoothstep(3.26,4.37,p.y);
  float pool=dot(offset*vec2(.44,.51),offset*vec2(.44,.51));
  float poolLight=below*(.502/(1.+pool)+.055/(1.+.021*pool));
  float lower=exp(-.081*abs(d-25.7))*step(8.7,p.z);
  float diffuse=.066*lower*(1.-smoothstep(1.35,7.85,p.y));
  float narrow=abs(abs(offset.y)-1.01);
  vec3 direct=vec3(narrow*.74,(p.y-3.26)*1.53,offset.x);
  float focus=.414/(1.+dot(direct,direct))*below;
  vec3 letter=vec3((p.x+31.93)*.72,(p.y-10.21)*.215,(p.z-8.45)*.42);
  float signWash=.265/(1.+dot(letter,letter));
  vec2 row=vec2(abs(p.x)-17.45,min(abs(p.z-39.24),abs(p.z-59.)));
  float garden=(.792/(1.+.078*dot(row,row)))*(1.-smoothstep(4.56,8.7,p.y));
  return vec3(1.24,.765,.351)*(poolLight+signWash+garden)+vec3(.97,.796,.545)*(diffuse+focus);
}
`
