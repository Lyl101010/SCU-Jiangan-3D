import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inside,touches} from '../src/core/geometry'
import type {Campus,Point} from '../src/core/types'
import {plantRoots,canopyProfile,crownScale,type Plant} from '../src/world/planting'
import {eastCrown} from '../src/world/eastCrown'
import {supports} from '../src/model/eastStakes'
import {eastTrees,eastTree,courtWall} from '../src/model/eastCourtPlan'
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
  assert.equal(seen.size,32)
  assert.equal(eastTrees.length,32)
  assert.deepEqual([0,1,2].map(k=>eastTrees.filter(t=>t.band===k).length),[13,12,7])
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
  assert.equal(beds.length,9)
  assert.equal(stems.length,11)
  for(const [x,z] of stems)assert.equal(eastTree(x,z)?.soil,planting.soil)
  assert.equal(posts.length,3)
  const braces=supports()
  assert.equal(braces.length,stems.length)
  const low=beds.map(()=>[] as Point[])
  for(const {u,v,h,r,soil,feet} of braces){
    const [x,z]=courtWall.q(u,v),id=index([x,z])
    const t=eastTree(x,z)!
    assert.ok(id>=0&&soil===planting.soil&&h+.083<soil+.394*t.height)
    assert.ok(r>t.height*t.width*.019)
    assert.equal(feet.length,3)
    // Verify the three feet straddle the trunk and are on the bed.
    assert.ok(inside([u,v],[feet.map(([du,dv])=>[u+du,v+dv])]))
    for(const [du,dv] of feet){
      const d=Math.hypot(du,dv)
      const fraction=(.7-soil+.041)/(h-soil+.041)
      const end=1-(1-(r+.009)/d)*fraction
      for(let j=0;j<=10;j++){
        const scale=1+(end-1)*j/10
        const at=courtWall.q(u+du*scale,v+dv*scale)
        assert.equal(id,index(at))
        low[id].push(at)
      }
    }
  }
  const tile=JSON.parse(readFileSync('public/data/tiles/0_-2.json','utf8'))
  assert.ok(tile.plants.every((p:Plant)=>index(p)<0),'duplicate hedge sprites')
  for(const detail of [true,false]){
    let triangles=0,soil=0,lowest=1,tallest=0,stakes=0,wraps=0
    const contacts=braces.flatMap(({u,v,feet})=>[
      courtWall.q(u,v),...feet.map(([du,dv])=>courtWall.q(u+du,v+dv))
    ])
    const shaded=new Set<number>(),sections=beds.map(()=>0)
    eastGarden({quad(a,b,c,d,_,key,uv){
      if(key==='wood'||key==='metal'){
        const id=index([a[0],a[2]])
        assert.ok(id>=0&&[a,b,c,d].every(([x,y,z])=>y>.003&&index([x,z])===id))
        if(key==='wood')stakes+=2
        else wraps+=2
        return
      }
      triangles+=2
      assert.equal(key,'foliage')
      if(!uv){
        if([a,b,c,d].every(p=>p[1]===planting.soil))soil++
        else{
          assert.ok(detail&&[a,b,c,d].every(([x,y,z])=>index([x,z])>=0&&y>.06&&y<.095))
          // The centre of the dark patch stays at the actual root or
          // just inside a sloping foot, between soil and the nearest cuff.
          const j=contacts.findIndex(([x,z])=>Math.hypot(a[0]-x,a[2]-z)<.045)
          if(j>=0&&a[1]>planting.soil)shaded.add(j)
        }
        return
      }
      const ring=[a,b,c,d].map(([x,y,z]):Point=>{
        lowest=Math.min(lowest,y)
        tallest=Math.max(tallest,y)
        return [x,z]
      })
      const id=index(ring[0])
      assert.ok(id>=0&&ring.every(p=>index(p)===id),'shoot outside curb')
      sections[id]++
      for(const at of low[id])assert.ok(!touches(at,[ring],.04),'stake inside clipped hedge')
      for(const [x,z] of stems)assert.ok(!touches([x,z],[ring],.34),'tree clearance')
      for(const [x,z] of posts)assert.ok(!touches([x,z],[ring],.40),'lamp clearance')
    }},detail)
    assert.equal(shaded.size,detail?44:0)
    assert.equal(stakes,detail?528:0)
    assert.equal(wraps,detail?660:0)
    assert.equal(soil,beds.length*(detail?3:1))
    if(detail)sections.forEach((n,i)=>{
      // East 4 has a short bed either side of the entrance. Preserve leaf
      // density while keeping the full minimum on the other seven.
      const u=beds[i][0].map(p=>courtWall.local(p)[0])
      const extent=Math.max(...u)-Math.min(...u)
      assert.ok(n>=Math.min(411,62.5*extent),'sparse hedge '+i)
    })
    else {
      // Five sides and two closing quads at either end of each row.
      assert.equal(sections.reduce((a,b)=>a+b),21*9)
      assert.ok(sections.every(n=>n===18||n===27||n===36))
    }
    assert.ok(lowest<=planting.soil&&lowest>.05)
    assert.ok(tallest>=.59&&tallest<.69)
    assert.ok(triangles<=(detail?8894:396))
    console.log('Garden beds',detail?'near':'far',triangles,'triangles, limits',lowest,tallest)
  }
}
