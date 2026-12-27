import spec from '../../data/art-garden.json'

// The same estimates are used for the gallery reflection and for
// shadows and collision in the walk. Keep the farthest row first.
type Stem='west border behind lantern'|'opposite gallery'|'south of display bed'
function stem(side:Stem){
  const row=spec.trees.find(p=>p.side===side)!
  return 'vec4('+row.to.map(n=>Number.isInteger(n)?n+'.':n).join(',')+')'
}

// Closed display windows under the art gallery nameplate. Thin folds
// behind a single exterior pane, with a lintel, a shadowed spandrel and
// a reflection of the trees facing the gallery. No photo textures.
export const artGlass=/* glsl */`
uniform sampler2D galleryTrees;
uniform float autumn;
vec3 galleryGlass(vec3 p,vec3 eye,float clouds,float night,float dusk,float wet){
  float face=max(.085,-eye.z);
  vec2 slope=eye.xy/face;
  float x=p.x+584.43;
  float pitch=x<13.?1.104:1.07091;
  float left=x<13.?.64:16.26;
  float bay=floor((x-left)/pitch);
  float v=fract(bay*.329+step(13.,x)*.463);
  float trim=abs((x-left)/pitch-bay-.5);
  // The fabric lies just behind the pane. Pleats widen toward the hem.
  float behind=.267+.021*sin((x+slope.x*.26)*21.4);
  vec2 cloth=vec2(x,p.y)+slope*behind;
  float u=cloth.x+.015*sin(2.2*cloth.x+.47*cloth.y)+.029*sin(cloth.x*7.13+.76);
  float steps=31.1*u+.42*sin(u*2.5+cloth.y*.61);
  float fine=1.-smoothstep(1.17,4.22,fwidth(steps));
  float hem=1.-smoothstep(.0,.21,abs(fract((u+.17)/1.61)-.5));
  float pleat=((.263*sin(steps)-.114*sin(2.*steps+.6)+.069*cos(2.97*steps))*(1.-.35*clouds))*fine;
  float rail=1.-smoothstep(.105,.14,abs(cloth.y-3.017));
  float edge=smoothstep(.4,.499,trim);
  float back=1.-.56*smoothstep(5.78,6.19,cloth.y)-.43*rail;
  float opaque=smoothstep(1.04,2.58,cloth.y);
  float fold=(.93+.112*v+pleat-.19*hem)*max(.135,back);
  vec3 interior=mix(vec3(.032,.046,.058),vec3(.14,.17,.213),opaque)*fold;
  // The lower panes reflect trees beyond the footpath most clearly.
  vec2 dir=normalize(vec2(eye.x,face));
  float lift=eye.y/length(vec2(eye.x,face));
  float sky=smoothstep(-.045,.24,lift);
  vec3 garden=mix(vec3(.06,.092,.066),vec3(.194,.279,.418),sky);
  garden=mix(garden,vec3(.095,.108,.115)+vec3(.053,.072,.109)*sky,clouds);
  vec4 stems[7]=vec4[7](
    ${stem('south of display bed')},vec4(-574.6,204.1,7.6,5.),
    ${stem('west border behind lantern')},
    vec4(-579.9,195.8,9.5,5.),vec4(-558.5,192.3,7.1,0.),
    vec4(-568.8,192.,9.5,1.),${stem('opposite gallery')});
  for(int i=0;i<7;i++){
    vec4 tree=stems[i];
    vec2 delta=tree.xy-p.xz;
    float depth=dot(delta,dir);
    float side=dot(vec2(-dir.y,dir.x),delta);
    vec2 uv=vec2(.5+side/(tree.z*.965),(p.y+depth*lift)/tree.z);
    vec2 scale=vec2(.25,.5);
    vec2 dx=dFdx(uv)*scale,dy=dFdy(uv)*scale;
    if(depth<0.||min(uv.x,uv.y)<.002||max(uv.x,uv.y)>.998)continue;
    vec2 cell=vec2(mod(tree.w,4.),1.-floor(tree.w*.25));
    vec4 leaves=textureGrad(galleryTrees,(uv+cell)*scale,dx,dy);
    vec3 bough=mix(leaves.rgb,vec3(1.33,.792,.22)*leaves.g,autumn);
    garden=mix(garden,bough*vec3(.25,.32,.39),leaves.a*.91);
  }
  float fresnel=.259+.378*pow(1.-face,3.)+.064*wet;
  vec3 colour=mix(interior,garden,fresnel)*mix(1.,.641,clouds);
  colour*=mix(vec3(1.),vec3(.92,.83,.72),step(13.,x));
  colour*=mix(vec3(1.),vec3(1.08,.71,.518),dusk);
  vec3 lamp=mix(vec3(.029,.037,.053),vec3(.39,.20,.077),step(.24,v))*fold;
  colour=mix(colour,lamp*(.375+.625*opaque)+.039*garden,night);
  // Darker mullions behind the caps help keep the grid visible
  // at grazing angles without widening the projecting metal strips.
  return colour*(1.-.27*edge)*(1.-.54*smoothstep(6.,6.19,p.y));
}
`
