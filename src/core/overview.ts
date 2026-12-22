import type {View} from './views'

// Width/height, eye (XYZ), ground target (XZ), vertical field of view.
// See scripts/geo/overview.py. In portrait, the east end is closest.
// Use the space above the map and keep the compass tied to the camera.
type Row=[number,number,number,number,number,number,number]
const poses:Row[]=[
  // fitted poses
  [0.39,637,2716,-144,208,-114,72.43],
  [0.46,818,2484,-165,292,-129,66.54],
  [0.57,1598,2256,-223,501,-146,63.68],
  [0.667,1984,2068,-234,429,-125,50.96],
  [0.75,2134,1932,-216,397,-125,46.16],
  [0.804,1993,1966,406,448,21,51.08],
  [0.86,1323,2143,823,327,176,57.66],
  [0.927,615,2231,795,132,198,62.79],
  [1.0,309,2273,804,44,114,60.47],
  [1.15,268,2182,989,28,95,54.27],
  [1.33,321,2003,1185,34,112,50.12],
  [1.456,412,1789,1434,40,138,47.95],
  [1.536,481,1680,1564,39,118,46.05],
  // Original wide viewpoint, followed by a landscape phone composition.
  [1.6,505,1640,1540,-18,0,45],
  [1.82,546,1640,1650,23,110,42.1]
]

export function overview(ratio:number):View{
  const i=poses.findIndex(row=>row[0]>=ratio)
  const b=poses[i===-1?poses.length-1:i]
  const a=i>0?poses[i-1]:b
  const k=a===b?0:(ratio-a[0])/(b[0]-a[0])
  const at=(n:number)=>a[n]+(b[n]-a[n])*k
  let fov=at(6)
  if(i===0)fov=Math.min(101,Math.atan(Math.tan(fov*Math.PI/360)*a[0]/ratio)*360/Math.PI)
  return {eye:[at(1),at(2),at(3)],aim:[at(4),0,at(5)],fov}
}
