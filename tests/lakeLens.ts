import {caseFrame} from '../src/model/qimingCasePlan'
import {views,type View} from '../src/core/views'

// Fixed lens from winter_pose(10) in scripts/geo/check_qiming_lake.py.
// Its estimated height is below the floor for a visitor's orbit camera.
const photo:View={eye:[-422.195,1.49,-218.763],aim:[-246.145,26.606,22.848],fov:39.56481}

// Diagnostic water position from SCU 35321. Below the public orbit limit.
const hallBank:View={eye:[-356.04604,1.01247,259.42535],aim:[-176.07988,2.54327,262.5621],fov:32.86271,roll:.20298}

export function lakeLens(id:string){
  if(id==='hallBank')return hallBank
  if(id==='endOutside')return {eye:caseFrame.p(25,1.69,12.6),aim:caseFrame.p(18.8,1.14,4.65),fov:37}
  if(id==='endInside')return {eye:caseFrame.p(12.1,1.69,9),aim:caseFrame.p(18.94,1.18,3.9),fov:37}
  return id==='lakeNorthBank'?photo:views[id]
}
