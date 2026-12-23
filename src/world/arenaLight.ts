import * as T from 'three'
import {mastLight} from './sportsLighting'
import {arenaYaw,stadium,rx,rz} from '../model/arenaPlan'
import type {Plant} from './planting'

/** Project only the trees across the forecourt. Each horizontal strip
 * represents a cylindrical surface centred at the glass doors. Deferring
 * this to the first arena pane avoids work on the initial aerial view. */
export function arenaTrees(plants:Plant[],atlas:T.Texture){
  const canvas=document.createElement('canvas')
  const w=canvas.width=1536
  canvas.height=256
  const ctx=canvas.getContext('2d')!
  const img=atlas.image as HTMLImageElement,tile=img.width/4
  const trees=plants.filter(([x,z,,k])=>k<6&&x>135&&x<595&&z> -340&&z<88)
    .map(([x,z,h,k])=>{
      const [u,v]=stadium.local([x,z])
      return {r:Math.hypot(u,v-47),az:Math.atan2(u,v-47),h,k}
    }).filter(t=>Math.abs(t.az)<1.98&&t.r<193&&t.r>15)
    .sort((a,b)=>b.r-a.r)
  for(const near of [true,false]){
    const bottom=near?128:256
    const depth=near?39:108
    const scale=w/3.76
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,bottom-128,w,128)
    ctx.clip()
    for(const {r,az,h,k} of trees){
      if((r<64)!==near)continue
      const x=w*.5+az*scale,y=bottom-scale*(1.53/depth+(h-1.53)/r)
      const height=h*scale/r,width=height*(k===2?.433:k===3?1.15:k===4?.78:.965)
      ctx.drawImage(img,k%4*tile,Math.floor(k/4)*tile,tile,tile,x-.5*width,y,width,height)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export const arenaFrame=/* glsl */`
vec3 arenaAxes(vec3 r){
  const vec2 u=vec2(${Math.cos(arenaYaw).toFixed(8)},${(-Math.sin(arenaYaw)).toFixed(8)});
  return vec3(dot(r.xz,u),r.y,dot(r.xz,vec2(-u.y,u.x)));
}
vec3 arenaLocal(vec3 p){
  return arenaAxes(p-vec3(424.1457,0.,-93.3143));
}
vec3 gymSpill(vec3 p){
  float x=abs(p.x+.58);
  vec2 lamp=vec2((x-5.72)*.268,(p.z-47.+.015*p.x*p.x)*.463);
  float energy=.61/(1.+dot(lamp,lamp));
  float sconce=.22/(1.+.37*dot(vec2(x-11.12,p.z-47.),vec2(x-11.12,p.z-47.)));
  return (energy+sconce)*vec3(.96,.667,.421)*(1.-smoothstep(3.52,6.52,p.y));
}
`

export const arenaGround=/* glsl */`
${mastLight('arena')}
vec3 arenaTiles(vec3 rgb,vec3 pos,float nights){
  vec3 p=arenaLocal(pos);
  vec2 b=vec2(min(abs(p.x-2.),abs(p.x-6.34)),p.z-50.36);
  float parked=(1.-smoothstep(.67,1.41,b.x))*(1.-smoothstep(.46,1.12,abs(b.y)));
  float lobby=1.-smoothstep(10.4,12.6,abs(p.x+.69));
  float threshold=lobby*(1.-smoothstep(46.8,49.97,p.z+.016*p.x*p.x));
  float border=1.-smoothstep(.41,.62,abs(p.z-48.25+.017*p.x*p.x));
  float under=1.-smoothstep(30.1,40.,p.z);
  float openSide=smoothstep(31.,45.,abs(p.x));
  rgb*=1.-.39*parked-.31*threshold;
  rgb*=1.-border*lobby*.45-.24*openSide*under;
  return plazaLamp(rgb+nights*gymSpill(p)*(.123+rgb*.63),p,nights);
}
`

export const arenaMetal=/* glsl */`
vec3 arenaPanel(vec3 rgb,vec3 pos,vec3 paint,float nights,float cloud,float dusk){
  vec3 p=arenaLocal(pos);
  if(p.z>57.)return rgb;
  float sunlit=(1.-nights)*(1.-.74*dusk);
  float cold=1.-smoothstep(.07,.23,paint.r-paint.b);
  float side=step(3.2,p.y)*smoothstep(.065,.31,paint.g)*cold;
  float ridge=smoothstep(14.45,15.,p.y)*(1.-smoothstep(15.,15.33,p.y));
  float above=smoothstep(4.22,12.,p.y);
  float sill=1.-smoothstep(-.03,.94,8.45-p.y);
  float covered=(1.-smoothstep(8.45,8.48,p.y))*smoothstep(5.19,5.6,p.y)*sill;
  float across=sin(.093*p.x-.033*p.z);
  float glint=.5+.5*sin(.53*p.x+.005*p.z);
  float joint=.5+.5*cos(floor(atan(p.x,p.z)*41.3)*78.2+floor(p.y*.83)*6.91);
  float edge=smoothstep(18.2,19.94,p.y);
  float soft=.594+.148*across+.098*glint+.1*joint-.324*edge;
  // The stair and the oblique pier sit outside the drum. They do not
  // share its recessed balcony, ring fairing, or circular panel joints.
  vec2 radial=p.xz/vec2(${rx},${rz});
  float hall=1.-smoothstep(1.045,1.11,dot(radial,radial));
  hall*=1.-smoothstep(20.,20.12,p.y);
  covered*=hall;
  vec3 blue=mix(vec3(.202,.221,.31),vec3(.082,.242,.504),above*(1.-cloud));
  blue+=vec3(.06,.084,.139)*glint*above;
  vec3 sheen=paint*soft*blue*sunlit;
  vec3 face=rgb*mix(vec3(.948,.971,1.),vec3(.655,.96,1.174),above*(1.-cloud));
  face+=sheen*(1.-ridge*.78);
  face*=mix(vec3(1.),vec3(.955,.758,.72),sunlit*(1.-cloud));
  vec3 plate=rgb*vec3(.915,.943,.982)+paint*sunlit*
    mix(vec3(.109,.166,.235),vec3(.076,.083,.091),cloud);
  plate*=1.-.12*smoothstep(18.,22.,p.y);
  face=mix(plate,face,hall);
  face*=1.-.57*covered;
  float sheltered=hall*(1.-smoothstep(.004,.022,abs(p.y-18.27)));
  face=mix(face,vec3(.858,.737,.58)*rgb,sheltered*.84);
  face*=mix(vec3(1.),vec3(.86,.94,1.),sunlit*(1.-cloud));
  face*=1.-.31*hall*(1.-smoothstep(.01,.412,abs(p.y-18.29)));
  float band=smoothstep(3.25,3.48,p.y)*(1.-smoothstep(4.01,4.68,p.y));
  face+=nights*vec3(.073,.068,.09)*paint*(1.+band+.31*glint);
  vec3 outColor=mix(rgb,face,side);
  // The projecting posts see brighter paving at the bottom and
  // the underside of the ring above. Exclude the flush cladding.
  float post=smoothstep(1.005,1.011,dot(radial,radial))*hall*cold*
    (1.-smoothstep(17.76,18.23,p.y));
  float gradient=smoothstep(6.78,14.29,p.y);
  float clear=sunlit*(1.-.68*cloud);
  outColor*=1.-.486*gradient*post*clear;
  outColor+=paint*vec3(.04,.064,.137)*post*clear*(1.-smoothstep(2.46,4.6,p.y));
  float ring=smoothstep(18.31,18.46,p.y)*hall*cold;
  outColor=mix(outColor,outColor*vec3(1.24,.97,.8)+paint*vec3(.064,.023,.005),ring*clear);
  float frame=step(.15,paint.r-paint.g)*step(p.y,1.34);
  outColor+=frame*paint*sunlit*.156;
  return outColor+(.025+paint)*nights*gymSpill(p)*.72;
}
`

export const arenaGlazing=/* glsl */`
uniform sampler2D arenaGarden;
vec3 arenaTreesAt(vec3 behind,vec3 p,vec3 ray,float radius,float strip,float cloud){
  float reach=max(length(ray.xz),.001);
  vec2 dir=ray.xz/reach;
  vec2 origin=p.xz-vec2(0.,47.);
  float b=dot(dir,origin);
  float dist=sqrt(max(.01,b*b+radius*radius-dot(origin,origin)))-b;
  vec2 hit=origin+dist*dir;
  float angle=atan(hit.x,hit.y);
  float h=(p.y+dist*ray.y/reach)/radius;
  vec2 uv=vec2(angle/3.76+.5,h*(12./3.76));
  float mask=1.-smoothstep(.443,.498,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec4 t=texture2D(arenaGarden,vec2(uv.x,.5*clamp(uv.y,.007,.993)+strip));
  vec3 leaf=vec3(.004,.012,.017)+t.rgb*vec3(.216,.307,.402)*(1.-.42*cloud);
  return mix(behind,leaf,mask*t.a);
}
vec3 arenaPane(vec3 rgb,vec3 pos,vec3 gaze,vec3 reflectRay,float nights,float cloud,float dusk){
  vec3 p=arenaLocal(pos);
  vec3 r=arenaAxes(reflectRay),d=arenaAxes(gaze);
  float day=(1.-nights)*(1.-dusk*.559);
  if(p.y>9.){
    if(abs(p.y-11.6)>.56)return rgb;
    // Tilted vent panes reflect a steeper part of the sky.
    float high=smoothstep(.35,.83,r.y);
    vec3 light=mix(vec3(.015,.028,.08),vec3(.006,.011,.032),high);
    return rgb+day*mix(light,vec3(.026,.034,.043),cloud);
  }
  if(p.z<23.)return rgb;
  float door=step(43.,p.z)*step(abs(p.x+.74),11.69);
  if(p.y>4.1){
    // The deep overhang cuts the view of the upper sky in the balcony.
    float beam=smoothstep(.38,.71,r.y);
    float cavity=smoothstep(5.99,6.97,p.y);
    float sky=(1.-beam)*(1.-cavity);
    vec3 blue=mix(vec3(.004,.155,.267),vec3(.129,.219,.288),cloud);
    vec3 band=mix(vec3(.005,.012,.024),blue,sky);
    return rgb*(.116+.103*sky)+band*day+vec3(.088,.079,.052)*nights;
  }
  float sill=smoothstep(2.447,2.552,p.y);
  float panel=floor(p.x*1.16+sill*.23);
  float warp=texture2D(skyNoise,vec2(panel/256.,.43)).g-.5;
  r.x+=.017*warp;
  r.y+=.006*warp;
  float horizon=smoothstep(-.024,.043,r.y);
  vec3 sky=mix(vec3(.037,.051,.052),vec3(.188,.316,.414),horizon);
  sky=mix(sky,vec3(.258,.306,.352),cloud*.67);
  // A low silhouette behind the planting at the depth and elevation
  // of the law building on the other side of the sports fields.
  vec2 distant=p.xy+(175.-p.z)*r.xy/max(.1,r.z);
  float mass=step(abs(distant.x+6.6),68.)*step(.25,distant.y)*step(distant.y,22.5);
  float posts=step(.857,fract(distant.x*.24));
  float floors=step(.61,fract(distant.y*.264));
  sky=mix(sky,vec3(.066,.094,.12)+vec3(.102,.089,.076)*max(posts,floors),mass);
  vec3 garden=arenaTreesAt(sky,p,r,108.,0.,cloud);
  garden=arenaTreesAt(garden,p,r,39.,.5,cloud);
  float ground=smoothstep(.004,.042,-r.y);
  vec2 paved=p.xz-r.xz*(p.y/min(-.003,r.y));
  float edge=min(abs(fract(paved.x/.566)-.5),abs(fract(paved.y/.608)-.5));
  float stepTile=mod(floor(abs(paved.x+.14)/.566)+floor((paved.y-59.69)/.608)+1.,12.);
  float dark=(1.-step(.5,stepTile))*(1.-smoothstep(68.,91.,paved.y));
  vec3 paving=vec3(.073,.088,.097)*(.74+.26*smoothstep(.01,.065,edge)-.34*dark);
  garden=mix(garden,paving,ground);
  float angle=1.-smoothstep(1.31,1.878,abs(atan(r.x,r.z)));
  garden=mix(rgb*.53,garden,angle);
  float clear=1.-smoothstep(2.24,3.35,p.y);
  garden*=.28+.72*clear;
  vec2 slope=clamp(d.xy/max(.17,-d.z),vec2(-4.),vec2(4.));
  float top=(3.16-p.y)/max(.002,slope.y);
  float foot=(p.y-.19)/max(.002,-slope.y);
  float depth=clamp(min(top,foot),0.,5.);
  vec2 hit=p.xy+slope*depth;
  float track=1.-smoothstep(.019,.053,abs(fract((hit.x+.16)*.31)-.5));
  vec2 bulb=fract(vec2(hit.x*.374,depth*.641)+.5)-.5;
  float trim=1.-smoothstep(.021,.073,abs(hit.y-2.361));
  float column=step(.773,fract((hit.x+.16)*.142));
  float aisle=1.-smoothstep(1.48,1.82,abs(hit.x-.63));
  float threshold=1.-smoothstep(.85,1.78,depth);
  vec3 wall=vec3(.358,.254,.163)*(.95-.36*column-.26*track-.27*trim-.53*aisle);
  if(top<5.)wall=vec3(.176,.148,.112)*(1.-.19*track)+vec3(1.944,1.181,.716)*(1.-smoothstep(.028,.079,length(bulb)));
  if(foot<5.)wall=vec3(.224,.194,.182)*(.83-.37*threshold-.21*track);
  vec3 rooms=wall*mix(vec3(.114,.173,.211),vec3(1.247,1.482,1.661),nights);
  float glow=(1.-smoothstep(.12,.95,abs(p.y-2.935)))*.089;
  float gain=(.178+.088*warp)*(1.-.34*door)+nights*.094;
  vec3 reflectColor=garden*vec3(.769,1.,1.12)*(.871+warp*.107)*day;
  float centre=1.-smoothstep(1.8,4.98,abs(p.x+.55));
  float shine=mix(.48,.89,centre)*(1.-door*.493);
  // The doors are set behind the outer pillars. The header blocks
  // the upper sky but leaves the reflection of trees near eye level.
  float header=smoothstep(.046,.169,r.y)*smoothstep(1.63,2.52,p.y);
  float recess=door*day*(1.-.55*cloud);
  float backlit=1.-recess*(.629+.272*header);
  gain*=backlit;
  shine*=mix(1.,.297+.63*centre-.172*header,recess);
  return rgb*gain+reflectColor*shine+backlit*door*rooms*(.41+.174*warp+nights*.46)+
    nights*door*vec3(1.,.725,.383)*glow;
}
`
