/** Thin glazing and shallow visual depth only. There is no walkable
 * interior or image of a real reader behind the glass. Units are metres
 * in the local frame of the library. See docs/LIBRARY.md. */
export const libraryGlazing=/* glsl */`
vec3 toHall(vec3 v){
  const vec2 e=vec2(.71898,-.69503);
  return vec3(dot(v.xz,e),v.y,dot(v.xz,vec2(-e.y,e.x)));
}
float repeatedRail(float x,float width){
  float gap=abs(fract(x+.5)-.5);
  // Soften fine detail when the camera backs away.
  return 1.-smoothstep(width*.46,width+min(.24,fwidth(x)*.47),gap);
}
// Looking through the entrance, the reflected forecourt and the light
// from a second, recessed lobby screen slide in opposite directions.
vec3 libraryFoyer(vec3 rgb,vec3 p,vec3 ray,vec3 reflected,float dusk){
  vec2 slope=clamp(ray.xy/max(.23,-ray.z),vec2(-1.8),vec2(1.8));
  vec2 back=p.xy+4.1*slope;
  vec2 screen=p.xy+1.47*slope;
  float ceiling=step(6.07,back.y);
  float depth=clamp((6.07-p.y)/max(.014,slope.y),0.,4.1);
  float cx=p.x+depth*slope.x;
  float strip=repeatedRail(depth*.54+.13,.062)*(1.-repeatedRail(cx*.32,.084));
  float frame=repeatedRail(screen.x*.65,.026)+repeatedRail((screen.y-4.24)*.356,.025);
  float racks=repeatedRail(back.x*.51,.058);
  float slats=repeatedRail(back.x*2.37,.08);
  float globes=repeatedRail(back.x*.331+.27,.084)*(1.-smoothstep(.04,.14,abs(back.y-5.32)));
  float opening=smoothstep(1.36,1.54,back.y)*(1.-smoothstep(3.63,4.75,back.y));
  vec3 inside=mix(vec3(.022,.027,.029),vec3(.163,.154,.116),smoothstep(3.66,5.47,back.y));
  inside*=1.-.26*slats;
  inside+=opening*(vec3(.026,.035,.027)+vec3(.036,.027,.025)*racks);
  inside=mix(inside,vec3(.184,.191,.154)+strip*vec3(.52,.498,.39),ceiling);
  inside+=vec3(.79,.669,.325)*globes;
  // Behind the nearer pair of doors is a darker central passage. Edge
  // posts carry a horizontal rail. The brighter bays sit farther back,
  // so none of those details are painted onto a moving reflection.
  vec2 deep=p.xy+8.7*slope;
  float passage=1.-smoothstep(2.16,2.38,abs(back.x+.26));
  float bay=1.-smoothstep(.29,.41,abs(fract(deep.x*.285)-.5));
  float rail=1.-smoothstep(.032,.076,abs(screen.y-2.57));
  float jamb=1.-smoothstep(.124,.174,abs(abs(back.x+.26)-2.28));
  float nearFrame=clamp(frame+.93*rail+.91*jamb*(1.-ceiling),0.,1.);
  float doorTop=smoothstep(3.69,3.79,back.y)*(1.-smoothstep(4.26,4.31,back.y));
  float wall=1.-smoothstep(4.97,6.24,abs(back.x));
  float glow=smoothstep(2.35,2.57,deep.y)*(1.-smoothstep(4.72,4.86,deep.y));
  glow*=bay*(.21+.79*passage)*wall;
  inside+=vec3(.082,.094,.077)*glow;
  inside*=1.-.42*doorTop;
  inside*=.36+.64*wall;
  // The stone lintel shields the glazed transom. A tree line remains
  // visible below this cutoff and darkens under the soffit towards the top.
  vec3 r=toHall(reflected);
  float canopy=texture2D(skyNoise,vec2(r.x*.37,r.y*.18)+.24).g;
  float grass=1.-smoothstep(.013,.085,r.y-.053*canopy);
  float paving=1.-smoothstep(-.16,-.017,r.y);
  float openingHeight=p.y+r.y*3.52/max(.26,r.z);
  float shade=1.-smoothstep(6.23,6.72,openingHeight);
  vec3 outside=mix(vec3(.223,.313,.361),vec3(.019,.031,.027)*(.22+canopy),grass);
  outside=mix(outside,vec3(.129,.097,.086),paving);
  vec3 day=inside*.33+outside*shade*.31+rgb*.118;
  vec3 afterHours=inside*vec3(3.08,2.21,1.42);
  afterHours+=vec3(.295,.165,.066)*opening*(1.-racks)*(.77+.23*slats)*(1.-.85*passage);
  afterHours+=vec3(.33,.26,.094)*glow;
  afterHours*=.28+.72*wall;
  afterHours+=rgb*.037;
  vec3 film=mix(day,afterHours,dusk);
  return mix(film,vec3(.036,.033,.027)*(1.+1.22*dusk),nearFrame*.86);
}
`

