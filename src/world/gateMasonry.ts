import {eastGateCenter,gateYaw} from '../model/axialPlan'

/** Local masonry coordinates. The flowers and stone books share the
 * east-gate batch but must keep their own surface finish. */
export const portalFrame=/* glsl */`
vec3 portalCoordinates(vec3 p){
  vec2 d=p.xz-vec2(${eastGateCenter.map(x=>x.toFixed(6)).join(',')});
  vec2 across=vec2(${Math.cos(gateYaw).toFixed(8)},${(-Math.sin(gateYaw)).toFixed(8)});
  return vec3(dot(d,across),p.y,dot(d,vec2(-across.y,across.x)));
}
float portalShade(vec3 q){
  float y=q.y;
  float depth=abs(q.z);
  // Opening into a vault progressively removes the view of the sky.
  float inside=1.-smoothstep(.12,2.18,depth);
  float head=smoothstep(2.9,5.8,y);
  float inner=1.-inside*(.145+.129*head);
  float sill=1.-smoothstep(0.,.43,y);
  float cap=1.-smoothstep(0.,.345,abs(y-8.298));
  float foot=1.-smoothstep(0.,.252,abs(y-1.255));
  return inner*(1.-.26*sill-.30*cap-.15*foot);
}
`

export const portalSurface=/* glsl */`
uniform sampler2D portalGrain;
uniform float isGateBrick;
vec3 portalStone(vec3 rgb,vec3 pos,vec3 pigment,float darkness,float cover){
  vec3 q=portalCoordinates(pos);
  float a=abs(q.x),y=q.y,v=abs(q.z);
  if(a>10.71||v>2.39||y<.04)return rgb;
  // All frequencies use the same metric frame on both sides of a seam.
  vec2 st=vec2(q.x+.656*q.z,y+.23*q.z);
  vec3 cloud=texture2D(portalGrain,st*.0052).rgb;
  vec3 speck=texture2D(portalGrain,st*.029+cloud.rb*.0032).rgb;
  vec3 grain=texture2D(portalGrain,st*.123).rgb;
  vec2 drift=vec2(st.x*.024,st.y*.0021)+speck.gb*.0012;
  float streak=texture2D(portalGrain,drift).r;
  float damp=smoothstep(.4,.81,.57*cloud.g+.43*speck.r);
  float roof=smoothstep(8.15,8.47,y);
  float base=1.-smoothstep(1.19,1.6,y);
  float trim=max(base,roof);
  float fall=1.-smoothstep(0.,1.63,max(0.,8.321-y));
  float stain=smoothstep(.48,.86,streak)*(trim*.25+.19*fall+.073*damp);
  float colour=1.+.17*(cloud.b-.5)+.25*(speck.g-.5)+.26*(grain.b-.5);
  float age=1.-(.12+.18*trim)*damp-stain;
  vec3 blush=mix(vec3(1.018,.989,1.034),vec3(1.015,.881,.829),cloud.r);
  vec3 finish=mix(vec3(1.),blush,trim);
  finish*=mix(vec3(1.),vec3(.993,.944,.991),isGateBrick);
  vec3 surface=rgb*finish*colour*age*portalShade(q);
  // A little reflected daylight from the paving reaches the arch soffit.
  float light=(1.-smoothstep(1.26,2.12,v))*smoothstep(1.3,5.,y)*(1.-smoothstep(6.9,7.5,y));
  surface+=pigment*vec3(.084,.063,.045)*light*(1.-darkness)*(1.-.68*cover);
  return surface;
}
`
