import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {inside} from '../src/core/geometry'
import {lakeLevel} from '../src/core/elevation'
import type {Campus,Point,Polygon} from '../src/core/types'
import {bankMesh} from '../src/model/bankSurface'
import {shoreSlopes,shoreHeight} from '../src/model/shore'
import type {Ground} from '../src/navigation/ground'
import {plantBase,type Plant} from '../src/world/planting'

/** Compare the indexed, Float32 geometry with the continuous walking
 * surface, the separate clipped base plane, and the plant root heights. */
export function checkBanks(data:Campus,ground:Ground,trees:Plant[]){
  const strips=shoreSlopes(data)
  assert.equal(strips.length,12)
  const water=data.areas.find(a=>a.id==='r9454822')!.plan
  const flat:Polygon[]=JSON.parse(readFileSync('public/data/earth.json','utf8'))
  const cover=data.areas.filter(a=>a.layer==='wood'||a.layer==='grass').map(a=>a.plan)
  const within=(p:Point,g:Polygon[])=>g.some(plan=>inside(p,plan))
  const mat=new T.MeshBasicMaterial()
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  const slopes=strips.map(strip=>new T.Mesh(bankMesh(strip).bake(),mat))
  let cells=0,walk=0,steep=0,wet=0,landed=0,cut=0,turf=0,cap=0,max=0,belowGrade=0
  let higher=0
  for(const [i,mesh] of slopes.entries()){
    const {position,normal}=mesh.geometry.attributes
    const indices=mesh.geometry.index!.array
    const points=strips[i].sections
    assert.equal(position.count,points.length*points[0].length)
    assert.equal(indices.length,6*(points.length-1)*(points[0].length-1))
    for(let j=0;j<position.count;j++){
      assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,j).length()-1)<.0001)
    }
    const read=(k:number)=>new T.Vector3().fromBufferAttribute(position,indices[k])
    for(let j=0;j<indices.length;j+=3){
      const a=read(j),b=read(j+1),c=read(j+2)
      const n=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a))
      assert.ok(n.y>0&&n.lengthSq()>1e-10,'bank face '+i+'/'+j)
      const {x,y,z}=a.add(b).add(c).multiplyScalar(1/3)
      const level=shoreHeight(x,z)
      assert.ok(level!==undefined&&level+.011>=y,'missing bank triangle '+i+'/'+j)
      cells++
      if(level-y>.011){higher++;continue} // higher deck or path
      const standing=ground.at(x,z)
      if(level<-.25){
        if(standing===null)steep++
        else assert.ok(standing>=0&&inside([x,z],water),'unprotected steep bank '+[x,y,z,standing])
      }else if(standing!==null&&Math.abs(standing-level)<.008)walk++
      if(y>lakeLevel+.04&&y<-.069&&!inside([x,z],water)){
        assert.ok(!within([x,z],flat),'flat ground above bank '+[x,y,z])
        cut++
        assert.ok(!within([x,z],cover),'flat grass above bank '+[x,y,z])
        turf++
      }
    }
    for(let j=1;j+1<points.length;j++){
      const row=points[j]
      const [x,y,z]=row[0]
      assert.ok(y<lakeLevel)
      if(inside([x,z],water))wet++
      const last=row.at(-1)!
      if(within([last[0],last[2]],flat))cap++
    }
  }
  for(const [x,z] of trees){
    const top=shoreHeight(x,z)
    if(top===undefined)continue
    ray.set(new T.Vector3(x,4,z),down)
    const hit=ray.intersectObjects(slopes,false)[0]
    if(!hit)continue
    const y=plantBase(x,z)
    if(y<0)belowGrade++
    max=Math.max(max,Math.abs(y-hit.point.y))
    landed++
  }
  console.log('Bank triangles',cells,'walk',walk,'steep',steep,'clip',cut,turf,'overlap',higher,
    'water and land joints',wet,cap,'trees',landed,belowGrade,'delta',max.toFixed(5))
  assert.equal(cells,8688)
  assert.equal(higher,0)
  assert.ok(wet===350&&cap===350&&steep>3200&&walk>4700&&cut>2800)
  assert.ok(max<.001&&landed>=210&&belowGrade>60)
  for(const m of slopes)m.geometry.dispose()
  mat.dispose()
}
