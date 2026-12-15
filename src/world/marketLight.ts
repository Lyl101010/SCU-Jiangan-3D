/** A strip of shallow shop windows. Project each ray to the back wall,
 * the shelf or the ceiling, whichever is closest. The continuous coordinate
 * along a facade keeps even adjacent panes in phase as the camera moves.
 * Fittings and colours suggest activity without reproducing a business. */
export const shopWindow=/* glsl */`
vec3 marketWindow(vec3 reflected,vec3 pos,vec3 N,vec3 gaze,float night,float twilight) {
  if(pos.y>7.5||abs(N.y)>.25)return reflected;
  float upper=step(4.,pos.y);
  float h=pos.y-mix(.154,4.42,upper);
  vec2 t=vec2(N.z,-N.x);
  float u=dot(pos.xz,t);
  float face=clamp(abs(dot(gaze,N)),.09,1.);
  vec2 slope=vec2(dot(gaze.xz,t),gaze.y)/face;
  float depth=clamp((step(.0,slope.y)*2.94-h)/(abs(slope.y)<.001?.001:slope.y),0.,3.26);
  vec2 back=vec2(u,h)+depth*slope;
  float unit=back.x/5.76;
  vec2 sampleUV=(vec2(floor(unit),upper*7.)+.5)/256.;
  vec2 type=texture2D(skyNoise,sampleUV).rb;
  float fade=smoothstep(28.,111.,length(pos-cameraPosition));
  float activeBay=smoothstep(.13,.32,type.x);
  float intensity=mix(.19,1.,activeBay)*mix(1.,.32,upper);
  vec3 tone=mix(vec3(1.22,.675,.287),vec3(.85,.989,1.14),.89*type.y*type.y);
  vec3 wall=tone*(.196+.212*clamp(back.y*.36,0.,1.));
  float side=1.-smoothstep(.414,.475,abs(fract(unit)-.5));
  wall*=.47+.53*side;
  float shelfY=back.y*2.92;
  vec2 part=texture2D(skyNoise,(floor(vec2(back.x*3.67,shelfY))+.5)/256.).rg;
  float products=smoothstep(.19,.28,back.y)*(1.-smoothstep(1.76,2.08,back.y));
  float board=1.-smoothstep(.031,.105,fract(shelfY));
  vec3 items=mix(vec3(.51,.153,.048),vec3(.083,.287,.31),part.x)*(.257+.87*part.y);
  items=mix(items,vec3(.063,.039,.021),board);
  wall=mix(wall,items,products*side*(1.-upper)*(.94-.46*fade));
  if(depth<3.259){
    float ceiling=step(1.7,back.y);
    wall=tone*mix(.054,.297,ceiling);
    vec2 strip=abs(vec2(fract(unit*2.)-.5,depth-1.63));
    vec2 panel=1.-smoothstep(vec2(.231,.119),vec2(.275,.192),strip);
    wall+=vec3(1.89,1.67,1.32)*panel.x*panel.y*ceiling*(1.-fade);
  }
  // A low shelf, a little closer to the window than the back wall.
  vec2 counter=vec2(u,h)+slope*.72;
  float base=1.-smoothstep(.835,.956,counter.y);
  base*=step(.72,depth)*smoothstep(.144,.256,abs(fract(counter.x/5.76)-.5));
  vec3 wood=mix(vec3(.092,.044,.031),tone*.195,smoothstep(.71,.79,counter.y));
  wall=mix(wall,wood,base*(1.-upper));
  vec3 room=mix(wall,tone*.184,fade*.84)*intensity;
  float lights=.181+.92*night+.53*twilight;
  float transmittance=.168+.832*smoothstep(.021,.712,face);
  return reflected*(1.-night*.84)+room*transmittance*lights;
}
`

/** Warm light on the canopies, columns and steps. Use the blue channel
 * under the fixture, also used for the floor and in the moving pass. */
export const shopSpill=/* glsl */`
vec3 marketSpill(vec3 tint,vec3 pos,float lamp) {
  float nearGround=1.-smoothstep(3.92,5.1,pos.y);
  float bulb=exp(-abs(pos.y-3.77)*1.71)+.52*exp(-abs(pos.y-7.79)*1.86);
  float glow=(.54*nearGround+.87*bulb+.12)*(1.-smoothstep(8.,10.5,pos.y));
  return vec3(1.03,.731,.419)*(.036+tint)*glow*lamp;
}
`
