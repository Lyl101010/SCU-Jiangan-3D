import {eastRows} from '../model/libraryEast'

/** Local side elevation facing Shuiming. Reference colour relationships
 * are from SCU 37484. The light strips and reading desks are procedural
 * layers behind the glass, with no interior geometry or photo textures. */
export const eastReadingRoom=/* glsl */`
vec3 eastWindows(vec3 rgb,vec3 p,vec3 ray,vec3 n,vec3 reflected,
                 float facing,float cloud,float night,float dusk,float band,PanePixel px){
  float z=-p.z;
  bool porch=p.x>33.16&&z<22.21;
  bool slit=!porch&&(z<21.29||z>59.29);
  bool low=p.x>26.52&&z<41.17&&z>26.04;
  bool high=z>47.33&&z<58.59&&p.x>26.18;
  bool inset=!low&&!high&&!slit;
  float start=high?49.35:low?26.11:slit?19.98:31.59;
  float s=(z-start)/(low?1.192:high?1.029:.976);
  float storey=(p.y-(high?${eastRows.high.base}:low?${eastRows.low.base}:1.36))/(high?${eastRows.high.pitch}:${eastRows.low.pitch});
  float h=fract(storey);
  vec2 addr=floor(vec2(s,storey));
  vec3 state=textureLod(skyNoise,(addr+vec2(193.5,137.5))/256.,0.).rgb;
  float inc=max(.26,-dot(n,ray));
  vec2 ds=vec2(dot(vec2(n.z,-n.x),ray.xz),ray.y)/inc;
  // Ray entry through the viewer-facing glass. At close range a beam
  // and the ceiling fixtures move behind the frame when turning.
  float floorDepth=max(0.,(h-.13)*4.42)/max(.003,-ds.y);
  float ceilingDepth=max(0.,(.89-h)*4.42)/max(.003,ds.y);
  float travel=min(7.31,min(floorDepth,ceilingDepth));
  float u=z+travel*ds.x;
  float y=h+travel*ds.y/4.42;
  float dz=travel<7.31?px.span.y/max(.003,abs(ds.y)):0.;
  float du=px.span.z+dz*abs(ds.x);
  float dsPixel=px.span.z/(low?1.192:high?1.029:.976);
  float floorPixel=px.span.y/(high?${eastRows.high.pitch}:${eastRows.low.pitch});
  float post=repeatedRail(u*.232+.33,.054,du*.232);
  float louver=repeatedRail(u*.86,.042,du*.86);
  float tube=repeatedRail(travel*.428+.125,.068,dz*.428)*(1.-repeatedRail(u*.24,.09,du*.24));
  float ceiling=smoothstep(.81,.89,y);
  float floorLight=1.-smoothstep(.14,.32,y);
  float desk=(1.-smoothstep(.008,.033,abs(y-.302)))*(1.-repeatedRail(u*.42+.1,.139,du*.42));
  float shade=step(.74,state.b)*smoothstep(.42,.56,h);
  float back=1.-smoothstep(6.92,7.3,travel);
  float stripe=repeatedRail(storey-.019,.054,floorPixel);
  float frame=repeatedRail(s,.029,dsPixel);
  float edge=1.-.18*frame-.21*stripe-.13*step(h,.11);
  float az=dot(reflected.xz,vec2(.73,-.68));
  vec3 weather=textureLod(skyNoise,vec2(.489+.17*az,.24*reflected.y+.43),px.skyLod).rgb;
  float sky=smoothstep(-.152,.16,reflected.y+(weather.r-.5)*.124);
  vec3 trees=mix(vec3(.026,.055,.044),vec3(.078,.139,.144),weather.g);
  vec3 air=mix(vec3(.198,.302,.398),vec3(.028,.134,.286),smoothstep(.14,.92,reflected.y));
  air=mix(air,vec3(.301,.354,.392),cloud*.78);
  vec3 image=mix(trees,air,sky)*(.72+.48*weather.g);
  image+=vec3(.58,.49,.37)*pow(clamp(facing,0.,1.),36.)*sky*(1.-cloud);
  image*=.77+.38*state.y;
  vec3 day=.86*image+.19*min(rgb,vec3(.64))+
    vec3(.064,.067,.063)*(.33+.58*ceiling+desk*.42+.41*shade+.33*tube);
  day*=1.-.18*post-.12*louver;
  vec3 ambient=mix(vec3(.009,.018,.033),vec3(.028,.042,.049)+image*vec3(.23,.17,.121),dusk);
  ambient*=.85+.34*state.g;
  if(slit)ambient*=vec3(1.39,1.34,1.28);
  if(band>.5){
    day=mix(day,vec3(.051,.099,.139)+.29*image,.64);
    ambient=ambient*(.77+.22*sky)+vec3(.039,.037,.023)*dusk;
    return mix(day,ambient,clamp(night+.51*dusk,0.,1.))*edge;
  }
  // Between the projections the stone-framed windows remain in shade
  // except for their upper storey. Stair strips have a cooler reflection.
  float on=slit?.02:inset?(p.y>19.66?.89:.018):1.;
  if(low&&p.y>18.91)on=.024;
  if(high&&p.y>27.18)on=.054;
  if(high)on*=p.y<6.?.53:1.32;
  if(porch)on=.86;
  float glow=(.28+.34*ceiling+.15*back+.21*floorLight+.32*desk+
     .93*tube*ceiling+.15*shade+.39*(1.-smoothstep(.18,.51,h)));
  glow*=(1.-.59*post-.23*louver)*(.69+.53*state.r);
  glow*=1.-.53*stripe-.21*frame;
  vec3 lamp=mix(vec3(1.21,.51,.068),vec3(1.275,.731,.216),state.z);
  if(inset)lamp*=vec3(.87,1.,1.46);
  vec3 evening=ambient+lamp*(glow*on);
  vec3 result=edge*mix(day,evening,clamp(night+.51*dusk,0.,1.));
  #ifdef READING_ROOM
    // No geometric bars on the reduced model. Preserve the projected
    // pane count when scrolling past the two protruding curtain walls.
    float xx=high?(z-49.35)*.986:low?(z-26.11)*.868:s;
    float framePixel=high?px.span.z*.986:low?px.span.z*.868:dsPixel;
    float upright=libraryJoint(xx,.054,framePixel);
    float horizontal=max(libraryJoint(storey-.345,.016,floorPixel),libraryJoint(storey-.699,.014,floorPixel));
    float visibility=1.-smoothstep(.18,.83,framePixel);
    result=mix(result,vec3(.035,.054,.064)*(1.-.66*night),
               visibility*max(upright,horizontal));
  #endif
  return result;
}
`
