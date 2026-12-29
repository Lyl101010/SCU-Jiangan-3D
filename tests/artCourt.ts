import assert from 'node:assert/strict'
import * as T from 'three'
import type {Ground} from '../src/navigation/ground'
import {clearLine} from '../src/navigation/walkGrid'
import type {Point} from '../src/core/types'
import {views} from '../src/core/views'
import courses from '../data/art-courses.json'
import {artHedge} from '../src/model/artBeds'
import {artCourt} from '../src/model/artCourt'
import {stations,galleryGrade,turf,buried,verge,tiles,gallerySurface} from '../src/model/artCourtPlan'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'

function checkVerge(node:T.Object3D,ground:Ground){
  const turfMesh=node.getObjectByName('grass') as T.Mesh
  const ray=new T.Raycaster()
  // Shoot from the outside below the plateau, above the matching
  // point on the verge. Only the sloping bank can have top-facing hits.
  for(const [a,b,c,d] of verge.slice(1,-1)){
    const x=(c[0]+d[0])/2,z=(c[1]+d[1])/2
    const out=new T.Vector3((a[0]+b[0])/2-x,0,(a[1]+b[1])/2-z).normalize()
    ray.ray.origin.set(x,turf-.018,z).addScaledVector(out,.6)
    ray.ray.direction.copy(out).negate()
    ray.far=.66
    const hits=ray.intersectObject(turfMesh,false)
    assert.ok(hits.length&&hits.every(h=>h.face&&h.face.normal.y>.97),'exposed turf rim '+[x,z])
  }
  ray.far=Infinity
  let count=0,walked=0
  for(const [a,b,c,d] of verge){
    const triangles=[[a,b,c],[a,c,d]]
    for(const [side,[u,v,w]] of triangles.entries()){
      for(const [j,k] of [[.04,.04],[.47,.04],[.04,.47],[.46,.51],[.88,.09],[.075,.91],[1/3,1/3]]){
        const i=1-j-k
        const x=u[0]*i+v[0]*j+w[0]*k,z=u[1]*i+v[1]*j+w[1]*k
        const y=buried+(turf-buried)*(side?j+k:k)
        const at=[x,z,y].join(',')
        ray.ray.origin.set(x,1,z)
        ray.ray.direction.set(0,-1,0)
        const first=ray.intersectObject(turfMesh,false)[0]
        assert.ok(first&&first.face&&first.face.normal.y>.97,'lawn winding at '+at)
        assert.ok(Math.abs(first.point.y-y)<.0001,'lawn geometry at '+at)
        const h=galleryGrade(x,z)
        assert.ok(h!==undefined&&Math.abs(h-Math.max(0,y))<.0001,'lawn height at '+at)
        const level=ground.at(x,z)
        if(level!==null){
          assert.ok(Math.abs(level-h)<.0001,'foot level at '+at+' got '+level)
          assert.equal(gallerySurface(x,z),'grass')
          walked++
        }
        count++
      }
    }
  }
  assert.ok(walked>.85*count&&count>=140)
  return count
}

// Check the unclipped crown separately from the transparent branch
// masks. A regular-looking UV grid can stretch badly around the bend.
function checkHedge(detail:boolean){
  const floor=new Map<string,number>(),canopy=new Map<string,Point>()
  let joins=0
  artHedge({quad(a,b,c,d,_color,surface,uv){
    if(surface!=='foliage')return
    assert.ok(uv?.length===8,'hedge requires per-corner UVs')
    const face=[a,b,c,d]
    const key=(i:number)=>face[i].map(v=>Math.round(v*1e5)).join(',')
    // The side walls start below the soil. Each foot must touch the
    // next wall including the two ends. The near cap folds vertically
    // with constant U, while the crown projects onto horizontal ground.
    const wall=a[1]<.4
    if(wall)for(const i of [0,1])floor.set(key(i),(floor.get(key(i))??0)+1)
    for(let i=0;i<4;i++){
      const j=(i+1)%4,p=face[i],q=face[j]
      const u=uv[2*i],v=uv[2*i+1]
      const span=Math.hypot(p[0]-q[0],p[2]-q[2])
      assert.ok(span<(detail?.68:1.86),'skewed hedge cross section')
      const ratio=Math.hypot(u-uv[2*j],v-uv[2*j+1])/Math.hypot(span,p[1]-q[1])
      assert.ok(ratio>1.5&&ratio<2.45,'stretched leaf texture '+ratio)
      if(wall||uv[0]===uv[2])continue
      const at=key(i),previous=canopy.get(at)
      if(previous){
        assert.ok(Math.hypot(u-previous[0],v-previous[1])<1e-6,'leaf seam '+at)
        joins++
      }else canopy.set(at,[u,v])
    }
  }},detail)
  assert.ok(floor.size>90&&[...floor.values()].every(n=>n===2),'open or duplicate hedge wall')
  assert.ok(joins>300,'missing crown')
  console.log('Hedge floor corners and shared UVs',detail,floor.size,joins)
}

// Check the photographed edge picks against the actual ground mesh.
// A numerically correct texture projected behind grass, a sign or a
// second coplanar road would not identify the right exposed surface.
function checkCourses(node:T.Object3D){
  assert.equal(courses.level,tiles)
  const {eye,aim,fov,roll}=views.artPassage
  const camera=new T.PerspectiveCamera(fov,1280/856,.13,4700)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.rotateZ(T.MathUtils.degToRad(roll??0))
  camera.updateMatrixWorld()
  const ray=new T.Raycaster()
  let checked=0,peak=0
  for(const cross of [true,false]){
    const picks=cross?courses.cross:courses.return
    for(const [t,lo,hi] of picks)for(const p of [lo,hi]){
      const [u,v]=cross?[t,p]:[p,t]
      ray.setFromCamera(new T.Vector2(u/640-1,1-v/428),camera)
      const hit=ray.intersectObject(node,true)[0]
      assert.equal(hit?.object.name,'paving','inlay covered at '+[u,v])
      const {x,y,z}=hit.point
      assert.ok(Math.abs(y-tiles)<.0001)
      const offset=cross?x-courses.crossX-courses.crossSlope*(z-courses.crossZ):
        z-courses.returnZ-courses.returnSlope*(x-courses.returnX)
      const width=cross?courses.crossWidth:courses.returnWidth
      peak=Math.max(peak,Math.abs(Math.abs(offset)-width*.5))
      checked++
    }
  }
  assert.equal(checked,32)
  assert.ok(peak<.022,'inlay edge displacement '+peak)
  console.log('Art entrance inlay picks and peak displacement (m)',checked,peak.toFixed(4))
}

function inspect(detail:boolean,boxes:T.Box3[],ground:Ground){
  checkHedge(detail)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  artCourt(batch,detail)
  const node=batch.build('w604434193')
  node.updateMatrixWorld()
  try{
    checkCourses(node)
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
    return casts+checkVerge(node,ground)
  }finally{
    release(node)
    mat.dispose()
  }
}

export function checkArtCourt(ground:Ground){
  // Keep both the first-person eye and the soles on the raised tile.
  for(const [x,z] of [[-588,185.8],[-582,185.3],[-577,184.29],[-574,183.64],
    [-567,183.42],[-562,183.12],[-557,183.12],[-554,183.74],[-547.68,185.98]]){
    assert.equal(gallerySurface(x,z),'paving')
    assert.equal(ground.at(x,z),tiles,'gallery walk '+[x,z])
  }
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
  const rays=inspect(true,boxes,ground)
  assert.equal(inspect(false,boxes,ground),rays)
  console.log('Art display and verge:',rays,'rays per mesh and',boxes.length,'walking positions')
}
