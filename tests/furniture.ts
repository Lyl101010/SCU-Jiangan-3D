import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {frame} from '../src/model/api'
import type {Ground} from '../src/navigation/ground'
import type {Props} from '../src/world/planting'

/** Check the backs, both ends and the ground under each generated seat.
 * Terrain includes parts outside the source polygons such as steps,
 * bridge planting beds and the covered edges of the market. */
export function checkFurniture(ground:Ground){
  const read=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'))
  let seats=0,lamps=0,points=0,maximum=0
  for(const key of read('cells') as string[]){
    const props:Props=read('tiles/'+key)
    const test=(x:number,z:number)=>{
      const floor=ground.at(x,z)
      assert.ok(floor!==null&&Math.abs(floor)<.105,'obstructed fixture at '+[x,z]+' ground '+floor)
      maximum=Math.max(maximum,Math.abs(floor))
      points++
    }
    for(const [x,z,yaw] of props.seats){
      const {q}=frame([x,z],yaw)
      for(const v of [-.414,0,.382])for(let i=0;i<=12;i++)test(...q((i/6-1)*1.04,v))
      seats++
    }
    for(const [x,z] of props.lamps){
      test(x,z)
      for(let i=0;i<8;i++)test(x+.189*Math.cos(i*Math.PI/4),z+.189*Math.sin(i*Math.PI/4))
      lamps++
    }
  }
  assert.equal(seats,482)
  assert.equal(lamps,146)
  console.log('Ground below street furniture',seats,'seats',lamps,'lamps',points,'probes, max rise',maximum.toFixed(3))
}
