import type {Campus} from '../core/types'
import {hallFrame,hallYaw,panel} from '../model/auditoriumPlan'
import type {Plant} from './planting'
import {sunrise} from './twilight'
import {projectWindows,WindowProfile,type WindowStrip} from './windowProfile'
export {bearings} from './windowProfile'

export const stations=9,layers=3
export const glassHeight=(panel.top+panel.deck)*.5
export const glassZ=(panel.lip+panel.nose)*.5-panel.inset
const shore:WindowStrip={
  name:'水上报告厅 · 西岸楼顶与林线',exclude:'qiming',
  frame:hallFrame,yaw:hallYaw,light:sunrise,
  a:panel.a,b:panel.b,height:glassHeight,depth:glassZ,
  tilt:-(panel.lip-panel.nose)/(panel.top-panel.deck),radius:15,samples:stations
}
export const projectShore=(data:Campus,plants:Plant[],samples=stations)=>
  projectWindows(data,plants,shore,samples)
export class HallView extends WindowProfile {
  constructor(data:Campus,plants:Plant[]){super(data,plants,shore)}
}
