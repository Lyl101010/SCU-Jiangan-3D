import * as T from 'three'
import assert from 'node:assert/strict'

/** Find the closest rendered surface to every landmark. Include instanced
 * metalwork and use the same projected camera as the browser. */
export function closestSurfaces(root:T.Group,targets:T.Vector3[],tolerance=.058){
  const nearest=targets.map(()=>new T.Vector3())
  const distance=targets.map(()=>Infinity)
  const v=new T.Vector3(),tri=new T.Triangle(),matrix=new T.Matrix4()
  root.traverse(child=>{
    if(!(child instanceof T.Mesh))return
    const geometry=child.geometry
    const xyz=geometry.attributes.position,index=geometry.index
    const instances=child instanceof T.InstancedMesh
    for(let k=0;k<(instances?child.count:1);k++){
      if(instances){
        child.getMatrixAt(k,matrix)
        matrix.premultiply(child.matrixWorld)
      }else matrix.copy(child.matrixWorld)
      const get=(v:T.Vector3,i:number)=>v.fromBufferAttribute(xyz,index?index.getX(i):i).applyMatrix4(matrix)
      for(let j=0;j<(index?.count??xyz.count);j+=3){
        get(tri.a,j);get(tri.b,j+1);get(tri.c,j+2)
        for(const [i,t] of targets.entries()){
          if(distance[i]<1e-11)continue
          const d=tri.closestPointToPoint(t,v).distanceToSquared(t)
          if(d<distance[i]){distance[i]=d;nearest[i].copy(v)}
        }
      }
    }
  })
  for(const [i,d] of distance.entries())assert.ok(d<tolerance**2,'missing anchor '+i+' by '+Math.sqrt(d))
  return nearest
}
