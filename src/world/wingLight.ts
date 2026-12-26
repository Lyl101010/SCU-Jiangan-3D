// A continuous pane grid can cross the diagonal of a skew quadrilateral.
// UV units count individual panes. Filter both the gasket and the silver
// cap in screen pixels, including the aerial/mobile views.
export const roofGlass=/* glsl */`
varying vec2 wingGrid;
uniform sampler2D lightNoise;
float roofFrame(vec2 q,vec2 dx,float width){
  vec2 distanceToLine=abs(fract(q+.5)-.5);
  vec2 bands=(min(distanceToLine+.5*dx,width)-max(distanceToLine-.5*dx,-width))/dx;
  bands=mix(max(vec2(0.),bands),vec2(2.*width),smoothstep(.35,.9,dx));
  return max(bands.x,bands.y);
}
vec3 diffuseSkylight(vec3 light,vec3 rgb,vec3 localNormal){
  vec2 stepSize=clamp(fwidth(wingGrid),.001,1.);
  float gasket=roofFrame(wingGrid,stepSize,.053);
  float frame=roofFrame(wingGrid,stepSize,.029);
  vec2 cell=floor(wingGrid);
  float seed=fract(sin(dot(cell,vec2(13.27,4.318)))*127.49);
  float fade=1.-smoothstep(.4,1.,max(stepSize.x,stepSize.y));
  vec3 N=inverseTransformDirection(localNormal,viewMatrix);
  vec3 gaze=normalize(vCampusPos-cameraPosition);
  vec3 r=reflect(gaze,N);
  vec2 q=r.xz/(.66+max(0.,r.y));
  float haze=texture2D(lightNoise,q*.063+vec2(.51,.08)).g;
  float fresnel=pow(1.-clamp(dot(-gaze,N),0.,1.),3.);
  vec3 sky=mix(vec3(.217,.39,.57),vec3(.52,.595,.64),clamp(clouds*.81+haze*.73,0.,1.));
  float lowSun=pow(max(0.,dot(r,sun)),14.);
  sky=mix(sky,vec3(.94,.492,.267),max(dawn,golden)*(.13+.55*lowSun));
  vec3 room=light*(.51+.13*(seed-.5)*fade);
  vec3 glass=room+sky*(.154+.41*fresnel)*(1.-.94*night);
  glass+=vec3(.127,.081,.034)*night*(.38+seed*.42)*(.59+.39*rgb.g);
  // A thin mint backing admits diffuse light under the low awning.
  if(vCampusPos.y<7.&&N.y<-.5){
    float day=(1.-night)*(.7+.3*(1.-clouds));
    glass=glass*.55+vec3(.254,.339,.303)*day+vec3(.018,.024,.029)*night;
  }
  vec3 rim=light*vec3(1.64,1.37,1.17)+vec3(.029)*(1.-night);
  return mix(glass,light*.34,gasket)+frame*(rim-light*.34);
}
`
