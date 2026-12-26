import {views,type View} from '../src/core/views'

// Fixed lens from winter_pose(10) in scripts/geo/check_qiming_lake.py.
// Its estimated height is below the floor for a visitor's orbit camera.
const photo:View={eye:[-422.195,1.49,-218.763],aim:[-246.145,26.606,22.848],fov:39.56481}

export function lakeLens(id:string){
  return id==='lakeNorthBank'?photo:views[id]
}
