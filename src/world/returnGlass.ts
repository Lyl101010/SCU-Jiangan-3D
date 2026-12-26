import {seasonUniform} from './foliage'
import {ginkgos,walkProfile,walkSeed} from '../model/qimingWalkPlan'
import {centre} from '../../data/qiming-avenue.json'
import {hallFrame,hallYaw,northEnd} from '../model/auditoriumPlan'

// X, Z, height and width of the same trees used for collisions and LOD.
// Resolve only the two adjacent tree cards in the reflected view.
export const rowRoots=new Float32Array(ginkgos.flatMap(({root,height,width})=>
  [...hallFrame.local(root),height,.78*width*height]))

export const rowProjection=walkSeed+walkProfile+/* glsl */`
uniform vec4 rowRoots[${ginkgos.length}];
uniform sampler2D rowImage;
vec2 aisleSeed(vec4 stem){
  vec2 axis=vec2(${Math.cos(hallYaw).toFixed(8)},${(-Math.sin(hallYaw)).toFixed(8)});
  vec2 root=vec2(${northEnd.join(',')})+stem.x*axis+stem.y*vec2(-axis.y,axis.x);
  return ginkgoSeed(root);
}
int aisleIndex(float x){
  int i=0;
  // A binary search for the pair bracketing x. Keep the wider spaces
  // under the bridges. Projection along a slanted ray is per tree.
  int b=${ginkgos.length-1};
  for(int j=0;j<${Math.ceil(Math.log2(ginkgos.length))};j++){
    int m=(i+b)/2;
    if(x>=rowRoots[m].x)i=m;
    else b=m;
  }
  return i;
}
`
export const rearGlass=seasonUniform+rowProjection+/* glsl */`
vec4 aisleTree(vec3 eye,vec3 ray,vec4 stem){
  vec2 r=ray.xz/max(.001,length(ray.xz));
  vec2 v=stem.xy-eye.xz;
  float range=dot(v,r);
  float h=eye.y+range*ray.y/max(.001,length(ray.xz));
  vec2 uv=vec2(.5+dot(v,vec2(-r.y,r.x))/stem.w,h/stem.z);
  vec2 seed=aisleSeed(stem);
  vec4 rgba=texture2D(rowImage,clamp(ginkgoView(uv,ginkgoShape(seed)),.006,.994)*vec2(.25,.5));
  float leaf=smoothstep(-.001,.005,rgba.g-rgba.r);
  rgba.rgb=mix(rgba.rgb,rgba.g*ginkgoGold(seed),leaf*autumn);
  if(h<1.3)rgba.rgb=ginkgoBark(rgba.rgb,uv.x,h/1.28);
  rgba.a*=step(0.,range)*step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
  return rgba;
}
vec3 aisle(vec3 p,vec3 r,vec3 background){
  float v=p.z-(${centre[0]}+${centre[1]}*p.x);
  float dz=r.z-(${centre[1]}*r.x);
  if(dz>=-.012)return background;
  float x=p.x-r.x*v/dz;
  if(x<8.||x>189.)return background;
  int i=aisleIndex(x);
  vec4 a=aisleTree(p,r,rowRoots[i]);
  vec4 c=aisleTree(p,r,rowRoots[i+1]);
  float edge=smoothstep(8.,13.,x)*(1.-smoothstep(183.,189.,x));
  vec4 nearTree=r.x>=0.?a:c,farTree=r.x>=0.?c:a;
  vec3 over=mix(background,farTree.rgb*.83,farTree.a*edge);
  return mix(over,nearTree.rgb*.86,nearTree.a*edge);
}
// Register the three fronts and curved courts against the street-facing
// ends of the surveyed plans. The roof and deep parts of each court
// are approximated in the reflection. The physical glass is separate.
vec3 streetBackground(vec3 p,vec3 r,float cloud){
  float sky=smoothstep(-.073,.078,r.y);
  float high=smoothstep(.04,.71,r.y);
  float haze=texture2D(skyNoise,r.xz*.18+vec2(.1,.04)).g;
  vec3 daylight=mix(vec3(.314,.497,.638),vec3(.133,.301,.583),high);
  daylight=mix(daylight,vec3(.437,.492,.534),cloud*.82);
  vec3 base=mix(vec3(.183,.158,.138),daylight,sky)*(.87+.27*haze);
  float range=(p.z+43.73+.024*p.x)/max(.021,-r.z-.024*r.x);
  vec3 q=p+r*range;
  float u=q.x-25.4;
  float section=mod(u,66.87);
  float court=smoothstep(15.,17.,section)*(1.-smoothstep(40.,45.,section));
  q+=r*min(36.,court*4.42/max(.04,-r.z));
  vec2 cell=q.xy/vec2(1.82,4.17);
  float stone=max(qimingBar(cell.x,.121),qimingBar(cell.y+.032,.194));
  float rib=qimingBar(cell.y*4.,.032);
  float shade=texture2D(skyNoise,(floor(cell)+vec2(117.5,66.5))/256.).g;
  vec3 c=mix(vec3(.048,.104,.132),vec3(.148,.237,.26),shade);
  c=mix(c,vec3(.431,.413,.396),max(stone,rib*.6));
  float body=smoothstep(23.,26.,q.x)*(1.-smoothstep(198.,201.,q.x))*
    smoothstep(-.1,.19,q.y)*(1.-smoothstep(21.16,21.8,q.y));
  base=mix(base,c*(.8-.273*court),body);
  // The front edge of the steel canopy stands nearer the tree line.
  vec3 gallery=p+r*(p.z+39.21+.022*p.x)/max(.026,-r.z-.022*r.x);
  float post=qimingBar((gallery.x-12.46)/7.9,.017);
  float roof=1.-smoothstep(.2,.45,abs(gallery.y-5.858));
  float extent=step(17.,gallery.x)*step(gallery.x,195.1)*step(.22,gallery.y)*step(gallery.y,6.3);
  return mix(base,vec3(.145,.181,.192),max(roof,post)*extent);
}

vec3 classroomReturn(vec3 initial,vec3 p,vec3 eye,vec3 ray,float nightHere,float cloud,float lowSun){
  vec3 street=aisle(p,ray,streetBackground(p,ray,cloud));
  float grazing=1.-min(1.,abs(eye.z+.01925*eye.x));
  vec3 outdoor=street*vec3(.62,.87,1.08)*mix(vec3(1.),vec3(1.22,.924,.736),lowSun);
  float visibility=.27+.58*grazing*grazing;
  vec2 lamp=p.xy+eye.xy*1.37/max(.33,eye.z);
  vec2 uv=p.xy/vec2(4.663,4.2);
  float id=texture2D(skyNoise,(floor(uv)+vec2(72.5,199.5))/256.).r;
  float frame=qimingBar(lamp.x/4.66,.038);
  float stripe=qimingBar(lamp.y/4.2-.815,.018);
  float curtain=step(.469,id)*smoothstep(.66-.38*id,.682-.38*id,fract(uv.y));
  float fold=.5+.5*cos(p.x*17.+.74+floor(uv.y));
  vec3 fabric=mix(vec3(.237,.334,.371),vec3(.34,.408,.397),fold);
  vec3 room=mix(vec3(.027,.044,.06),fabric,curtain*.64)*(1.-frame*.67);
  float warm=step(.742,id)*stripe*(1.-frame);
  room+=vec3(.133,.119,.094)*warm;
  vec3 colour=mix(room,outdoor,visibility);
  float flare=.071+.138*grazing;
  colour+=initial*.225+vec3(.057,.151,.249)*flare;
  return mix(colour,initial*.869+colour*.077+vec3(.834,.662,.39)*warm,nightHere);
}
`
