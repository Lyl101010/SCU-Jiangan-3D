/** One terrain-relative lamp position for the globe, trees and planter.
 * The shade sends less light into the upper canopy. */
export const hedgeSpill=/* glsl */`
uniform vec3 edgeBulb;
vec3 edgeLight(vec3 p){
  vec3 d=p-edgeBulb;
  float r=dot(d,d);
  float visibility=(1.-smoothstep(49.,121.,r))*(1.-.911*smoothstep(0.,2.68,d.y));
  return vec3(1.,.629,.286)*(visibility*4.37/(1.+.27*r));
}`

export const hedgeProjection=1.39

/** A moving view draws the solid hedge alone. Include light transmitted
 * through the near sprays while the coarse material replaces their tips. */
export const terraceSprigs=/* glsl */`
uniform vec3 wallSky,groundBeam;
uniform mat4 projectionMatrix;
vec3 bankLight(vec3 p,float direct,float rainMix,float nightMix,float dusk,float late,float warm){
  float d=distance(p,cameraPosition)*min(1.,${hedgeProjection}/projectionMatrix[1][1]);
  float shoots=1.-smoothstep(23.,48.,d);
  vec3 lit=wallSky+groundBeam*direct;
  vec3 fill=mix(vec3(1.,.94,.759),vec3(.149,.135,.168),nightMix);
  if(dusk>.5)fill=vec3(.31,.237,.174);
  return lit*mix(.31831,.225,shoots)+shoots*fill*(1.2-.41*rainMix);
}
`

// At the quay, upright shoots cover the sides of the clipped hedge.
// They contribute less sky fill than the horizontal terrace planting.
export const quayMaterials=/* glsl */`
uniform vec3 wallSky,groundBeam;
uniform vec3 sunDirection;
vec3 bankLight(vec3 p,float direct,float rainMix,float nightMix,float dusk,float late,float warm){
  if(quayMasonry){
    vec3 beam=groundBeam*direct;
    if(max(max(late,warm),nightMix)>.001)beam*=stoneExposure(p,sunDirection,late,warm);
    return (wallSky+beam)*.31354;
  }
  float shoots=1.-smoothstep(23.,42.,distance(p,cameraPosition));
  vec3 lit=wallSky+groundBeam*direct;
  float exposed=smoothstep(.87,1.61,p.y);
  vec3 leaves=vec3(.182,.198,.318)+exposed*vec3(.325,.296,.225);
  vec3 fill=mix(leaves,vec3(.038,.048,.066),nightMix);
  if(dusk>.5)fill=vec3(.087,.066,.068);
  return lit*mix(.313,.152,shoots)+shoots*fill*(1.-.33*rainMix);
}
`

/** Project a point back to the sun's shadow on the ground at y=0.
 * The green channel includes the actual crown masks and building edges,
 * the red channel approximates near-ground ambient occlusion. */
export const terraceLight=hedgeSpill+/* glsl */`
vec2 terraceUV(vec3 p){
  vec2 xy=p.xz-p.y*vec2(1.03,.21);
  return xy/vec2(3072.,-2048.)+.5;
}
vec3 terraceFinish(vec3 rgb,vec3 albedo,vec3 p,vec2 shade,float nightMix,float cover,float lowSun){
  vec2 delta=p.xz-vec2(-209.34,13.41);
  float fade=1.-smoothstep(17.,25.,length(delta));
  float sun=smoothstep(.18,.931,shade.g);
  vec3 cool=vec3(.465,.516,.613);
  vec3 gold=vec3(1.53,1.41,1.27);
  float noon=(1.-nightMix)*(1.-.8*cover)*(1.-lowSun);
  vec3 light=mix(vec3(1.),mix(cool,gold,sun),noon);
  light*=.63+.37*shade.r;
  // Warm light from the open lake reaches the exposed risers. The
  // upper steps are screened by the hedge and retaining wall.
  float edge=1.-smoothstep(-.18,.58,p.y);
  light+=vec3(.38,.396,.414)*noon*edge*(.37+.91*sun);
  vec2 lamp=p.xz-vec2(-201.2,13.76);
  float reach=1.-smoothstep(3.2,6.7,p.y);
  light+=nightMix*vec3(5.46,3.18,1.36)*reach/(1.+.232*dot(lamp,lamp));
  vec3 warm=nightMix>.01?nightMix*edgeLight(p)*(.032+albedo):vec3(0.);
  return rgb*mix(vec3(1.),light,fade)+warm;
}
`
