import {southOrigin,southYaw} from '../model/southGatePlan'

const frame=/* glsl */`
vec2 gateLocal(vec3 p){
  vec2 q=p.xz-vec2(${southOrigin.join(',')});
  vec2 axis=vec2(${Math.cos(southYaw).toFixed(8)},-${Math.sin(southYaw).toFixed(8)});
  return vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)));
}
`

/** The apparent brightness varies from one bay to the next, with a
 * darker edge under the stone frame and two muted bands at night.
 * Only the external glass walls participate, not the small fixtures. */
export const southGlass=frame+/* glsl */`
vec3 gatePane(vec3 light,vec3 p,float night){
  vec2 local=gateLocal(p);
  float x=abs(local.x);
  if(x<16.7||p.y<.25)return light;
  float band=1.-.48*smoothstep(3.55,4.89,p.y)-.32*(1.-smoothstep(.39,1.35,p.y));
  float along=x<17.32?local.y+1.77:x-17.276;
  float panel=floor(along/1.265);
  float uneven=.62+.38*fract((panel+1.)*.464);
  float inner=smoothstep(.07,.85,abs(fract(along/1.265)-.5)*2.);
  float lower=1.-smoothstep(1.8,2.46,p.y);
  vec3 green=light*vec3(.31,.559,.37)+vec3(.004,.026,.010)*(.65+.35*lower);
  green*=uneven*(1.-.21*inner);
  float shade=step(.3,fract(panel*.381+.171+.18*lower));
  vec3 inside=mix(vec3(.009,.024,.025),vec3(.065,.104,.078),shade)*uneven;
  float rim=1.-smoothstep(.027,.109,abs(p.y-3.86));
  inside+=vec3(.039,.046,.023)*rim*shade;
  return mix(green,light*.37+inside,night)*band;
}`

/** Baked contact below the slabs, plus local light from the soffits.
 * The mask confines spill to the opening and its approach. A matching
 * function is used while moving and when the full materials return. */
export const southLight=frame+/* glsl */`
float gateLamp(vec3 d,float span){
  float r=dot(d,d);
  // A ray past the end of the reveal can only spread after the mouth
  // of the gate. Leave a little bounce at the front of each jamb.
  float width=span*max(1.,abs(d.z)*.482);
  float mask=1.-smoothstep(width-.06,width+.147,abs(d.x));
  return mask*(1.-smoothstep(.035,.18,d.y))*(1.-smoothstep(19.,44.,r))*3.06/(2.59+r);
}
vec3 southFinish(vec3 light,vec3 p,vec3 color,float night){
  vec2 local=gateLocal(p);
  float x=abs(local.x),v=local.y;
  if(abs(v)>14.)return light;
  float outer=abs(local.x-.5);
  float edge=abs(x-9.02);
  float cover=1.-smoothstep(1.64,3.83,abs(v));
  float near=1.-smoothstep(1.25,2.51,edge);
  float wing=smoothstep(34.6,35.38,outer)*(1.-smoothstep(49.05,50.,outer));
  float pier=1.-smoothstep(.35,.93,abs(edge-1.176));
  if(p.y<.112){
    float slab=max(max(near,wing),1.-smoothstep(8.84,10.6,abs(x-24.44)));
    float under=cover*slab;
    float bed=(1.-smoothstep(7.44,7.97,x))*(1.-smoothstep(2.18,2.68,abs(v)));
    float post=pier*(1.-smoothstep(2.155,2.74,abs(v)));
    light*=1.-.24*under-.46*max(post,bed);
  }
  if(night<.001)return light;
  float middle=gateLamp(vec3(edge,p.y-3.61,v),.84);
  float wide=gateLamp(vec3(outer-40.10,p.y-4.464,v-.336),2.53);
  float small=gateLamp(vec3(outer-47.2,p.y-4.694,v-.336),.86);
  float canopy=gateLamp(vec3(local.x+12.77,p.y-3.485,v+.497),1.87);
  if(p.y>.112){
    float arch=1.-.93*smoothstep(1.89,2.15,abs(v));
    middle*=arch;
    float end=1.-.92*smoothstep(2.12,2.26,abs(v-.336));
    wide*=end;
    small*=end;
  }
  vec3 warm=vec3(1.,.607,.281);
  vec3 lightMap=warm*(middle+.83*wide+.81*small)+vec3(.66,.81,.965)*canopy*.76;
  return light+lightMap*night*(color+.073);
}`

/** The coping stones have real, cut joints. Only mineral grain and a
 * little water staining belong in the finish. Project on the face plane
 * in metres, so grain is continuous across a cut and over the returns. */
export const basinStone=frame+/* glsl */`
uniform sampler2D stoneGrain;
vec3 basinFinish(vec3 rgb,vec3 p,vec3 pigment,float night,float wet){
  vec2 uv=gateLocal(p);
  vec3 n=abs(cross(dFdx(p),dFdy(p)));
  vec2 side=vec2(n.x>n.z?uv.y:uv.x,p.y);
  vec2 st=n.y>max(n.x,n.z)?uv:side;
  vec3 cloud=texture2D(stoneGrain,st*.0068).rgb;
  vec3 fleck=texture2D(stoneGrain,st*.059+.002*cloud.gb).rgb;
  vec3 quartz=texture2D(stoneGrain,st*.39).rgb;
  float water=texture2D(stoneGrain,st*vec2(.071,.0078)+.002*fleck.bg).r;
  float tide=1.-smoothstep(-.52,-.059,p.y+.096*(cloud.g-.5));
  float foot=1.-smoothstep(.069,.29,p.y-.074*fleck.r);
  float lip=1.-smoothstep(.01,.216,abs(p.y-1.486));
  float damp=smoothstep(.4,.87,water)*(.051+.263*lip+.259*foot);
  float grains=.176*(cloud.r-.5)+.218*(fleck.b-.5)+.468*(quartz.g-.5);
  float grain=1.+grains-.48*tide-.087*wet-damp;
  // The sunlit apron sends a little diffuse light up the shaded north face.
  float reflected=(1.-night)*(1.-.69*wet)*smoothstep(.084,.45,p.y);
  vec3 tint=mix(vec3(.92,.96,.99),vec3(1.05,1.022,.989),cloud.b);
  return (rgb+pigment*vec3(.058,.083,.089)*reflected)*tint*max(.25,grain);
}`
