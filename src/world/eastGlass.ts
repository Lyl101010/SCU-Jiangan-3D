import {sixNeighbours,eightNeighbours} from '../model/eastNeighbours'

// East 4, 5, 6 and 8. Pass corner UVs plus a small integer per opening. This
// keeps room lighting stable across every pane as the observer walks.
export const eastVarying='varying vec2 roomUV;\n'
export const eastGlass=eastVarying+/* glsl */`
// Outer windows of No. 6 face the older pair. The long southwest face
// of No. 8 sees No. 7 instead. Only use the edges visible on that side.
const vec4 nearBlocks[${sixNeighbours.length}]=vec4[](
  ${sixNeighbours.map(([, ,x,z,a,b])=>'vec4('+[x,z,a-x,b-z].map(n=>n.toFixed(2)).join(',')+')').join(',\n  ')}
);
const vec4 southBlocks[${eightNeighbours.length}]=vec4[](
  ${eightNeighbours.map(([,x,z,a,b])=>'vec4('+[x,z,a-x,b-z].map(n=>n.toFixed(2)).join(',')+')').join(',\n  ')}
);
vec3 towerView(vec3 p,vec3 ray,vec3 sky){
  // x ranges do not overlap. No. 8 ends at 35 and No. 6 starts at 97.
  bool eight=p.x<60.;
  float dist=1e4;
  vec2 projected=vec2(-2.,-2.);
  for(int i=0;i<${sixNeighbours.length};i++){
    if(eight&&i>=${eightNeighbours.length})break;
    vec4 line=eight?southBlocks[min(i,${eightNeighbours.length-1})]:nearBlocks[i];
    float det=ray.x*line.w-ray.z*line.z;
    if(det<.00001)continue;
    vec2 to=line.xy-p.xz;
    float d=(to.x*line.w-to.y*line.z)/det;
    float t=(to.x*ray.z-to.y*ray.x)/det;
    float h=p.y+d*ray.y;
    if(d<=.0||d>=dist||t<0.||t>1.||h<0.||h>(eight?50.18:53.26))continue;
    dist=d;
    projected=vec2(t*length(line.zw),h);
  }
  vec2 st=eight?(projected-vec2(.64,6.19))/vec2(3.30,3.096):
    (projected-vec2(0.,3.88))/vec2(3.69,3.043);
  vec2 fw=min(.31*fwidth(st)+vec2(.015),vec2(.225));
  vec2 q=abs(fract(st)-vec2(.5,.57));
  vec2 pane=1.-smoothstep(vec2(.231,.263)-fw,vec2(.231,.263)+fw,q);
  vec3 building=mix(vec3(.275,.136,.124),vec3(.291,.323,.368),smoothstep(19.,19.61,projected.y));
  if(eight)building=mix(vec3(.048,.068,.081),vec3(.334,.201,.144),smoothstep(6.,6.31,projected.y));
  building=mix(building,vec3(.031,.060,.081),pane.x*pane.y);
  return mix(sky,building,step(dist,204.));
}
// Reflect one facing wall, using the true two segments. At the far end,
// the wall gives way to trees and sky instead of repeating indefinitely.
vec3 oppositeWall(vec3 p,vec3 ray,float block,float cloudy,float rain){
  float sky=smoothstep(-.12,.18,ray.y);
  vec3 upper=mix(vec3(.156,.245,.365),vec3(.22,.235,.258),cloudy);
  vec3 field=mix(vec3(.051,.047,.044),vec3(.031,.052,.041),smoothstep(-.27,-.04,ray.y));
  vec3 colour=mix(field,upper,sky);
  if(block>2.5)return towerView(p,ray,colour)*(1.-.19*rain);
  bool four=block<1.5;
  vec2 a=four?vec2(214.57,-566.90):vec2(227.48,-508.93);
  vec2 b=four?vec2(251.61,-526.68):vec2(195.63,-546.83);
  vec2 edge=b-a;
  float span=length(edge);
  vec2 axis=edge/span,n=vec2(-axis.y,axis.x);
  float depth=dot(a-p.xz,n)/min(-.001,dot(ray.xz,n));
  vec2 meet=p.xz+ray.xz*depth-a;
  float u=four?span-dot(meet,axis):dot(meet,axis);
  float y=p.y+depth*ray.y;
  float inside=min(min(u,span-u),min(y,53.26-y));
  float across=step(.5,block)*step(.01,depth)*step(.01,-dot(ray.xz,n))*smoothstep(-.18,.18,inside);
  float bay=(span-2.46)/5.5;
  float stairs=1.-smoothstep(1.19,1.28,abs(u-2.*bay-1.23));
  float x=(u-2.46*step(2.*bay+1.23,u))/bay;
  float row=(y-3.88)/3.043;
  float aa=max(fwidth(x),fwidth(row));
  float d=min(abs(fract(x)-.208),abs(fract(x)-.761));
  float window=(1.-smoothstep(.085,.122,d))*(1.-smoothstep(.14,.19,abs(fract(row)-.59)));
  float slats=(1.-smoothstep(.103,.15,abs(fract(x)-.48)))*(1.-smoothstep(.27,.37,abs(fract(row)-.44)));
  vec3 wall=mix(vec3(.213,.116,.105),vec3(.224,.23,.237),smoothstep(19.1,19.5,y)*(1.-stairs));
  float pane=mix(max(window,slats),.29,smoothstep(.14,.79,aa));
  wall*=1.-.64*pane;
  return mix(colour,wall,across)*(1.-.19*rain);
}
vec3 galleryPane(vec3 p,vec3 n,vec3 eye,vec3 tint,float clouds,float rain,float gold,float night){
  vec2 tags=floor(.5*roomUV+.25);
  vec2 st=roomUV-2.*tags;
  float room=tags.x;
  float block=mod(tags.y,4.);
  float lit=mod(floor(tags.y*.25),2.);
  float kind=floor(tags.y*.125);
  float balcony=1.-step(.5,abs(kind-1.));
  float stair=step(1.5,kind);
  float facing=max(.16,abs(dot(n,eye)));
  vec2 slope=vec2(dot(eye.xz,vec2(n.z,-n.x)),eye.y)/facing;
  // Curtains behind the glass. Use screen derivatives for the fold
  // profile and edges so subpixel pleats converge to plain fabric.
  vec2 q=st+mix(vec2(.124,.057),vec2(.073,.122),balcony)*slope;
  vec2 fw=clamp(.64*fwidth(q),vec2(.003),vec2(.24));
  float draw=mod(room,5.);
  float edge=.061+.098*draw+.019*sin(4.1*q.y+room);
  float curtain=max(1.-smoothstep(edge-fw.x,edge+fw.x,q.x),
                    smoothstep(1.04-edge-fw.x,1.04-edge+fw.x,q.x));
  curtain*=1.-smoothstep(.91-fw.y,.91+fw.y,q.y);
  float x=q.x*mix(6.2,11.6,balcony)+.082*sin(room+3.4*q.y)+room;
  float resolve=1.-smoothstep(.25,.88,fwidth(x));
  float fold=1.+resolve*(.22*sin(6.2832*x)-.084*cos(12.5664*x));
  float linen=mod(floor(room*.2),2.);
  vec3 fabric=mix(vec3(.071,.093,.115),vec3(.125,.105,.092),linen)*fold;
  vec3 inner=vec3(.012,.012,.015)+.099*tint;
  float along=smoothstep(-.13,.15,q.x)*smoothstep(-.13,.15,1.-q.x);
  inner*=.48+.62*along;
  vec3 inside=mix(inner,fabric,curtain*(.57+.39*linen)*(1.-stair));
  vec2 nearEdge=min(st,1.-st);
  float falloff=.67+.33*smoothstep(.0,.098,min(nearEdge.x,nearEdge.y));
  float soffit=.67+.33*smoothstep(.0,.42,1.-st.y);
  vec3 ray=reflect(eye,n);
  vec3 outdoors=oppositeWall(p,ray,block,clouds,rain);
  if(block>2.5){
    // A ray leaving a recessed window can hit the soffit or a side
    // return before it reaches the open sky. Soften just the contact.
    float reveal=mix(.10,.89,balcony);
    vec2 exitUV=st+slope*vec2(reveal/1.76,reveal/2.54);
    vec2 insideExit=min(exitUV,1.-exitUV);
    float visible=smoothstep(-.09,.055,min(insideExit.x,insideExit.y));
    vec3 returnLight=mix(vec3(.081,.089,.086),vec3(.188,.187,.174),smoothstep(.5,1.,exitUV.y));
    outdoors=mix(returnLight,outdoors,visible);
    if(kind<.5)inside+=vec3(.006,.011,.009);
    if(stair>.5)outdoors*=vec3(.81,.69,.64);
  }
  float rim=pow(max(0.,1.-facing),3.);
  float shade=smoothstep(.16,.48,min(st.x,1.-st.x)+.16);
  float gain=.079+.32*rim+.044*rain+.06*stair;
  vec3 rgb=soffit*mix(inside,outdoors,gain)*(.79+.26*shade);
  rgb*=mix(vec3(1.),vec3(1.0,.77,.63),gold);
  vec3 glow=mix(vec3(.68,.616,.47),vec3(.95,.59,.284),linen);
  float y=1.-smoothstep(.037,.096,abs(q.y-.873));
  float lamp=y*(1.-smoothstep(.152,.22,abs(q.x-.54)));
  vec3 light=(.164+.267*st.y+lamp*.69)*glow*lit*mix(1.,.27*fold,curtain*(1.-stair));
  vec3 outside=.043*outdoors*vec3(.67,.78,1.1)+.062*inside;
  return falloff*mix(rgb,outside+light,night);
}
`
