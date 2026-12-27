import assert from 'node:assert/strict'
import * as T from 'three'
import type {Ground} from '../src/navigation/ground'
import {clearLine} from '../src/navigation/walkGrid'
import type {Point} from '../src/core/types'
import {artCourt} from '../src/model/artCourt'
import {stations} from '../src/model/artCourtPlan'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'

function inspect(detail:boolean,boxes:T.Box3[]){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  artCourt(batch,detail)
  const node=batch.build('w604434193')
  node.updateMatrixWorld()
  try{
    const paper=node.getObjectByName('artPrint') as T.Mesh
    const uv=paper.geometry.getAttribute('uv')
    const n=stations.length-1
    assert.equal(uv.count,n*4)
    const shoot=new T.Raycaster()
    let casts=0
    for(let i=0;i<n;i++){
      const a=stations[i],b=stations[i+1]
      const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
      for(const f of [.06,.26,.64,.92]){
        const y=.153+f*((a.h+b.h)*.5-.153)
        shoot.ray.origin.set(x-a.nx*.42,y,z-a.nz*.42)
        shoot.ray.direction.set(a.nx,0,a.nz)
        shoot.far=.45
        const first=shoot.intersectObject(node,true)[0]
        assert.equal(first?.object.name,'artPrint','obstruction at panel '+[i,f,first?.object.name])
        assert.ok(first.uv&&Math.abs(first.uv.x-(i+.5)/n)<.00002,'print seam')
        casts++
      }
    }
    // Even treat the transparent areas of all leaf cards as solids.
    const tri=new T.Triangle(),bounds=new T.Box3()
    let faces=0
    node.traverse(o=>{
      if(!(o instanceof T.Mesh)||o.name!=='artLeaf')return
      const pos=o.geometry.getAttribute('position'),ids=o.geometry.index!.array
      for(let j=0;j<ids.length;j+=3){
        tri.setFromAttributeAndIndices(pos,ids[j],ids[j+1],ids[j+2])
        bounds.setFromPoints([tri.a,tri.b,tri.c])
        if(bounds.min.y>3.2)continue
        assert.ok(!boxes.some(b=>b.intersectsBox(bounds)&&b.intersectsTriangle(tri)),
          'plant reaches the walk '+tri.a.toArray().join(','))
        faces++
      }
    })
    assert.ok(faces>63,'missing garden')
    return casts
  }finally{
    release(node)
    mat.dispose()
  }
}

export function checkArtCourt(ground:Ground){
  const path:Point[]=[[-562,184],[-552,184],[-550,186],[-548,186],[-546,184],[-544,184]]
  assert.equal(ground.at(-550,184),null)
  assert.equal(ground.at(-553,186),null)
  const boxes:T.Box3[]=[]
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i]
    const y=ground.at(a,b),h=ground.at(c,d)
    assert.ok(y!==null&&h!==null)
    assert.ok(clearLine(ground,a,b,y,c,d,h,.24)&&clearLine(ground,c,d,h,a,b,y,.24))
    const n=Math.ceil(Math.hypot(c-a,d-b)/.086)
    for(let j=0;j<=n;j++){
      const x=a+(c-a)*j/n,z=b+(d-b)*j/n
      boxes.push(new T.Box3(new T.Vector3(x-.225,.138,z-.225),new T.Vector3(x+.225,2.21,z+.225)))
    }
  }
  const rays=inspect(true,boxes)
  assert.equal(inspect(false,boxes),rays)
  console.log('Art display:',rays,'rays per mesh and',boxes.length,'walking positions')
}
