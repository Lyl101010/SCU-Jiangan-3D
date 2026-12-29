import {westFascia} from '../model/libraryPorch'
import {squareView} from './librarySquareLight'
import {lakeReadingRoom} from './libraryLakeLight'
import {eastReadingRoom} from './libraryEastLight'
import {stationShift,wingBays} from '../model/librarySashes'

/** Thin glazing and shallow visual depth only. There is no walkable
 * interior or image of a real reader behind the glass. Units are metres
 * in the local frame of the library. See docs/LIBRARY.md. */
export const libraryGlazing=/* glsl */`
vec3 toHall(vec3 v){
  const vec2 e=vec2(.71898,-.69503);
  return vec3(dot(v.xz,e),v.y,dot(v.xz,vec2(-e.y,e.x)));
}
// Keep the arrangement of lights when a software driver switches
// between the simplified and full-resolution rendering paths.
void readingLights(vec3 p,float rnd,inout float light,inout vec3 bulb,inout float lamps){
  vec2 hall=entranceUV(p);
  // Warmer left reading bays. Slightly cooler doors recessed
  // behind the stone portico. The upper fixtures form narrow rows.
  float threshold=step(abs(hall.x),6.6)*step(-7.1,hall.y)*step(p.y,6.61);
  float bay=textureLod(skyNoise,(floor(vec2(hall.x*.396,(p.y-.67)*.221))+.5)/256.,0.).g;
  float band=smoothstep(.74,.963,cos((p.y-.9)*1.41));
  float roomEnergy=(.16+.78*bay)*(.46+band*.41);
  float mullion=step(.127,fract(.41*hall.x+.2));
  roomEnergy*=.71+.31*mullion;
  light=mix(light*roomEnergy,.348+.31*rnd,threshold);
  bulb=mix(vec3(1.65,.812,.225),vec3(1.22,.967,.613),bay*.78);
  bulb=mix(bulb,vec3(1.25,.95,.613),threshold);
  lamps=lamps*.51+.66*band*mullion;
}
// Derivatives have to be evaluated before the branches that split
// adjacent fragments between returns, open sashes and reading rooms.
// Distances are in metres per pixel, except the tagged lake bay.
struct PanePixel {
  vec3 span;
  float bay;
  float skyLod;
  vec3 dx;
  vec3 dy;
  vec3 rx;
  vec3 ry;
};
float repeatedRail(float x,float width,float pixel){
  float gap=abs(fract(x+.5)-.5);
  // Soften fine detail when the camera backs away.
  return 1.-smoothstep(width*.46,width+min(.24,pixel*.47),gap);
}
// Looking through the entrance, the reflected forecourt and the light
// from a second, recessed lobby screen slide in opposite directions.
vec3 libraryFoyer(vec3 rgb,vec3 p,vec3 ray,vec3 reflected,float dusk,PanePixel px){
  vec2 slope=clamp(ray.xy/max(.23,-ray.z),vec2(-1.8),vec2(1.8));
  vec2 back=p.xy+4.1*slope;
  vec2 screen=p.xy+1.47*slope;
  float ceiling=step(6.07,back.y);
  float depth=clamp((6.07-p.y)/max(.014,slope.y),0.,4.1);
  float cx=p.x+depth*slope.x;
  float dy=px.span.y;
  float dx=px.span.x;
  float dz=depth<4.1?dy/max(.014,slope.y):0.;
  float strip=repeatedRail(depth*.54+.13,.062,dz*.54)*(1.-repeatedRail(cx*.32,.084,(dx+dz*abs(slope.x))*.32));
  float frame=repeatedRail(screen.x*.65,.026,dx*.65)+repeatedRail((screen.y-4.24)*.356,.025,dy*.356);
  float racks=repeatedRail(back.x*.51,.058,dx*.51);
  float slats=repeatedRail(back.x*2.37,.08,dx*2.37);
  float globes=repeatedRail(back.x*.331+.27,.084,dx*.331)*(1.-smoothstep(.04,.14,abs(back.y-5.32)));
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
  float canopy=textureLod(skyNoise,vec2(r.x*.37,r.y*.18)+.24,px.skyLod).g;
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
export const libraryBays=lakeReadingRoom+eastReadingRoom+squareView+/* glsl */`
// The blue bay beside the terrace has no large luminous room behind it.
// Shift the ceiling and columns with the view inside the reading room,
// and use the exterior reflection angle for the separate skyline layer.
vec3 westWindows(vec3 rgb,vec3 p,vec3 view,vec3 n,vec3 reflected,
                 float facing,float cloud,float night,float twilight,float band,PanePixel px,vec3 westLight,float highSun){
  bool bend=p.z< -66.3;
  bool slit=(!bend&&p.z< -63.)||p.z> -21.;
  bool roundBay=p.z> -34.14&&p.z< -24.19&&p.x< -37.;
  bool link=(p.z> -36.4&&p.z< -33.8&&p.x> -36.)||
            (p.z> -59.5&&p.z< -56.88&&p.x> -36.);
  float paneWidth=roundBay?.9887:1.269;
  float sill=roundBay?4.69:link?.92:bend?1.5:4.01;
  float s=bend?(p.z+80.3-(p.x+18.9)*.52)*.73:(p.z+(roundBay?34.105:56.60))/paneWidth;
  float layer=(p.y-sill)/(bend?4.75:4.57);
  float h=fract(layer);
  vec2 id=floor(vec2(s,layer));
  vec3 state=textureLod(skyNoise,(id+vec2(153.5,96.5))/256.,0.).rgb;
  float spread=.76+.42*state.r;
  float blue=slit?.79:roundBay?1.:0.;
  vec2 tangent=vec2(n.z,-n.x);
  float inward=max(.27,-dot(n,view));
  vec2 slope=vec2(dot(tangent,view.xz),view.y)/inward;
  // The observer can see through to a single back screen. Horizontal
  // bands have no fictitious rooms or lamps behind the floor plates.
  float depth=min(6.7,max(.0,(.924-h)*4.57)/max(.025,slope.y));
  float u=s*paneWidth+depth*slope.x;
  float y=h+depth*slope.y/4.57;
  float ceiling=smoothstep(.84,.924,y);
  float ds=bend?.73*(px.span.z+.52*px.span.x):px.span.z/paneWidth;
  float dz=depth<6.7?px.span.y/max(.025,slope.y):0.;
  float du=ds*paneWidth+dz*abs(slope.x);
  float beam=repeatedRail(u*.209+.12,.071,du*.209);
  float fin=repeatedRail(u*.73,.037,du*.73);
  float tube=repeatedRail(depth*.44+.15,.075,dz*.44)*(1.-repeatedRail(u*.32,.105,du*.32))*ceiling;
  float line=repeatedRail(layer,.055,px.span.y/(bend?4.75:4.57));
  float jamb=repeatedRail(s,.026,ds);
  float fixture=step(.18,state.y)*smoothstep(.52,.57,y)*(1.-smoothstep(.75,.83,y));
  float returnShade=(1.-smoothstep(.02,.34,h))*.18;
  // At a distance the reflected shoreline is a band below the cool sky.
  // As the pane pitches away, the profile glides across the mullions.
  float az=dot(reflected.xz,vec2(-.716,.698));
  vec3 cloudlet=textureLod(skyNoise,vec2(az*.31+.35,reflected.y*.26+.57),px.skyLod).rgb;
  float sky=smoothstep(-.12,.16,reflected.y+.085*(cloudlet.g-.52));
  float sunLobe=pow(max(.0,facing),32.)*(1.-cloud)*(1.-night)*sky;
  float lake=1.-smoothstep(-.39,-.016,reflected.y);
  vec3 shade=mix(vec3(.036,.071,.085),vec3(.123,.185,.226),lake);
  vec3 air=mix(vec3(.173,.295,.397),vec3(.036,.148,.333),smoothstep(.13,.86,reflected.y));
  air=mix(air,vec3(.248,.309,.35),cloud*.85);
  vec3 outside=mix(shade,air,sky)*(.77+.49*cloudlet.r);
  outside+=sunLobe*vec3(.234,.226,.202);
  outside=mix(outside,outside*vec3(.45,.78,1.08),blue*(1.-.52*cloud));
  // A grazing view from the lake sees the pale autumn horizon in the
  // west return. Face-on views from the arcade retain the blue tint.
  float clearFall=autumn*(1.-smoothstep(.03,.62,cloud))*(1.-smoothstep(.05,.4,night));
  float horizon=clearFall*smoothstep(.44,.91,view.z)*(1.-smoothstep(.19,.78,reflected.y));
  float silver=horizon*(.11+.89*sky)*smoothstep(2.,12.,p.y);
  vec3 skyTint=mix(vec3(1.69,1.36,1.18),vec3(1.24,.848,.68),blue);
  outside=mix(outside,skyTint*(.773+.419*cloudlet.g),silver*.94);
  if(westLight.y>.01){
    // The west bay faces the low sun over the lake. Warm light reaches
    // its curved panes while the main entrance is still in shade.
    float beamCos=max(0.,dot(n,westLight));
    float horizonBand=1.-smoothstep(.087,.39,abs(reflected.y));
    float glancing=smoothstep(.17,.88,-view.z);
    float azimuth=clamp(dot(normalize(toHall(reflected).xz+vec2(.0001)),normalize(westLight.xz)),0.,1.);
    vec3 duskLake=vec3(1.72,1.594,1.097)*(.784+.51*cloudlet.g);
    float glint=horizonBand*glancing*(roundBay?
      smoothstep(.023,.16,beamCos)*(.42+.58*pow(azimuth,5.)):
      smoothstep(.057,.33,beamCos)*(.238+.762*pow(azimuth,5.)));
    outside=mix(outside,duskLake,glint);
    outside+=vec3(1.,.81,.376)*beamCos*(.104+.49*horizonBand)*(.326+.674*glancing);
  }
  vec3 day=outside*(.69+.21*inward)+min(rgb,vec3(.68))*.193;
  day+=vec3(.052,.052,.045)*(.38+ceiling*.64+.97*tube+.31*fixture)*(1.-.47*beam-.25*fin);
  // From the square, the raised half-round bay sits in the shade
  // of its stone return. The more open lake view retains its sky.
  if(p.z> -34.14&&p.z< -24.19&&p.y>4.68){
    float shade=highSun*smoothstep(.49,.91,-view.z)*smoothstep(.012,.106,view.y);
    day*=mix(vec3(1.),vec3(.304,.252,.26),shade);
    #ifdef READING_ROOM
      day*=1.+.14*shade;
    #endif
  }
  // Amber strips in the reading rooms leave the glazing above them cool.
  vec3 lamp=mix(vec3(1.,.846,.67),vec3(.94,.91,.79),state.b);
  float lit=link?1.15:bend?.84:.74;
  float power=(.235+.49*ceiling+.82*tube+.126*fixture)*spread;
  power*=1.-.51*beam-.21*fin;
  power*=1.-.77*band-.47*line;
  power+=link?.27:.0;
  vec3 litSky=mix(vec3(.044,.098,.193),vec3(.16,.245,.347),sky);
  litSky=mix(litSky,vec3(.034,.129,.28)*(.55+.66*sky),blue);
  litSky*=mix(vec3(1.),vec3(1.24,1.36,1.18),blue);
  // The overcast blue hour photograph shows softer, warm fluorescent
  // strips on the stairs. Keep the light warm after the sky fades.
  float lampMix=clamp(night-.49*twilight,0.,1.);
  lamp*=mix(vec3(1.32,1.105,.965),vec3(1.05,.691,.383),lampMix);
  vec3 bounce=mix(vec3(.011,.023,.044),litSky,twilight);
  vec3 evening=bounce*(.75+.44*cloudlet.g)+lamp*lit*power*(1.-blue*.97);
  vec3 result=mix(day*spread,evening,min(1.,night+.51*twilight));
  return result*(1.-.21*line-.14*jamb-returnShade-.22*band);
}

