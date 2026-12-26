/** Measure support, mutual separation and turn clearances on the four
 * courses at Qiming and Knowledge Square, including the older loop. */
import assert from 'node:assert/strict'
import {Vector3,Matrix4} from 'three'
import {Visitors,Joint,data,inside,groundWithTrees,position,follow,location,qimingRoutes,wheelR} from './peopleRig.mjs'

const env={rain:{value:1},clouds:{value:1},night:{value:0}}
const crowd=new Visitors({env},data)
const ground=await groundWithTrees()
const {people,at,pose}=crowd
const school=people.filter(a=>qimingRoutes.includes(a.course))
const walkers=school.filter(a=>!a.ride)
const bikes=school.filter(a=>a.ride)
assert.equal(walkers.length,33)
assert.equal(bikes.length,3)
const slabs=data.areas.filter(a=>a.id==='knowledge'||a.id==='zigzag'||a.id==='qiming-light'||a.id==='qiming-dark')
// Use the actual base height and stone band elevations, which differ
// from the rounded .07 m used by first-person navigation on this plaza.
function pavement(x,z){
  let y=-1
  for(const slab of slabs)if(inside([x,z],slab.plan))
    y=Math.max(y,slab.id==='zigzag'?.092:.056)
  assert.ok(y>0,'outside the plaza '+[x,z])
  return y
}
let count=0,track=Infinity
const old=[...new Set(people.map(a=>a.course))].filter(r=>!qimingRoutes.includes(r))
const previous=[]
for(const route of old)for(let d=0;d<route.lap;d+=.18){
  follow(at,route,d,0)
  if(at.x> -165&&at.x<30&&at.z>70&&at.z<280)previous.push([at.x,at.z])
}
for(const p of qimingRoutes){
  for(let d=0;d<p.lap;d+=.18){
    follow(at,p,d,0)
    for(const [x,z] of previous)track=Math.min(track,Math.hypot(x-at.x,z-at.z))
    // Includes the offset of each partner and the outside of their shared umbrella.
    for(const side of [-1.04,-.52,0,.52,1.04]){
      const x=at.x-at.s*side,z=at.z+at.c*side
      assert.equal(ground.at(x,z),.07,'blocked plaza '+[x,z])
      assert.equal(pavement(x,z),crowd.paving.height(x,z,false),'incorrect slab')
      count++
    }
  }
}
console.log('Teaching paths',count,'samples, prior centreline clearance',track.toFixed(3))
assert.ok(track>3,'crossing an existing route')

const soles=new Map()
for(const a of walkers)soles.set(a,[Joint.LeftShoe,Joint.RightShoe].map(j=>{
  const p=a.patterns[2],out=[]
  for(let i=0;i<p.joint.length;i++)if(p.joint[i]===j&&p.pos[3*i+1]<-.0779)
    out.push(new Vector3().fromArray(p.pos,i*3).multiplyScalar(a.scale))
  assert.equal(out.length,9)
  return out
}))
const points=school.map(()=>location())
const point=new Vector3(),wheel=new Matrix4()
const period=Math.max(...qimingRoutes.map(p=>p.lap/p.speed))
let steps=0,wheels=0,shoeLow=Infinity,shoeHigh=-Infinity,wheelLow=Infinity,wheelHigh=-Infinity
let pair=Infinity,pedestrian=Infinity,pass=Infinity,riders=Infinity
for(let t=0;t<period+1;t+=.1){
  for(const [i,a] of school.entries()){
    position(at,a,t)
    Object.assign(points[i],at)
    for(let j=0;j<i;j++){
      const d=Math.hypot(at.x-points[j].x,at.z-points[j].z)
      if(a.tempo===school[j].tempo)pair=Math.min(pair,d)
      else if(a.ride!==school[j].ride)pass=Math.min(pass,d)
      else if(a.ride)riders=Math.min(riders,d)
      else pedestrian=Math.min(pedestrian,d)
    }
    crowd.contacts.count=0
    if(!a.ride){
      crowd.walk(a,t,a.glance===1||!a.glance&&a.shade<.909,2)
      let min=Infinity
      for(const side of [0,1]){
        const matrix=pose.bones[side?Joint.RightShoe:Joint.LeftShoe]
        for(const v of soles.get(a)[side]){
          point.copy(v).applyMatrix4(matrix)
          min=Math.min(min,point.y-pavement(point.x,point.z))
        }
      }
      shoeLow=Math.min(shoeLow,min)
      shoeHigh=Math.max(shoeHigh,min)
      steps++
    }else{
      crowd.tyres.count=0
      crowd.ride(a,t,2)
      assert.equal(crowd.tyres.count,2)
      for(let j=0;j<2;j++){
        crowd.tyres.getMatrixAt(j,wheel)
        // Undo the spin and sample the underside of the tyre. Retain
        // the frame pitch, scale, and lean from the production matrices.
        let min=Infinity
        const rotation=at.distance/(wheelR*a.scale)
        for(let k=-140;k<=140;k++){
          const angle=rotation+.004*k
          point.set(wheelR*Math.sin(angle),-wheelR*Math.cos(angle),0).applyMatrix4(wheel)
          min=Math.min(min,point.y-pavement(point.x,point.z))
        }
        wheelLow=Math.min(wheelLow,min)
        wheelHigh=Math.max(wheelHigh,min)
        wheels++
      }
    }
  }
}
console.log({steps,wheels,pair,pedestrian,pass,riders,shoeLow,shoeHigh,wheelLow,wheelHigh})
assert.ok(pair>.85&&pedestrian>2.1&&pass>1.65&&riders>5)
assert.ok(shoeLow>-.0001&&shoeHigh<.0001)
assert.ok(wheelLow>-.001&&wheelHigh<.001)
