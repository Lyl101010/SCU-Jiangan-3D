import * as T from 'three'
import {linkGlass} from './skywayLight'
import {officeFrame,officeOrigin,officeYaw,lobbyHeight,lampU,lampV,uplights} from '../model/mingyuanPlaza'
import type {Plant} from './planting'

// Keep the ground in the reflection continuous up to the last row of trees.
const groveEnd=221

/** Two shallow layers of reflected planting. Project the same tree atlas and
 * positions used by the scene, looking out from the entrance. Nearby trees
 * move faster than the background as the viewer walks past the doors. */
export function officeTrees(trees:Plant[],atlas:T.Texture){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const ctx=canvas.getContext('2d')!
  const img=atlas.image as HTMLImageElement,t=img.width/4
  const candidates=trees.filter(([x,z])=>x>-295&&x<260&&z>214&&z<705)
    .map(([x,z,h,k])=>{
      const [u,v]=officeFrame.local([x,z])
      return {u,v,h,k}
    }).filter(({u,v,k})=>k<6&&v>=18&&v<groveEnd&&Math.abs(u-7.7)<v*1.78+13)
    .sort((a,b)=>b.v-a.v)
  for(const near of [true,false]){
    const floor=near?128:256
    const ppm=1024/(near?104:360)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,floor-128,1024,128)
    ctx.clip()
    for(const {u,v,h,k} of candidates){
      if((v<61)!==near)continue
      const scale=(near?24:132)/v
      const x=512+(u-7.7)*scale*ppm
      const y=floor-(lobbyHeight+(h-lobbyHeight)*scale)*ppm
      const height=h*scale*ppm
      const w=height*(k===2?.433:k===3?1.15:k===4?.78:.965)
      ctx.drawImage(img,k%4*t,Math.floor(k/4)*t,t,t,x-w*.5,y,w,height)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export const officeLocal=/* glsl */`
vec3 officeAxes(vec3 r){
  const vec2 u=vec2(${Math.cos(officeYaw).toFixed(8)},${(-Math.sin(officeYaw)).toFixed(8)});
  return vec3(dot(r.xz,u),r.y,dot(r.xz,vec2(-u.y,u.x)));
}
vec3 officePosition(vec3 p){
  return officeAxes(p-vec3(${officeOrigin[0]},0.,${officeOrigin[1]}));
}
`

export const officeGlass=/* glsl */`
${linkGlass}
uniform sampler2D squareTrees;
vec3 gardenLayer(vec3 sky,vec3 p,vec2 slope,float depth,vec2 scale,float row,float lod){
  vec2 uv=(p.xy+(depth-p.z)*slope-vec2(7.7,0.))/scale+vec2(.5,0.);
  vec4 tree=textureLod(squareTrees,vec2(uv.x,.5*clamp(uv.y,.008,.992)+row),lod);
  float edge=smoothstep(.45,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 green=vec3(.003,.011,.018)+tree.rgb*vec3(.062,.156,.228);
  return mix(sky,green,tree.a*(1.-edge));
}
// The visible interior is a shallow parallax approximation, strictly
// behind the glass. Clamp the rays at the ceiling, side walls and floor.
vec3 officeHall(vec3 p,vec3 gaze,float night){
  vec3 localRay=officeAxes(gaze);
  vec2 slope=clamp(localRay.xy/max(.18,-localRay.z),vec2(-3.8),vec2(3.8));
  float ceilY=p.y>6.52?8.92:6.55;
  float baseY=p.y>6.52?6.51:1.91;
  float top=(ceilY-p.y)/max(slope.y,.002);
  float floorDist=(p.y-baseY)/max(-slope.y,.002);
  float side=min(p.x/max(-slope.x,.002),(15.39-p.x)/max(slope.x,.002));
  float depth=max(0.,min(7.2,min(min(top,floorDist),side)));
  vec2 hit=p.xy+depth*slope;
  vec2 screen=p.xy+2.63*slope;
  float railing=1.-smoothstep(.023,.079,abs(screen.y-2.98));
  float post=1.-smoothstep(.012,.048,abs(fract(screen.x*.537)-.5));
  float mullion=1.-smoothstep(.028,.11,abs(fract(hit.x*.341)-.5));
  float cove=smoothstep(5.42,5.66,hit.y)*(1.-smoothstep(5.68,5.94,hit.y));
  float passage=1.-smoothstep(1.16,1.28,abs(hit.x-8.38));
  float back=step(7.16,depth);
  vec3 room=vec3(.47,.314,.168)*(.54+.325*cove);
  room*=1.-.79*back*passage*(1.-smoothstep(4.45,4.59,hit.y));
  room*=1.-.32*mullion*back;
  room*=.76+.24*smoothstep(1.92,5.97,hit.y);
  float overhead=step(top,depth+.002);
  float below=step(floorDist,depth+.003);
  vec2 ceiling=vec2((hit.x-.91)*.39,(depth-.6)*.435);
  float lamps=1.-smoothstep(.029,.066,length(fract(ceiling+.5)-.5));
  float rib=smoothstep(.961,.998,cos(depth*4.75));
  room=mix(room,vec3(.348,.242,.159)*(1.-.28*rib)+lamps*vec3(1.97,1.5,.94),overhead);
  room=mix(room,vec3(.143,.11,.074)*(.88+.39*sin(3.4*hit.x)),below);
  float wall=smoothstep(1.62,2.56,depth)*step(2.69,screen.y)*step(screen.y,5.77);
  room*=1.-wall*max(.48*post,.34*railing);
  return room*mix(vec3(.187,.264,.337),vec3(1.42,1.36,1.28),night);
}
vec3 officeWindows(vec3 rgb,vec3 pos,vec3 normalWorld,vec3 gaze,vec3 refl,
                   float nights,float cloud,float dusk,vec3 lightDir,float dawnMix,float amber){
  vec3 p=officePosition(pos);
  vec3 normalLocal=officeAxes(normalWorld);
  vec3 r=officeAxes(refl);
  // Take derivatives on uninterrupted coordinates, before testing the
  // edge of the hall, passage or blinds. Neighbouring pixels can fall
  // under different pieces of glass.
  vec3 ray=officeAxes(gaze);
  vec3 outside=linkHit(p,r),through=linkHit(p,ray);
  vec2 bladeSpan=fwidth(vec2(outside.x,through.x));
  vec2 span=fwidth(p.xz);
  vec2 mirrorSlope=r.xy/max(.22,abs(r.z));
  vec2 field=fwidth(p.xy+(132.-p.z)*mirrorSlope);
  vec2 grove=fwidth(p.xy+(24.-p.z)*mirrorSlope);
  float farLod=log2(max(1.,max(field.x,field.y)*2.844));
  float nearLod=log2(max(1.,max(grove.x,grove.y)*9.846));
  float radius=256.*max(length(dFdx(r.xy)),length(dFdy(r.xy)));
  if(abs(normalLocal.y)>.55)return rgb;
  float front=step(.82,normalLocal.z);
  float foyer=step(-.35,p.z)*step(p.z,.19)*step(-.035,p.x)*step(p.x,15.44)*step(p.y,8.86)*front;
  bool link=onLink(p,normalLocal);
  float upper=step(p.y,22.71)*step(p.y,29.66)*step(22.85,p.x)*step(-7.52,p.z);
  if(link||foyer+upper>.5){
    // A little panel-to-panel misalignment breaks up the reflections.
    vec2 pane=floor(vec2(p.x*1.052,(p.y-1.91)*.821));
    float k=textureLod(skyNoise,(pane+.5)/256.,0.).r;
    vec2 slope=mirrorSlope;
    slope+=vec2(.009,.012)*(k-.5);
    float haze=textureLod(skyNoise,r.xy*.024+vec2(.11,.147),log2(max(1.,radius*.024))).r;
    float cloudsNear=textureLod(skyNoise,r.xy*.081+.336,log2(max(1.,radius*.081))).b;
    float cloudPatch=smoothstep(.24,.9,haze*.74+cloudsNear*.26);
    float high=smoothstep(.04,.73,r.y);
    vec3 sky=mix(vec3(.049,.353,.791),vec3(.011,.164,.531),high);
    sky+=vec3(.092,.138,.164)*cloudPatch*(1.-high*.59);
    sky=mix(sky,vec3(.255,.361,.402)*(.61+.5*cloudPatch),cloud);
    sky=mix(sky,vec3(.541,.243,.127)*exp(-max(0.,r.y)*4.)+vec3(.013,.032,.091),dusk);
    if(amber+dawnMix>.5){
      float disc=max(0.,dot(refl,lightDir));
      float mist=exp(-4.7*max(0.,r.y));
      sky=sky*vec3(.62,.76,.94)+vec3(.345,.268,.138)*mist;
      sky+=mix(vec3(1.,.396,.086),vec3(1.,.821,.499),amber)
           *(.37*pow(disc,6.)+1.93*pow(disc,103.)+3.36*pow(disc,863.));
    }
    float drive=smoothstep(-.222,-.012,r.y);
    sky=mix(vec3(.114,.117,.115)*(.61+.29*cloudsNear),sky,drive);
    if(foyer>.5){
      // The far atlas stands at 132 m. Trees continue beyond it.
      // From the upper step, a ray reaching ground under the last row
      // can pass well above the base of that plane.
      float ht=p.y+(${groveEnd.toFixed(1)}-p.z)*slope.y;
      float edge=smoothstep(.26,2.69,ht-.44*(haze-.5));
      vec3 garden=mix(vec3(.015,.048,.047),vec3(.039,.087,.078),cloudsNear);
      sky=mix(garden,sky,edge);
      sky=gardenLayer(sky,p,slope,132.,vec2(360.,45.),0.,farLod);
      float endAt=p.y/max(-.001-slope.y,.001);
      vec2 ground=vec2(p.x+endAt*slope.x,p.z+endAt);
      vec2 line=abs(fract((ground-vec2(.45,.20))/.65)-.5);
      float joint=smoothstep(.452,.5,max(line.x,line.y));
      vec3 stone=vec3(.116,.147,.182)*(.92+.14*haze-.273*joint);
      sky=mix(stone,sky,smoothstep(19.6,26.4,endAt));
      sky=gardenLayer(sky,p,slope,24.,vec2(104.,13.),.5,nearLod);
    }
    if(link)return linkPane(p,ray,r,sky,rgb,outside,through,bladeSpan,cloud,nights,dusk,k);
    // The deep entrance on the right receives much less sky than the
    // upper transom. The visible stair hall stays dim under the glass roof.
    float doors=foyer*(1.-smoothstep(4.19,4.24,p.y));
    float bay=1.-smoothstep(.88,.94,abs(p.x-11.69));
    float trim=1.-smoothstep(6.14,7.04,p.y);
    float reflectance=(1.-doors*(.105+.846*bay))*(.82+.23*k);
    reflectance*=(1.-upper*.34)*(.92+.08*trim);
    vec3 day=sky*reflectance+rgb*.139;
    if(foyer>.5){
      vec3 hall=officeHall(p,gaze,nights);
      float clarity=.69+.19*doors+.22*doors*bay;
      // The sky in the lobby glass is distinctly bluer than the passage.
      // Restrict the clear-day tint to panes reflecting the sky. Leave
      // the planting, warm sunset and open doorway in their own light.
      float blue=smoothstep(.026,.145,r.y)*(1.-doors*bay)
        *(1.-max(max(dawnMix,amber),max(dusk,cloud)));
      #ifdef OFFICE_GLASS
        // The motion film curve treats each RGB channel independently.
        day*=mix(vec3(1.),vec3(.262,.758,1.199),blue);
        day*=mix(vec3(1.),vec3(1.760,1.293,1.233),blue);
      #else
        // On the full film curve, filter the warm interior only on the
        // panels reflecting clear daylight. Leave lamp light at night.
        hall.r*=1.-.713*blue*(1.-nights);
        day*=mix(vec3(1.),vec3(.149,.758,1.199),blue);
      #endif
      vec3 cover=mix(day*.944,rgb*.151+sky*.062,nights);
      return cover+hall*clarity;
    }
    float post=1.-smoothstep(.018,.051,abs(fract((p.x+1.16)*.684)-.5));
    float lamp=smoothstep(.96,.999,cos((p.y-3.977)*5.38))*(1.-post);
    vec3 indoors=vec3(.68,.399,.173)*(.31+.27*k+.37*lamp)*(.97-post*.54);
    indoors*=mix(.55,1.,trim)*(1.-bay*doors*.71);
    indoors*=1.-.72*upper;
    return mix(day,rgb*.23+indoors,nights);
  }
  // Inset office bays. Compute axes independently on the four elevations so
  // the blinds, lower enamelled panels and lights agree with the stone piers.
  float endWall=step(.75,abs(normalLocal.x));
  float along=mix(normalLocal.z>0.?p.x:30.71-p.x,normalLocal.x>0.?-p.z:29.89+p.z,endWall);
  float width=(mix(30.71,29.89,endWall)-.48)/16.;
  vec2 cell=vec2((along-.24)/width,(p.y-1.91)/3.47);
  vec2 address=floor(cell)+vec2(137.,84.)+floor(normalLocal.xz+.25)*23.;
  vec3 options=textureLod(skyNoise,(address+.5)/256.,0.).rgb;
  vec2 local=(fract(cell)-vec2(.5,0.))*vec2(width,3.47);
  float low=1.-smoothstep(1.381,1.412,local.y);
  float ledge=1.-smoothstep(.115,.15,abs(local.y-1.41));
  float rim=1.-smoothstep(.39,.54,abs(local.x));
  float inner=mix(.64,1.,rim)*(.58+.42*(1.-smoothstep(2.36,3.33,local.y)));
  float slope=mix(ray.x,ray.z,endWall)/max(.24,abs(dot(normalWorld,gaze)));
  float track=local.x+.14*clamp(slope,-1.7,1.7);
  float profile=abs(track+.184*(options.b-.5));
  float cover=smoothstep(.015,.047,profile-(options.x*.92-.11));
  float detail=1.-smoothstep(.035,.16,mix(span.x,span.y,endWall));
  float wave=cos(track*43.7+options.z*5.3+sin(track*9.)*.58);
  float folds=.94+detail*(wave*.21+.051*sin(track*89.3));
  vec3 fabric=mix(vec3(.078,.126,.178),vec3(.266,.293,.336),options.y)*folds;
  vec3 inside=mix(vec3(.013,.023,.047),fabric,cover);
  float clear=1.-cloud*.69;
  vec3 reflection=mix(vec3(.081,.127,.16),vec3(.028,.085,.188),clear);
  reflection*=.44+.53*options.z+.238*abs(r.x);
  vec3 day=inside*.47+reflection*.68+rgb*.31;
  vec3 panel=mix(vec3(.023,.092,.143),vec3(.086,.197,.268),options.g);
  panel*=.72+.24*rim+.107*options.r;
  float bright=step(.768,options.b);
  float strip=smoothstep(2.638,2.7,local.y)*(1.-smoothstep(2.755,2.82,local.y));
  vec3 room=mix(vec3(.012,.021,.04),vec3(.873,.492,.187)*(.6+.42*options.g),bright);
  vec3 lit=room*mix(1.+.67*strip,.625*folds,cover)+rgb*.063;
  vec3 above=mix(day,lit,nights);
  vec3 below=panel*(1.-nights*.873)+.052*rgb;
  if(p.y<1.91)return mix(rgb*.72,above,.53);
  return mix(above,below,low)*inner*(1.-.45*ledge);
}
`

/** Local illumination only. The entrance, pavement and metal handrails
 * receive the same soft pools. All centres are in the facade frame. */
export const officeSpill=/* glsl */`
vec3 officeLights(vec3 pos){
  vec3 p=officePosition(pos);
  if(p.z<-.93||p.y>9.2)return vec3(0.);
  float facade=1.-smoothstep(6.4,9.3,abs(p.x-7.73));
  float distanceZ=max(0.,p.z-2.29);
  float entry=facade*exp(-.022*distanceZ*distanceZ)*(.28+.72*(1.-smoothstep(2.13,7.14,p.y)));
  float pool=exp(-.32*pow(abs(p.z-5.82),2.))*exp(-.069*pow(abs(p.x-7.81),2.));
  vec2 street=p.xz-vec2(${lampU},${(lampV+.72).toFixed(2)});
  float silver=exp(-.038*dot(street,street))*(1.-smoothstep(5.48,8.11,p.y));
  float beam=0.;
  if(p.z>4.&&p.y<2.3){
    vec2 off;
    ${uplights.map(x=>'off=p.xz-vec2('+x+',8.52);beam+=exp(-.65*dot(off,off));').join('\n    ')}
  }
  return (entry*.516+pool*.093)*vec3(1.,.693,.382)
    +silver*vec3(.184,.162,.115)+beam*vec3(.142,.123,.094);
}
`