vec3 libraryWindows(vec3 rgb,vec3 world,vec3 gaze,vec3 reflected,vec3 n,
                    float alignSun,float haze,float nightMix,float cloud,float twilight,float band,vec3 westSun,float afternoon,float elevation){
  vec2 uv=entranceUV(world);
  vec3 local=vec3(uv.x,world.y,uv.y);
  vec3 r=toHall(gaze);
  vec3 face=toHall(n);
  vec3 dx=dFdx(local),dy=dFdy(local);
  vec3 rx=toHall(dFdx(reflected)),ry=toHall(dFdy(reflected));
  float highSun=smoothstep(.49,.668,elevation)*(1.-smoothstep(.0,.8,cloud))*(1.-nightMix);
  float levelOfSky=log2(max(1.,80.*max(length(rx),length(ry))));
  PanePixel px=PanePixel(abs(dx)+abs(dy),fwidth(lakePane.x),levelOfSky,dx,dy,rx,ry);
  if(lakePane.y<-.5&&local.z< -63.52&&abs(face.y)<.47)
    return lakeWindows(local,r,face,reflected,alignSun,cloud,nightMix,twilight,band,px,afternoon);
  if(local.x> -23.95&&local.x< -19.58&&local.z> -4.01&&local.z< -.495&&
     local.y>6.75&&local.y<11.4&&face.x< -.4&&face.z>.57){
    // Look through the diagonal edge, not the roof. The metal rafters
    // are modelled in front, the next row follows the ray into the reveal.
    vec2 slope=clamp(r.xy/max(.19,-r.z),vec2(-1.5),vec2(1.5));
    vec2 rib=local.xy+5.2*slope;
    float day=highSun*(1.-afternoon);
    float high=smoothstep(8.84,9.36,rib.y);
    float edge=smoothstep(-22.6,-19.77,rib.x);
    float post=repeatedRail((rib.x+23.93)/1.44,.046,px.span.x/1.44);
    float tie=1.-smoothstep(.043,.079+px.span.y*.52,abs(rib.y-9.18));
    float backing=.26+.74*smoothstep(-19.63,-19.43,rib.x);
    float strut=1.-smoothstep(.102,.139+px.span.x*.37,abs(rib.x+21.39));
    vec3 screen=mix(vec3(.026,.022,.021),vec3(.062,.048,.041),edge);
    screen+=high*vec3(.94,1.11,1.117)*.074;
    screen*=1.-(.799-.49*high)*max(tie,post);
    screen+=strut*(1.-high)*vec3(.044,.05,.051);
    return mix(rgb,screen+rgb*vec3(.27,.19,.16)*(.63+backing),day);
  }
  if(local.z> -6.66&&local.z< -6.53&&face.z>.93&&local.x< -19.48&&local.y<${westFascia.apron}+.001){
    float end=smoothstep(-26.7,-20.,local.x);
    float shade=mix(.504,.146,end);
    return rgb*mix(vec3(1.),vec3(1.,.93,.82)*shade,highSun*(1.-afternoon));
  }
  if(local.z>-5.32&&local.z<-5.09&&abs(local.x)<6.48&&local.y<6.62&&face.z>.9)
    return libraryFoyer(rgb,local,r,reflected,nightMix,px);
  if(abs(face.y)<.23&&local.x>25.93&&local.z< -19.56&&local.z> -63.21&&
     (local.z> -59.3||local.x>26.87)&&local.y>1.67){
    return eastWindows(rgb,local,r,face,reflected,alignSun,cloud,nightMix,twilight,band,px);
  }
  if(abs(face.y)<.21&&local.y>.42&&local.z< -19.31&&
     ((local.x< -35.6&&local.z> -66.43&&local.z< -19.46&&local.x> -40.7)||
       (local.x< -18.79&&local.z<= -66.3))){
    return westWindows(rgb,local,r,face,reflected,alignSun,cloud,nightMix,twilight,band,px,toHall(westSun),highSun);
  }
  float y=local.y;
  if(local.z<-19.2||local.z>-13.43||abs(face.y)>.39||face.z<.61||y<7.42||y>30.)
    return rgb;
  bool sash=face.y>.073;
  bool central=local.z< -18.;
  float side=step(-3.4,local.x);
  float bays=central?7.:mix(${wingBays[0]}.,${wingBays[1]}.,side);
  float u=central?(local.x+15.42)/18.68:mix((local.x+28.63)/22.39,(local.x+.845)/22.785,side);
  if(!central){
    // Two fixed-point steps undo the station shift along the bow.
    float base=u;
    for(int j=0;j<2;j++){
      float angle=u*3.14159265;
      u=base-${stationShift[0]}*sin(angle)*sin(angle)-(${stationShift[1]})*sin(2.*angle);
    }
  }
  float level=(y-1.5)/4.75;
  float fy=fract(level);
  vec2 id=floor(vec2(u*bays,level));
  vec3 state=textureLod(skyNoise,(id+vec2(86.5,48.5)+vec2(side*28.,central?38.:0.))/256.,0.).rgb;
  float o=fract(u*bays);
  float lightSpread=.8+.3*state.x;
  float storeyPx=px.span.y/4.75;
  float edge=(1.-smoothstep(.012,.17,min(o,1.-o)))*.119+.27*repeatedRail(level,.065,storeyPx);
  float vertical=1.-smoothstep(.017,.093,min(fy,1.-fy));
  float travel=min(7.4,max(.002,4.75*(.929-fy))/max(r.y,.003));
  float xx=local.x+r.x*travel;
  float panel=fy+r.y*travel/4.75;
  float recess=smoothstep(.08,.31,fy)*(1.-smoothstep(.81,.97,fy));
  float dz=travel<7.4?px.span.y/max(r.y,.003):0.;
  float du=px.span.x+dz*abs(r.x);
  float slats=repeatedRail(xx*.61,.036,du*.61);
  float pier=repeatedRail(xx*.18+.21,.057,du*.18);
  float back=1.-smoothstep(.85,.935,panel);
  float cornice=1.-smoothstep(.017,.08,abs(fy-.815));
  float lamp=repeatedRail(travel*.348+.19,.052,dz*.348)*(1.-repeatedRail(xx*.2+.18,.108,du*.2))*(1.-back);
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
  float sky=smoothstep(.004,.095,reflected.y);
  float day=(1.-cloud)*(1.-nightMix);
  vec3 cool=mix(vec3(.078,.146,.204),vec3(.256,.387,.492),sky)*(.8+.37*haze);
  vec3 silk=cool*(.5+.34*state.y+.24*cloud);
  silk+=vec3(.96,.883,.745)*(shine*day*sky+.045*inside);
  silk*=lightSpread*(1.-edge*.66);
  silk+=sky*day*vec3(.074,.047,.016)*(.16+.84*state.z);
  vec3 daylight=mix(rgb,silk,.49+.18*day);
  // Bright sky widens the reflected sunlight over the bowed panels.
  // The inside of the eastern wave turns back towards a deeply
  // recessed strip, shaded by the taller neighbouring wall.
  float eyeUp=smoothstep(.009,.141,r.y);
  float returnSide=central?0.:side*(1.-smoothstep(-.07,.345,u));
  float rimSun=pow(sunward,5.);
  float glitter=1.04*rimSun+.76*pow(sunward,19.);
  float east=central?0.:side*smoothstep(.22,.59,u);
  float overhang=clamp(.26+.61*east+.13*state.g,.0,1.);
  daylight+=vec3(1.,.92,.77)*day*eyeUp*
    (glitter*(.32+.14*state.g)+overhang*.79*rimSun);
  daylight*=1.-eyeUp*(.82*returnSide+.27*(1.-sunward)*(1.-returnSide))*day;
  // The first panes of the east bow turn into the recessed atrium.
  // Its stone side blocks most of the sunward sky. Keep the blue
  // skylight between piers and let the bright edge vary with view.
  if(!central&&side>.5){
    float inner=1.-smoothstep(.287,.419,u+.067*(r.x-.377));
    float occluded=smoothstep(.055,.322,u);
    vec3 shade=mix(vec3(.656,.746,.813),vec3(.066,.086,.118),occluded);
    vec3 bounce=vec3(.083,.107,.137)*(.13+occluded)*(.44+.74*inside);
    float outer=smoothstep(.25,.39,u)*(1.-smoothstep(.7,.881,u));
    vec3 gleam=daylight*(1.+outer*(.23+.56*state.y));
    daylight=mix(daylight,mix(gleam,daylight*shade+bounce,inner),highSun*sky*eyeUp);
  }else if(!central){
    // A deep fold below the tall west return. The exposed rising edge
    // opposite it catches skylight again before meeting the atrium.
    float backShade=smoothstep(.199,.295,u)*(1.-smoothstep(.375,.478,u));
    float crest=smoothstep(.39,.589,u)*(1.-smoothstep(.704,.802,u));
    float lip=smoothstep(.774,.911,u);
    float edgeLight=1.-smoothstep(.099,.166,u);
    vec3 swatch=daylight*(1.-.21*backShade-.396*lip+.39*crest+.36*edgeLight);
    swatch+=vec3(.023,.051,.094)*crest;
    #ifdef READING_ROOM
      swatch*=1.+.72*edgeLight+.25*crest;
    #endif
    daylight=mix(daylight,swatch,highSun*sky*eyeUp);
  }
  // The recessed central wall sees less sky between the two waves.
  // Let the brighter eastern end slide with the reflected direction.
  if(central){
    float eastward=.37*toHall(reflected).x+.63*(u-.30);
    float wash=smoothstep(.232,.545,eastward);
    // Above the stone parapet the high panes catch a second rim of sky.
    float rim=smoothstep(23.42,27.51,y)*smoothstep(.402,.532,eastward);
    vec3 shade=vec3(.93,1.,1.075)*(mix(.176,.431,wash)+.236*rim);
    vec3 bounce=vec3(.102,.112,.124)*(.64+.54*inside);
    // Light from the recessed floor slab softens the darker panes.
    // The spandrel and piers are not clear glass.
    float fill=.067*(1.-wash)*(.49+.79*ceiling)*(1.-.48*pier);
    bounce+=vec3(.94,1.,1.15)*fill;
    vec3 atrium=(daylight*shade+bounce)*(1.-.16*band);
    #ifdef READING_ROOM
      // Match midtones and highlights under the faster motion curve.
      atrium*=1.147+min(.68,.64*atrium.g);
    #endif
    daylight=mix(daylight,atrium,highSun*sky*eyeUp);
  }
  float downward=1.-smoothstep(-.028,.063,reflected.y);
  vec3 courtyard=mix(vec3(.052,.046,.037),vec3(.075,.102,.086),state.g);
  courtyard*=.61+.73*state.r+.17*state.b;
  courtyard+=vec3(.072,.066,.05)*inside;
  courtyard=mix(courtyard,vec3(.074,.109,.146),cloud*.62);
  daylight=mix(daylight,courtyard+min(vec3(.48),rgb)*.092,downward*.88);
  if(westSun.y>.01&&!sash)daylight=squareWindows(daylight,local,toHall(reflected),state,central?1.:0.,inside,px);
  daylight*=.93+.14*recess-.21*edge-.091*cornice-.28*vertical*downward;
  // A continuous dark slab and upright piers break the glowing bands.
  vec3 gold=rgb*vec3(1.07,.88,.58)*(.33+.91*inside);
  gold*=1.-.42*vertical-.17*edge;
  gold+=vec3(.41,.272,.105)*lamp*clamp(rgb.r*2.6,0.,1.);
  if(sash){
    // A top-hung light retains a view of blue sky even when the
    // surrounding vertical panes reflect the paving. Looking up, its
    // reflection picks up the same broad highlight as its neighbours.
    float up=smoothstep(.036,.47,reflected.y);
    float open=smoothstep(.089,.267,face.y);
    float highEye=1.-smoothstep(.0,.174,r.y);
    float viewSky=up*(.33+.67*max(open,highEye));
    vec3 tint=mix(vec3(.147,.258,.356),vec3(.017,.101,.283),viewSky);
    tint=mix(tint,vec3(.147,.218,.269),cloud*.83);
    tint*=.77+.42*haze;
    vec3 slate=mix(min(rgb,vec3(.82)),tint,.43+.49*viewSky);
    slate+=vec3(.015,.065,.135)*twilight;
    daylight=mix(daylight,slate,.13+.12*open+.71*highEye);
    gold=mix(gold,rgb*.72+vec3(.02,.033,.064),.8);
  }
  vec3 finished=mix(daylight,gold,nightMix);
  #ifdef READING_ROOM
    float bayPx=px.span.x*bays/(central?18.68:mix(22.39,22.785,side));
    finished=wingBars(finished,u*bays,level,side,central,nightMix,r,vec2(bayPx,storeyPx));
  #endif
  return finished;
}
`

/** Weathering and contact shade at the entrance. The granite joints
 * already exist in the model. Fade their contrast once they are much
 * smaller than a pixel so the tiny dark gaps do not flicker on approach. */
export const rimLight=/* glsl */`
vec3 hallSun(vec3 rgb,vec3 p,float season,float cover,float dim,float pm,bool moving){
  vec2 q=entranceUV(p);
  float clear=(1.-smoothstep(.03,.62,cover))*(1.-smoothstep(.05,.4,dim));
  float light=season*clear;
  // Two different sunlit lengths on the stepped fascia. These are
  // estimated from the clear front view in hall metres, not screen UVs.
  // Other sun positions keep their own direct and indirect light.
  float day=clear*(1.-pm);
  if(day>0.&&q.x< -19.36&&q.x> -44.86&&q.y< -3.51&&p.y<10.067){
    const float soffit=${westFascia.apron};
    if(q.y> -6.64&&q.y<= -3.75&&abs(p.y-soffit)<.007)rgb*=1.-.843*day;
    if(q.y> -3.75&&p.y>=soffit-.005&&p.y<7.06){
      // Shaded coping above the stone. Keep the division between the two
      // courses level with the seam when the moving mesh has a lower cap.
      float top=moving?${westFascia.farCap}:${westFascia.cap};
      float upper=smoothstep(-.049,.023,p.y-.5*(soffit+top));
      float edge=mix(-24.68,-29.02,upper);
      float coverWidth=smoothstep(edge-.071,edge+.071,q.x);
      float opening=1.-smoothstep(-28.,-19.54,q.x);
      float shadow=mix(0.32,0.239,upper)*(.58+.43*opening);
      // The most recessed slabs receive mostly diffuse sky. Retain the
      // panel tint without applying the main shadow map a second time.
      float ambient=mix(.017,.041,opening)*(1.-.216*upper);
      vec3 fill=vec3(.95,.981,1.055)*ambient;
      vec3 panel=rgb*vec3(.756,.961,1.53)*shadow;
      rgb=mix(rgb,.51*panel+fill,coverWidth*day);
    }
    if(q.y< -18.985&&q.y> -19.51&&p.y>6.93&&q.x> -31.52){
      // Diagonal continuation under the curved curtain wall.
      float rim=8.03+.36*(q.x+29.52);
      float shade=1.-smoothstep(rim-.096,rim+.096,p.y);
      rgb=mix(rgb,rgb*vec3(.154,.149,.173)+vec3(.031,.024,.025),day*shade);
    }
    if(q.y< -4.36&&q.y> -4.94&&p.y>1.522&&p.y<soffit+.001){
      float end=smoothstep(-27.6,-20.61,q.x);
      rgb*=mix(vec3(1.),vec3(.716,1.,1.498)*mix(.302,.061,end),day);
    }
  }
  float stone=smoothstep(.075,.336,rgb.r);
  float low=1.-smoothstep(-61.,-25.,q.y);
  float wing=1.-smoothstep(-38.,-26.,q.x);
  float sky=smoothstep(4.,26.,p.y)*max(wing,low);
  return rgb+stone*sky*light*(rgb*vec3(.71,.91,1.21)+vec3(.244,.222,.191));
}
`
export const libraryMasonry='uniform float autumn;\n'+rimLight+/* glsl */`
vec3 libraryStone(vec3 rgb,vec3 p,vec3 normalWorld,vec3 wallColor,float wetness,float twilight){
  vec2 q=entranceUV(p);
  float dist=length(p-cameraPosition);
  if(p.y>28.||dist>430.)return rgb;
  if(q.y< -19.34&&q.x< -34.5&&abs(normalWorld.y)<.41){
    // The edge facing the lake catches cool skylight as the sun sets.
    float facing=dot(normalWorld.xz,vec2(-.719,.695));
    vec3 cool=rgb*vec3(.728,1.04,1.43)+vec3(.021,.059,.109)*(.5+.5*facing);
    rgb=mix(rgb,cool,twilight);
  }
  bool porch=q.x>33.15&&q.y< -7.79&&q.y> -22.31&&p.y<9.05;
  if((porch||(q.x>25.36&&q.y< -19.26&&q.y> -64.12))&&abs(normalWorld.y)<.51){
    // The sky remains bright opposite the setting sun. Keep the
    // warm stone piers legible without lifting the dark mullions.
    float stone=smoothstep(.22,.52,wallColor.r);
    if(porch)stone=max(stone,.86*smoothstep(.12,.29,wallColor.r));
    float reflection=.47+.53*abs(dot(normalWorld.xz,vec2(.719,-.695)));
    rgb+=vec3(.122,.085,.058)*twilight*stone*reflection;
  }
  if(q.y< -24.)return rgb;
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
