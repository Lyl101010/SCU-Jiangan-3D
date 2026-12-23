import {frame} from '../model/api'
import type {Building,Vec} from '../core/types'
import {lakeLevel} from '../core/elevation'
import {bridgeFrame} from '../model/axial'
import {qimingFrame} from '../model/qimingArcade'

// Pin the dot to the solid part of each arc. An elevated centroid
// can project above the eaves onto the next building in low views.
export function wingAnchor(b:Building):Vec{
  const r=b.plan[0],a=r[r.length-1]
  const front=frame(a,Math.atan2(a[1]-r[0][1],r[0][0]-a[0]))
  return b.id==='w604436543'?front.p(-6.35,b.height+.12,-25.55):front.p(-1.78,b.height+.12,-25.77)
}

// Cross-links sit between the two decks. The last anchor sits over the
// north deck near the library end, which also fits very narrow phones.
const bridge=[
  bridgeFrame.p(-148.65,4.2,0),bridgeFrame.p(-118.45,4.2,0),
  bridgeFrame.p(-78.05,3.2,0),bridgeFrame.p(-39.2,3.2,0),
  bridgeFrame.p(-25,3.2,-8.5)
]
const phoneBridge=bridge.slice(2)
const lake:Vec[]=[[-278,lakeLevel+.07,114],[-268,lakeLevel+.07,91],
  [-171,lakeLevel+.07,164],[-225,lakeLevel+.07,-21]]
// In portrait the lake between the library and the bridge is open,
// whereas trees screen the water to the north of the building.
const nearLake=[lake[2],lake[0],lake[1],lake[3]]
// Looking across the lake, the centre pin would cover the white dome
// and its support. Keep the dot inside the rear roof edge instead. The
// alternate point also fits the narrow view along the roof racks.
const classroom=[74,110].map(x=>qimingFrame.p(x,26.75,-18.5))
export function aerialAnchors(id:string,aspect:number,altitude:number){
  if(altitude<38)return
  if(id==='w604436540')return classroom
  if(id==='long')return aspect<1.32?phoneBridge:bridge
  if(id==='r9454822')return aspect<.79?nearLake:lake
}
