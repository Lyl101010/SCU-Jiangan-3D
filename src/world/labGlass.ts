import garden from '../../data/shuiming-garden.json'

// Central strip glazing and the recessed row above the orange fascia.
// Convert the gaze to the same axes used when building the front. UVs
// carry width along the facade and height above the plaza, both in m.
export const labGlass=/* glsl */`
varying vec2 labUV;
vec3 labWindow(vec3 gaze,vec3 light,float clouds,float wet,float night,float amber){
  vec2 east=normalize(vec2(${garden.edge.join(',')}));
  vec3 n=vec3(-east.y,0.,east.x);
  float facing=clamp(-dot(gaze,n),.12,1.);
  vec2 slope=vec2(dot(gaze.xz,east),gaze.y)/facing;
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
  // Rooms in each bay share one set of lights across near/far views.
  bool on=high?floor(bay*.5)==4.:mod(bay*5.+7.*level,13.)<4.;
  vec3 lamp=mix(vec3(1.03,.64,.28),vec3(.84,.79,.6),seed);
  vec3 dark=vec3(.004,.009,.019)+outside*rim*.045;
  if(on)dark+=lamp*(.12+.67*inset)*(.49+.58*seed)*(1.-rail*.47);
  return mix(day,dark,night);
}
`
