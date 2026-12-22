import {mastLight} from './sportsLighting'

// West colonnade and the doors facing the square. Use metres in the
// building frame for both the stationary and movement shaders.
export const poolFrame=/* glsl */`
vec3 poolRotate(vec3 r){
  return vec3(dot(r.xz,vec2(.591402,.806377)),r.y,dot(r.xz,vec2(-.806377,.591402)));
}
vec3 poolLocal(vec3 p){
  return poolRotate(p-vec3(507.2,0.,-178.39));
}
vec3 poolLight(vec3 p){
  vec2 lamp=(p.xz-vec2(1.77,31.48))*vec2(.19,.33);
  float doors=.78/(1.+dot(lamp,lamp)*1.36);
  vec2 q=p.xz-vec2(-32.486,27.84);
  q.y+=9.73*clamp(floor(.5-q.y/9.73),0.,4.);
  float niche=abs(q.y)-1.45;
  float pools=.52/(1.+.246*q.x*q.x+.169*niche*niche);
  float under=(1.-smoothstep(1.4,6.35,p.y));
  float arcade=1.-smoothstep(3.9,8.4,abs(q.x));
  return (vec3(1.01,.731,.438)*doors+vec3(.88,.757,.58)*pools*arcade)*under;
}
`

// The forecourt includes the grey concrete outside the entrance and a
// darker service strip along the west. Approximate contact at the kerbs.
export const poolApron=/* glsl */`
${mastLight('aquatic')}
vec3 poolGround(vec3 rgb,vec3 pos,float nights){
  vec3 p=poolLocal(pos);
  float west=smoothstep(41.92,42.08,-p.x)*(1.-smoothstep(34.1,35.41,p.z));
  float right=1.-smoothstep(10.89,11.59,abs(p.x-21.41));
  float left=1.-smoothstep(12.92,13.47,abs(p.x+21.96));
  float bed=left+right;
  float shade=1.-.39*bed*(1.-smoothstep(.02,.78,abs(p.z-34.15)));
  float shadow=1.-smoothstep(33.,34.45,p.z);
  float entry=1.-smoothstep(4.9,5.6,abs(p.x-1.77));
  shade*=1.-shadow*entry*.43;
  vec3 lit=rgb*shade*mix(vec3(1.),vec3(.342,.352,.351),west);
  return plazaLamp(lit+nights*poolLight(p)*vec3(.31,.299,.29),p,nights);
}
`

export const poolMaterials=/* glsl */`
vec3 poolFinish(vec3 rgb,vec3 pos,vec3 paint,float nights,float cloud,float dusk,float vegetation){
  vec3 p=poolLocal(pos);
  if(p.z>36.65)return rgb;
  float day=(1.-nights)*(1.-.7*dusk);
  vec3 spill=poolLight(p)*nights;
  if(vegetation>.5){
    // Crown surfaces sample only their leaf colour and texture. Keep
    // ground occlusion on the paving below the canopy.
    float above=smoothstep(.18,1.59,p.y);
    vec3 bounce=paint*(.245+.157*above+.085*cloud);
    return rgb*.61+bounce*day+paint*(spill*1.61+nights*.154);
  }
  float under=(1.-smoothstep(4.51,5.23,p.y))*smoothstep(-40.,-34.6,p.x);
  float west=1.-smoothstep(-32.41,-28.9,p.x);
  float inward=1.-smoothstep(27.7,32.3,p.z);
  float shelter=under*inward*(.73+.27*west);
  float stone=1.-smoothstep(.19,.56,p.y);
  float apron=1.-smoothstep(.08,1.12,abs(p.x+35.46));
  float along=p.z-27.84;
  along+=9.73*clamp(floor(.5-along/9.73),0.,4.);
  float contact=stone*apron*(1.-smoothstep(.48,1.52,abs(along)));
  float edge=1.-smoothstep(2.,5.,abs(p.x+34.));
  float up=smoothstep(6.,9.,p.y);
  float red=step(.095,paint.r-paint.g)*up;
  float strip=.5+.5*cos(p.y*1.52+.42*p.z);
  float rim=step(15.9,p.y)+step(4.92,p.y)*(1.-step(6.48,p.y));
  float glow=smoothstep(8.,14.2,p.y)*(1.-smoothstep(14.9,17.9,p.y));
  vec3 diffuse=paint*vec3(.953,1.,1.06)*(.059+rim*.153+red*(.136+.04*strip))+red*vec3(.005,.01,.015);
  vec3 frameLight=paint*(.088*rim+red*glow*(.13+.03*strip)+.061*edge)*vec3(1.,.86,.736);
  vec3 finish=(rgb+day*diffuse)*(1.-shelter*.38)*(1.-.52*contact);
  return finish+nights*frameLight+spill*(.039+paint)*(.76+.16*stone);
}
`

