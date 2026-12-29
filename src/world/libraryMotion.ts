import {westFascia} from '../model/libraryPorch'
import {sashMasks} from '../model/librarySashes'

// Integrate a narrow strip over the approximate pixel width. A rail
// that is thinner than one pixel should fade before the whole bay does.
const joint=/* glsl */`
float libraryJoint(float x,float w,float footprint){
  float d=abs(fract(x+.5)-.5);
  float pixel=clamp(footprint,.003,.72);
  return (1.-smoothstep(abs(pixel-w)*.5,(pixel+w)*.5,d))*min(w/pixel,1.);
}`

export const libraryCourseLines=joint+/* glsl */`
varying vec2 courses;
vec3 entryStone(vec3 rgb,vec3 p,float twilight,float night){
  vec2 q=entranceUV(p);
  vec2 grain=fwidth(courses),span=fwidth(vec2(q.y,p.y));
  if(q.y< -19.34&&q.x< -34.5){
    vec3 cool=rgb*vec3(.69,1.03,1.43)+vec3(.018,.055,.105);
    rgb=mix(rgb,cool,twilight);
  }
  if(q.x>33.15&&q.y< -7.79&&q.y> -22.31&&p.y<9.05){
    rgb+=twilight*vec3(.093,.063,.044);
  }else if(q.x>25.36&&q.y< -19.26&&q.y> -64.12&&p.y<28.){
    float seams=libraryJoint((p.y-25.69)/.87,.046,span.y/.87);
    float a=floor((25.69-p.y)/.87);
    float b=libraryJoint((-q.y-19.33)/1.26+mod(a,2.)*.5,.035,span.x/1.26);
    float joints=max(seams,b)*(1.-smoothstep(72.,151.,distance(p,cameraPosition)));
    rgb=(rgb+twilight*vec3(.109,.077,.053))*(1.-.42*joints);
  }
  if(courses.y>=0.)return mix(rgb,rgb*vec3(1.26,1.05,1.41)+vec3(.004,.0,.007),night);
  float layer=-courses.y;
  float row=floor(layer);
  float soldier=q.x>25.45?6.:5.;
  float pitch=(row==soldier&&(q.x< -6.33||q.x>8.61))?1.02:2.08;
  bool terrace=q.x< -19.42&&p.y<7.1&&
    (abs(q.y-(${westFascia.lip}))<.004||abs(q.x-(${westFascia.corner}))<.004);
  if(terrace)pitch=row<1.?${westFascia.lower}:${westFascia.upper};
  float u=courses.x/pitch+(terrace?${westFascia.offset}/pitch:mod(row,2.)*.5);
  float vertical=libraryJoint(u,.04/pitch,grain.x/pitch);
  float horizontal=libraryJoint(layer,.044,grain.y);
  float shade=1.-smoothstep(95.,195.,distance(p,cameraPosition));
  float tone=fract((floor(u)*5.+row*7.)/13.)-.5;
  rgb*=mix(vec3(1.31,1.25,1.23),vec3(1.13,1.22,1.41),night);
  rgb*=1.+shade*(.093*tone-.56*max(vertical,horizontal));
  if(abs(q.x)<6.87&&p.y<6.65)rgb*=.74;
  return rgb;
}`

export const libraryMotionBars=joint+/* glsl */`
vec3 wingBars(vec3 rgb,float u,float layer,float side,bool central,float night,vec3 gaze,vec2 span){
  float fade=1.-smoothstep(.17,.6,span.x);
  float height=layer*4.75;
  float x=central?u*2.:u;
  float jamb=libraryJoint(x,central?.048:.061,span.x*(central?2.:1.));
  float rail=libraryJoint((height-.38)/4.75,.017,span.y);
  float hinge=libraryJoint((height-2.36)/4.75,.017,span.y);
  float top=libraryJoint((height-4.04)/4.75,.015,span.y);
  float shade=max(max(jamb,rail),max(top,hinge));
  // Use the same open column and storey as the detailed sash. A shallow
  // recess stands in for the projected bottom edge at this pixel scale.
  int row=int(clamp(floor(layer)-2.,0.,2.));
  ivec3 masks=side<.5?ivec3(${sashMasks[0].join(',')}):ivec3(${sashMasks[1].join(',')});
  int mask=masks[row];
  int bit=int(clamp(floor(u),0.,20.));
  float panel=float((mask>>bit)&1);
  if(central||layer<2.||layer>=5.)panel=0.;
  float y=fract(layer);
  float sill=libraryJoint(layer-.159,.021,span.y);
  float sash=smoothstep(.159,.185,y)*(1.-smoothstep(.45,.5,y));
  vec3 blue=mix(vec3(.024,.093,.218),vec3(.135,.233,.286),smoothstep(.012,.18,gaze.y));
  float dark=1.-smoothstep(.02,.18,gaze.y);
  rgb=mix(rgb,blue*(1.-.79*night),fade*panel*sash*(.145+.59*dark+.12*night));
  shade=max(shade,panel*sill);
  return mix(rgb,vec3(.039,.046,.052)*(1.-.74*night),fade*min(1.,shade*1.21));
}`
