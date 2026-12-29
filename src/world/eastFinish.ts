import {seeded} from '../core/geometry'

// About 18–20 joints across the nearest opening in the 830px ground
// photograph. The vertical pitch and small variation in glaze are inferred.
export const gallerySpan=2.4
export function galleryTiles(c:CanvasRenderingContext2D,n:number){
  const rng=seeded(12556),w=n/24,h=n/15
  c.fillStyle='#e1dfdc'
  c.fillRect(0,0,n,n)
  for(let j=0;j<24;j++){
    const x=j*w,lot=245+6*rng()
    for(let i=0;i<15;i++){
      const y=i*h,L=Math.floor(lot+5*rng())
      c.fillStyle='rgb('+L+','+(L-1)+','+(L-1)+')'
      c.fillRect(x+.44,y+.24,w-.83,h-.51)
      c.fillStyle='rgba(68,50,41,.10)'
      c.fillRect(x+.02,y,.47,h)
      c.fillStyle='rgba(255,254,250,.41)'
      c.fillRect(x+w-1.06,y+.04,.58,h-.87)
      c.fillStyle='rgba(70,51,41,.04)'
      c.fillRect(x+.11,y+.13,w-.19,.39)
    }
  }
}

// East 4 has a local canopy, East 5 retains its 1.167 m awning.
// Where the sunlight passes the end of the row,
// the slab no longer occludes it. Cap direct light even with a live
// shadow map. The normal bias can admit light just under the slab.
export const galleryBeam=/* glsl */`
float canopyVisibility(vec3 p,vec3 n,vec3 light,float beam){
  if(p.y>=3.82||p.x<167.||beam<=0.||n.x*n.z>=0.)return 1.;
  vec2 r=p.xz-vec2(227.48,-508.93);
  float u=dot(r,vec2(-.64336,-.76557));
  float v=dot(r,vec2(.76557,-.64336));
  bool left=v<13.;
  float inset=left?v:29.805-.0454*u-v;
  if(abs(inset)>.3||(left&&p.y>=3.258))return 1.;
  float rise=max(0.,(left?3.258:3.763)-p.y);
  float rim=rise*beam-((left?2.05:1.167)-inset)*light.y;
  float meet=u+rise*dot(light.xz,vec2(-.64336,-.76557))/max(.025,light.y);
  float inside=left?1.80-abs(meet-18.24):min(meet+1.94,52.68-meet);
  return 1.-smoothstep(-.2,.2,inside)*(1.-smoothstep(-.15,.15,rim));
}
`

// The two walls face one another. Only the courtyard is shaded by
// a close opposite row. Ends and the short return see a wider sky.
export const galleryLight=/* glsl */`
vec3 galleryFinish(vec3 rgb,vec3 p,vec3 base,float cloud,float rain,float night,float lamp){
  if(p.x<167.){
    // More open sky above the newer tower. A soft lift under cloud
    // helps separate the white sheets and peach piers from the recesses.
    float coral=smoothstep(.055,.17,base.r-base.g);
    float exposure=cloud*(1.-night)*(1.-.78*rain);
    vec3 spill=mix(vec3(.412,.453,.492),vec3(.799,.705,.667),coral);
    return rgb*(1.+exposure*spill);
  }
  vec2 r=p.xz-vec2(227.48,-508.93);
  float u=dot(r,vec2(-.64336,-.76557));
  float v=dot(r,vec2(.76557,-.64336));
  float lane=1.-smoothstep(.32,1.31,min(abs(v),abs(29.827-.045*u-v)));
  float ground=1.-smoothstep(.14,2.45,p.y);
  float lower=1.-smoothstep(4.,49.,p.y);
  float cover=v<13.?1.-smoothstep(1.63,2.33,abs(u-18.24)):1.;
  float joint=abs(p.y-(v<13.?3.26:3.78));
  float porch=cover*lane*(1.-smoothstep(.02,1.16,joint));
  float diffuse=cloud*(1.-.62*rain)*(1.-night);
  vec3 ambient=mix(vec3(.42,.48,.53),vec3(.116,.178,.202),lane*lower);
  rgb*=1.+diffuse*ambient;
  rgb*=1.-.145*ground-.145*porch-.047*lane*lower;
  // The narrow projecting awning darkens the upper part of the ground
  // wall. Keep the edge soft under cloud. The sunny pass uses real shadows.
  if(lane>.5&&p.y<(v<13.?3.26:3.8))rgb*=1.-.126*cover*smoothstep(1.3,3.80,p.y);
  if(night>.001)rgb+=night*lamp*vec3(.843,.567,.31)*(.042+.736*base)*
    (1.-smoothstep(2.72,7.86,p.y));
  return rgb;
}
`

// The narrow lane has pink walls to both sides. Lift the diffuse
// contribution inside clipped shrubs and catch nearby courtyard lights.
// The same radiance is used by the moving path before the display curve.
export const galleryHedge=/* glsl */`
vec3 bedLight(vec3 rgb,vec3 leaf,vec3 p,float rain,float cloud,float night,float lamp){
  float level=smoothstep(.065,.63,p.y);
  vec3 bounce=(vec3(.0107,.0118,.0142)+vec3(.058,.071,.083)*leaf)*
    (.69+.31*level)*(1.+.21*cloud+.23*rain);
  vec3 rim=mix(vec3(1.),vec3(.813,.872,.92),rain);
  rgb=rgb*rim+bounce*(1.-.90*night);
  if(night>.001){
    rgb+=night*(vec3(.008,.012,.02)*(.39+.58*level)+
      lamp*vec3(.86,.525,.30)*(.042+1.96*leaf)*(.72+.28*level));
  }
  return rgb;
}
`

