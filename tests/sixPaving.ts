import {strict as assert} from 'node:assert'
import * as T from 'three'
import {Triangles,inside,nearSegment} from '../src/core/geometry'
import {views} from '../src/core/views'
import type {Campus,Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {residenceGrid,sixSlabs} from '../src/world/eastSlabs'

/** Sample the baked UVs at the projected long joints in SCU 2837 image 4.
 * Include the canvas transform, so rotating the shared map is detectable. */
export function checkSixPaving(data:Campus,ground:Ground){
  const campus=data.areas.find(a=>a.layer==='campus')!.plan
  const apron=data.areas.filter(a=>a.id==='east-setts'&&a.plan[0][0][0]<156)
  assert.equal(apron.length,1)
  const check=(q:Point,margin:number)=>{
    assert.ok(inside(q,campus))
    for(const ring of campus)for(let i=0;i<ring.length;i++){
      assert.ok(!nearSegment(...q,ring[i],ring[(i+1)%ring.length],margin))
    }
  }
  for(const q of apron[0].plan[0])check(q,.52)
  const faces=new Triangles()
  sixSlabs(faces,apron[0])
  assert.equal(faces.indices.length,6)
  const mesh=new T.Mesh(faces.bake(),new T.MeshBasicMaterial())
  const camera=(id:'eastSixExit'|'eastSixDoors')=>{
    const {eye,aim,fov,roll}=views[id]
    const c=new T.PerspectiveCamera(fov,409/273,.1,300)
    c.position.fromArray(eye)
    c.lookAt(...aim)
    c.rotateZ(T.MathUtils.degToRad(roll))
    c.updateMatrixWorld()
    return c
  }
  const doors=camera('eastSixDoors'),exit=camera('eastSixExit')
  const {span,rotation,columns}=residenceGrid
  const m=new T.Matrix3().setUvTransform(0,0,1/span,1/span,rotation,0,0)
  const sample=(x:number,y:number,c=doors)=>{
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(x/204.5-1,1-y/136.5),c)
    const hit=ray.intersectObject(mesh)[0]
    assert.ok(hit?.uv)
    const {point,uv}=hit
    check([point.x,point.z],2.7)
    assert.ok(Math.abs(point.y-.056)<1e-6)
    assert.equal(ground.at(point.x,point.z),.056)
    return uv.applyMatrix3(m).x*columns
  }
  // Image 3 shows only a narrow band of paving under the last riser.
  for(const x of [281,336,396])sample(x+.5,272.5,exit)
  let sum=0,n=0,peak=0
  for(const [y,xs] of [
    [240,[null,null,84,107,129,151,null,null,220,null,264,287]],
    [245,[null,51,75,99,121,145,168,null,null,null,264,null,313,null,362,387]],
    [250,[20,42,66,91,114,139,163,186,213,null,264,289,314,340,366,392]],
    [260,[null,21,48,74,101,126,154,180,208,235,263,290,318,347,374,403]],
    [266,[null,8,37,63,92,120,148,176,204,233,262,292,321,350,380]],
    [272,[null,null,25,54,83,113,142,172,201,231,262,292,323,354,385]]
  ] as const){
    xs.forEach((x,j)=>{
      if(x===null)return
      // Horizontal coordinate on this plane is fractional linear in x.
      // The adjacent pixel gives the local number of joints per pixel.
      const a=sample(x+.5,y+.5),b=sample(x+1.5,y+.5)
      const dx=(a-(j-10))/(b-a)
      sum+=dx*dx
      peak=Math.max(peak,Math.abs(dx))
      n++
    })
  }
  const rms=Math.sqrt(sum/n)
  assert.ok(rms<1.9&&peak<6.3,'East Six paving alignment '+[rms,peak])
  mesh.geometry.dispose()
  mesh.material.dispose()
  console.log('East Six paving',{n,rms:+rms.toFixed(2),peak:+peak.toFixed(2)})
}
