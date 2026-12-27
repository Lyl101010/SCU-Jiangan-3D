/** The bright circle belongs to the road surface. Anchor it to the
 * polygon centre, so changes in the map move both the kerb and the finish.
 * All channels come from the existing repeatable noise, with unrelated
 * phases on either side of the middle line. See docs/PLAZA.md. */
export const islandRoad=/* glsl */`
uniform vec3 lawnCircle;
float ringTone(vec2 point,sampler2D grain){
  vec2 delta=point-lawnCircle.xy;
  float r=length(delta);
  float d=r-lawnCircle.z;
  float pixel=max(fwidth(d),.001);
  if(lawnCircle.z<=0.||d<1.2||d>15.9)return 1.;
  vec2 axis=delta/max(.1,r);
  float mip=max(0.,log2(pixel*.8));
  // Circular sample paths avoid a seam or a row of repeated rays.
  vec2 specks=textureLod(grain,point*.0038,log2(max(1.,pixel))).rb;
  vec2 longMarks=textureLod(grain,axis*.081+delta*.00048,mip).rg;
  vec2 chips=textureLod(grain,axis*.244+delta*.00135,log2(max(1.,pixel*2.1))).ba;
  float side=smoothstep(9.24,10.09,d);
  float streak=mix(longMarks.r,longMarks.g,side)-.5;
  float grit=mix(chips.r,chips.g,side)-.5;
  float spots=mix(specks.x,specks.y,side)-.5;
  float surface=mix(.832,.945,side)+(.66+.48*spots)*streak+.55*grit+mix(.32,.401,side)*spots;
  // The line is in the same plane as the road. Integrate its width
  // across a pixel, especially in distant and low-angle views.
  float a=clamp((d-9.21)/pixel+.5,0.,1.);
  float b=clamp((d-10.12)/pixel+.5,0.,1.);
  float colour=mix(surface,1.388+.076*grit,a-b);
  return mix(colour,1.,smoothstep(14.42,15.89,d));
}
`
