import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Campus,Point,Polygon} from '../src/core/types'
import {Triangles,signedArea,inside} from '../src/core/geometry'

/** Check actual indices. Valid GIS rings alone do not guarantee that
 * triangulation leaves the courtyard open or covers the entire verge. */
export function checkSurfaces(data:Campus){
  const earth:Polygon[]=JSON.parse(readFileSync('public/data/earth.json','utf8'))
  let triangles=0,covered=0,holed=0,maxError=0
  const test=(plan:Polygon,id:string)=>{
    const expected=plan.reduce((s,r,i)=>s+(i?-1:1)*Math.abs(signedArea(r)),0)
    const mesh=new Triangles()
    mesh.face(plan,.079,0xffffff)
    const pts=mesh.positions,ix=mesh.indices
    const at=(k:number):Point=>[pts[k*3],pts[k*3+2]]
    let total=0
    for(let i=0;i<ix.length;i+=3){
      const a=at(ix[i]),b=at(ix[i+1]),c=at(ix[i+2])
      const area=Math.abs(signedArea([a,b,c]))
      const centre:Point=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]
      if(area>.000001)assert.ok(inside(centre,plan),id+' triangle outside surface at '+centre)
      total+=area
      triangles++
    }
    if(plan.length>1)holed++
    const error=Math.abs(total-expected)
    assert.ok(error<.0001,id+' triangle area error '+error)
    maxError=Math.max(maxError,error)
    covered++
  }
  for(const a of [...data.areas,...data.buildings])test(a.plan,a.id)
  for(const p of earth)test(p,'earth')
  assert.ok(holed>10)
  console.log('Surface triangulation',covered,'plans',holed,'with holes',triangles,'triangles, max m²',maxError.toExponential(2))
}
