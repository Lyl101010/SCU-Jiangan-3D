import {eastSixGate,eightId} from './eastTowerPlan'
import {doorOrder,newEast,residenceDoor,oldEast,fourDoor} from './residencePlan'
import {sixSill} from './sixSteps'
import {lawFront,lawSpec} from './lawPlan'
import type {Building} from '../core/types'

// Preserve the existing residence texture rows. A row describes the
// outside of a closed door. The room is only an optical approximation.
export const entrances=[...doorOrder,lawSpec.id,eightId]
export function lobbyPane(b:Building){
  if(b.id===lawSpec.id){
    const {left,right,frame,lintel,glass}=lawSpec.porch
    return {f:lawFront,x:(left+right)/2,width:right-left,depth:glass,
      sill:frame,height:lintel-frame,radius:96,spread:1.16}
  }
  const {f,x,width,tower}=residenceDoor(b)!
  if(b.id===oldEast[0]){
    const {clear,glass,sill,head}=fourDoor
    return {f,x,width:clear,depth:glass,sill,height:head-sill,radius:54,spread:5}
  }
  const sill=b.id===newEast?sixSill:.14
  return {f,x,width,depth:tower?eastSixGate.glass:.39,sill,height:3.35-sill,radius:54,spread:5}
}
