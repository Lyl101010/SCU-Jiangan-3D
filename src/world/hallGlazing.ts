import {seasonUniform} from './foliage'
import {northEnd} from '../model/auditoriumPlan'
import {ginkgos,walkProfile,walkSeed} from '../model/qimingWalkPlan'
import {wingFrame} from '../model/wingFrame'

const [du,dv]=wingFrame.local(northEnd)
export const hallOffset=`vec3(${du.toFixed(5)},0.,${dv.toFixed(5)})`
const nearTree=ginkgos.at(-1)!
const reflectionSite=wingFrame.local(nearTree.root).map(n=>n.toFixed(4)).join(',')

/** Local view from the two panes at the auditorium entrance. Trace the
 * reflected ray to the nearest face of B and the tree by the walk.
 * Interior tables, lamps, galleries and frames have their own geometry. */
export const hallReflection=seasonUniform+walkSeed+walkProfile+/* glsl */`
uniform sampler2D hallNoise;
uniform sampler2D hallTree;
float hallMask(float v,float halfWidth){
  float px=clamp(fwidth(v),.003,.36);
  return 1.-smoothstep(halfWidth-.5*px,halfWidth+.5*px,abs(fract(v+.5)-.5));
}
vec4 hallFoliage(vec3 p,vec3 ray){
  vec2 horizontal=normalize(ray.xz+vec2(.00001));
  vec2 d=vec2(${reflectionSite})-p.xz;
  float t=dot(d,horizontal);
  float along=dot(d,vec2(horizontal.y,-horizontal.x));
  vec2 st=vec2(.5+along/${(.78*nearTree.width*nearTree.height).toFixed(4)},(p.y+ray.y*t/max(.01,length(ray.xz)))/${nearTree.height});
  vec2 seed=ginkgoSeed(vec2(${nearTree.root.join(',')}));
  vec4 tree=texture2D(hallTree,clamp(ginkgoView(st,ginkgoShape(seed)),.006,.994)*vec2(.25,.5));
  float leaf=smoothstep(-.001,.005,tree.g-tree.r);
  tree.rgb=mix(tree.rgb,tree.g*ginkgoGold(seed),autumn*leaf);
  if(st.y*${nearTree.height}<1.3)tree.rgb=ginkgoBark(tree.rgb,st.x,st.y*${nearTree.height}/1.28);
  tree.a*=step(.02,t)*step(0.,min(st.x,st.y))*step(max(st.x,st.y),1.);
  return tree;
}
vec4 hallSchool(vec3 o,vec3 v){
  // Inner face toward the ginkgo walk and a chord of the eastern arc.
  float south=(-40.89-o.z)/min(-.001,v.z);
  float arc=(199.32-o.x+.129*(o.z+14.86))/max(.001,v.x-.129*v.z);
  vec3 a=o+v*south,b=o+v*arc;
  float wall=step(0.,south)*step(south,68.)*step(154.,a.x)*step(a.x,194.15);
  float curve=step(0.,arc)*step(arc,68.)*step(-41.18,b.z)*step(b.z,-10.77);
  vec2 st=mix(a.xy-vec2(172.,0.),b.zy+vec2(41.18,0.),curve);
  vec2 cell=st/vec2(mix(1.56,2.06,curve),4.17);
  float pier=hallMask(cell.x,mix(.033,.133,curve));
  float beam=hallMask(cell.y,.034);
  float sill=1.-smoothstep(.19,.25,fract(cell.y));
  float band=hallMask(st.y,.041);
  float value=texture2D(hallNoise,(floor(cell)+vec2(.5,54.5))/256.).r;
  vec3 panes=mix(vec3(.055,.119,.141),vec3(.229,.351,.38),value);
  panes*=1.-.29*band;
  float pale=max(max(pier,beam),mix(sill,.14,curve));
  vec3 school=mix(panes,vec3(.35,.365,.337),pale);
  school=mix(school,vec3(.327,.339,.321),curve*smoothstep(16.4,16.7,st.y));
  float blur=clamp(fwidth(st.y),.036,2.);
  return vec4(school,max(wall,curve)*smoothstep(0.,blur,st.y)*(1.-smoothstep(21.46-blur,21.46,st.y)));
}
`

