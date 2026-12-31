import layout from '../../data/street-furniture.json'
import type {Point,Polygon} from '../core/types'
import {lanePoint,lawnGrade,westLane} from './westLanePlan'
import {frame} from './api'
import {eastHead,eastReach,isEastPole} from './eastFixtures'

export type Fixture=[number,number,number]
const decode=([x,z,angle]:number[]):Fixture=>[x/100,z/100,angle/1000]
export const woodLamps=layout.wood.map(decode),woodHead=5.36
export const avenueLamps=layout.lamps.map(decode)
export const seats=layout.seats.map(decode),lamps=[...avenueLamps,...woodLamps]
const byPosition=([x,z]:Fixture)=>Math.round(x*100)*1e6+Math.round(z*100)
const inWood=new Set(woodLamps.map(byPosition))
export const isWoodLamp=(f:Fixture)=>inWood.has(byPosition(f))
export const roadBulb=(fixture:Fixture)=>{
  const [x,z,yaw]=fixture,{p}=frame([x,z],yaw)
  if(isWoodLamp(fixture))return p(0,woodHead,0)
  return isEastPole(fixture)?p(eastReach,eastHead,0):p(.84,6.01,0)
}
export const benchHalf=.92,benchFront=.261,benchBack=-.294,lightBase=.188

// Around the West 6 bend the lawn stands higher than the other
// verge surfaces. Keep 7 cm of the concrete block below the grass.
const bench=lanePoint(westLane.bench[0],westLane.bench[1])
export const benchRise=(x:number,z:number)=>
  Math.hypot(x-bench[0],z-bench[1])<.01?lawnGrade(bench)-.07:0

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
