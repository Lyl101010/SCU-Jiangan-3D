import assert from 'node:assert/strict'
import {inside} from '../src/core/polygon'
import type {Campus} from '../src/core/types'
import {canalAxis} from '../src/model/canalPlan'
import {lamps,seats} from '../src/model/streetFurniture'
import type {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'

export function checkCanalWood(data:Campus,ground:Ground,trees:Plant[]){
  const plan=data.areas.find(a=>a.id==='w953475816')!.plan
  const wood=trees.filter(([x,z])=>inside([x,z],plan))
  const links=[...seats,...lamps].filter(([x,z])=>inside([x,z],plan))
  assert.ok(links.length>=5)
  let nearest=Infinity,fixture=Infinity
  for(const [x,z] of wood){
    assert.equal(ground.at(x,z),null,'Missing tree collision at '+[x,z])
    for(let i=0;i<8;i++){
      const theta=i*Math.PI*.25
      assert.notEqual(ground.at(x+.74*Math.cos(theta),z+.74*Math.sin(theta)),null,
        'Blocked ground beside '+[x,z])
    }
    for(const [a,b] of links)fixture=Math.min(fixture,(a-x)**2+(b-z)**2)
    for(const [a,b] of wood)if(x!==a||z!==b)nearest=Math.min(nearest,(a-x)**2+(b-z)**2)
  }
  assert.ok(Math.sqrt(fixture)>1.7&&Math.sqrt(nearest)>3)
  // Check for gaps in each third independently. The full overhead
  // coverage test uses the actual atlas in check_canal_wood.py.
  const reached=[]
  for(const start of [-60,40,140]){
    let closed=0,samples=0
    for(let u=start;u<start+100;u+=3)for(let v=55;v<129;v+=3){
      const [x,z]=canalAxis.q(u,v)
      if(!inside([x,z],plan))continue
      samples++
      if(wood.some(([a,b,h,k])=>(a-x)**2+(b-z)**2<(h*(k===2?.21:.4))**2))closed++
    }
    assert.ok(samples>700&&closed>.72*samples,'Canopy gap at '+start)
    reached.push(Math.round(closed/samples*100))
  }
  // West of the mapped forest, the grass by the roundabout stays open.
  const verge=trees.filter(([x,z])=>{
    const [u,v]=canalAxis.local([x,z])
    return u> -124&&u< -82&&v>55&&v<91
  })
  assert.ok(verge.length<18)
  console.log('Canal wood',wood.length,'stems, min spacings',Math.sqrt(nearest).toFixed(2),
    Math.sqrt(fixture).toFixed(2),'m, canopy by third',reached,'verge',verge.length)
}
