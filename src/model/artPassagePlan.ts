import type {Polygon} from '../core/types'
import {touches} from '../core/geometry'
import {gallery} from '../../data/art-gallery.json'
import {east,green,join,spur} from './artLawnPlan'

export const {north,south,clearance}=gallery.portal
export const limit=gallery.roofLimit
export const paving=.119
export const spandrels=Array.from({length:8},(_,i)=>spur+.24+i*(east-spur-.49)/7)
export const ceilingRows=[north+3.18,south-3.18]
export const ceilingDrop=6.697
export const ceilingColumns=spandrels.slice(1).map((x,i)=>(spandrels[i]+x)*.5)
export const roofRail=limit+.12
export const eaves=south+.46
export const posts=Array.from({length:6},(_,i)=>eaves+.35+(213.41-eaves-.35)*i/5)
const rect=(x:number,u:number,a:number,b:number):Polygon=>[[[x,a],[u,a],[u,b],[x,b]]]
export const southernWall=rect(spur,east,south,join)
export const beams=rect(spur,east,north,south)

// The three barriers belong only to the roof. Real walls, trees and
// street furniture are still tested for both floors in the ordinary grid.
export const upperEdges=[
  rect(spur,east,limit,limit+.26),
  rect(spur,spur+.37,limit,south),
  rect(east-.21,east,limit,south)
]

export function passageFloor(x:number,z:number,from:number|undefined,radius:number){
  if(x<spur-radius||x>east+radius||z<north-radius||z>join)return
  if(from!==undefined&&from<2){
    if(z<=north+radius||z>=south-radius)return null
    return paving
  }
  if(z>south+radius)return
  for(const edge of upperEdges)if(touches([x,z],edge,radius))return null
  if(x>=spur&&x<=east)return z<limit?null:green
}
