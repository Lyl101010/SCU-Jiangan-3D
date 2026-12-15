import * as T from 'three'
import {terraceFrame} from '../model/libraryTerrace'
import {crownScale,plantBase,type Plant} from './planting'
import {lakeWidth,lakeView,broadView,broadHeight,clearFraction,limeHeight} from './libraryGrove'

// Tree positions in metres relative to a point inside the curved glass.
// Three radii keep the closer crowns from sliding across the distant ones
// when the camera moves. No extra image or WebGL reflection pass.
export const centre=[-7,-64],radii=[48,66,111],axisHeight=7
const TAU=2*Math.PI
const width=1024,panel=128

export function reflectionTrees(plants:Plant[]){
  const result=[]
  for(const [x,z,h,k] of plants){
    if(x< -340||x>0||z< -170||z>209||k>=6)continue
    const [u,v]=terraceFrame.local([x,z])
    const a=u-centre[0],b=v-centre[1]
    const d=Math.hypot(a,b)
    if(d<34||d>155)continue
    const band=d<55?0:d<82?1:2
    const radius=radii[band]
    const scale=radius/d
    const ground=axisHeight+(plantBase(x,z)-axisHeight)*scale
    const azimuth=.5+Math.atan2(b,a)/TAU
    const metres=h*crownScale(x,z)*(k===2?.433:k===3?1.15:k===4?.78:.965)
    const span=2*Math.atan2(metres/2,d)/TAU
    const special=k===2&&!!lakeWidth(x,z)
    result.push({x,z,d,k,ground,band,azimuth,span,height:h*scale,special,scale})
  }
  return result.sort((a,b)=>b.d-a.d)
}

export function lakeTrees(plants:Plant[],atlas:T.Texture,detail?:T.Texture,target?:T.Texture){
  const canvas=(target?.image as HTMLCanvasElement|undefined)??document.createElement('canvas')
  const grove=detail?.image as HTMLImageElement|undefined
  const low=grove?Math.round(grove.height*broadHeight):0
  canvas.width=width
  canvas.height=panel*radii.length
  const ctx=canvas.getContext('2d')!
  const image=atlas.image as HTMLImageElement,t=image.width/4
  const samples=reflectionTrees(plants)
  for(let band=0;band<radii.length;band++){
    const floor=(band+1)*panel
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,floor-panel,width,panel)
    ctx.clip()
    for(const s of samples){
      if(s.band!==band)continue
      const {k}=s
      const y=floor-(s.ground+5)*panel/37,h=s.height*panel/37,w=width*s.span
      const dy=s.special?h*clearFraction:0
      const centre=s.azimuth*width
      for(const u of [centre,centre-width,centre+width]){
        if(u+w/2<0||u-w/2>width)continue
        if(s.special){
          const trunk=Math.max(.7,w*.059),base=limeHeight*s.scale*panel/37
          ctx.fillStyle='#684f3b'
          ctx.fillRect(u-trunk*.5,y-dy-1,trunk,dy+1)
          ctx.fillStyle='#c0c0b8'
          ctx.fillRect(u-trunk*.5,y-base,trunk,base)
        }
        const side=broadView(s.x,s.z)
        if(grove&&s.special)
          ctx.drawImage(grove,lakeView(s.x,s.z)*grove.width/4,0,grove.width/4,grove.height-low,u-w/2,y-h,w,h-dy)
        else if(grove&&side!==undefined)
          ctx.drawImage(grove,side*low,grove.height-low,low,low,u-w/2,y-h,w,h)
        else ctx.drawImage(image,(k%4)*t,Math.floor(k/4)*t,t,t,u-w/2,y-h,w,h-dy)
      }
    }
    ctx.restore()
  }
  const texture=target??new T.CanvasTexture(canvas)
  texture.needsUpdate=true
  texture.name='图书馆弧窗 · 校园树影'
  texture.wrapS=T.RepeatWrapping
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

/** Intersect a reflected ray in library space with the same cylinders.
 * Use angular derivatives, not dFdx of the wrapped U coordinate, to keep
 * one-pixel seams out of the mip selection. The final few texels at the
 * top and bottom remain clear to avoid bleeding across height bands. */
export const libraryLandscape=/* glsl */`
uniform sampler2D libraryPlanting;
uniform float autumn;
// Differentiate the cylindrical intersection at the pane. This
// avoids deriving a wrapped azimuth or mixing adjacent wall branches.
vec2 hallGradient(vec3 dp,vec3 dr,vec3 r,float t,vec2 end,vec2 du){
  vec3 stepAtRing=dp+t*dr;
  float dt=-dot(end,stepAtRing.xz)/max(.0001,dot(end,r.xz));
  vec3 delta=stepAtRing+r*dt;
  return vec2(dot(du,delta.xz),delta.y/3./37.);
}
vec4 hallRing(vec3 p,vec3 r,float radius,float band,PanePixel px){
  vec2 q=p.xz-vec2(${centre[0]}.,${centre[1]}.);
  float rr=max(.0001,dot(r.xz,r.xz));
  float b=dot(q,r.xz);
  float t=(sqrt(max(0.,b*b+rr*(radius*radius-dot(q,q))))-b)/rr;
  vec2 end=q+r.xz*t;
  float u=.5+atan(end.y,end.x)*.15915494;
  float y=(p.y+t*r.y+5.)/37.;
  vec2 uv=vec2(u,(band+clamp(y,.028,.972))/3.);
  vec2 du=vec2(-end.y,end.x)*(.15915494/(radius*radius));
  vec2 dx=hallGradient(px.dx,px.rx,r,t,end,du);
  vec2 dy=hallGradient(px.dy,px.ry,r,t,end,du);
  vec4 tree=textureGrad(libraryPlanting,uv,dx,dy);
  float fade=smoothstep(.042,.122,y)*(1.-smoothstep(.884,.973,y));
  float light=.52+min(1.4,3.14*tree.g);
  vec3 hue=mix(vec3(.046,.097,.088),vec3(.127,.108,.076),autumn);
  vec3 colour=(.018+light*hue)*vec3(.87,.93,1.11);
  return vec4(colour,tree.a*fade);
}
vec3 hallLandscape(vec3 sky,vec3 p,vec3 r,PanePixel px){
  vec4 nearTree=hallRing(p,r,${radii[0]}.,2.,px);
  vec4 centreTree=hallRing(p,r,${radii[1]}.,1.,px);
  vec4 farTree=hallRing(p,r,${radii[2]}.,0.,px);
  sky=mix(sky,farTree.rgb*.85+.039,farTree.a*.81);
  sky=mix(sky,centreTree.rgb,centreTree.a*.89);
  return mix(sky,nearTree.rgb,nearTree.a*.92);
}
`
