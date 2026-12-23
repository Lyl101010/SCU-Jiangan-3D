import {frame} from './api'
import type {Point} from '../core/types'

/** Local axes in the photograph study. +v faces out of the campus.
 * Keep the stone in the pedestrian crossing and on the plazas on the
 * same grade, whether the underlying line is a road or a footpath. */
export const southOrigin:Point=[37.42,458.06]
export const southYaw=Math.atan(.25)
export const southGate=frame(southOrigin,southYaw)
export const southLevel=.07
export const southStone=(id:string)=>id==='south-drive'||id==='south-stone'

// Plan dimensions used by the walkable model and the 2D plan.
export const southOpening={x:9.02,offset:1.176,post:.744,half:2.155}
export const southGlass={left:15.39,right:33.49,z:.175,depth:5.15}
export const southPiers=[[35.34,37.60,5.23],[42.60,46.4,5.46],[48,49.05,5.46]]
export const southCenter={w:14.89,d:4.35}

export const southScooter={u:20.54,v:-2.884,yaw:southYaw+Math.PI/2-.16}
// Near faces in the campus view, estimated in the same local frame.
export const southReaders={
  east:[[14.69,-2.4],[13.50,-2.4],[12,-2.79],[11.1,-2.79]],
  west:[[-11.98,-1.69],[-13.56,-1.20],[-14.38,-1.20]]
}
