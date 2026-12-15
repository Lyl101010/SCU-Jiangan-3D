import type {Vec} from '../core/types'
import {lakeLevel} from '../core/elevation'
import {bridgeFrame} from '../model/axial'

// Cross-links sit between the two decks. The last anchor sits over the
// north deck near the library end, which also fits very narrow phones.
const bridge=[
  bridgeFrame.p(-148.65,4.2,0),bridgeFrame.p(-118.45,4.2,0),
  bridgeFrame.p(-78.05,3.2,0),bridgeFrame.p(-39.2,3.2,0),
  bridgeFrame.p(-25,3.2,-8.5)
]
const phoneBridge=bridge.slice(2)
const lake:Vec[]=[[-305,lakeLevel+.07,76],[-225,lakeLevel+.07,-21],
  [-219,lakeLevel+.07,-12],[-171,lakeLevel+.07,160]]
export function aerialAnchors(id:string,aspect:number,altitude:number){
  if(altitude<38)return
  if(id==='long')return aspect<1.32?phoneBridge:bridge
  if(id==='r9454822')return lake
}
