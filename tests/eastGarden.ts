import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inside,touches} from '../src/core/geometry'
import type {Campus,Point} from '../src/core/types'
import type {Plant} from '../src/world/planting'
import {eastGarden} from '../src/model/eastGarden'
import {planting} from '../data/east-court.json'
import {lamps} from '../data/street-furniture.json'

/** Compare the rendered rows to the grid-snapped inner loops. Include
 * the whole face in the clearance check so a long span can't cross a trunk. */
export function checkEastGarden(data:Campus,trees:Plant[]){
  const beds=data.areas.filter(a=>a.id==='east-rim').map(a=>[a.plan[1]])
  const index=([x,z]:number[])=>beds.findIndex(b=>inside([x,z],b))
  const stems=trees.filter(t=>index(t)>=0)
  const posts=lamps.map(([x,z])=>[x/100,z/100]).filter(p=>index(p)>=0)
  assert.equal(beds.length,8)
  assert.equal(stems.length,10)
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
