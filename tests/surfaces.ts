import assert from 'node:assert/strict'
import {roadPaint} from '../src/world/roadPaint'
import {readFileSync} from 'node:fs'
import type {Campus,Point,Polygon} from '../src/core/types'
import {riverCut} from '../src/world/riverCut'
import {Triangles,signedArea,inside} from '../src/core/geometry'

/** Check actual indices. Valid GIS rings alone do not guarantee that
 * triangulation leaves the courtyard open or covers the entire verge. */
export function checkSurfaces(data:Campus){
  const {stripes,marking}=roadPaint(data.paint)
  const {position,uv}=stripes.attributes
  assert.equal(position.count,4*data.paint.length)
  for(const [i,[x,z,u,v,kind]] of data.paint.entries()){
    const width=[.12,.143,.49][kind%3]
    for(let c=0;c<4;c++){
      const k=4*i+c,end=c===1||c===2
      // Subtracting the shader's offset must find the original axis.
      assert.ok(Math.abs(2*Math.hypot(uv.getX(k),uv.getY(k))-width)<1e-6)
      assert.ok(Math.abs(position.getX(k)-uv.getX(k)-(end?u:x))<.0001)
      assert.ok(Math.abs(position.getZ(k)-uv.getY(k)-(end?v:z))<.0001)
      assert.ok(Math.abs(position.getY(k)-(kind>=3?.144:.061))<1e-6)
    }
  }
  console.log('Road paint widths, centres and heights',position.count,'vertices')
  stripes.dispose()
  marking.dispose()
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
    return total
  }
  for(const a of [...data.areas,...data.buildings])test(a.plan,a.id)
  const bridges=data.areas.filter(a=>a.id==='roaddeck')
  let asphalt=0,marks=0
  const roads:Polygon[]=[]
  for(const a of bridges){
    assert(a.layer==='bridge'&&a.deck)
    let total=0
    for(const road of a.deck.road){
      const area=test(road,'deck asphalt')
      total+=area;asphalt+=area
      roads.push(road)
    }
    for(const edge of a.deck.stone)total+=test(edge,'deck margin')
    const ground=a.plan.reduce((n,r,i)=>n+(i?-1:1)*Math.abs(signedArea(r)),0)
    assert(Math.abs(ground-total)<.0001,'incomplete crossing')
  }
  assert.equal(bridges.length,11)
  assert(Math.abs(asphalt-8167.691)<.01)
  for(const [x,z,u,v,style] of data.paint){
    if(style<3)continue
    const n=Math.ceil(Math.hypot(u-x,v-z)/.25)
    const scale=[.06,.0715,.245][style%3]/Math.hypot(u-x,v-z)
    for(let i=0;i<=n;i++)for(const s of [-scale,scale]){
      const point:Point=[x+(u-x)*i/n+(v-z)*s,z+(v-z)*i/n-(u-x)*s]
      assert(roads.some(plan=>inside(point,plan)),'paint outside asphalt '+point)
    }
    marks++
  }
  assert(marks>0)
  console.log('Decks',bridges.length,'asphalt',asphalt.toFixed(2),'m², painted lines',marks)
  const landArea=earth.reduce((a,p)=>a+test(p,'earth'),0)
  const outside:Polygon[]=JSON.parse(readFileSync('public/data/context.json','utf8')).water
  const field=riverCut(earth,outside)
  const dry=field.reduce((a,p)=>a+test(p,'outer soil'),0)
  const wet=outside.reduce((a,p)=>a+test(p,'outside river'),0)
  assert.equal(outside.length,14)
  assert(Math.abs(landArea-dry-wet)<.001&&wet>188000)
  for(const [ring] of outside)for(const point of ring)
    assert(inside(point,earth[0]),'outer bank beyond the plain')
  console.log('District water insets',outside.length,'channels',wet.toFixed(2),'m²')
  assert.ok(holed>10)
  console.log('Surface triangulation',covered,'plans',holed,'with holes',triangles,'triangles, max m²',maxError.toExponential(2))
}
