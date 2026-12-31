import * as T from 'three'
import {Triangles} from '../core/geometry'
import type {Campus,Point} from '../core/types'

/** Retain the real width and height in the source mesh. Reuse the
 * untextured UVs to encode each corner's offset from the stripe axis. */
export function roadPaint(lines:Campus['paint']){
  const paint=new Triangles()
  const rect=(a:Point,b:Point,w:number,y:number,color=0xeee6d4)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],k=w/(2*Math.hypot(dx,dz))
    if(!Number.isFinite(k))return
    const x=dz*k,z=-dx*k
    paint.quad([a[0]-x,y,a[1]-z],[b[0]-x,y,b[1]-z],[b[0]+x,y,b[1]+z],[a[0]+x,y,a[1]+z],color,1,[-x,-z,-x,-z,x,z,x,z])
  }
  for(const [x,z,u,v,style] of lines){
    const kind=style%3
    rect([x,z],[u,v],kind===2?.49:kind===1?.143:.12,style>=3?.144:.061,kind===1?0xf3ce72:0xeee6d4)
  }
  const marking=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1.2,polygonOffsetUnits:-7})
  marking.name='roadPaint'
  const stripes=paint.bake()
  stripes.userData.lateralMargin=.34
  return {stripes,marking}
}

const paint=new WeakMap<T.MeshLambertMaterial,T.MeshLambertMaterial>()

export function softPaint(original:T.MeshLambertMaterial,margin:number){
  const material=paint.get(original)
  if(material)return material
  const m=original.clone()
  m.transparent=true
  m.depthWrite=false
  m.forceSinglePass=true
  // The UV at each corner points outwards from the stripe axis. Expand
  // only the rasterisation guard band. Preserve the physical paint width.
  m.onBeforeCompile=shader=>{
    const decl='varying vec2 vStripe;\n'
    shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>',/* glsl */`
      #include <begin_vertex>
      float radius=length(uv);
      float side=sign(abs(uv.x)>abs(uv.y)?uv.x:uv.y);
      transformed.xz+=uv*(${margin}/radius);
      vStripe=vec2(side*(radius+${margin}),radius);
    `)
    shader.fragmentShader=decl+shader.fragmentShader.replace('#include <color_fragment>',/* glsl */`
      #include <color_fragment>
      float d=abs(vStripe.x);
      float w=max(fwidth(vStripe.x),.0001);
      // Area of the projected paint in this sample. Use both edges, so
      // subpixel markings fade continuously as they recede.
      vec2 span=clamp(vec2(vStripe.y,-vStripe.y)-d+.5*w,0.,w);
      float coverage=(span.x-span.y)/w;
      if(coverage<.016)discard;
      diffuseColor.a*=coverage;
    `)
  }
  m.customProgramCacheKey=()=>'roadPaintAA'+margin
  paint.set(original,m)
  const forget=()=>{
    original.removeEventListener('dispose',forget)
    paint.delete(original)
    m.dispose()
  }
  original.addEventListener('dispose',forget)
  return m
}
