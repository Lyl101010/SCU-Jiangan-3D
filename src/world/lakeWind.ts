import {lakeLevel} from '../core/elevation'

// Shared by the stationary, reflected-motion and lightweight shaders.
export const lakeWind=/* glsl */`
// A low view resolves short crests. At altitude the unresolved slopes
// broaden the skylight lobe. Blend over the height of a few storeys.
float shoreWeight(){
  float height=cameraPosition.y-(${lakeLevel.toFixed(2)});
  return 1.-smoothstep(5.,23.,height);
}
const vec2 windAxis=vec2(.647,.762);
float downWind(vec3 v){
  return smoothstep(.062,.695,abs(dot(v.xz,windAxis)));
}
float lowLake(float day,float elevation,vec2 cover){
  float visible=smoothstep(.004,.036,elevation)*(1.-smoothstep(.287,.63,elevation));
  return day*shoreWeight()*visible*(1.-max(cover.x,cover.y));
}
// Direction of propagation, in the same metre grid as the shoreline.
float windSlope(vec2 p,float t,vec3 view){
  vec2 w=vec2(dot(p,windAxis),dot(p,vec2(-windAxis.y,windAxis.x)));
  // Sum local wave packets. Rotating each pair of independent
  // amplitudes keeps the phase continuous across individual wavelets.
  vec4 cycles=w.x*vec4(.53,1.31,2.16,3.11)+w.y*vec4(-.172,.358,-.16,.236);
  vec4 footprint=max(abs(dFdx(cycles)),abs(dFdy(cycles)));
  vec4 keep=1.-smoothstep(.302,.539,footprint);
  vec4 phase=6.2831853*(cycles-t*vec4(.93,1.46,1.84,2.21));
  #ifdef FAST_LAKE
  // Low quality during movement. Keep one packet pair, sharing the
  // two spatial filters with the longer ripples and the fine facets.
  vec4 a=texture2D(noiseMap,w*vec2(.00262,.0034)-vec2(t*.00105,0.))-.5;
  vec2 packets=sin(phase.zw)*a.xz+cos(phase.zw)*a.yw;
  float ridges=dot(packets*keep.zw,vec2(.087,.105));
  vec4 b=a;
  #else
  vec4 a=texture2D(noiseMap,w*vec2(.0016,.0028)-vec2(t*.00081,0.))-.5;
  vec4 b=texture2D(noiseMap,w*vec2(.00262,.0034)-vec2(t*.00105,0.))-.5;
  vec4 packets=sin(phase)*vec4(a.xz,b.xz)+cos(phase)*vec4(a.yw,b.yw);
  float ridges=dot(packets*keep,vec4(.039,.057,.086,.100));
  #endif
  // Short cross-wind facets break apart the longer crests.
  vec4 spray=texture2D(noiseMap,p*vec2(.053,.057)+.0025*a.xy-vec2(t*.0044,t*.0028),-.59)-.5;
  vec4 gust=texture2D(noiseMap,w*vec2(.0033,.0057)-vec2(t*.0021,0.),-.57)-.5;
  float rough=.51*a.z+.49*b.y;
  float footprintMax=max(length(dFdx(w)),length(dFdy(w)));
  // Cap the compensation as the minified noise loses contrast.
  float gain=clamp(footprintMax*10.1,1.23,5.72);
  float along=abs(dot(view.xz,windAxis));
  float detail=dot(spray.xy,vec2(.077,.052))*gain+.080*gust.g;
  #ifdef FAST_LAKE
  detail+=gust.a*.065;
  #else
  float cut=texture2D(noiseMap,w*vec2(.011,.020)+.0013*b.xy+vec2(-t*.0036,0.),-.52).r-.5;
  detail+=.086*cut;
  #endif
  float longWaves=dot(gust.rb,vec2(.033,.023));
  return ((longWaves+ridges)*(.225+.854*smoothstep(.143,.908,along))+detail)*(.95+.54*rough);
}
// Shallow rays pick up skylight and the colour of the far shore.
// The lake itself shows through at steeper angles.
vec3 shoreLight(vec3 v,float slope,float shade){
  float cosine=v.y;
  float f=clamp((cosine-.04)*5.13,0.,1.);
  vec3 shallow=vec3(.172,.259,.388),deep=vec3(.035,.085,.182);
  vec3 blue=mix(shallow,deep,f+f*f*(1.-f)*vec3(.77,.55,.19));
  blue=mix(blue,vec3(.040,.119,.163),smoothstep(.193,.498,cosine));
  float aligned=max(.0,dot(-v.xz,normalize(sun.xz)));
  float broad=smoothstep(.08,.16,cosine)*(1.-smoothstep(.34,.65,cosine));
  float white=pow(aligned,14.)*broad;
  float crest=max(slope,0.);
  blue+=vec3(.86,.76,.36)*(crest*crest*19.+.009)*white;
  float crestLight=slope*(.945+.18*broad);
  // In late daylight, the gently sloping facets facing the sun return
  // a warmer, diffuse component. Fade out at the far reflected shore.
  if(afternoon>.5){
    float facing=max(0.,dot(v.xz,normalize(sun.xz)));
    float back=facing*facing;
    float visible=smoothstep(.054,.151,cosine)*(1.-smoothstep(.24,.48,cosine));
    float soft=visible*(1.-smoothstep(.171,.262,cosine));
    float rim=1.-smoothstep(.04,.108,cosine);
    blue+=vec3(.041,.043,.036)*rim*(.045+1.-smoothstep(.43,.672,facing));
    back*=back;
    blue+=vec3(.010,.016,.016)*visible*mix(vec3(1.),vec3(.43,.60,1.13),smoothstep(.172,.242,cosine));
    blue+=vec3(.033,.036,-.008)*back*soft;
    crestLight*=1.+visible*(.118+.31*back);
  }
  return max(vec3(.005),blue+vec3(.78,1.,.69)*crestLight)*(.24+.76*shade);
}
`
