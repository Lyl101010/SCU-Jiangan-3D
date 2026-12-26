import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inside,touches} from '../src/core/geometry'
import type {Campus,Point} from '../src/core/types'
import {plantRoots,canopyProfile,crownScale,type Plant} from '../src/world/planting'
import {eastCrown} from '../src/world/eastCrown'
import {eastTrees,eastTree} from '../src/model/eastCourtPlan'
import {eastGarden} from '../src/model/eastGarden'
import {planting} from '../data/east-court.json'
import {lamps} from '../data/street-furniture.json'

function checkSaplings(data:Campus,trees:Plant[]){
  const root=plantRoots(data),seen=new Set()
  for(const [x,z,h,k] of trees){
    const t=eastTree(x,z)
    if(!t)continue
    assert.deepEqual([x,z,h,k],[t.x,t.z,t.height,4])
    assert.ok(!seen.has(t))
    seen.add(t)
    assert.equal(root(x,z),t.soil)
    assert.equal(crownScale(x,z),t.width)
    assert.equal(canopyProfile(x,z),t.width)
  }
  assert.equal(seen.size,12)
  assert.equal(eastTrees.length,12)
  const [limbs,tips]=eastCrown(),ends=new Set<string>()
  assert.equal(limbs.length%8,0)
  assert.equal(tips.length%4,0)
  assert.deepEqual(limbs.slice(0,3),[0,-60,0])
  const hash=(a:number[],i:number)=>a.slice(i,i+3).join()
  for(let i=0;i<limbs.length;i+=8){
    if(i)assert.ok(ends.has(hash(limbs,i)),'floating branch')
    assert.ok(limbs[i+1]<limbs[i+4]&&limbs[i+4]<=10200)
    assert.ok(limbs[i+6]>=limbs[i+7]&&limbs[i+7]>0)
    ends.add(hash(limbs,i+3))
  }
  for(let i=0;i<tips.length;i+=4){
    assert.ok(ends.has(hash(tips,i)),'unsupported leaf cluster')
    assert.ok(tips[i+1]>4800&&tips[i+1]<10100)
  }
  assert.ok(tips.length>=400&&tips.length<=600)
  console.log('East saplings',seen.size,'sites',limbs.length/8,'limbs',tips.length/4,'tips')
}

/** Compare the rendered rows to the grid-snapped inner loops. Include
 * the whole face in the clearance check so a long span can't cross a trunk. */
export function checkEastGarden(data:Campus,trees:Plant[]){
  checkSaplings(data,trees)
  const beds=data.areas.filter(a=>a.id==='east-rim').map(a=>[a.plan[1]])
  const index=([x,z]:number[])=>beds.findIndex(b=>inside([x,z],b))
  const stems=trees.filter(t=>index(t)>=0)
  const posts=lamps.map(([x,z])=>[x/100,z/100]).filter(p=>index(p)>=0)
  assert.equal(beds.length,8)
  assert.equal(stems.length,10)
  for(const [x,z] of stems)assert.equal(eastTree(x,z)?.soil,planting.soil)
  assert.equal(posts.length,2)
  const tile=JSON.parse(readFileSync('public/data/tiles/0_-2.json','utf8'))
  assert.ok(tile.plants.every((p:Plant)=>index(p)<0),'duplicate hedge sprites')
  for(const detail of [true,false]){
    let triangles=0,soil=0,lowest=1,tallest=0
    const sections=beds.map(()=>0)
    eastGarden({quad(a,b,c,d,_,key,uv){
      triangles+=2
      assert.equal(key,'foliage')
      if(!uv){soil++;assert.equal(a[1],planting.soil);return}
      const ring=[a,b,c,d].map(([x,y,z]):Point=>{
        lowest=Math.min(lowest,y)
        tallest=Math.max(tallest,y)
        return [x,z]
      })
      const id=index(ring[0])
      assert.ok(id>=0&&ring.every(p=>index(p)===id),'shoot outside curb')
      sections[id]++
      for(const [x,z] of stems)assert.ok(!touches([x,z],[ring],.34),'tree clearance')
      for(const [x,z] of posts)assert.ok(!touches([x,z],[ring],.40),'lamp clearance')
    }},detail)
    assert.equal(soil,beds.length)
    if(detail)assert.ok(sections.every(n=>n>410))
    else {
      // Five sides and two closing quads at either end of each row.
      assert.equal(sections.reduce((a,b)=>a+b),18*9)
      assert.ok(sections.every(n=>n===18||n===27))
    }
    assert.ok(lowest<=planting.soil&&lowest>.05)
    assert.ok(tallest>=.59&&tallest<.69)
    assert.ok(triangles<(detail?9000:400))
    console.log('Garden beds',detail?'near':'far',triangles,'triangles, limits',lowest,tallest)
  }
}
