import {layout} from '../../data/east-court.json'
import type {Point} from '../core/types'
import {frame} from './api'

export const courtPlan=layout
const {origin,edge,rake,crossing}=layout
export const courtYaw=Math.atan2(-edge[1],edge[0])
export const courtWall=frame(origin as Point,courtYaw)
// U perpendicular to the driveway joint, V along its visible edge.
export const apronOrigin=courtWall.q(crossing[0],crossing[1])
export const apronYaw=courtYaw+Math.atan(rake)
export const eastApron=frame(apronOrigin,apronYaw)
