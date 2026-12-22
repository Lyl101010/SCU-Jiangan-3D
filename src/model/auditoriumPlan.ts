import {frame} from './api'
import type {Point} from '../core/types'

// Controls on the lake-facing edge of Qiming A. The optical model and
// structural model must agree on the footprint and tilted glazing.
export const northEnd:Point=[-62.49,197.81],southEnd:Point=[-173.14,277.70]
export const hallYaw=Math.atan2(northEnd[1]-southEnd[1],southEnd[0]-northEnd[0])
export const hallFrame=frame(northEnd,hallYaw)
export const panel={a:136.94,b:161.47,top:15.075,deck:7.517,nose:22.06,lip:23.08,inset:.215}
