import garden from '../../data/shuiming-garden.json'

// Central strip glazing and the recessed row above the orange fascia.
// Convert the gaze to the same axes used when building the front. UVs
// carry width along the facade and height above the plaza, both in m.
export const labGlass=/* glsl */`
varying vec2 labUV;
// Use the actual tree wells rather than a fixed silhouette on the doors.
// Project the reflected ray onto the tree row at its estimated depth.
float labTree(vec2 ray,vec3 stem){
  vec2 delta=labUV+(stem.y-.26)*ray-vec2(stem.x,0.);
  vec2 q=(delta-vec2(0.,stem.z*.67))/(stem.z*vec2(.265,.34));
  float spread=.94+.073*sin(delta.x*3.-delta.y*2.)+.033*sin(delta.x*8.+delta.y*7.);
  float crown=1.-smoothstep(spread-.19,spread+.09,length(q));
  float trunk=(1.-smoothstep(.08,.14,abs(delta.x)))*step(0.,delta.y)*step(delta.y,.51*stem.z);
  return max(trunk,crown);
}
vec3 labEntry(vec2 slope,float facing,float clouds,float wet,float night,float amber){
  float trees=0.;
  ${garden.wells.map(([u,v,,,height])=>'trees=max(trees,labTree(slope,vec3('+[u,v,height].map(x=>x.toFixed(3)).join(',')+')));').join('\n  ')}
  float sky=smoothstep(.04,.26,slope.y);
  float shade=1.-smoothstep(3.53,4.04,labUV.y+slope.y*1.46);
  float rim=pow(1.-facing,3.);
  vec3 horizon=mix(vec3(.033,.041,.023),mix(vec3(.074,.162,.238),vec3(.218,.241,.266),clouds),sky);
  horizon=mix(horizon,vec3(.423,.237,.116),amber*.49*sky);
  horizon=mix(horizon,vec3(.025,.047,.019),trees);
  vec3 day=vec3(.009,.016,.013)+horizon*(.19+.24*sky+.66*rim)*(.42+.58*shade);
  if(night<.001)return day*(1.-wet*.21);
  // Intersect the eye ray with the ceiling, floor, side and inner wall
  // of a shallow recess. This is a lighting estimate, not a floor plan.
  float cx=labUV.x<24.56?20.45:28.65;
  vec2 start=vec2(labUV.x-cx,labUV.y);
  vec2 farEdge=mix(vec2(-3.7,.78),vec2(3.7,3.92),step(vec2(0.),slope));
  vec2 plane=abs(farEdge-start)/max(abs(slope),vec2(.0001));
  float depth=min(3.48,min(plane.x,plane.y));
  vec2 hit=start+depth*slope;
  float atEnd=3.48-depth;
  float x=abs(hit.x);
  float spread=.42+.58*smoothstep(0.,.96,3.7-x);
  float trim=abs(fract(hit.x/1.19667+.5)-.5);
  float jamb=1.-smoothstep(.011,.037,trim);
  float gap=abs(x-1.77);
  float back=smoothstep(1.42,3.43,hit.y);
  float passage=(1.-smoothstep(1.72,1.79,x))*(1.-smoothstep(2.76,2.84,hit.y));
  float post=1.-smoothstep(.048,.084,gap);
  float line=1.-smoothstep(.026,.058,abs(hit.y-2.81));
  vec3 amberLamp=vec3(1.,.703,.404);
  vec3 wall=amberLamp*((.116+.25*back)*spread);
  vec3 lobby=vec3(.042,.036,.026)*(.46+.51*back)+vec3(.103,.096,.072)*smoothstep(2.32,2.74,hit.y);
  lobby*=1.-.61*jamb;
  vec3 glow=mix(wall,lobby,passage);
  glow*=1.-.72*max(post,line);
  if(plane.x<3.48&&plane.x<plane.y){
    glow=amberLamp*(.031+.088*back)*(.65+.35*smoothstep(.0,1.12,atEnd));
  }else if(plane.y<3.48){
    float nearRow=1.-smoothstep(.142,.205,abs(depth-1.21));
    float farRow=1.-smoothstep(.133,.246,abs(depth-2.84));
    float lamp=(nearRow+farRow)*(1.-smoothstep(.506,.597,abs(x-1.17)));
    if(slope.y>0.)glow=amberLamp*(.165+.074*spread+lamp*1.84);
    else glow=amberLamp*(.044+.04*depth+.068*lamp);
  }
  float glassEdge=smoothstep(0.,.24,min(labUV.y-.81,3.9-labUV.y));
  glow*=.55+.45*glassEdge;
  return mix(day*(1.-wet*.21),glow+horizon*(.1+.12*rim),night);
}
vec3 labWindow(vec3 gaze,vec3 light,float clouds,float wet,float night,float amber){
  vec2 east=normalize(vec2(${garden.edge.join(',')}));
  vec3 n=vec3(-east.y,0.,east.x);
  float facing=clamp(-dot(gaze,n),.12,1.);
  vec2 slope=vec2(dot(gaze.xz,east),gaze.y)/facing;
  if(labUV.y<4.)return labEntry(slope,facing,clouds,wet,night,amber);
  bool high=labUV.y>16.;
  float level=high?3.:floor((labUV.y-4.23)/3.54);
  float y=labUV.y-(high?16.21:5.70+3.54*level);
  float bay=floor((labUV.x-8.16)/1.36666667);
  float centre=8.16+(bay+.5)*1.36666667;
  if(high){
    float pair=floor((labUV.x-11.52)/4.4+.5);
    centre=11.52+pair*4.4;
    float side=step(centre,labUV.x);
    centre+=(side*2.-1.)*.94;
    bay=pair*2.+side;
  }
  float x=labUV.x-centre;
  bool canopy=level==2.;
  float seed=fract(bay*.381966+level*.67+.23);
  float awning=high?1.24:canopy?1.56:1.36;
  // Project the sightline onto the inner frame, and the reflected
  // sightline under the lintel. Both disappear under oblique angles.
  vec2 behind=vec2(x,y)+slope*.22;
  float edge=min(.59-abs(behind.x),min(behind.y,awning-behind.y));
  float inset=smoothstep(-.03,.14,edge);
  float exposed=1.-smoothstep(awning-.32,awning+.04,y+slope.y*(canopy?2.04:.31));
  float room=fract(bay*.717+level*.433);
  float shade=smoothstep(.48,.83,room);
  float rail=1.-smoothstep(.021,.069,abs(behind.y-(high ? .31 : 1.09)));
  vec3 glass=reflect(gaze,n);
  float sky=smoothstep(-.04,.15,glass.y);
  float rim=pow(1.-facing,3.);
  vec3 outside=mix(vec3(.047,.068,.049),mix(vec3(.063,.158,.306),vec3(.21,.25,.30),clouds),sky);
  float shine=pow(max(0.,dot(glass,light)),46.);
  outside=mix(outside,vec3(.39,.21,.079),amber*.52*sky);
  outside+=vec3(1.,.83,.60)*shine*(1.-clouds)*1.34;
  float strip=(1.-smoothstep(.25,.77,y+slope.y*.12));
  vec3 interior=vec3(.014,.012,.011)*(.33+seed*1.25);
  interior+=vec3(.026,.025,.021)*(1.-inset)+vec3(.095,.086,.085)*rail*seed;
  float reflection=exposed*(.061+.115*shade+rim*.57);
  if(high){
    interior*=.87;
    reflection*=.42;
    interior+=strip*vec3(.164,.106,.085)*(.35+.65*shade)+vec3(.033,.026,.019)*(1.-inset)*seed;
  }else if(canopy){
    interior*=.36;
    reflection*=.36;
    interior+=vec3(.016,.046,.103)*step(.49,seed)*(1.-smoothstep(.47,.92,behind.y));
  }else{
    reflection*=level<1.?1.55:1.12;
    interior+=vec3(.019,.027,.032)*shade+.024*(1.-inset);
  }
  vec3 day=(interior+reflection*outside)*(1.-.27*wet);
  // Several contiguous panes see a single room. The columns are three
  // panes apart. Keep the two small openings of each upper room together.
  float group=high?floor(bay*.5):floor(bay/3.);
  float key=fract(group*.618+level*.371+.13);
  bool on=high?group==4.:key<.43;
  vec3 lamp=mix(vec3(.93,.58,.28),vec3(.81,.77,.62),fract(1.74*key+.43));
  vec3 dark=vec3(.004,.009,.019)+outside*rim*.045;
  if(on){
    float trans=.71+.37*seed;
    float ceilingBand=1.-smoothstep(.04,.115,abs(behind.y-.94));
    dark+=lamp*trans*(.083+inset*(.26+.29*shade+ceilingBand*.75))*(1.-rail*.43);
  }
  return mix(day,dark,night);
}
`
