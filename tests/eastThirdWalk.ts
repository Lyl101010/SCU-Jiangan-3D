import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Point} from '../src/core/types'
import {thirdPlan,thirdId} from '../src/core/eastThirdPlan'
import {signedArea,Triangles} from '../src/core/geometry'
import {thirdSlabs} from '../src/world/eastSlabs'
import type {Plant} from '../src/world/planting'
import type {Ground} from '../src/navigation/ground'
import spec from '../data/east-third-walk.json'
import {views} from '../src/core/views'

export function checkThirdWalk(data:Campus,ground:Ground,trees:Plant[]){
  assert.equal(thirdId,spec.building)
  const wall=data.buildings.find(b=>b.id===thirdId)!.plan[0]
  const {q}=thirdPlan(wall)
  const asphalt=new Triangles(),light=new Triangles()
  const parts=data.areas.filter(a=>a.id.startsWith('third-'))
  assert.deepEqual(parts.map(a=>a.id),spec.surfaces.map(([id])=>id))
  const expected=[464.93,374.01,406.82]
  for(const [i,a] of parts.entries()){
    assert.equal(a.layer,'path')
    assert.equal(a.plan.length,1)
    assert.ok(Math.abs(Math.abs(signedArea(a.plan[0]))-expected[i])<.02)
  }
  thirdSlabs(asphalt,light,data.areas,wall)
  const material=new T.MeshBasicMaterial()
  const meshes=[asphalt,light].map(g=>new T.Mesh(g.bake(),material))
  for(const [id,u,v] of [['eastThirdAisle',95,17.9],['eastThirdWalk',9,4.3]] as const){
    const {eye:[x,y,z]}=views[id]
    assert.ok(Math.hypot(x-q(u,v)[0],z-q(u,v)[1])<.002)
    assert.equal(ground.at(x,z),.075)
    assert.ok(Math.abs(y-ground.at(x,z)!-1.64)<.001)
  }
  let hits=0,steps=0
  const ray=new T.Raycaster()
  for(const [index,v] of [[0,2.3],[0,3.16],[0,4.25],[0,6.17],[1,6.37],[1,9.2],[1,15.75],[1,17.4],[1,19.28]]){
    // Three lines reach the diagonal joint beyond the north-west
    // corner. At v=3.16 the old path ran through a tree at u=-1.98.
    const start=v>6.29&&v<10?6.5:v>15?4.7:v<5?-2.85:0
    const end=index===0?99.95:99.6
    for(const reverse of [false,true]){
      const n=Math.round((end-start)/.105)
      let position=q(reverse?end:start,v)
      for(let i=0;i<=n;i++){
        const u=start+(reverse?1-i/n:i/n)*(end-start)
        const [x,z]=q(u,v)
        assert.equal(ground.at(x,z),.075,'paving height '+[u,v])
        position=ground.move(position,x-position[0],z-position[1])
        assert.ok(Math.hypot(position[0]-x,position[1]-z)<1e-6,'slip at '+[u,v])
        steps++
        if(reverse||i%7)continue
        ray.set(new T.Vector3(x,1,z),new T.Vector3(0,-1,0))
        const hit=ray.intersectObjects(meshes)
        assert.equal(hit.length,1,'seam at '+[u,v])
        assert.equal(hit[0].object,meshes[index])
        assert.ok(Math.abs(hit[0].point.y-.074)<1e-5)
        hits++
      }
    }
  }
  // A shared edge appears twice in opposite directions and has no lip.
  const lengths=[0,0]
  for(let i=0;i<light.positions.length-11;i+=3){
    const [x,h,z,a,b,c]=light.positions.slice(i,i+6)
    if(h!==0&&h!==.079)continue
    assert.equal(h,b)
    const d=Math.hypot(a-x,c-z)
    assert.ok(d>.05)
    lengths[+(h>0)]+=d
    assert.equal(light.positions[i+7],.074)
    i+=9
  }
  assert.ok(Math.abs(lengths[1]-123.04)<.03,'curb joins '+lengths)
  const tree=(p:Point)=>trees.find(([x,z])=>Math.hypot(x-p[0],z-p[1])<.08)
  for(const [x,z,u,v] of spec.move){
    assert.ok(!tree([x,z]))
    const placed=tree(q(u,v))!
    assert.ok(placed)
    assert.equal(ground.at(placed[0],placed[1]),null)
  }
  assert.equal(ground.at(136.8,-437.9),.075)
  assert.deepEqual(tree(q(-.24,7.61))?.slice(2),[8.8,0])
  for(const [u,v,h,k] of spec.new)assert.deepEqual(tree(q(u,v))?.slice(2),[h,k])
  for(const m of meshes)m.geometry.dispose()
  material.dispose()
  console.log('East 3 footpaths',steps,'walk samples,',hits,'top rays, exposed and curb m',lengths.map(n=>n.toFixed(2)))
}
