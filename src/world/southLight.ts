/** Emerald tint behind the actual shading blades. The same filter
 * applies to approximate reflections during motion and detailed skies.
 * Small fixtures and the soffit lamps retain their own colours. */
export const southGlass=/* glsl */`
vec3 gatePane(vec3 light,vec3 p,float night){
  vec2 q=p.xz-vec2(37.42,458.06);
  float x=abs(dot(q,vec2(.9701425,-.2425356)));
  if(x<16.7||p.y<.25)return light;
  float band=1.-.39*smoothstep(3.7,4.87,p.y)-.32*(1.-smoothstep(.39,1.14,p.y));
  float panel=floor((x-17.276)/1.265);
  float uneven=.68+.31*fract((panel+1.)*.44);
  vec3 green=light*vec3(.21,1.08,.36)+vec3(.002,.063,.015)*uneven;
  vec3 inside=vec3(.038,.105,.071)*(.73+.60*uneven);
  return mix(green,light*.43+inside,night)*band;
}`
