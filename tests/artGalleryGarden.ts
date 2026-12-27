import assert from 'node:assert/strict'
import * as T from 'three'
import {views} from '../src/core/views'
import type {Point} from '../src/core/types'
import {Batch,release} from '../src/model/batch'
import {galleryGarden} from '../src/model/artGalleryGarden'
import {figure,saplings,shrubs} from '../src/model/artGalleryGardenPlan'
import {doorL,doorR,front,west} from '../src/model/artGalleryPlan'
import type {Ground} from '../src/navigation/ground'
import {clearLine} from '../src/navigation/walkGrid'
import type {Materials} from '../src/world/materials'

function inspect(detail:boolean,boxes:T.Box3[]){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  galleryGarden(batch,detail)
  const node=batch.build('gallery garden')
  node.updateMatrixWorld()
  const rays:{sight:T.Ray,dist:number,name:string}[]=[]
  for(const name of ['artGallery','galleryPath','galleryPane']){
    const start=new T.Vector3(...views[name].eye)
    for(const y of [7.07,7.36])for(let i=0;i<=24;i++){
      const v=new T.Vector3(west+1.76+i*8.42/24,y,front+.09).sub(start)
      rays.push({dist:v.length(),sight:new T.Ray(start,v.normalize()),name})
    }
  }
  const tri=new T.Triangle(),point=new T.Vector3()
  const bounds=new T.Box3(),matrix=new T.Matrix4()
  let faces=0,leaves=0
  try{
    node.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const attr=o.geometry.getAttribute('position'),ids=o.geometry.index!.array
      const count=o instanceof T.InstancedMesh?o.count:1
      for(let i=0;i<count;i++){
        if(o instanceof T.InstancedMesh)o.getMatrixAt(i,matrix)
        for(let j=0;j<ids.length;j+=3){
          tri.setFromAttributeAndIndices(attr,ids[j],ids[j+1],ids[j+2])
          if(o instanceof T.InstancedMesh){
            tri.a.applyMatrix4(matrix)
            tri.b.applyMatrix4(matrix)
            tri.c.applyMatrix4(matrix)
          }
          bounds.setFromPoints([tri.a,tri.b,tri.c])
          if(bounds.min.y<2.27)assert.ok(!boxes.some(b=>b.intersectsBox(bounds)&&b.intersectsTriangle(tri)),
            'gallery approach obstructed at '+tri.a.toArray())
          for(const {sight,dist,name} of rays){
            if(!sight.intersectsBox(bounds))continue
            const hit=sight.intersectTriangle(tri.a,tri.b,tri.c,false,point)
            assert.ok(!hit||hit.distanceTo(sight.origin)>dist,name+' sign blocked at '+point.toArray())
          }
          if(o.name==='artLeaf')leaves++
          faces++
        }
      }
    })
    assert.ok(leaves>350)
    return {faces,rays:rays.length}
  }finally{
    release(node)
    mat.dispose()
  }
}

export function checkGalleryGarden(ground:Ground){
  assert.equal(ground.at(figure[0],figure[1]),null)
  for(const {x,z} of saplings)assert.equal(ground.at(x,z),null)
  for(const [bed] of shrubs)for(const [x,z] of bed)assert.equal(ground.at(x,z),null)
  const door=(doorL+doorR)/2
  const boxes:T.Box3[]=[]
  function line([x,z]:Point,[a,b]:Point){
    const y=ground.at(x,z),h=ground.at(a,b)
    assert.ok(y!==null&&h!==null)
    assert.ok(clearLine(ground,x,z,y,a,b,h,.24)&&clearLine(ground,a,b,h,x,z,y,.24))
    const n=Math.ceil(Math.hypot(a-x,b-z)/.12)
    for(let i=0;i<=n;i++){
      const u=x+(a-x)*i/n,v=z+(b-z)*i/n
      boxes.push(new T.Box3(new T.Vector3(u-.315,.126,v-.315),new T.Vector3(u+.315,2.24,v+.315)))
    }
  }
  const path:Point[]=[[-588,185.8],[-581,185.08],[-577,184.29],[-574,183.64],[door,183.71],
    [-567,183.42],[-562,183.12],[-557,183.12],[-554,183.74]]
  for(let i=1;i<path.length;i++)line(path[i-1],path[i])
  line([door,183.71],[door,front-.64])
  const near=inspect(true,boxes),far=inspect(false,boxes)
  assert.equal(near.rays,far.rays)
  console.log('Gallery garden:',near.faces,far.faces,'faces,',near.rays,'sign rays per mesh,',boxes.length,'stands')
}
