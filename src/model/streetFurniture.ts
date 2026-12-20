import layout from '../../data/street-furniture.json'
import type {Point,Polygon} from '../core/types'
import {frame} from './api'

export type Fixture=[number,number,number]
const decode=([x,z,angle]:number[]):Fixture=>[x/100,z/100,angle/1000]
export const seats=layout.seats.map(decode),lamps=layout.lamps.map(decode)
export const roadBulb=([x,z,yaw]:Fixture)=>frame([x,z],yaw).p(.84,6.01,0)
export const benchHalf=.92,benchFront=.261,benchBack=-.294,lightBase=.188

/** Obstacles are available even if an optional nearby shrub fails to load.
 * The walking capsule adds its own clearance, including at the ends. */
export function* furnitureObstacles():Generator<Polygon>{
  for(const [x,z,yaw] of seats){
    const {q}=frame([x,z],yaw)
    yield [[q(-benchHalf,benchBack),q(benchHalf,benchBack),
      q(benchHalf,benchFront),q(-benchHalf,benchFront)]]
  }
  for(const [x,z] of lamps){
    const ring:Point[]=Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4
      return [x+lightBase*Math.cos(a),z+lightBase*Math.sin(a)]
    })
    yield [ring]
  }
}
