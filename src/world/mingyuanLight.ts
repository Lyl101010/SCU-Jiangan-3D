import * as T from 'three'
import {officeFrame,officeOrigin,officeYaw,lobbyHeight,lampU,lampV,uplights} from '../model/mingyuanPlaza'
import type {Plant} from './planting'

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
    }).filter(({u,v,k})=>k<6&&v>=18&&v<221&&Math.abs(u-7.7)<v*1.78+13)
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
uniform sampler2D squareTrees;
vec3 gardenLayer(vec3 sky,vec3 p,vec2 slope,float depth,vec2 scale,float row){
  vec2 uv=(p.xy+(depth-p.z)*slope-vec2(7.7,0.))/scale+vec2(.5,0.);
  vec4 tree=texture2D(squareTrees,vec2(uv.x,.5*clamp(uv.y,.008,.992)+row));
  float edge=smoothstep(.45,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 green=vec3(.003,.011,.018)+tree.rgb*vec3(.062,.156,.228);
  return mix(sky,green,tree.a*(1.-edge));
}
vec3 officeWindows(vec3 rgb,vec3 pos,vec3 normalWorld,vec3 gaze,vec3 refl,
                   float nights,float cloud,float dusk){
  vec3 p=officePosition(pos);
  vec3 normalLocal=officeAxes(normalWorld);
  vec3 r=officeAxes(refl);
  if(abs(normalLocal.y)>.55)return rgb;
  float front=step(.82,normalLocal.z);
  float foyer=step(-.35,p.z)*step(p.z,.19)*step(-.035,p.x)*step(p.x,15.44)*step(p.y,8.86)*front;
  float link=step(p.x,-.035)*step(-8.22,p.z)*step(4.72,p.y)*step(p.y,8.46);
  float upper=step(p.y,22.71)*step(p.y,29.66)*step(22.85,p.x)*step(-7.52,p.z);
  if(foyer+link+upper>.5){
    // A little panel-to-panel misalignment breaks up the reflections.
    vec2 pane=floor(vec2(p.x*1.052,(p.y-1.91)*.821));
    float k=texture2D(skyNoise,(pane+.5)/256.).r;
    vec2 slope=r.xy/max(.22,abs(r.z));
    slope+=vec2(.009,.012)*(k-.5);
    float haze=texture2D(skyNoise,r.xy*.024+vec2(.11,.147)).r;
    float cloudsNear=texture2D(skyNoise,r.xy*.081+.336).b;
    float cloudPatch=smoothstep(.24,.9,haze*.74+cloudsNear*.26);
    float high=smoothstep(.04,.73,r.y);
    vec3 sky=mix(vec3(.108,.435,.795),vec3(.011,.195,.518),high);
    sky+=vec3(.136,.171,.18)*cloudPatch*(1.-high*.59);
    sky=mix(sky,vec3(.255,.361,.402)*(.61+.5*cloudPatch),cloud);
    sky=mix(sky,vec3(.541,.243,.127)*exp(-max(0.,r.y)*4.)+vec3(.013,.032,.091),dusk);
    float drive=smoothstep(-.222,-.012,r.y);
    sky=mix(vec3(.114,.117,.115)*(.61+.29*cloudsNear),sky,drive);
    if(foyer>.5){
      sky=gardenLayer(sky,p,slope,132.,vec2(360.,45.),0.);
      sky=gardenLayer(sky,p,slope,24.,vec2(104.,13.),.5);
      float low=1.-smoothstep(-.004,.018,slope.y-.012*(haze-.5));
      sky*=1.-.61*low*drive;
    }
    // The deep entrance on the right receives much less sky than the
    // upper transom. The visible stair hall stays dim under the glass roof.
    float doors=foyer*(1.-smoothstep(4.19,4.24,p.y));
    float bay=1.-smoothstep(.88,.94,abs(p.x-11.69));
    float trim=1.-smoothstep(6.14,7.04,p.y);
    float reflectance=(1.-doors*(.105+.846*bay))*(.82+.23*k);
    reflectance*=(1.-link*.46)*(1.-upper*.34)*(.92+.08*trim);
    vec3 day=sky*reflectance+rgb*.139;
    float post=1.-smoothstep(.018,.051,abs(fract((p.x+1.16)*.684)-.5));
    float lamp=smoothstep(.96,.999,cos((p.y-3.977)*5.38))*(1.-post);
    vec3 indoors=vec3(.68,.399,.173)*(.31+.27*k+.37*lamp)*(.97-post*.54);
    indoors*=mix(.55,1.,trim)*(1.-bay*doors*.71);
    indoors*=1.-.72*upper-.56*link;
    return mix(day,rgb*.23+indoors,nights);
  }
  // Inset office bays. Compute axes independently on the four elevations so
  // the blinds, lower enamelled panels and lights agree with the stone piers.
  float endWall=step(.75,abs(normalLocal.x));
  float along=mix(normalLocal.z>0.?p.x:30.71-p.x,normalLocal.x>0.?-p.z:29.89+p.z,endWall);
  float width=(mix(30.71,29.89,endWall)-.48)/16.;
  vec2 cell=vec2((along-.24)/width,(p.y-1.91)/3.47);
  vec2 address=floor(cell)+vec2(137.,84.)+floor(normalLocal.xz+.25)*23.;
  vec3 options=texture2D(skyNoise,(address+.5)/256.).rgb;
  vec2 local=(fract(cell)-vec2(.5,0.))*vec2(width,3.47);
  float low=1.-smoothstep(1.381,1.412,local.y);
  float ledge=1.-smoothstep(.115,.15,abs(local.y-1.41));
  float rim=1.-smoothstep(.39,.54,abs(local.x));
  float inner=mix(.64,1.,rim)*(.58+.42*(1.-smoothstep(2.36,3.33,local.y)));
  vec3 ray=officeAxes(gaze);
  float slope=mix(ray.x,ray.z,endWall)/max(.24,abs(dot(normalWorld,gaze)));
  float track=local.x+.14*clamp(slope,-1.7,1.7);
  float profile=abs(track+.184*(options.b-.5));
  float cover=smoothstep(.015,.047,profile-(options.x*.92-.11));
  float detail=1.-smoothstep(.035,.16,fwidth(track));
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
