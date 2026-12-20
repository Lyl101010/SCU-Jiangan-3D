/** Exercise both exits of every cycle course, including the half-lap
 * where the station wraps while the bike is still accelerating. */
import assert from 'node:assert/strict'
import {Visitors,data,location,position} from './peopleRig.mjs'
const crowd=new Visitors({env:{}},data)
const bikes=crowd.people.filter(a=>a.ride)
assert.equal(crowd.tyres.instanceMatrix.count,2*bikes.length)
assert.equal(crowd.reflectedWheels.instanceMatrix,crowd.tyres.instanceMatrix)
const x=location(),y=location()
let count=0,peak=0
for(const a of bikes){
  const {speed,lap}=a.course
  const half=lap*.5,first=Math.ceil(a.lead/half)
  for(let i=first;i<=first+1;i++){
    const target=i*half
    let start=(target-a.lead)/speed-1,end=start+2
    for(let n=0;n<46;n++){
      const t=(start+end)*.5
      if(a.lead+t*speed+1.21*Math.sin(.231*t+a.tempo)<target)start=t
      else end=t
    }
    position(x,a,end-.0005)
    position(y,a,end+.0005)
    const dist=Math.hypot(y.x-x.x,y.z-x.z)
    peak=Math.max(peak,dist)
    assert.ok(dist>.001&&dist<.006,'turn exit moved '+dist+' metres in 1 ms')
    assert.ok(Math.abs(y.distance-x.distance-dist)<1e-5,'wheel travel at turn exit')
    assert.ok(x.c*y.c+x.s*y.s>.99999,'heading change at turn exit')
    count++
  }
  // No reversals or speed spikes on the rest of the course.
  position(x,a,0)
  for(let i=1;i<=Math.ceil(lap/speed*35)+35;i++){
    position(y,a,i/35)
    const speedHere=(y.distance-x.distance)*35
    assert.ok(speedHere>1&&speedHere<6.3,'bicycle speed '+speedHere)
    x.distance=y.distance
  }
}
assert.ok(count>0)
console.log('Bicycle turn exits',count,'max metres per millisecond',peak.toFixed(6))
