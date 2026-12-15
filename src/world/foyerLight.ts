/** Exterior doors only. A single opaque surface retains the depth of the
 * closed door and avoids a transparent sorting pass. The virtual vestibule
 * is inferred. Its side walls, ceiling and tiled floor are tied to the pane,
 * not to the camera. The paired lights are baked into the ground too. */
export const foyerGlass=/* glsl */`
varying vec2 doorway;
uniform sampler2D foyerTrees;
uniform sampler2D skyNoise;
uniform float autumn;
vec3 entranceGlass(vec3 p,vec3 normalW,vec3 eye,float clouds,float twilight,float night){
  float halfWidth=doorway.y;
  float doubleHeight=step(4.,halfWidth);
  float upper=step(3.2,p.y)*doubleHeight;
  float base=mix(.14,3.23,upper);
  float height=mix(3.21,2.83,upper);
  vec2 o=vec2(doorway.x,p.y-base);
  vec2 lateral=vec2(normalW.z,-normalW.x);
  float face=max(.038,-dot(eye,normalW));
  vec2 slope=vec2(dot(eye.xz,lateral),eye.y)/face;
  // Find the nearest face of the hall. Let the floor continue to
  // the glass at the edge of the threshold.
  float radius=halfWidth+.68;
  vec2 extent=mix(vec2(-radius,0.),vec2(radius,height),step(vec2(0.),slope));
  vec2 hit=abs(extent-clamp(o,vec2(-radius,0.),vec2(radius,height)))/max(abs(slope),vec2(.0001));
  float d=max(0.,min(5.7,min(hit.x,hit.y)));
  vec2 wall=o+slope*d;
  float endWall=step(5.699,d);
  float horizontal=step(hit.y,hit.x)*(1.-endWall);
  float ceiling=horizontal*step(.0,slope.y);
  float floorHit=horizontal-ceiling;
  float side=1.-horizontal-endWall;
  float wallX=mix(wall.x,d,side);
  // A simple inner opening, metal jambs, baseboard and floor joints.
  float jamb=abs(abs(wall.x)-1.07);
  float opening=endWall*(1.-smoothstep(1.01,1.12,abs(wall.x)))*(1.-smoothstep(2.44,2.54,wall.y));
  float trim=(1.-smoothstep(.031,.057,jamb))*endWall*step(wall.y,2.53);
  vec2 tile=vec2(wall.x,d)/.74;
  vec2 pixels=max(fwidth(tile),vec2(.005));
  vec2 seam=1.-smoothstep(vec2(.004),pixels+.009,abs(fract(tile+.5)-.5));
  float grout=max(seam.x,seam.y)*(1.-smoothstep(.04,.2,max(pixels.x,pixels.y)));
  vec3 tone=mix(vec3(.63,.61,.53),vec3(.064,.176,.19),opening);
  tone*=1.-.61*trim;
  tone=mix(tone,vec3(.208,.256,.221),.93*(1.-smoothstep(.64,.71,wall.y)));
  tone=mix(tone,vec3(.316,.343,.32)*(1.-.31*grout),floorHit);
  tone=mix(tone,vec3(.64,.632,.596),ceiling);
  float join=abs(fract(wallX*.94+.5)-.5);
  tone*=1.-.23*(1.-smoothstep(.005,.025,join))*(1.-horizontal)*(1.-opening);
  float edge=clamp(min(radius-abs(wall.x),5.7-d)+.15,0.,1.);
  float ambient=(.5+.5*edge)*(.93-.36*side)*(.55+.45*smoothstep(0.,.8,wall.y+horizontal));
  vec3 light=mix(vec3(.26,.33,.36),vec3(.56,.352,.186),night);
  vec3 room=tone*light*ambient;
  vec2 lightUV=abs(fract(vec2(wall.x/2.64,(d-.72)/2.4)+.5)-.5);
  vec2 lamp=1.-smoothstep(vec2(.17,.057),vec2(.2,.08),lightUV);
  room+=vec3(1.28,1.07,.76)*ceiling*lamp.x*lamp.y*(.34+night);
  room+=vec3(.12,.074,.03)*floorHit*exp(-8.*lightUV.x)*(.24+night);
  // The reflected sky, pavement and a row of trees lie outside the hall.
  vec3 r=reflect(eye,normalW);
  float haze=texture2D(skyNoise,r.xz*.033+r.y*.026).g;
  float sky=smoothstep(.0,.11,r.y);
  vec3 skyTint=mix(vec3(.34,.55,.69),vec3(.116,.243,.36),smoothstep(.01,.67,r.y));
  skyTint=mix(skyTint,vec3(.432,.493,.54),clouds*.77)*(.71+.53*haze);
  vec3 outdoor=mix(mix(vec3(.198,.212,.217),vec3(.043,.081,.079),smoothstep(-.24,.01,r.y)),skyTint,sky);
  vec2 grove=vec2(doorway.x,p.y)+slope*10.8;
  vec2 uv=vec2((grove.x-3.4)/7.7,grove.y/6.7);
  vec2 coords=vec2(fract(uv.x),uv.y);
  vec4 crown=textureGrad(foyerTrees,clamp(coords,.003,.997)*vec2(.25,.5),
    dFdx(uv)*vec2(.25,.5),dFdy(uv)*vec2(.25,.5));
  float tree=crown.a*step(.01,uv.y)*step(uv.y,.997);
  crown.rgb=mix(crown.rgb,vec3(1.49,.98,.24)*crown.g,autumn*.83);
  outdoor=mix(outdoor,crown.rgb*vec3(.53,.73,.62),.92*tree);
  outdoor=mix(outdoor,vec3(.62,.239,.089),.51*twilight*sky*(1.-tree));
  outdoor*=mix(vec3(.72,.99,.94),vec3(.027,.065,.156),night);
  float angle=clamp(1.-face,0.,1.);
  float reflectance=.286+.606*angle*angle*angle;
  float frost=1.-smoothstep(.042,.048,abs(p.y-1.21));
  vec3 colour=mix(room*vec3(.68,.92,.94),outdoor,reflectance);
  return mix(colour,vec3(.34,.426,.419)*(1.-.74*night),frost*.59);
}
`
