// Project the outside edges of all triangles, including instances and
// coping. Use four samples per pixel column in the reference image.
import * as T from 'three'

export const scale=4
export function upperEdge(group,cam,w,h){
  const trace=new Float64Array(w*scale).fill(Infinity)
  const proj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const p=new T.Vector3()
  for(const mesh of group.children){
    if(!mesh.isMesh)continue
    const {attributes:{position:pos},index}=mesh.geometry
    const n=mesh.isInstancedMesh?mesh.count:1
    const x=new Float64Array(pos.count),y=new Float64Array(pos.count)
    const world=new T.Matrix4()
    function edge(i,j){
      const a=x[i],b=x[j]
      if(a===b||Math.min(y[i],y[j])>h)return
      const start=Math.max(0,Math.ceil(Math.min(a,b)))
      const end=Math.min(trace.length-1,Math.max(a,b))
      for(let col=start;col<=end;col++)
        trace[col]=Math.min(trace[col],y[i]+(col-a)*(y[j]-y[i])/(b-a))
    }
    for(let m=0;m<n;m++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(m,world)
        world.premultiply(mesh.matrixWorld)
      }else world.copy(mesh.matrixWorld)
      world.premultiply(proj)
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(world)
        x[i]=(p.x+1)*.5*w*scale-.5
        y[i]=(1-p.y)*h*.5
      }
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
        edge(a,b)
        edge(b,c)
        edge(c,a)
      }
    }
  }
  return trace
}