export const poolGlazing=/* glsl */`
vec3 poolPane(vec3 rgb,vec3 point,vec3 ray,vec3 bounced,float nights,float cloud,float dusk){
  vec3 p=poolLocal(point),r=poolRotate(bounced),d=poolRotate(ray);
  float day=(1.-nights)*(1.-.57*dusk);
  if(p.y>5.2){
    // Light trapped in the slots between the glass and the oxidised fins.
    bool side=abs(p.x)>33.8;
    float uv=(side?p.z:p.x)/(side?.875:.85);
    float slope=(side?d.z:d.x)/max(.19,abs(side?d.x:d.z));
    float inner=pow(max(0.,cos((uv-slope*.65)*6.283185)),3.);
    float haze=texture2D(skyNoise,r.xz*.17+vec2(0.,r.y*.074)).r;
    float behind=1.-smoothstep(.06,.84,abs(side?r.x:r.z));
    float room=.56+.35*sin(floor((uv+slope*.26)*.37)*13.81);
    vec3 shade=vec3(.06,.136,.177)*(1.+.51*inner+behind+.57*haze);
    vec3 glow=vec3(.537,.32,.142)*room*(.34+.39*inner);
    return rgb*.65+shade*day+nights*glow;
  }
  bool front=p.z>29.;
  float delta=front?p.x:p.z;
  float slant=(front?d.x:d.z)/max(.13,abs(front?d.z:d.x));
  float depth=delta+slant*2.37;
  float backPost=1.-smoothstep(.012,.043,abs(fract(depth/2.23)-.5));
  float band=p.y+2.37*d.y/max(.28,abs(front?d.z:d.x));
  float lamps=1.-smoothstep(.042,.21,abs(band-3.47));
  float ceiling=smoothstep(3.45,3.6,band);
  float shade=1.-smoothstep(3.,3.71,p.y);
  vec3 interior=mix(vec3(.014,.025,.034),vec3(.092,.096,.084),ceiling);
  interior+=vec3(.47,.331,.19)*lamps*(.34+.66*nights);
  interior*=1.-.53*backPost;
  vec3 reflected=rgb*(.85-.61*nights);
  if(front&&r.z>.078){
    // Approximate clipped trees in the panes. Move the reflected outlines
    // with the observer instead of painting them on the glazing.
    vec2 s=p.xy+r.xy*(32.11-p.z)/r.z;
    float f=texture2D(skyNoise,s*.097).g+.48*texture2D(skyNoise,s*.031).r;
    float crown=min(abs(s.x+16.24),abs(s.x-14.08-6.76*clamp(floor((s.x-10.7)/6.76),0.,2.)));
    float canopy=length(vec2(crown,max(0.,s.y-3.42)));
    float opacity=(1.-smoothstep(1.5,1.99,canopy+.31*(f-.68)))*smoothstep(1.33,1.74,s.y+.16*f);
    opacity+=.61*(1.-smoothstep(.068,.169,crown))*(1.-smoothstep(1.38,1.71,s.y));
    float horizon=1.-smoothstep(.013,.116,abs(r.y));
    float outer=texture2D(skyNoise,r.xy*vec2(.27,.205)).r;
    // The stadium and the planting across the forecourt occupy the low
    // band. Their lower edge, pavement and sky have distinct parallax.
    float skyline=.072+.105*max(0.,1.-abs(r.x+.11));
    float roof=smoothstep(.77,.89,r.z)*(1.-smoothstep(skyline-.006,skyline+.008,r.y));
    float onWall=roof*smoothstep(-.025,-.007,r.y);
    float pole=1.-smoothstep(.011,.036,abs(fract(r.x*7.8)-.5));
    float court=1.-smoothstep(-.04,-.009,r.y);
    reflected=mix(reflected,day*vec3(.083,.108,.14)*(.83+.33*outer+.35*pole),onWall*.78);
    reflected=mix(reflected,day*vec3(.126,.149,.162),.31*court);
    vec3 leaf=vec3(.014,.044,.028)*(.43+f*.73);
    reflected=mix(reflected,leaf*day,clamp(opacity*.84+.39*horizon*outer,0.,.94));
    reflected+=vec3(.094,.129,.141)*day*shade*(.29+.17*outer)*(1.-opacity*.82);
  }
  float door=front?1.-smoothstep(4.12,4.29,abs(p.x-1.77)):1.-smoothstep(1.9,2.11,abs(p.z-22.37));
  reflected*=1.-.61*door;
  float inner=fract(depth*.469);
  float divider=1.-smoothstep(.018,.048,abs(inner-.5));
  float beam=1.-smoothstep(.035,.109,abs(band-2.76));
  float below=1.-smoothstep(.26,.52,band);
  interior+=door*(.041*divider+.037*beam+.026*below)*vec3(.906,.969,1.);
  vec3 glow=vec3(.489,.308,.143)*(.31+door*.69);
  glow*=.73+.18*sin(floor(depth*1.36)*13.915)+.09*ceiling;
  return reflected*(.74+.26*shade)+interior*(.31+.65*day)+nights*glow*(1.-.59*backPost);
}
`
