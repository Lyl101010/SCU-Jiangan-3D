import {qimingFrame,midDoor} from '../src/model/qimingArcade'
import {caseFrame} from '../src/model/qimingCasePlan'
import {views,type View} from '../src/core/views'

// Fixed lens from winter_pose(10) in scripts/geo/check_qiming_lake.py.
// Its estimated height is below the floor for a visitor's orbit camera.
const photo:View={eye:[-422.195,1.49,-218.763],aim:[-246.145,26.606,22.848],fov:39.56481}

// Diagnostic water position from SCU 35321. Below the public orbit limit.
const hallBank:View={eye:[-356.04604,1.01247,259.42535],aim:[-176.07988,2.54327,262.5621],fov:32.86271,roll:.20298}

// Two directions from the same panorama. Diagnostic views only.
const aerial:View={eye:[-182.94571,88.73757,194.9607],aim:[-128.04569,7.51991,249.12415],fov:92.32183,roll:-.37366}
const lookingB:View={eye:aerial.eye,aim:[-205.10092,43.06711,294.79735],fov:61.62137,roll:-.05518}

// Actual walking lens at the centre of the arcade. Advance on the
// promenade without changing pitch. The first riser is still ahead.
export function lakeLens(id:string):View{
  if(id==='arcadeStart'||id==='arcadeTwo'||id==='arcadeFour'){
    const distance=id==='arcadeStart'?0:id==='arcadeTwo'?2:4
    const v=6.57-distance
    return {eye:qimingFrame.p(midDoor,1.71,v),aim:qimingFrame.p(midDoor,1.71+Math.tan(.12),v-1),fov:69}
  }
  if(id==='hallA4')return aerial
  if(id==='hallB8')return lookingB
  if(id==='hallBank')return hallBank
  if(id==='endOutside')return {eye:caseFrame.p(25,1.69,12.6),aim:caseFrame.p(18.8,1.14,4.65),fov:37}
  if(id==='endInside')return {eye:caseFrame.p(12.1,1.69,9),aim:caseFrame.p(18.94,1.18,3.9),fov:37}
  return id==='lakeNorthBank'?photo:views[id]
}
