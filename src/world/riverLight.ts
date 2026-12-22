// U is measured in spans of the twin ropes. Odd V strips separate
// disjoint surfaces so wall joints do not continue over the capstone.
export const riverStone=/* glsl */`
varying vec2 riverUV;
uniform sampler2D riverNoise,riverShade;
float stoneJoint(vec2 cell,vec2 aa,float thickness){
  vec2 key=.5-abs(fract(cell)-.5);
  vec2 seam=1.-smoothstep(vec2(.0),vec2(thickness)+.7*aa,key);
  return max(seam.x,seam.y)*(1.-smoothstep(.19,.59,max(aa.x,aa.y)));
}

vec3 riverFinish(vec3 rgb,vec3 colour,vec3 p,float evening,float rain,float cloudy,float lowSun){
  vec3 shade=texture2D(riverShade,p.xz/vec2(3072.,-2048.)+.5).rgb;
  float group=floor(riverUV.y*.5+.001);
  float v=clamp(riverUV.y-group*2.,0.,1.);
  float s=riverUV.x;
  vec2 px=max(fwidth(riverUV),vec2(.0001));
  float decay=1.-smoothstep(21.,95.,distance(cameraPosition,p));
  // A narrow weathered border along the grass. V on the path increases
  // toward the river, continuing across the cap and down to the water.
  float cap=group<.5?2.267*(v-1.)-.11:(v-.42)*.262;
  vec2 offset=vec2(2.21*abs(fract(s+.5)-.5),cap);
  float contact=length(max(vec2(.0),abs(offset)-.148));
  vec2 q=vec2(s*2.21,cap);
  if(group>1.5)q.y=.262+v*.47;
  if(group>2.5)q.y=.732+(group-3.)*1.58+v*(group<3.5?1.58:.32);
  vec4 broken=texture2D(riverNoise,q*.017);
  vec3 grain=texture2D(riverNoise,q*.25).rgb;
  float dark=.0;
  vec2 tile=vec2(1.);
  vec2 density=vec2(1.);
  float row=.0;
  if(group<.5){
    density=vec2(6.,9.);
    row=.5*mod(floor(v*density.y),2.);
    dark=.19*exp(-v*28.)+.12*exp(-(1.-v)*27.);
    dark+=.09*(1.-smoothstep(.0,.177,v))*broken.g;
  }else if(group<1.5){
    density=vec2(2.,.034);
    row=.5;
  }else if(group<2.5){
    density=vec2(5.,3.);
    row=.48*mod(floor(v*3.),2.);
    dark=.186*exp(-v*7.);
  }else{
    density=vec2(7.,group<3.5?5.:1.);
    float damp=group<3.5?smoothstep(.91,1.18,v+.21*broken.r):.9;
    dark=.127*exp(-(q.y-.732)*13.)+.172*damp;
    rgb*=mix(vec3(1.),vec3(.677,.693,.594),damp);
  }
  tile=vec2(s,v)*density+vec2(row,group==1. ? .37:0.);
  vec2 aa=px*density;
  float joint=stoneJoint(tile,aa,group<1.5?.029:.06);
  vec2 cell=floor(tile);
  float blockTone=texture2D(riverNoise,(cell+.5)/256.).b;
  if(group>2.5){
    // Two small recesses per block, with a sunlit lower lip. Suppress
    // them when one screen pixel would span the opening.
    vec2 uv=fract(tile)-.5;
    uv.x=abs(uv.x)-.236;
    float blur=clamp(max(aa.x,aa.y),.014,.22);
    float hole=1.-smoothstep(.033,.077+blur,length(uv));
    float rim=1.-smoothstep(.048,.106+blur,length(uv-vec2(0.,.023)));
    float visible=1.-smoothstep(.053,.37,blur);
    dark+=(.79*hole-.176*rim)*visible;
    dark+=.237*(1.-smoothstep(.0,.188,abs(fract(s+.5)-.5)))*broken.r;
    dark+=.36*stoneJoint(vec2(s,.5),px,.016);
  }else if(group<1.5){
    dark+=.51*exp(-contact*14.)+.14*exp(-contact*3.2);
  }
  dark+=decay*(.425*joint+.158*(blockTone-.5)+.268*(grain.g-.5));
  float mottling=.81+.21*broken.r+.146*broken.a;
  float cover=1.-(1.-shade.g)*(1.-evening)*(1.-.81*cloudy)*(1.-lowSun);
  rgb*=mix(vec3(.235,.306,.414),vec3(1.),cover);
  rgb*=mottling*(1.-.22*rain);
  rgb+=evening*shade.b*vec3(1.24,.718,.321)*(.096+colour);
  return rgb*clamp(1.-dark,.039,1.26);
}`

export const riverPost=/* glsl */`
uniform sampler2D ironSpot,railShadow;
vec3 postFinish(vec3 rgb,vec3 colour,vec3 point,float evening,float rain){
  float y=point.y+.821;
  vec2 pos=point.xz+point.y*vec2(.51,-.91);
  vec3 wear=texture2D(ironSpot,pos*.054).rgb;
  vec2 grain=texture2D(ironSpot,pos*.723).rb;
  float weather=clamp(.58*wear.r+.29*wear.b+.13*grain.r,0.,1.);
  float coat=1.-smoothstep(.55,.757,weather);
  float moss=smoothstep(.61,.837,wear.g*.6+grain.g*.25+weather*.15)*(1.-smoothstep(.04,.52,y));
  rgb*=mix(vec3(.31,.507,.188),vec3(1.),1.-moss);
  rgb*=.68+.576*wear.b+.493*(grain.x-.5)+.64*(1.-coat);
  rgb*=1.-.191*rain-.3*exp(-y*16.);
  float light=texture2D(railShadow,point.xz/vec2(3072.,-2048.)+.5).b;
  rgb+=evening*light*vec3(1.164,.719,.347)*(.057+colour);
  return rgb;
}`
