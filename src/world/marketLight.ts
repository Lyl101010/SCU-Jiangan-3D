/** Tangent offset in metres, then the projected bay centre. The
 * shallower door instance shares its window's centre and lighting. */
export function shopVertex(source:string){
  return 'varying vec2 vShopBay;\n'+source.replace('void main(){','void main() {').replace('void main() {',`void main() {
    #ifdef USE_INSTANCING
      vec2 shopAxis=instanceMatrix[0].xz;
      vShopBay=vec2(position.x*length(shopAxis),dot(instanceMatrix[3].xz,normalize(shopAxis)));
    #else
      vShopBay=vec2(0.);
    #endif`)
}

/** A strip of shallow shop windows. Project each ray to the back wall,
 * the shelf or the ceiling, whichever is closest. The continuous coordinate
 * along a facade keeps even adjacent panes in phase as the camera moves.
 * Fittings and colours suggest activity without reproducing a business. */
export const shopWindow=/* glsl */`
varying vec2 vShopBay;
vec3 marketWindow(vec3 reflected,vec3 pos,vec3 N,vec3 gaze,float night,float twilight) {
  if(pos.y>7.5||abs(N.y)>.25)return reflected;
  float upper=step(4.,pos.y);
  float h=pos.y-mix(.154,4.42,upper);
  vec2 t=vec2(N.z,-N.x);
  float u=vShopBay.x;
  float face=clamp(abs(dot(gaze,N)),.09,1.);
  vec2 slope=vec2(dot(gaze.xz,t),gaze.y)/face;
  float depth=clamp((step(.0,slope.y)*2.94-h)/(abs(slope.y)<.001?.001:slope.y),0.,3.26);
  vec2 back=vec2(u,h)+depth*slope;
  float unit=back.x/5.76;
  vec2 sampleUV=(vec2(floor(vShopBay.y*2.+.5),upper*7.+13.)+.5)/256.;
  vec4 type=texture2D(skyNoise,sampleUV);
  float fade=smoothstep(28.,111.,length(pos-cameraPosition));
  float activeBay=smoothstep(.08,.255,type.x);
  float intensity=mix(.086,.64+.48*type.y,activeBay)*mix(1.,.32,upper);
  float cafe=step(.57,type.z)*(1.-upper);
  vec3 tone=mix(vec3(1.22,.675,.287),vec3(.85,.989,1.14),.83*type.w*type.w);
  vec3 wall=tone*(.196+.212*clamp(back.y*.36,0.,1.));
  float side=1.-smoothstep(.414,.475,abs(fract(unit)-.5));
  wall*=.47+.53*side;
  vec2 art=abs(vec2(abs(back.x)-1.17,back.y-1.627));
  float painting=(1.-smoothstep(.59,.624,max(art.x,.83*art.y)))*side;
  vec3 poster=mix(vec3(.105,.064,.056),tone*(.192+.29*type.y),step(max(art.x,art.y*.83),.536));
  poster*=.57+.43*step(.36,fract(back.y*4.));
  wall=mix(wall,poster,cafe*painting);
  float shelfY=back.y*(2.46+.615*type.w);
  vec2 cell=vec2(back.x*mix(3.63,6.41,type.z),shelfY);
  vec3 part=texture2D(skyNoise,(floor(cell)+.5)/256.+sampleUV).rgb;
  float products=smoothstep(.19,.28,back.y)*(1.-smoothstep(1.76,2.08,back.y));
  float board=1.-smoothstep(.031,.105,fract(shelfY));
  vec3 items=mix(vec3(.417,.114,.046),vec3(.073,.218,.296),part.x)*(.32+.83*part.y);
  items=mix(items,tone*.266,smoothstep(.651,.86,part.z));
  float gap=smoothstep(.81,.98,fract(cell.x))+.72*smoothstep(.66+.226*part.y,.989,fract(shelfY));
  items=mix(items,vec3(.048,.035,.031),min(1.,gap+board));
  wall=mix(wall,items,products*side*(1.-cafe)*(1.-upper)*(.94-.46*fade));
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
  if(cafe>.5&&depth>1.25){
    vec2 shade=vec2(abs(abs(u+slope.x*1.25)-1.21),h+slope.y*1.25-2.19);
    float line=step(0.,shade.y)*(1.-smoothstep(.008,.024,shade.x));
    float cone=1.-smoothstep(.092,.115,max(abs(shade.y),shade.x*.64+shade.y*.33));
    wall=mix(wall,vec3(.026,.019,.018),line);
    wall=mix(wall,mix(vec3(2.43,1.14,.3),vec3(.263,.068,.019),smoothstep(-.091,-.046,shade.y)),cone);
  }
  vec3 room=mix(wall,tone*.184,fade*.84)*intensity;
  float lights=.157+.77*night+.47*twilight;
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
  return vec3(.764,.596,.427)*(.036+tint)*glow*lamp;
}
`
