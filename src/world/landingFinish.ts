import {shoreRails,shoreRuns} from '../model/axialPlan'

/** Larger slabs between the masonry rail and the first stone bands.
 * Measured periods on SCU 35705, day colour checked against SCU 1700.
 * Stay in metres along the bridge axes. Keep the small, angled bricks
 * of the square outside this short stretch of the bank. */
export const landingFinish=/* glsl */`
uniform vec3 sunsetPavingTint,dayPavingTint;
vec2 landingAxes(vec2 d){return vec2(d.x-.25*d.y,d.y+.25*d.x)*.9701425;}
vec3 landingSlabs(vec3 base,vec3 world,float golden,float clear,sampler2D grainMap){
  vec2 p=landingAxes(world.xz-vec2(-121.7,184.3));
  vec2 dx=dFdx(p),dy=dFdy(p);
  if(p.x<0.||p.x>14.11||p.y< -35.||p.y>33.12){
    // Two separate paving materials, one response in both rendering paths.
    vec3 low=mix(vec3(1.),sunsetPavingTint,golden);
    return base*mix(low,dayPavingTint,clear);
  }
  const vec2 pitch=vec2(.59,.54);
  vec2 cell=p/pitch;
  vec2 width=max(abs(dx)+abs(dy),vec2(.0001));
  vec2 edge=abs(fract(cell+.5)-.5)*pitch;
  // Integrate an 8 mm recessed joint over the pixel even when the line
  // is narrower than a single sample. Fade the per-slab tone at distance.
  vec2 hi=min(edge+width*.5,vec2(.004));
  vec2 lo=max(edge-width*.5,vec2(-.004));
  vec2 seam=clamp((hi-lo)/width,0.,1.);
  float open=1.-smoothstep(.16,.53,max(width.x,width.y));
  vec2 id=floor(cell);
  vec3 hash=fract(id.xyx*vec3(.1031,.1030,.0973));
  hash+=dot(hash,hash.yzx+33.33);
  vec2 cut=fract((hash.xx+hash.yz)*hash.zy)-.5;
  vec2 grain=textureGrad(grainMap,p*.43,dx*.43,dy*.43).rg-.5;
  vec3 colour=mix(vec3(.456,.526,.594),vec3(.449,.381,.229),golden);
  colour*=1.+(.125*cut.x+vec3(.040,.009,-.031)*cut.y)*open;
  colour*=1.+.163*grain.x+.122*grain.y;
  return colour*(1.-.55*max(seam.x,seam.y)*open);
}

// The low-sun mask has roughly 19 cm by 38 cm texels near the camera.
// Resolve individual rails on the paved bank using their actual sections.
// shadeAxes.xy points to the sun. shadeAxes.z is run per metre of rise.
vec3 landingShade(vec3 broad,vec3 world,vec3 axes){
  vec2 slope=-landingAxes(axes.xy)*axes.z;
  if(slope.x<.5)return broad;
  vec2 p=landingAxes(world.xz-vec2(-121.7,184.3));
  vec2 pixel=fwidth(p);
  float east=p.x-(${shoreRails.u});
  float v=p.y-east*slope.y/slope.x;
  if(east<0.||east>1.4*slope.x)return broad;
  float endGap=max(min(v-(${shoreRuns[0][0]}),(${shoreRuns[0][1]})-v),
                   min(v-${shoreRuns[1][0]},${shoreRuns[1][1]}-v));
  if(endGap<-.3)return broad;
  vec3 delta=abs(vec3(east)-slope.x*(vec3(${shoreRails.bars.join(',')})-world.y));
  float d=min(delta.x,min(delta.y,delta.z));
  float halfWidth=.5*(${shoreRails.width}+${shoreRails.depth}*slope.x);
  float aa=length(vec2(pixel.x,.044));
  float contact=clamp((min(d+.5*aa,halfWidth)-max(d-.5*aa,-halfWidth))/aa,0.,1.);
  float tip=clamp(.5+endGap/max(.06,pixel.y),0.,1.);
  // The atlas also includes trees and posts. Bound its transmission
  // instead of applying a second layer of darkness in the same place.
  return min(broad,mix(vec3(1.),vec3(.158,.223,.344),contact*tip));
}`
