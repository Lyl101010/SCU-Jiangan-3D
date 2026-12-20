import * as T from 'three'
import {avenue} from '../model/canalGardenPlan'
import {daylight} from './twilight'

// A strip of each pavement. Red and green store the two sides independently.
// The light moves down the same slope as the campus-wide daylight projection.
const columns=112,rows=1536
const left=11.5,width=3.5,start=-27,length=50

export const pavementMask=/* glsl */`
uniform sampler2D cycadMap;
float cycadShadow(vec2 q){
  vec2 p=(vec2(abs(q.x),q.y)-vec2(11.5,-27.0))/vec2(3.5,50.);
  vec2 sampleRG=texture2D(cycadMap,p).rg;
  vec2 edge=min(p,1.-p);
  return (q.x>0.?sampleRG.r:sampleRG.g)*smoothstep(.0,.117,min(edge.x*3.5,edge.y*50.));
}
`

// Rasterise the actual feather blades at their rest pose. High terraces,
// avenue furniture and foliage have no effect on the fine mask. Seeding
// the shadow from an in-scene mesh avoids extra model builds on first load.
export function frondShade(mesh:T.InstancedMesh){
  const pixels=new Uint8Array(columns*rows*2)
  const g=mesh.geometry
  const pos=g.getAttribute('position'),index=g.getIndex()!.array
  const u=new Float32Array(pos.count),v=new Float32Array(pos.count)
  const mat=new T.Matrix4(),p=new T.Vector3()
  for(let n=0;n<mesh.count;n++){
    mesh.getMatrixAt(n,mat)
    const channel=avenue.local([mat.elements[12],mat.elements[14]])[0]>0?0:1
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(mat)
      p.addScaledVector(daylight,-(p.y-.125)/daylight.y)
      const [x,r]=avenue.local([p.x,p.z])
      u[i]=(Math.abs(x)-left)*columns/width-.5
      v[i]=(r-start)*rows/length-.5
    }
    for(let j=0;j<index.length;j+=3){
      const a=index[j],b=index[j+1],c=index[j+2]
      const x0=Math.max(0,Math.ceil(Math.min(u[a],u[b],u[c])))
      const x1=Math.min(columns-1,Math.max(u[a],u[b],u[c]))
      if(x1<x0)continue
      const y0=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c])))
      const y1=Math.min(rows-1,Math.max(v[a],v[b],v[c]))
      const dx=u[b]-u[a],dy=v[b]-v[a],ex=u[c]-u[a],ey=v[c]-v[a]
      const det=dx*ey-dy*ex
      if(Math.abs(det)<1e-6)continue
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const s=((x-u[a])*ey-(y-v[a])*ex)/det
        const t=(dx*(y-v[a])-dy*(x-u[a]))/det
        if(s>=0&&t>=0&&s+t<=1)pixels[2*(y*columns+x)+channel]=255
      }
    }
  }
  const map=new T.DataTexture(pixels,columns,rows,T.RGFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function attachFrondShade(root:T.Object3D,uniform:{value:T.DataTexture|null}){
  const leaves=root.getObjectByName('羽状叶')
  if(!(leaves instanceof T.InstancedMesh))return
  const map=frondShade(leaves)
  uniform.value=map
  leaves.geometry.addEventListener('dispose',()=>{
    if(uniform.value===map)uniform.value=null
    map.dispose()
  })
}
