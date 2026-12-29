import {frame} from './api'
import type {Point} from '../core/types'
import hall from '../../data/qiming-hall.json'
import fix from '../../data/qiming-position.json'

// Controls on the lake-facing edge of Qiming A. The optical model and
// structural model must agree on the footprint and tilted glazing.
export const northEnd:Point=[-62.49,197.81-fix.north],southEnd:Point=[-173.14,277.70-fix.north]
export const hallYaw=Math.atan2(northEnd[1]-southEnd[1],southEnd[0]-northEnd[0])
export const hallFrame=frame(northEnd,hallYaw)
// The building outline follows the mapped corners. Dimensions of the
// curtain and door are inferred locally from hall-entry-study.json.
const length=Math.hypot(7.71,24.74)
export const hallBay={
  length,windowStart:length-14.69,turn:7.41,doorLeft:length-13.67,doorRight:length-11.56,
  sill:1.04,head:17.06,
  returnFace:frame(hallFrame.q(178.36,-27.24),hallYaw+Math.PI+Math.atan(.0364)),
  ...frame(hallFrame.q(170.65,-2.5),hallYaw+Math.atan2(24.74,7.71))
}

// Sparse measurements from SCU 40421, 34850, 35321 and 35749.
// The OSM reference axis remains independent of the visible end wall.
export const {panel,returnWall,end:classroomEnd}=hall

// SCU 35749 / 34850 / 35321. The apparent first bay is narrower.
// The rear classroom and the second-skin reflections are independent.
const lobbyStart=136.33
export const waterLobby={
  face:-1.02, trim:.08, start:lobbyStart,
  pitch:(returnWall.inner-lobbyStart)/19,
  bars:[2.65,3.60,4.53]
}
