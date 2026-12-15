// Per-tree colours in linear space. The distant cutouts use green as a
// luminance channel, so leave bark and the painted bases out of the mix.
// The tall grove is deciduous. The other conifers, darker evergreens and
// clipped shrubs stay green in both palettes.
export const autumnColour=`
uniform float autumn;
vec4 fallPalette(vec2 positionXZ,float species){
  if(autumn<.5)return vec4(0.);
  vec2 key=floor(positionXZ*10.+.5);
  float v=mod(dot(key,vec2(29.,31.)),137.)/137.;
  float u=mod(dot(key,vec2(-19.,23.)),103.)/103.;
  if(species==6.){
    float amber=.54+.43*u+.29*smoothstep(8.,24.,positionXZ.y);
    vec3 col=mix(vec3(5.6,1.22,.38),vec3(5.9,2.36,.91),v);
    return vec4(col*amber,mix(.18,.99,smoothstep(.05,.19,u)));
  }
  if(species==4.)return vec4(1.64+u*.32,1.04,.19,.78+.21*v);
  if(species==3.)return vec4(1.08,.89,.30,.38+u*.42);
  if(species==0.)return vec4(mix(vec3(2.02,.61,.21),vec3(1.53,1.03,.18),u),smoothstep(.24,.73,v));
  return vec4(0.);
}`
