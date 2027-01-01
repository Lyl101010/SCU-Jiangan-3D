import {pavingLevel} from '../core/elevation'
import type {Car} from '../model/islandParking'

// Copy a pose and four dimensions for each stationary vehicle. The road
// program is also used without the cars in the plaza-only diagnostics.
const slots=4
export class DriveLight {
  readonly uniforms={
    parkedCount:{value:0},
    parkedAxes:{value:new Float32Array(slots*4)},
    parkedSize:{value:new Float32Array(slots*4)}
  }
  update(cars:Car[]){
    if(cars.length>slots)throw Error('too many cars on island drive')
    const {parkedAxes,parkedSize,parkedCount}=this.uniforms
    parkedCount.value=cars.length
    cars.forEach(({centre,yaw,w,l,axle,height},i)=>{
      parkedAxes.value.set([...centre,Math.cos(yaw),Math.sin(yaw)],i*4)
      parkedSize.value.set([w,l,axle,height],i*4)
    })
  }
}

/** The bright circle belongs to the road surface. Anchor it to the
 * polygon centre, so changes in the map move both the kerb and the finish.
 * All channels come from the existing repeatable noise, with unrelated
 * phases on either side of the middle line. See docs/PLAZA.md. */
export const islandRoad=/* glsl */`
uniform vec3 lawnCircle;
uniform int parkedCount;
uniform vec4 parkedAxes[${slots}],parkedSize[${slots}];
// Round the corners of a rectangular shadow. The first two axes are the
// sides of the body. The third edge follows the projected sun direction.
float driveCast(vec2 uv,vec2 size,vec2 offset){
  vec2 p=uv+offset;
  vec2 crossAxis=vec2(-offset.y,offset.x)/max(length(offset),.0001);
  vec2 edge=abs(p)-size-abs(offset);
  float across=abs(dot(p,crossAxis))-dot(size,abs(crossAxis));
  return max(max(edge.x,edge.y),across)-.13;
}
vec3 underCars(vec2 point,vec3 light,float beam){
  vec2 r=point-lawnCircle.xy;
  float insideRing=lawnCircle.z-5.,outsideRing=lawnCircle.z+15.;
  if(parkedCount==0||dot(r,r)>outsideRing*outsideRing||dot(r,r)<insideRing*insideRing)return vec3(1.);
  float contact=0.,shade=0.;
  for(int i=0;i<${slots};i++){
    if(i>=parkedCount)break;
    vec4 axes=parkedAxes[i];
    vec2 d=point-axes.xy;
    if(dot(d,d)>100.)continue;
    mat2 frame=mat2(axes.z,axes.w,-axes.w,axes.z);
    vec2 p=frame*d;
    vec4 car=parkedSize[i];
    vec2 tyre=(abs(p)-vec2(car.x-.114,car.z))*vec2(1.,.83);
    float contactSpot=1.-smoothstep(.061,.252,length(tyre));
    vec2 rim=abs(p)-car.xy+.24;
    float edge=length(max(rim,vec2(0.)))+min(0.,max(rim.x,rim.y))-.185;
    float ambient=1.-smoothstep(-.35,.38,edge);
    contact=max(contact,.68*ambient+.78*contactSpot*(1.-.68*ambient));
    #if defined(ROAD_PAVING) || NUM_DIR_LIGHT_SHADOWS == 0
      // Motion and low quality do not sample the detailed shadow map.
      // Project the lower body and a shorter cabin in the sun direction.
      if(beam>.001){
        vec2 shift=frame*light.xz/max(light.y,.223);
        float body=driveCast(p+shift*.15,car.xy-vec2(.144,.214),shift*.359);
        float roof=driveCast(p+vec2(0.,.286)+shift*.73,car.xy*vec2(.69,.521),shift*(car.w-.73)*.5);
        float shadowEdge=min(body,roof);
        shade=max(shade,beam*(1.-smoothstep(-.31,.36,shadowEdge)));
      }
    #endif
  }
  return (1.-contact)*mix(vec3(1.),vec3(.18,.269,.396),.77*shade);
}
float ringTone(vec3 position,sampler2D grain){
  vec2 point=position.xz;
  vec2 delta=point-lawnCircle.xy;
  float r=length(delta);
  float d=r-lawnCircle.z;
  vec2 dx=dFdx(point),dy=dFdy(point);
  float pixel=max(fwidth(d),.001);
  // The service road beside the pool shares the campus asphalt batch.
  // Broad weathered patches sit along the tree side, with chipped edges.
  if(abs(position.y-${pavingLevel.plaza})<.001&&point.x>435.&&point.x<526.){
    vec2 q=point-vec2(507.2,-178.39);
    vec2 p=vec2(dot(q,vec2(.591402,.806377)),dot(q,vec2(-.806377,.591402)));
    if(abs(p.x+43.8)<3.4&&abs(p.y-1.1)<51.1){
      vec2 worn=textureGrad(grain,point*.0041,dx*.0041,dy*.0041).rb-.5;
      vec2 grit=textureGrad(grain,point*.024,dx*.024,dy*.024).ga-.5;
      vec2 fleck=textureGrad(grain,point*.118,dx*.118,dy*.118).ra-.5;
      float stain=min(length((p-vec2(-45.91,19.36))*vec2(1.07,.181)),
                      length((p-vec2(-43.81,21.74))*vec2(2.43,.29)));
      stain=min(stain,length((p-vec2(-46.39,30.74))*vec2(1.87,.69)));
      float edge=stain+dot(worn,vec2(.72,.49))+dot(grit,vec2(.64,.43))+.42*fleck.x;
      float dark=1.-smoothstep(.56,.97,edge);
      float mineral=.126*worn.x+.174*grit.y+dot(fleck,vec2(.31,.22));
      return (1.035+mineral)*(1.-.541*dark);
    }
  }
  if(lawnCircle.z<=0.||d<1.2||d>15.9)return 1.;
  vec2 axis=delta/max(.1,r);
  float mip=max(0.,log2(pixel*.8));
  // Follow the kerb without a seam. Small aggregate and larger patches
  // follow different scales along and across the visible stone bands.
  vec2 specks=textureLod(grain,point*.0038,log2(max(1.,pixel))).rb;
  vec2 longMarks=textureLod(grain,axis*.045+delta*.00042+(specks-.5)*.0024,mip).rg;
  vec2 chips=textureLod(grain,axis*.187+delta*.0011+(specks.yx-.5)*.0028,log2(max(1.,pixel*2.1))).ba;
  float side=smoothstep(9.24,10.09,d);
  float streak=mix(longMarks.r,longMarks.g,side)-.5;
  float grit=mix(chips.r,chips.g,side)-.5;
  float spots=mix(specks.x,specks.y,side)-.5;
  float surface=mix(.832,.945,side)+mix(.925,1.069,side)*((.74+.48*spots)*streak+.5*grit+mix(.33,.41,side)*spots);
  // At close range, coarse streaks soften into flecks in the pavement.
  // Keep the grain attached to world XZ and fade before it can alias.
  vec2 mineral=textureGrad(grain,point*.025,dx*.025,dy*.025).ra-.5;
  float spread=max(length(dx),length(dy));
  float fleck=dot(mineral,vec2(.191,.132))*mix(1.,mix(.28,.72,side),smoothstep(.046,.29,spread));
  surface+=fleck;
  // The line is in the same plane as the road. Integrate its width
  // across a pixel, especially in distant and low-angle views.
  float a=clamp((d-9.21)/pixel+.5,0.,1.);
  float b=clamp((d-10.12)/pixel+.5,0.,1.);
  float colour=mix(surface,1.388+.076*grit+.49*fleck,a-b);
  return mix(colour,1.,smoothstep(14.42,15.89,d));
}
`
