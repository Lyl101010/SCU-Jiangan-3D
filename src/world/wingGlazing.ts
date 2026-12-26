// Reflected return of A, seen from the twelve bays of B. Work in A's
// corrected coordinates and intersect its two adjacent walls separately.
export const wingReturn=/* glsl */`
vec4 wingOpposite(vec3 local,vec3 v){
  vec3 p=local-vec3(178.36,0.,-27.24);
  vec2 t=normalize(vec2(-7.71,24.74));
  vec2 n=vec2(t.y,-t.x);
  float a=-dot(p.xz,n)/min(-.002,dot(v.xz,n));
  float b=-(p.z+.0364*p.x)/max(.002,v.z+.0364*v.x);
  vec3 x=p+a*v,y=p+b*v;
  float u=dot(x.xz,t);
  float side=step(.001,a)*step(a,79.)*step(0.,u)*step(u,25.9);
  float back=step(.001,b)*step(b,79.)*step(-27.3,y.x)*step(y.x,0.);
  vec2 st=mix(vec2(-y.x,y.y),vec2(u,x.y),side);
  float pane=1.-step(mix(7.41,14.69,side),st.x);
  vec2 cell=vec2(st.x/mix(1.06,2.099,side),st.y-1.04);
  float bars=max(hallMask(cell.x,.042),hallMask(cell.y,.038));
  float band=hallMask(cell.y*.25,.044);
  float value=texture2D(hallNoise,(floor(cell)+vec2(5.,147.))/256.).r;
  vec3 inside=mix(vec3(.075,.15,.19),vec3(.254,.413,.51),value)*(1.-.37*band);
  vec3 colour=mix(vec3(.451,.46,.43),mix(inside,vec3(.058,.082,.093),bars),pane*step(1.04,st.y));
  float top=1.-smoothstep(16.92,17.14,st.y);
  return vec4(colour,max(back,side)*step(.02,st.y)*top);
}
// At the door the glass also sees the light from the canopy. Intersect
// this plane only when the ray points out into the walk.
vec3 wingShade(vec3 o,vec3 v,vec3 reflection){
  float t=(5.96-o.y)/max(.002,v.y);
  vec3 p=o+t*v;
  float hit=step(.002,t)*step(.01,v.y)*step(-41.39,p.z)*step(p.z,-34.74)
      *step(p.x,189.38)*step(153.,p.x);
  float bay=(p.x-177.59)/4.49;
  float edges=max(hallMask(bay,.024),hallMask((p.z+41.3)/6.33,.031));
  float slat=hallMask(bay*9.,.169);
  vec3 panel=mix(vec3(.407,.568,.592),vec3(.63,.661,.599),slat);
  return mix(reflection,mix(panel,vec3(.048,.065,.069),edges),hit*.84);
}
`

export const wingInside=/* glsl */`
  vec3 o=teachingPoint(vCampusPos);
  float edge=clamp(50.119+o.z+.0173*(o.x-178.534),0.,1.);
  float wallDistance=max(-49.33-o.z-.0173*(o.x-178.534),0.);
  float light=1.-smoothstep(1.,8.6,wallDistance);
  float withinFloor=fract((o.y-.54)/4.106);
  // Roundoff at a slab top can send fract() to either end of the
  // interval. Join both ends before evaluating the ceiling shadow.
  float ceiling=smoothstep(.788,.938,withinFloor)*(1.-smoothstep(.95,.997,withinFloor));
  float slab=1.-.35*ceiling;
  float warm=.39+.61*light;
  float lamp=smoothstep(.813,.91,diffuseColor.r)*ceiling;
  vec3 fill=vec3(.937,.95,1.)*(.143+.082*edge)+night*vec3(.76,.557,.316);
  outgoingLight=(outgoingLight*(.335+light*.344)+diffuseColor.rgb*fill*warm)*slab;
  outgoingLight+=vec3(1.36,1.03,.56)*night*lamp;
`