/** Recessed reading floors, transoms, piers and ceiling luminaires.
 * Intersect a refracted view ray with the next slab or a shallow back
 * plane. Horizontal coordinates follow the entrance, not the world grid. */
export const libraryBays=/* glsl */`
vec3 libraryWindows(vec3 rgb,vec3 world,vec3 gaze,vec3 reflected,vec3 n,
                    float alignSun,float haze,float nightMix,float cloud){
  vec2 uv=entranceUV(world);
  vec3 local=vec3(uv.x,world.y,uv.y);
  vec3 r=toHall(gaze);
  vec3 face=toHall(n);
  if(local.z>-5.32&&local.z<-5.09&&abs(local.x)<6.48&&local.y<6.62&&face.z>.9)
    return libraryFoyer(rgb,local,r,reflected,nightMix);
  float y=local.y;
  if(local.z<-19.2||local.z>-13.5||abs(face.y)>.124||face.z<.61||y<7.42||y>30.)
    return rgb;
  bool central=local.z< -18.;
  float side=step(-3.4,local.x);
  float bays=central?7.:16.;
  float u=central?(local.x+15.42)/18.68:mix((local.x+28.63)/22.39,(local.x+.845)/22.785,side);
  float level=(y-1.5)/4.75;
  float fy=fract(level);
  vec2 id=floor(vec2(u*bays,level));
  vec3 state=texture2D(skyNoise,(id+vec2(86.5,48.5)+vec2(side*28.,central?38.:0.))/256.).rgb;
  float o=fract(u*bays);
  float lightSpread=.8+.3*state.x;
  float edge=(1.-smoothstep(.012,.17,min(o,1.-o)))*.119+.27*repeatedRail(level,.065);
  float vertical=1.-smoothstep(.017,.093,min(fy,1.-fy));
  float travel=min(7.4,max(.002,4.75*(.929-fy))/max(r.y,.003));
  float xx=local.x+r.x*travel;
  float panel=fy+r.y*travel/4.75;
  float recess=smoothstep(.08,.31,fy)*(1.-smoothstep(.81,.97,fy));
  float slats=repeatedRail(xx*.61,.036);
  float pier=repeatedRail(xx*.18+.21,.057);
  float back=1.-smoothstep(.85,.935,panel);
  float cornice=1.-smoothstep(.017,.08,abs(fy-.815));
  float lamp=repeatedRail(travel*.348+.19,.052)*(1.-repeatedRail(xx*.2+.18,.108))*(1.-back);
  float ceiling=(1.-back)*(.78+.22*state.z);
  float blinds=step(.77,state.z)*smoothstep(.65,.75,panel);
  float inside=mix(.3,.72,ceiling)+.98*lamp+.158*blinds;
  inside*=1.-.43*pier-.22*slats;
  inside*=1.-.46*vertical-.21*cornice;
  // The front facets catch a broad sky reflection. Preserve the dominant
  // azimuth across storeys, with slight changes from pane to pane.
  float fade=1.-smoothstep(.285,.71,abs(reflected.y));
  float sunward=clamp(alignSun+(state.y-.5)*.012,0.,1.);
  float shine=(.54*pow(sunward,10.)+1.2*pow(sunward,49.)+1.6*pow(sunward,234.))*fade;
  float sky=smoothstep(-.09,.06,reflected.y);
  float day=(1.-cloud)*(1.-nightMix);
  vec3 cool=mix(vec3(.078,.146,.204),vec3(.256,.387,.492),sky)*(.8+.37*haze);
  vec3 silk=cool*(.5+.34*state.y+.24*cloud);
  silk+=vec3(.96,.883,.745)*(shine*day*sky+.045*inside);
  silk*=lightSpread*(1.-edge*.66);
  silk+=sky*day*vec3(.074,.047,.016)*(.16+.84*state.z);
  vec3 daylight=mix(rgb,silk,.49+.18*day);
  daylight*=.93+.14*recess-.21*edge-.091*cornice;
  // A continuous dark slab and upright piers break the glowing bands.
  vec3 gold=rgb*vec3(1.07,.88,.58)*(.33+.91*inside);
  gold*=1.-.42*vertical-.17*edge;
  gold+=vec3(.41,.272,.105)*lamp*clamp(rgb.r*2.6,0.,1.);
  return mix(daylight,gold,nightMix);
}
`

