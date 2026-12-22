// The three channels store direct light, opacity and skylight integrated
// through the offline cloud volume. All are linear and premultiplied by
// coverage. Keep hue, forward scattering and wind dynamic at runtime.
export const summerSky=/* glsl */`
uniform sampler2D summerField;
uniform float cumulus;
// Project a local unit direction onto the upper half of an octahedron.
// The zenith is the centre of the map. The four edges
// meet the geometric horizon, with no seam while looking around it.
vec2 hemisphere(vec3 p){
  float r=abs(p.x)+abs(p.z)+max(0.,p.y);
  return vec2(.5)+vec2(p.x+p.z,p.x-p.z)*(.5/max(.0001,r));
}
vec3 summerSky(vec3 d){
  float h=clamp(d.y,0.,1.);
  float mu=clamp(dot(sun,d),0.,1.);
  vec3 air=vec3(.022,.167,.648)+vec3(.654,.647,.418)*exp(-vec3(3.85,1.92,.73)*h);
  air.b-=.198*exp(-13.*h);
  air.rg-=vec2(.143,.054)*mu*smoothstep(.026,.241,h)*(1.-h);
  air+=vec3(.132,.125,.126)*pow(mu,25.)+vec3(.035,.03,.018)*pow(mu,4.);
  // Forward scattering around the sun softens the transition between
  // the bright cloud rims and blue gaps high in the dome.
  air+=vec3(.146,.129,.044)*smoothstep(.31,.63,h)*pow(mu,5.);
  float t=.0048*clock;
  vec2 wind=vec2(.18*sin(t),.12*(1.-cos(t)));
  vec3 line=d+vec3(wind.x,0.,wind.y)*h;
  vec2 uv=hemisphere(line);
  vec3 a=texture2D(noises,uv*.71).rgb-.5;
  vec3 b=texture2D(noises,uv*1.99+a.xy*.0008).rgb-.5;
  vec3 c=texture2D(noises,uv*4.76+a.xy*.001).rgb-.5;
  vec2 knot=.00195*a.xy+.00114*b.xy+.00075*c.xy;
  vec3 cell=texture2D(summerField,uv+knot).rgb;
  // Thin high filaments are independent of the denser lower cloud deck.
  vec2 tails=(line.xz/(h+.118))*vec2(.0034,.019)+a.xy*.0016+b.yz*.00097;
  float feather=dot(texture2D(noises,tails).rg,vec2(.50,.21))+
       texture2D(noises,tails*2.7).g*.19+texture2D(noises,tails*5.6).r*.10;
  float streak=smoothstep(.435,.82,feather)*smoothstep(.029,.20,h)*.156;
  air=mix(air,vec3(.945,.985,1.03),streak);
  float strength=cumulus*smoothstep(.025,.195,h);
  float alpha=cell.g*strength;
  vec2 light=clamp(cell.rb,0.,cell.g)*strength;
  vec3 cloud=vec3(.304,.433,.643)*alpha
            +vec3(.574,.508,.364)*light.x+vec3(.416,.378,.305)*light.y;
  cloud+=vec3(.164,.143,.115)*pow(mu,8.)*(light.x+.55*light.y);
  // Gradual roll-off through sunlit edges, including in the linear mirror.
  vec3 hi=max(cloud-.805*alpha,0.);
  cloud-=hi*hi/(hi+.316);
  float disc=smoothstep(.99935,.99973,mu);
  air+=vec3(3.4,2.63,1.85)*disc;
  return cloud+air*(1.-alpha);
}
`
