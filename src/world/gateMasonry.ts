import {eastGateCenter,gateYaw} from '../model/axialPlan'

/** Local masonry coordinates. The flowers and stone books share the
 * east-gate batch but must keep their own surface finish. */
export const portalFrame=/* glsl */`
vec3 portalCoordinates(vec3 p){
  vec2 d=p.xz-vec2(${eastGateCenter.map(x=>x.toFixed(6)).join(',')});
  vec2 across=vec2(${Math.cos(gateYaw).toFixed(8)},${(-Math.sin(gateYaw)).toFixed(8)});
  return vec3(dot(d,across),p.y,dot(d,vec2(-across.y,across.x)));
}
// Cool sky and warm paving reflected on the upper surface facing the
// forecourt. Keep the effect off the vault, rear face and side books.
vec3 portalBounce(vec3 q,float darkness){
  float upper=smoothstep(7.,8.7,q.y)*smoothstep(.3,2.02,q.z);
  return vec3(.053,.046,.07)*upper*smoothstep(.65,1.,darkness);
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
vec3 portalStone(vec3 rgb,vec3 pos,vec3 pigment,vec2 lining,float darkness,float cover){
  vec3 q=portalCoordinates(pos);
  float a=abs(q.x),y=q.y,v=abs(q.z);
  // All frequencies use the same metric frame on both sides of a seam.
  vec2 st=vec2(q.x+q.z,y);
  // The front projection collapses near the crown. Unroll that surface
  // instead, using the arc distance and depth stored by the gate builder.
  float opening=min(a,abs(a-6.94));
  bool vault=opening<2.081&&v<2.079&&y>=4.839&&y<6.922;
  if(vault)st=lining;
  vec3 cloud=texture2D(portalGrain,st*.0052).rgb;
  vec3 speck=texture2D(portalGrain,st*.029+cloud.rb*.0032).rgb;
  vec3 grain=texture2D(portalGrain,st*.123).rgb;
  vec2 drift=vec2(st.x*.053,st.y*.007)+speck.gb*.0016;
  float streak=texture2D(portalGrain,drift).r;
  // Automatic mip selection uses neighbouring fragments. All four
  // samples must run before the per-fragment bounds test.
  if(a>10.71||v>2.39||y<.04)return rgb;
  float damp=smoothstep(.4,.81,.57*cloud.g+.43*speck.r);
  float roof=smoothstep(8.15,8.47,y);
  float base=1.-smoothstep(1.19,1.6,y);
  float trim=max(base,roof);
  float fall=(1.-smoothstep(0.,1.63,8.321-y))*(1.-smoothstep(8.29,8.41,y));
  // Water collects under the cap, at the sides of the plaque and where
  // the two rows of smaller tablets meet the end posts.
  float sides=1.-smoothstep(.015,.23,min(abs(a-2.75),abs(a-3.15)));
  float rim=1.-smoothstep(.01,.154,min(abs(y-9.05),abs(y-10.14)));
  float drip=1.-smoothstep(.02,.21,abs(a-3.79));
  float seams=max(sides,rim*(1.-smoothstep(2.64,2.93,a)));
  seams=max(seams*(1.-smoothstep(.62,1.11,abs(y-9.6))),drip*fall);
  float stain=smoothstep(.38,.86,streak)*(.034*trim+.138*fall+.132*seams);
  float textureScale=vault?.56:1.;
  float colour=1.+(.129*(cloud.b-.5)+.19*(speck.g-.5)+.245*(grain.b-.5))*textureScale;
  float age=1.-(.091+.085*trim)*damp-stain-.061*seams;
  vec3 blush=mix(vec3(1.018,.989,1.034),vec3(.955,.828,.861),cloud.r);
  vec3 finish=mix(vec3(1.),blush,trim);
  finish*=mix(vec3(1.),vec3(.993,.944,.991),isGateBrick);
  vec3 surface=(rgb+pigment*portalBounce(q,darkness))*finish*colour*age*portalShade(q);
  // A little reflected daylight from the paving reaches the arch soffit.
  float light=(1.-smoothstep(1.26,2.12,v))*smoothstep(1.3,5.,y)*(1.-smoothstep(6.9,7.5,y));
  surface+=pigment*vec3(.084,.063,.045)*light*(1.-darkness)*(1.-.68*cover);
  return surface;
}
`