/** Weathering and contact shade at the entrance. The granite joints
 * already exist in the model. Fade their contrast once they are much
 * smaller than a pixel so the tiny dark gaps do not flicker on approach. */
export const libraryMasonry=/* glsl */`
vec3 libraryStone(vec3 rgb,vec3 p,vec3 normalWorld,vec3 wallColor,float wetness){
  vec2 q=entranceUV(p);
  float dist=length(p-cameraPosition);
  if(q.y< -24.||p.y>28.||dist>430.)return rgb;
  vec2 tex=vec2(q.x+.19*q.y,p.y+.32*q.y);
  vec3 grit=texture2D(wetNoise,tex*.63).rgb-.5;
  vec2 body=texture2D(wetNoise,tex*.019).ga-.5;
  float relief=1.+dot(grit,vec3(.14,.11,.13))+dot(body,vec2(.085,.062));
  float front=dot(normalWorld.xz,vec2(.69503,.71898));
  // Granite extends to the base of the sill. Use more bounce light
  // towards the open side of the recessed doorway.
  if(q.y> -6.82&&p.y<11.7&&p.y>1.42&&abs(normalWorld.y)<.72){
    float grout=1.-smoothstep(.013,.029,length(wallColor-vec3(.138,.111,.089)));
    float mortar=grout*smoothstep(40.,148.,dist)*smoothstep(.56,.98,front);
    rgb*=1.+1.09*mortar;
    float foot=1.-smoothstep(1.47,2.56,p.y);
    float ceiling=smoothstep(5.68,6.49,p.y)*step(p.y,6.65);
    float recess=(1.-smoothstep(5.5,8.62,abs(q.x)))*step(p.y,6.649);
    float damp=wetness*(.048+.12*foot);
    rgb*=1.-.22*foot-.24*recess*ceiling-damp;
    rgb+=vec3(.028,.027,.021)*recess*(1.-foot*.8)*(1.-ceiling*.79);
  }
  if(p.y<1.56&&q.y>-.23){
    float raised=1.-smoothstep(.1,.82,normalWorld.y);
    rgb*=1.-.26*raised-.14*wetness;
  }
  float block=smoothstep(5.6,7.35,p.y)*(1.-smoothstep(7.6,10.29,p.y));
  float roofShade=block*step(q.y,-17.85)*step(-19.27,q.y);
  return rgb*mix(relief,1.,smoothstep(38.,159.,dist))*(1.-roofShade*.28);
}
`
