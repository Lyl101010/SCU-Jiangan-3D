// The UV frame rotates on each sloping crossing. The two bridges share
// the same cut pattern even though one row of seats is mirrored.
export const graniteLight=/* glsl */`
varying vec2 canalUV;
uniform sampler2D canalNoise,canalShade;

vec3 graniteFinish(vec3 rgb,vec3 colour,vec3 p,float evening,float drizzle,float cloudy,float dusk){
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
  float dark=(1.-shade.g)*(1.-evening)*(1.-.81*cloudy)*(1.-dusk);
  rgb*=mix(vec3(1.),vec3(.238,.309,.384),dark);
  rgb*=mix(vec3(1.),vec3(.423,.458,.358),
    (1.-smoothstep(-.57,-.285,p.y+.098*broad.r))*.87);
  rgb*=1.-.19*drizzle;
  rgb+=evening*shade.b*vec3(1.21,.71,.32)*(.116+colour);
  return rgb*clamp(1.-contact+closeUp*(pattern+grit-.79*seam),.052,1.52);
}`
