import {stemCount,wallCount,sillIndex} from './foyerView'

/** Exterior doors only. A single opaque surface retains the depth of the
 * closed door and avoids a transparent sorting pass. The virtual vestibule
 * is inferred. Its side walls, ceiling and tiled floor are tied to the pane,
 * not to the camera. The paired lights are baked into the ground too. */
export const foyerGlass=/* glsl */`
varying vec2 doorway;
uniform sampler2D foyerTrees;
uniform highp sampler2D foyerView;
uniform sampler2D skyNoise;
uniform float autumn;
vec3 entranceGlass(vec3 p,vec3 normalW,vec3 eye,float clouds,float twilight,float night){
  int row=int(floor(doorway.y/8.));
  float halfWidth=mod(doorway.y,8.);
  float doubleHeight=step(4.,halfWidth);
  float upper=step(3.2,p.y)*doubleHeight;
  vec3 fascia=texelFetch(foyerView,ivec2(${sillIndex},row),0).xyz;
  float base=mix(fascia.x,3.23,upper);
  float height=mix(fascia.y,2.83,upper);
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
  // Trace the reflected ray across the campus plan. Heights and trees
  // come from the same data as the visible exterior. Window rhythm is
  // approximate and filtered at the scale of one screen pixel.
  vec2 dir=normalize(vec2(dot(eye.xz,lateral),face));
  float rise=r.y/max(.038,length(r.xz));
  vec2 origin=vec2(doorway.x,0.);
  float nearest=1e4;
  vec4 facade=vec4(0.);
  for(int i=0;i<${wallCount};i++){
    vec4 wallEdge=texelFetch(foyerView,ivec2(${stemCount}+i*2,row),0);
    vec4 spec=texelFetch(foyerView,ivec2(${stemCount}+i*2+1,row),0);
    vec2 delta=wallEdge.xy-origin;
    vec2 line=wallEdge.zw;
    float det=dir.x*line.y-dir.y*line.x;
    if(det<=.001)continue;
    float m=(delta.x*line.y-delta.y*line.x)/det;
    float t=(delta.x*dir.y-delta.y*dir.x)/det;
    float h=p.y+m*rise;
    if(m<=.01||m>=nearest||t<0.||t>1.||h<0.||h>spec.x)continue;
    nearest=m;
    facade=vec4(t*spec.z/4.14,h*spec.y/spec.x,h,spec.w);
  }
  vec2 blur=min(vec2(.33),.012+fwidth(facade.xy)*.59);
  vec2 windowUV=abs(fract(facade.xy)-vec2(.5,.58));
  vec2 openingUV=1.-smoothstep(vec2(.242,.223)-blur,vec2(.242,.223)+blur,windowUV);
  float windowMask=openingUV.x*openingUV.y;
  vec3 brick=mix(vec3(.22,.265,.232),vec3(.39,.174,.131),facade.w);
  brick=mix(brick,vec3(.483,.521,.518),smoothstep(19.12,19.62,facade.z)*facade.w);
  vec3 beyond=mix(brick,vec3(.034,.083,.117),windowMask);
  outdoor=mix(outdoor,beyond*(.72+.4*haze),step(nearest,180.));
  outdoor+=vec3(.71,.224,.054)*twilight*sky*exp(-abs(r.y)*4.);
  outdoor*=mix(vec3(.72,.99,.94),vec3(.027,.065,.156),night);
  float roomId=fract(dot(floor(facade.xy),vec2(.453,.643)));
  outdoor+=night*step(.74,roomId)*windowMask*vec3(.61,.377,.154)*step(nearest,180.);
  // Sample only trees in front of the wall. Compute the derivative
  // before skipping out-of-bounds samples on oblique panes.
  for(int i=${stemCount-1};i>=0;i--){
    vec4 stem=texelFetch(foyerView,ivec2(i,row),0);
    vec2 delta=stem.xy-origin;
    float along=dot(dir,delta);
    float across=dot(vec2(-dir.y,dir.x),delta);
    float cell=stem.w<0.?4.:stem.w;
    float aspect=stem.w<0.?-stem.w:cell==2.?.433:cell==3.?1.15:cell==4.?.78:.965;
    vec2 uv=vec2(.5+across/(aspect*max(.1,stem.z)),(p.y+rise*along)/max(.1,stem.z));
    vec2 factor=vec2(.25,.5);
    vec2 dx=dFdx(uv)*factor,dy=dFdy(uv)*factor;
    if(stem.z<.1||along<=0.||along>nearest||min(uv.x,uv.y)<.003||max(uv.x,uv.y)>.997)continue;
    vec2 index=vec2(mod(cell,4.),1.-floor(cell*.25));
    vec4 crown=textureGrad(foyerTrees,(uv+index)*factor,dx,dy);
    crown.rgb=mix(crown.rgb,vec3(1.49,.98,.24)*crown.g,autumn*.83);
    outdoor=mix(outdoor,crown.rgb*vec3(.53,.73,.62)*(1.-.954*night),.92*crown.a);
  }
  float angle=clamp(1.-face,0.,1.);
  float reflectance=.286+.606*angle*angle*angle;
  float frost=1.-smoothstep(.042,.048,abs(p.y-fascia.x-1.07));
  vec3 colour=mix(room*vec3(.68,.92,.94),outdoor,reflectance);
  // The newer residence has a muted grey-green insulating façade.
  // A dark reveal at the head and at the meeting rails keeps a narrow
  // reflection on each curtain-wall unit. Other foyers keep their tint.
  if(fascia.z>.5){
    float u=4.*doorway.x/halfWidth;
    // East Six keeps eight upper lights. Below the soffit the two
    // double doors occupy three of nine units between the fixed panes.
    if(fascia.z>1.5 && upper<.5){
      float bay=4.5*(doorway.x/halfWidth+1.);
      u=bay+clamp((bay-5.)/3.,0.,1.);
    }
    float resolution=clamp(.62*fwidth(u),.002,.22);
    float edge=abs(fract(u+.5)-.5);
    float post=1.-smoothstep(.052-resolution,.109+resolution,edge);
    float reveal=1.-smoothstep(.03,.4,min(abs(p.y-3.2),abs(p.y-5.87)));
    float glass=1.-.29*post-.23*reveal;
    colour*=mix(vec3(.95,.78,.88),vec3(1.04,.87,1.03),upper);
    colour*=mix(glass,.82+.18*glass,night);
    frost*=.54;
  }
  return mix(colour,vec3(.34,.426,.419)*(1.-.74*night),frost*.59);
}
`

/** Use the same light map as the adjoining paving on the stone lip,
 * door frame and metal canopy. Keep upper storeys dark. */
export const foyerSpill=/* glsl */`
vec3 entranceSpill(vec3 tint,vec3 p,float light){
  float height=1.-smoothstep(3.,9.,p.y);
  return vec3(.94,.623,.341)*(.023+.758*tint)*light*height;
}
`
