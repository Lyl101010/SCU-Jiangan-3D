// Grass and glass can share a single program during a camera gesture.
export const seasonUniform=/* glsl */`
#ifndef CAMPUS_SEASON
#define CAMPUS_SEASON
uniform float autumn;
#endif
`

// Per-tree colours in linear space. The distant cutouts use green as a
// luminance channel, so leave bark and the painted bases out of the mix.
// The tall grove is deciduous. The other conifers, darker evergreens and
// clipped shrubs stay green in both palettes.
export const foliageColour=seasonUniform+/* glsl */`
vec4 treePalette(vec2 positionXZ,float species){
  if(autumn<.5){
    // As in the fall view, more light reaches the stand west of
    // the steps. Cones, exposed trunks and white feet keep their hue.
    if(species!=6.)return vec4(0.);
    float light=smoothstep(7.,21.,positionXZ.y);
    return vec4(mix(vec3(.74,.914,.078),vec3(1.538,1.697,.087),light),.948);
  }
  vec2 key=floor(positionXZ*10.+.5);
  float v=mod(dot(key,vec2(29.,31.)),137.)/137.;
  float u=mod(dot(key,vec2(-19.,23.)),103.)/103.;
  if(species==6.){
    // The denser stand to the northeast is darker in the autumn view.
    float light=smoothstep(6.,22.,positionXZ.y);
    float amber=.246+.293*u+.431*light;
    vec3 col=mix(vec3(4.81,1.64,.606),vec3(5.21,2.24,.78),v);
    col*=mix(vec3(.86,.96,1.13),vec3(1.12,1.04,.83),light);
    return vec4(col*amber,mix(.63,.99,smoothstep(.04,.27,u)));
  }
  if(species==4.&&ginkgoRow(positionXZ))return vec4(ginkgoGold(vec2(u,v)),1.);
  if(species==4.)return vec4(1.64+u*.32,1.04,.19,.78+.21*v);
  if(species==3.)return vec4(1.08,.89,.30,.38+u*.42);
  if(species==0.)return vec4(mix(vec3(2.02,.61,.21),vec3(1.53,1.03,.18),u),smoothstep(.24,.73,v));
  return vec4(0.);
}`

// Let some green survive on the cooler patches. The fine mottling already
// exists on lawns. Terraces and distant terrain use the average colour.
export const turfColour=seasonUniform+/* glsl */`
vec3 turf(vec3 colour,float moisture){
  vec3 dry=vec3(colour.r*1.087+colour.g*.645,colour.g*.741,colour.b*1.223+colour.g*.047);
  return mix(colour,dry,autumn*clamp(.926-.75*moisture,.18,.872));
}`

// Same broad wet and dry patches and fine blade flecks in both passes.
// Only the separate mapped lawns need this detail during movement.
export const lawnColour=/* glsl */`
vec3 lawnPaint(vec3 colour,vec3 point,sampler2D grain,float detail){
  float broad=texture2D(grain,point.xz*.000059+vec2(.15,.673)).b;
  colour *= mix(vec3(.42,.61,.55),vec3(1.41,1.32,.97),detail*.71+broad*.29);
  vec4 fleck=texture2D(grain,point.xz*.003);
  colour *= .83+fleck.a*.21;
  float bank=1.-smoothstep(-.55,.026,point.y);
  float clump=smoothstep(.48,.74,fleck.g*.64+fleck.b*.25+detail*.11);
  colour *= mix(vec3(1.),mix(vec3(1.1,1.04,.91),vec3(.41,.64,.57),clump),bank);
  return turf(colour,broad*.52+detail*.48);
}`
