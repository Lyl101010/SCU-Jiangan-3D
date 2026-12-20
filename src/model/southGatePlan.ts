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
