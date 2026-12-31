// Grass and glass can share a single program during a camera gesture.
export const seasonUniform=/* glsl */`
#ifndef CAMPUS_SEASON
#define CAMPUS_SEASON
uniform float autumn;
#endif
`

// Ambient light between overlapping crowns. Share the response curve
// between the foliage mesh and its distant representation.
export const woodLight=/* glsl */`
float woodFill(float green){
  return .116+.33*sqrt(max(0.,green));
}
`

// Per-tree colours in linear space. The distant cutouts use green as a
// luminance channel, so leave bark and the painted bases out of the mix.
// The tall grove is deciduous. The other conifers, darker evergreens and
// clipped shrubs stay green in both palettes.
export const foliageColour=seasonUniform+/* glsl */`
// Shuiming. Both near branches and distant leaf cutouts use the same
// pair of planted strips beside the entrance. Skip the central beds.
float labRow(vec2 p){
  if(p.x< -63.||p.x> -28.||p.y< -10.||p.y>27.)return 0.;
  vec2 delta=p+vec2(37.06,29.38);
  float u=dot(delta,vec2(.59877946,.80091395));
  return abs(u-10.45)<.65?1.:abs(u-41.6)<.65?2.:0.;
}
vec4 treePalette(vec2 positionXZ,float species,float height,bool clearSun){
  if(autumn<.5){
    if(species<2.&&height>8.){
      float strip=labRow(positionXZ);
      if(strip>0.){
        vec3 inner=vec3(.668,.938,.377),outer=vec3(.561,.952,.568);
        return vec4(strip<1.5?inner:outer,.94);
      }
    }
    if(clearSun&&species<6.&&positionXZ.x>20.&&positionXZ.x<356.){
      // In the wood on the stadium side of the canal, crowns overlap
      // each other. Ease the shade off at the verge and at Qiming Road.
      float weight=canalWood(positionXZ)*smoothstep(5.,9.,height);
      if(weight>0.){
        float v=mod(dot(floor(positionXZ*10.+.5),vec2(29.,31.)),137.)/137.;
        vec3 under=mix(vec3(.155,.347,.284),vec3(.234,.502,.277),v);
        if(species==3.||species==4.)under*=mix(vec3(1.),vec3(1.82,1.23,.61),smoothstep(.32,.96,v));
        // Negative strength selects the shared ambient light curve.
        return vec4(under,-.94*weight);
      }
    }
    if(clearSun&&species<6.&&positionXZ.x< -300.){
      // The taller stands between the river and the west shore shade
      // one another. Taper into the open southern bank and the lawns.
      vec2 p=positionXZ;
      // Stop short of the sloping river paths and the paired willow rows.
      float path=clamp(508.-p.y*.9,484.,588.);
      float stand=smoothstep(304.,376.,-p.x)*(1.-smoothstep(path-34.,path,-p.x))*
        smoothstep(-291.,-171.,p.y)*(1.-smoothstep(108.,203.,p.y))*smoothstep(4.,7.,height);
      if(stand>0.){
        float bend=(1.-smoothstep(36.,146.,abs(p.y+39.)))*smoothstep(372.,445.,-p.x);
        float clearing=(1.-smoothstep(22.,66.,abs(p.y-32.)))*smoothstep(328.,394.,-p.x);
        float variation=mod(dot(floor(p*10.+.5),vec2(23.,29.)),89.)/89.;
        vec3 tint=mix(vec3(.285,.55,.24),vec3(.134,.242,.084),bend)*(.84+.3*variation+.183*clearing);
        tint*=mix(vec3(1.),vec3(.806,.83,.936),smoothstep(16.,86.,p.y));
        if(species==4.||species==3.)tint*=mix(vec3(1.),vec3(1.74,1.31,.68),smoothstep(.54,.96,variation));
        return vec4(tint,stand*.94);
      }
    }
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

// The shaded lawn beside the yellow wing is darker than the open
// strip between the trees and the hedge. Blend back into ordinary grass
// before the next junction. The seasonal palette still sets the autumn hue.
export const labVerge=/* glsl */`
vec3 labGrass(vec3 point,float autumn,float cover){
  vec2 d=point.xz+vec2(37.06,29.38);
  if(abs(point.y)>.026||abs(d.x+6.)>42.||abs(d.y-26.)>48.)return vec3(1.);
  vec2 q=mat2(.59877946,-.80091395,.80091395,.59877946)*d;
  float left=1.-smoothstep(4.,11.,abs(q.x-5.));
  float right=1.-smoothstep(4.4,10.,abs(q.x-45.8));
  float row=smoothstep(8.,18.,q.y)*(1.-smoothstep(36.,43.5,q.y));
  vec3 summer=mix(vec3(1.),vec3(.935,.849,.392),left);
  summer=mix(summer,mix(vec3(1.41,1.365,.61),vec3(1.986,1.817,.363),cover),right);
  return mix(vec3(1.),summer,row*(1.-.79*autumn));
}
`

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
