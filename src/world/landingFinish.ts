import {endPaving} from './endPaving'
import {shoreRails,shoreRuns} from '../model/axialPlan'
import inlays from '../../data/plaza-inlays.json'

// SCU 1702 and 35705 suggest larger units inside the wedges with a
// broad end at the tree beds. Use the same axes as the stone pairs.
// Interpolate their ends too, so a joint does not run out into the road.
const courses=[1,3,5,7].map(i=>[inlays[i],inlays[i+1]])
const vector=(pick:(a:number[],b:number[])=>number)=>
  'vec4('+courses.map(([a,b])=>pick(a,b).toFixed(7)).join(',')+')'
const seamSlope=([u,v,x,z]:number[])=>(z-v)/(x-u)
const endSlope=([,,x,z]:number[],[,,u,v]:number[])=>(u-x)/(v-z)
export const plazaAngle=15.5*Math.PI/180
export const smallPitch=.188

/** The bank keeps its own 35705 courses. Across the square, alternate
 * large slabs (1702 and 35705) with small joints (34851). The pattern
 * follows world metres and stays put when switching to moving detail. */
export const landingFinish=endPaving+/* glsl */`
uniform vec3 sunsetPavingTint,dayPavingTint;
uniform float plazaPavers;
bool slabField(vec2 p){
  float forward=p.x-${inlays[1][0]};
  if(forward<0.)return false;
  vec4 upper=${vector(a=>a[1])}+forward*${vector(seamSlope)};
  vec4 lower=${vector((_,b)=>b[1])}+forward*${vector((_,b)=>seamSlope(b))};
  vec4 end=${vector((a,b)=>a[2]-a[3]*endSlope(a,b))}+p.y*${vector(endSlope)};
  vec4 edges=min(min(upper-p.y,p.y-lower),end-p.x);
  return max(max(edges.x,edges.y),max(edges.z,edges.w))>=0.;
}
vec3 plazaCourses(vec3 base,vec2 p,vec2 q,vec2 dx,vec2 dy,sampler2D grainMap){
  bool large=slabField(p);
  float pitch=large?.62:${smallPitch};
  vec2 cell=q/pitch;
  vec2 width=max(abs(dx)+abs(dy),vec2(.0001));
  // Integrate a narrow dark joint over the pixel along each axis.
  // Broad footprints approach a constant instead of flashing at distance.
  float halfLine=large?.0065:.0043;
  vec2 edge=abs(fract(cell+.5)-.5)*pitch;
  vec2 amount=clamp((min(edge+.5*width,vec2(halfLine))-max(edge-.5*width,vec2(-halfLine)))/width,0.,1.);
  amount=mix(amount,vec2(2.*halfLine/pitch),smoothstep(.45,1.,width/pitch));
  vec2 fine=textureGrad(grainMap,q*.126,dx*.126,dy*.126).rg-.5;
  vec2 grit=textureGrad(grainMap,q*.037,dx*.037,dy*.037).ba-.5;
  vec2 patina=textureGrad(grainMap,q*.008,dx*.008,dy*.008).rg-.5;
  float tone=.30*fine.x+.25*fine.y+.195*grit.x+.135*grit.y+.134*patina.x+.083*patina.y;
  if(large){
    vec2 id=floor(cell);
    vec3 hash=fract(id.xyx*vec3(.1031,.1030,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    vec2 tint=fract((hash.xx+hash.yz)*hash.zy)-.5;
    float nearTile=1.-smoothstep(.16,.55,max(width.x,width.y));
    base=vec3(.245,.166,.118)*(1.+nearTile*(.14*tint.x+vec3(.065,.008,-.041)*tint.y));
  }
  return base*(1.+tone*(large?1.:.79))*(large?1.015:1.042)*(1.-(large?.70:.75)*max(amount.x,amount.y));
}
vec2 plazaAxes(vec2 x){
  const mat2 axes=mat2(${Math.cos(plazaAngle)},-${Math.sin(plazaAngle)},${Math.sin(plazaAngle)},${Math.cos(plazaAngle)});
  return axes*x;
}
vec2 landingAxes(vec2 d){return vec2(d.x-.25*d.y,d.y+.25*d.x)*.9701425;}
vec3 landingSlabs(vec3 base,vec3 world,float golden,float clear,sampler2D grainMap){
  vec2 p=landingAxes(world.xz-vec2(-121.7,184.3));
  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 q=plazaAxes(world.xz);
  vec2 du=dFdx(q),dv=dFdy(q);
  if(p.x<0.||p.x>14.11||p.y< -35.||p.y>33.12){
    // Two separate paving materials, one response in both rendering paths.
    if(plazaPavers>.5){
      base=plazaCourses(base,p,q,du,dv,grainMap);
      base*=endFootShade(world,max(length(du),length(dv)),clear);
    }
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
