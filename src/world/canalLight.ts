import {pavementMask} from './canalShadow'

// The UV frame rotates on each sloping crossing. The two bridges share
// the same cut pattern even though one row of seats is mirrored.
export const graniteLight=pavementMask+/* glsl */`
varying vec2 canalUV;
uniform sampler2D canalNoise,canalShade;

vec3 graniteFinish(vec3 rgb,vec3 colour,vec3 p,float evening,float drizzle,float cloudy,float lowSun){
  float band=floor((canalUV.y+64.)/128.);
  vec2 q=canalUV-vec2(0.,band*128.);
  vec2 pixel=max(fwidth(canalUV),vec2(.0001));
  vec2 size=vec2(1.42);
  vec2 centre=vec2(-.134,.607);
  float contact=0.;
  float depth=0.;
  if(band<.5){
    // Align each longitudinal joint beneath a stone. Continue the
    // smaller outside strips around the diagonal ends of the deck.
    vec2 dist=abs(q-vec2(-.134,-1.531));
    float delta=min(6.,floor(dist.x/1.42+.5));
    dist.x=abs(dist.x-1.42*delta);
    float nearSeat=length(max(vec2(.0),dist-vec2(.24,.234)));
    contact=.59*exp(-nearSeat*28.)+.157*exp(-nearSeat*6.);
  }else if(band<1.5){
    size=vec2(1.42,.71);
    centre=vec2(0.,.44);
  }else if(band<2.5){
    size=vec2(1.42,19.);
    centre=vec2(0.,-8.);
    depth=mod(q.y,.38);
    contact=.43*exp(-depth*24.)+.15*exp(-(.38-depth)*54.);
  }else if(band<3.5){
    size=vec2(1.42,20.);
    centre=vec2(0.,-5.);
    contact=.146;
  }
  if(band>4.5){
    // Earth-toned stretcher bond under the trees. Broader square
    // sandstone flags on both sidewalks of Mingyuan Avenue.
    if(band<5.5){
      size=vec2(.336,.168);
      centre=vec2(mod(floor(q.y/.168),2.)*.168,0.);
    }else{
      size=vec2(.72,.72);
      centre=vec2(.113,.192);
    }
  }
  vec2 coord=(q-centre)/size;
  vec2 aa=pixel/size;
  vec2 border=.5-abs(fract(coord)-.5);
  vec2 line=(1.-smoothstep(.0017/size,.0058/size+.64*aa,border))/
    (1.+aa*size*75.);
  float seam=band<3.5||band>4.5?max(line.x,line.y):0.;
  vec2 piece=floor(coord);
  float tone=texture2D(canalNoise,(piece+.5)/256.).b;
  vec3 broad=texture2D(canalNoise,q*.072).rgb;
  vec3 grain=texture2D(canalNoise,q*.776).rgb;
  vec3 fine=texture2D(canalNoise,q*2.88).rgb;
  float closeUp=1.-smoothstep(19.,92.,length(cameraPosition-p));
  float pattern=(band<3.5?.165:.08)*(tone-.5)+.197*(broad.g-.5);
  float grit=.293*(grain.r-.5)+.405*(fine.g-.5)-.125*(1.-smoothstep(.0,.29,fine.b));
  vec3 shade=texture2D(canalShade,p.xz/vec2(3072.,-2048.)+.5).rgb;
  if(band>4.5)rgb*=.46+.54*shade.r;
  if(band>5.5){
    float row=clamp(floor((q.y-1.78)/6.2+.5),-4.,3.);
    float dy=max(abs((q.y-1.78)-row*6.2)-.796,0.);
    float dx=max(14.08-abs(q.x),0.);
    float bed=max(14.67-abs(q.x),0.)+max(0.,abs(q.y+1.32)-21.7);
    float toBase=min(length(vec2(dx,dy)),bed);
    contact=.486*exp(-19.*toBase)+.195*exp(-3.28*toBase);
    float leaves=cycadShadow(q)*(1.-cloudy*.92)*(1.-evening)*(1.-lowSun);
    rgb*=mix(vec3(1.),vec3(.247,.301,.362),leaves);
  }
  float dark=(1.-shade.g)*(1.-evening)*(1.-.81*cloudy)*(1.-lowSun);
  rgb*=mix(vec3(1.),vec3(.238,.309,.384),dark);
  rgb*=mix(vec3(1.),vec3(.423,.458,.358),
    (1.-smoothstep(-.57,-.285,p.y+.098*broad.r))*.87);
  rgb*=1.-.19*drizzle;
  rgb+=evening*shade.b*vec3(1.21,.71,.32)*(.116+colour);
  return rgb*clamp(1.-contact+closeUp*(pattern+grit-.79*seam),.052,1.52);
}`

export const potLight=/* glsl */`
uniform sampler2D redNoise,redShade;
vec3 redStone(vec3 rgb,vec3 pos,vec3 tint,float wet,float dark,float cloud,float lowSun){
  vec2 q=pos.xz+pos.y*vec2(.68,1.35);
  vec4 spot=texture2D(redNoise,q*.376);
  vec4 top=texture2D(redNoise,q*.376+vec2(.003,.001));
  vec4 grit=texture2D(redNoise,q*1.218);
  vec3 wash=texture2D(redNoise,q*.041).rgb;
  float pits=1.-smoothstep(.126,.271,spot.r);
  float lip=1.-smoothstep(.154,.262,top.r);
  float iron=smoothstep(.486,.88,wash.r)*spot.g;
  float fracture=1.-smoothstep(.039,.203,grit.g);
  float fade=1.-smoothstep(8.,47.,distance(cameraPosition,pos));
  float base=.241*exp(-8.*max(0.,pos.y-.12));
  float red=smoothstep(.118,.293,tint.r-tint.b);
  float value=1.03+fade*(.26*(spot.b-.5)+.36*(grit.b-.5)+.129*lip-.617*pits-.429*fracture-.247*iron)*red;
  vec3 shade=texture2D(redShade,pos.xz/vec2(3072.,-2048.)+.5).rgb;
  float direct=(1.-shade.g)*(1.-cloud*.86)*(1.-dark)*(1.-lowSun);
  rgb*=mix(vec3(1.),vec3(.454,.537,.6),direct);
  rgb+=dark*shade.b*(.138+tint)*vec3(.82,.52,.23);
  return rgb*(value-base)*(1.-.21*wet);
}`