// The foliage, ceramic and granite batches all use roughness 0.85
// and metalness 0.015. Share their directional specular response.
export const roughSun=/* glsl */`
vec3 roughGlint(vec3 p,vec3 n,vec3 light,float nl,vec3 tint){
  if(nl<=0.)return vec3(0.);
  vec3 v=normalize(cameraPosition-p);
  vec3 h=normalize(v+light);
  float nv=clamp(dot(n,v),0.,1.);
  float nh=clamp(dot(n,h),0.,1.);
  float vh=clamp(dot(v,h),0.,1.);
  const float a2=.52200625;
  float spread=1.-(1.-a2)*nh*nh;
  float ggx=a2*.31830989/(spread*spread);
  float g=nl*sqrt(mix(a2,1.,nv*nv))+nv*sqrt(mix(a2,1.,nl*nl));
  vec3 base=mix(vec3(.04),tint,.015);
  vec3 reflectance=mix(base,vec3(1.),pow(1.-vh,5.));
  return reflectance*(.5*ggx/max(.000001,g));
}
`

// Match the sky and directional terms on extruded façades. A vertical
// wall sees half the sky, a ledge or soffit sees the full elevation range.
export const facadeLight=roughSun+/* glsl */`
uniform vec3 groundSky,wallSky,groundBeam,sunDirection;
varying vec3 paneNormal;
vec3 roughFace(vec3 p,vec3 tint,float direct){
  vec3 n=normalize(gl_FrontFacing?paneNormal:-paneNormal);
  vec3 sky=mix(wallSky,groundSky,n.y);
  vec3 highlight=roughGlint(p,n,sunDirection,direct,tint);
  return tint*(sky+groundBeam*direct)*.31354+groundBeam*direct*highlight;
}
`

// Reuse the last directional depth image while moving. The renderer
// refreshes it on the next stationary view. Suppress it during first
// load, in rain, or if the sun has moved since the image was captured.
export const shadeStart=/* glsl */`
#ifdef FACADE_SHADOW
  #include <shadowmap_pars_vertex>
  varying float validDepth;
#endif
`
export const shadePoint=/* glsl */`
#ifdef FACADE_SHADOW
  validDepth=0.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    mat4 projection=directionalShadowMatrix[0];
    vec3 axis=vec3(projection[0].z,projection[1].z,projection[2].z);
    validDepth=step(.99998,-dot(normalize(axis),sunDirection));
    vec4 point=world+vec4(normalWorld*directionalLightShadows[0].shadowNormalBias,0.);
    vDirectionalShadowCoord[0]=projection*point;
  #endif
#endif
`
export const shadeLight=/* glsl */`
#ifdef FACADE_SHADOW
  #include <packing>
  #include <shadowmap_pars_fragment>
  varying float validDepth;
  uniform bool receiveShadow;
  // A frozen shadow texture is useful only for the same sun and frustum.
  bool facadeDepth(){
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec3 uv=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
      return receiveShadow&&validDepth>.5&&min(uv.x,uv.y)>=0.&&max(uv.x,uv.y)<=1.&&uv.z<=1.;
    #else
      return false;
    #endif
  }
  float facadeSun(float sun){
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if(receiveShadow&&validDepth>.5&&sun>0.){
        DirectionalLightShadow spec=directionalLightShadows[0];
        return sun*getShadow(directionalShadowMap[0],spec.shadowMapSize,spec.shadowIntensity,
          spec.shadowBias,spec.shadowRadius,vDirectionalShadowCoord[0]);
      }
    #endif
    return sun;
  }
#endif
`

/** The fine diagonals on the 586 px reference can be aliases of a
 * punched screen. Use staggered slots as a proxy. Mipmaps blend the
 * apertures away before they turn into a shimmering line grid. */
export function sixPanels(c:CanvasRenderingContext2D,n:number){
  const cols=7,rows=20
  c.scale(n/cols,n/rows)
  c.fillStyle='#f9f9f6'
  c.fillRect(0,0,cols,rows)
  for(let j=0;j<rows;j++){
    for(let i=-1;i<=cols;i++){
      c.save()
      c.translate(i+(j%2?.69:.31),j+.5)
      c.transform(1,-.19,0,1,0,0)
      const slot=(x:number,y:number,w:number,h:number,fill:string)=>{
        c.fillStyle=fill
        c.beginPath()
        c.roundRect(x,y,w,h,.094)
        c.fill()
      }
      slot(-.34,-.34,.68,.71,'#ffffff')
      slot(-.32,-.34,.64,.592,'#bec2c0')
      slot(-.30,-.313,.60,.475,'#646965')
      slot(-.29,-.30,.58,.257,'#393c3d')
      c.restore()
    }
  }
  c.fillStyle='#b9bcb9';c.fillRect(0,0,cols,.098)
  c.fillStyle='#fefefe';c.fillRect(0,.098,cols,.078)
}