export const hallPane=(wing:boolean)=>/* glsl */`
  vec3 o=teachingPoint(vCampusPos)+${hallOffset};
  vec3 eye=normalize(vCampusPos-cameraPosition);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 ray=teachingAxis(reflect(eye,N));
  vec3 sunLocal=teachingAxis(sun);
  vec2 h=normalize(ray.xz+vec2(.00001));
  vec4 school=${wing?'wingOpposite(teachingPoint(vCampusPos),ray)':'hallSchool(o,ray)'};
  vec4 tree=hallFoliage(o,ray);
  float rim=pow(1.-clamp(dot(-eye,N),0.,1.),3.);
  float skyDetail=texture2D(hallNoise,ray.xz*.125+vec2(.213,.516)+ray.y*.166).g;
  float row=texture2D(hallNoise,h*.086+vec2(.783,.27)).r;
  float sky=smoothstep(.024,.076,ray.y-(row-.44)*.09);
  float glint=max(0.,dot(ray,sunLocal));
  float zenith=smoothstep(.033,.641,ray.y);
  vec3 blue=mix(vec3(.416,.623,.766),vec3(.085,.266,.51),zenith);
  vec3 weather=mix(blue,vec3(.513,.58,.642),clouds*.85);
  weather*=.773+.493*skyDetail;
  weather+=vec3(1.6,1.28,.94)*pow(glint,121.)*(1.-clouds);
  weather=mix(weather,weather*vec3(1.21,.796,.566)+vec3(.582,.188,.017)*pow(glint,5.),
              max(max(golden,dawn),twilight));
  float hedge=smoothstep(-.069,.002,ray.y+.053*(row-.54));
  vec3 court=mix(vec3(.266,.198,.151),vec3(.062,.097,.042)*(.72+.92*row),hedge);
  float lake=step(.54,ray.z)*smoothstep(-.20,-.02,ray.y)*(1.-hedge);
  vec3 reflection=mix(mix(court,vec3(.19,.294,.317),lake),weather,sky);
  reflection=mix(reflection,school.rgb,school.a);
  reflection=mix(reflection,tree.rgb*vec3(.714,.824,.773),tree.a*.95);
  ${wing?'reflection=wingShade(o,ray,reflection);':''}
  float upper=smoothstep(3.71,6.6,o.y);
  float strength=.382+.251*upper+.36*rim+.076*rain;
  ${wing?'strength*=mix(.47,1.,smoothstep(.012,.226,diffuseColor.g));':''}
  float grain=texture2D(hallNoise,vCampusPos.xy*.043).r;
  reflection*=vec3(.709,.942,1.)*(.912+.156*grain);
  reflection*=mix(vec3(1.),vec3(.043,.084,.148),night);
  outgoingLight=reflection+outgoingLight*.044;
  diffuseColor.a=clamp(strength*(.839+.35*diffuseColor.g)*mix(1.,.46,night),.119,.904);
`

// Occlusion under the balcony and the pool of light near the pendants.
export const hallInside=/* glsl */`
  vec3 o=teachingPoint(vCampusPos);
  vec2 t=normalize(vec2(7.71,-24.74));
  vec2 delta=o.xz-vec2(170.65,-2.5);
  vec2 a=vec2(dot(delta,t),dot(delta,vec2(-t.y,t.x)));
  float distanceToWall=min(-a.y,max(0.,o.z+27.24+.036*(o.x-178.36)));
  float foot=.67+.33*smoothstep(1.,1.63,o.y);
  float height=fract((o.y-1.04)/4.005);
  float edge=1.-.31*smoothstep(.74,.99,height);
  float window=1.-smoothstep(.24,6.91,distanceToWall);
  vec2 zone=vec2(abs(mod(a.x-15.44,2.16)-1.08),a.y+1.17);
  float nearLamp=1./(1.+1.54*dot(zone,zone));
  float shade=.36+.284*window;
  float rim=smoothstep(.47,.88,diffuseColor.r-diffuseColor.b*.35);
  float lamp=rim*(1.-smoothstep(.08,.32,abs(o.y-3.55)));
  vec3 bounce=vec3(1.14,.792,.443)*(.24+.79*nearLamp)*(.604+.47*window);
  outgoingLight=(outgoingLight*shade+diffuseColor.rgb*(.094+night*bounce))*foot*edge;
  outgoingLight+=vec3(1.47,.914,.407)*night*lamp;
`
