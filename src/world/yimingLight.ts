import {linkOpening} from '../model/mingyuanLink'

/** MSAA can shade a fin whose edge just crosses the pixel, evaluating
 * the centre outside the fin. Classify the face at a covered sample.
 * Keep the centre for derivatives: centroids are not evenly spaced. */
export const yimingCoverage='centroid varying vec2 vYimingFace;\n'

/** Analytic area of the pale tips across one pixel footprint. The two
 * fields of narrow vertical sunshades converge rapidly from the plaza.
 * Project onto the tips before measuring pixel width, so the window
 * backing and the sides of the fins share the same stable cadence. */
export const yimingLight=yimingCoverage+/* glsl */`
float bladeArea(float v){
  return floor(v)*.27+clamp(fract(v),0.,.27);
}
vec3 yimingFinish(vec3 original,vec3 pos,vec3 sunDir,float nightAmount,float cloud,float dusk){
  vec2 start=vec2(101.4,326.64);
  vec2 axis=normalize(vec2(49.02,-36.47));
  bool farSide=dot(pos.xz-start,vec2(-axis.y,axis.x)) < -11.9;
  if(farSide){
    start=vec2(160.81,252.96);
    axis=normalize(vec2(-73.61,54.77));
  }
  vec2 normalXZ=vec2(-axis.y,axis.x);
  float u=dot(pos.xz-start,axis), z=dot(pos.xz-start,normalXZ);
  vec2 eyeRay=pos.xz-cameraPosition.xz;
  float pitch=farSide?.35980654:.35940268;
  float across=dot(eyeRay,axis)/max(.08,-dot(eyeRay,normalXZ));
  float center=(u+(z-.870)*across-.041)/pitch-.5+.135;
  float width=clamp(fwidth(center),.002,4.);
  float face=dot(vYimingFace-start,normalXZ);
  if(face<-.007||face>.89||u<.252||u>(farSide?91.498:60.846)||pos.y<.163||pos.y>19.75)return original;
  if(!farSide&&u>${linkOpening.left-.08}&&u<${linkOpening.right+.08}&&pos.y>${linkOpening.low-.02}&&pos.y<${linkOpening.high+.04})return original;
  float filtered=smoothstep(.071,.316,width);
  if(filtered<.001)return original;
  float cap=(bladeArea(center+width*.5)-bladeArea(center-width*.5))/width;
  // Even an area-filtered line aliases when fewer than two pixels
  // span one period. Fade the last harmonic out before that point.
  cap=mix(cap,.27,smoothstep(.271,.495,width));
  // The sides darken below a floor slab. In a straight-on view the
  // glass behind them is visible, showing a few rooms lit at night.
  float floorAt=(pos.y-1.65)/3.626;
  float gap=1.-smoothstep(.08,.68,abs(across+.106));
  float bay=fract(floor(u/3.69)*.481+floor(floorAt)*.736+.27);
  float ledge=smoothstep(.70,1.,fract(floorAt));
  float light=.477+.665*max(0.,dot(sunDir.xz,normalXZ))*(1.-cloud*.81);
  vec3 shade=mix(vec3(.47,.36,.196),vec3(.117,.163,.178)*(.82+.28*bay),gap);
  vec3 tip=mix(vec3(1.125,1.057,.828),vec3(1.,.921,.736),gap);
  vec3 sunlit=mix(shade,tip,cap)*light*(1.-.31*ledge);
  vec3 lamps=vec3(.019,.024,.038)+vec3(.98,.55,.195)*gap*(1.-cap)*step(.62,bay)*(.44-.33*ledge);
  vec3 color=mix(sunlit,lamps,nightAmount);
  color=mix(color,sunlit*vec3(.46,.345,.333)+lamps*.42,dusk);
  return mix(original,color,filtered);
}
`
