import {views,type View} from '../src/core/views'

// Fixed lens from winter_pose() in scripts/geo/fit_library_grove.py.
// Its estimated height is below the floor for a visitor's orbit camera.
const photo:View={eye:[-422.062,1.286,-218.712],aim:[-246.911,26.727,23.517],fov:40.26337}

export function lakeLens(id:string){
  return id==='lakeNorthBank'?photo:views[id]
}
