import {strict as assert} from 'node:assert'
import type {Campus} from '../src/core/types'
import type {Plant} from '../src/world/planting'
import {thirdPlan,thirdId} from '../src/core/eastThirdPlan'
import {thirdView,binStart,binStep,perRow,streetBins,streetRows,facingEdges} from '../src/world/thirdView'

export function checkStreetGlass(data:Campus,plants:Plant[]){
  const byId=new Map(data.buildings.map(b=>[b.id,b]))
  const wing=thirdPlan(byId.get(thirdId)!.plan[0])
  const map=thirdView(data,plants),{height,width,data:pixels}=map.image
  const view=(i:number,k:number)=>Array.from(pixels.slice(4*(i+k*width),4*(i+1+k*width)))
  assert.equal(width,streetBins)
  assert.equal(height,perRow*streetRows.length+2)
  const equal=(a:number[],b:number[])=>a.every((v,j)=>Math.abs(v-b[j])<.0001)
  for(const [i,[key,edge]] of facingEdges.entries()){
    const [u,v,du,dv]=view(i,height-2),b=byId.get(key)!,r=b.plan[0]
    assert.ok(equal(wing.q(u,v),r[edge])&&equal(wing.q(u+du,v+dv),r[(edge+1)%r.length]))
    assert.ok(equal(view(i,height-1),[b.height,b.floors,+(key==='w914373394'),wing.width/23]))
  }
  const seen=new Set<string>()
  let interceptions=0,missed=0
  for(let row=0;row<streetRows.length;row++){
    const trees=new Map<string,number[]>()
    const walk=(i:number)=>Array.from({length:perRow},(_,k)=>view(i,row*perRow+k))
    for(let i=0;i<width;i++)for(const stem of walk(i)){
      if(!stem[2])continue
      const name=stem.join('/')
      if(trees.has(name))continue
      const [u,v,h,k]=stem,[x,z]=wing.q(u,v)
      assert.ok(plants.some(p=>equal([x,z,h,k],p)),'unmatched tree '+stem)
      trees.set(name,stem)
      seen.add(name)
    }
    // Aim from every bay through each actual stem in the three rows.
    // Include oblique views up to about 72 degrees from the normal.
    for(let j=0;j<23;j++)for(const stem of trees.values()){
      const at=(j+.5)*wing.width/23
      const slope=(stem[0]-at)/(stem[1]-.045)
      if(Math.abs(slope)>3)continue
      const u=at+slope*(streetRows[row]-.045)
      const bin=Math.floor((u-binStart)/binStep)
      interceptions++
      if(bin<0||bin>=width||!walk(bin).some(t=>equal(t,stem)))missed++
    }
  }
  // Include the tree at the diagonal entrance. Its image must follow
  // the planting after the trunk is moved off the path.
  const corner=wing.q(-.24,7.61)
  assert.ok([...seen].some(name=>{
    const [u,v,h]=name.split('/').map(Number)
    const [x,z]=wing.q(u,v)
    return Math.abs(h-8.8)<.01&&Math.hypot(x-corner[0],z-corner[1])<.08
  }))
  assert.equal(seen.size,47)
  assert.equal(interceptions,817)
  assert.equal(missed,0)
  console.log('East Three reflections',pixels.byteLength,'bytes',seen.size,'stems',interceptions,'rays',missed,'misses')
  map.dispose()
}
