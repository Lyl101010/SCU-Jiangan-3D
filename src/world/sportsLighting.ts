import {sportsMasts} from '../model/sportsLamp'

/** Project four tilted lamps onto their own plaza. Fold the two axes so
 * each opposing pair is evaluated together. Shared by both render paths. */
export function mastLight(site:keyof typeof sportsMasts){
  const {local:[x,z],phase,throwDistance}=sportsMasts[site]
  const f=(n:number)=>n.toFixed(6)
  return /* glsl */`
vec3 plazaLamp(vec3 rgb, vec3 p, float nights){
  vec2 q=p.xz-vec2(${f(x)},${f(z)});
  float d=dot(q,q);
  float foot=1.-smoothstep(.045,.48,d);
  rgb*=1.-.54*foot;
  if(nights<.001||d>256.)return rgb;
  const vec2 l=vec2(${f(throwDistance*Math.cos(phase))},${f(throwDistance*Math.sin(phase))});
  vec2 r=2.*vec2(dot(q,l),dot(q,vec2(-l.y,l.x)));
  vec4 distances=max(vec4(d+dot(l,l))+vec4(r,-r),vec4(0.));
  vec4 beams=1./(1.+.076*distances);
  float pool=dot(beams,beams)*(1.-smoothstep(110.,256.,d));
  return rgb+nights*pool*(1.-.72*foot)*vec3(.103,.076,.044);
}
`
}
