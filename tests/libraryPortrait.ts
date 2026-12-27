import assert from 'node:assert/strict'
import * as T from 'three'
import {frameView,views} from '../src/core/views'

// Cover both edges of the portrait rule, common phone widths, and a
// tablet. The original SCU photograph remains the wide-screen reference.
const ratios=[.32,.38,390/844,.562,.76,.94,1.099]
function camera(ratio:number) {
  const view=frameView('library',ratio)!
  const c=new T.PerspectiveCamera(view.fov,ratio,.13,3000)
  c.position.fromArray(view.eye)
  c.lookAt(...view.aim)
  c.updateMatrixWorld()
  return c
}

export function libraryCrop(vertices:T.Vector3[]){
  const point=new T.Vector3()
  let left=0,right=0
  for(const ratio of ratios){
    const c=camera(ratio)
    for(const p of vertices){
      point.copy(p).project(c)
      left=Math.min(left,point.x)
      right=Math.max(right,point.x)
      assert.ok(Math.abs(point.y)<.65&&Math.abs(point.z)<1,'Library roof or entrance cropped')
    }
    assert.ok(left>-.94&&right<.94,'Library wings cropped at '+ratio)
  }
  assert.ok(right-left>1.75,'Library too small on phone')
  const ref=views.library
  assert.deepEqual(frameView('library',1024/682),ref)
  for(const ratio of [1.1,1.22,4/3,1.4,1.49]){
    const tablet=camera(ratio)
    assert.ok(Math.abs(tablet.projectionMatrix.elements[0]-camera(1.5).projectionMatrix.elements[0])<1e-7)
    assert.deepEqual(tablet.position.toArray(),ref.eye)
  }
  console.log('Library portrait extents',vertices.length,ratios.length,left.toFixed(3),right.toFixed(3))
}

export function clearOfQiming(root:T.Group){
  // A centre ray can miss the yellow wall while the wall hides the
  // whole left wing. Every vertex, including every instance, must be
  // outside one common plane of the library's camera frustum.
  const left=ratios.map(ratio=>{
    const c=camera(ratio)
    const m=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements
    // Clip coordinates left of the screen satisfy x + w < 0.
    return new T.Plane(new T.Vector3(m[0]+m[3],m[4]+m[7],m[8]+m[11]),m[12]+m[15]).normalize()
  })
  const vertex=new T.Vector3(),matrix=new T.Matrix4()
  let count=0,margin=Infinity
  root.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const p=mesh.geometry.getAttribute('position')
    for(let i=0;i<(mesh instanceof T.InstancedMesh?mesh.count:1);i++){
      if(mesh instanceof T.InstancedMesh){
        mesh.getMatrixAt(i,matrix)
        matrix.premultiply(mesh.matrixWorld)
      }else matrix.copy(mesh.matrixWorld)
      for(let j=0;j<p.count;j++){
        vertex.fromBufferAttribute(p,j).applyMatrix4(matrix)
        for(const plane of left)margin=Math.min(margin,-plane.distanceToPoint(vertex))
        count++
      }
    }
  })
  console.log('Qiming outside library portrait',count,margin.toFixed(3),'m')
  assert.ok(count>1000&&margin>.75,'Qiming A overlaps the library portrait')
}
