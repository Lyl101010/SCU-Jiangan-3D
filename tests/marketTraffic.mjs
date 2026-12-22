/** Full loop in both directions. Use the real skin, hems and walking grid,
 * separately from the fast geometry checks. No production hooks. */
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Visitors,Joint,data,groundWithTrees,marketSurface,marketRoute,marketAxis,location,position,follow,pairCover,singleCover,diningCenter} from './peopleRig.mjs'

const env={rain:{value:1},clouds:{value:1},night:{value:0}}
const crowd=new Visitors({env},data)
const ground=await groundWithTrees()
const {people,at,pose,paving}=crowd
const shoppers=people.filter(a=>a.course===marketRoute)
assert.equal(shoppers.length,11)
assert.equal(shoppers.filter(a=>a.glance===1).length,2)
assert(shoppers.every(a=>!a.ride))
const next=people.find(a=>a.course.x===diningCenter[0]).course

// The far end points towards the plaza. The two independent loops should
// never overlap, even if their cycles drift relative to one another.
const prior=[]
for(let d=0;d<next.lap;d+=.18){
  follow(at,next,d,0)
  prior.push([at.x,at.z])
}
let track=Infinity,samples=0
const p=marketRoute
for(let d=0;d<p.lap;d+=.09){
  follow(at,p,d,0)
  for(const [x,z] of prior){
    const r2=(at.x-x)**2+(at.z-z)**2
    if(r2<track)track=r2
  }
  for(let i=-4;i<=4;i++){
    const x=at.x-at.s*i*.30,z=at.z+at.c*i*.30
    assert.equal(ground.at(x,z),marketSurface,'blocked aisle '+marketAxis.local([x,z]))
    assert.equal(paving.height(x,z,false),marketSurface)
    samples++
  }
}
console.log('Market aisle',samples,'points, plaza separation',Math.sqrt(track).toFixed(2))
assert(track>9)

// Run a finite difference over each course in both directions. The drift
// of the straight sections must be included in the heading on the way back.
let peak=0,count=0
const before=location(),after=location()
for(const path of new Set(people.map(a=>a.course))){
  for(let d=0;d<path.lap;d+=.113){
    follow(before,path,d-.0003,0)
    follow(at,path,d,0)
    follow(after,path,d+.0003,0)
    const dx=after.x-before.x,dz=after.z-before.z
    const angle=Math.atan2(at.c*dz-at.s*dx,at.c*dx+at.s*dz)
    peak=Math.max(peak,Math.abs(angle))
    count++
  }
}
console.log('Headings',count,'peak deviation',peak*180/Math.PI,'degrees')
assert(peak<.0002,'heading differs from direction of travel')

const soles=shoppers.map(a=>[Joint.LeftShoe,Joint.RightShoe].map(j=>{
  const skin=a.patterns[2],points=[]
  for(let i=0;i<skin.joint.length;i++)if(skin.joint[i]===j&&skin.pos[3*i+1]<-.0779)
    points.push(new Vector3().fromArray(skin.pos,i*3).multiplyScalar(a.scale))
  assert.equal(points.length,9)
  return points
}))
let pair=Infinity,apart=Infinity,low=Infinity,high=-Infinity,ceiling=Infinity
let steps=0,rims=0,drift=0,plants=0
const v=new Vector3(),points=shoppers.map(()=>location()),fixed=shoppers.map(()=>[null,null])
for(let t=0;t<p.lap/p.speed+1;t+=.095){
  for(const [i,a] of shoppers.entries()){
    position(at,a,t)
    Object.assign(points[i],at)
    for(let j=0;j<i;j++){
      const d=Math.hypot(points[j].x-at.x,points[j].z-at.z)
      if(a.tempo===shoppers[j].tempo)pair=Math.min(pair,d)
      else apart=Math.min(apart,d)
    }
    const shade=a.glance===1||!a.glance&&a.shade<.909
    crowd.contacts.count=0
    crowd.walk(a,t,shade,2)
    let down=Infinity
    for(const side of [0,1]){
      const bone=pose.bones[side?Joint.RightShoe:Joint.LeftShoe]
      for(const corner of soles[i][side]){
        v.copy(corner).applyMatrix4(bone)
        assert.equal(ground.at(v.x,v.z),marketSurface)
        down=Math.min(down,v.y-marketSurface)
      }
      const f=crowd.feet[side],prev=fixed[i][side]
      if(f.lift===0&&prev){
        drift=Math.max(drift,Math.hypot(prev[0]-f.u,prev[1]-f.v))
        plants++
      }
      fixed[i][side]=f.lift===0?[f.u,f.v]:null
    }
    low=Math.min(low,down)
    high=Math.max(high,down)
    steps++
    if(!shade)continue
    const {lip,radius,rise}=a.glance?pairCover:singleCover
    const transform=pose.bones[Joint.Sunshade]
    v.set(0,(lip+rise+.024)*a.scale,0).applyMatrix4(transform)
    // The two beams are at y=3.565. This upper bound also holds over the
    // unobstructed stretches. Include the rod extending above the ribs.
    ceiling=Math.min(ceiling,3.565-v.y)
    for(let k=0;k<16;k++){
      const angle=k*Math.PI/8
      v.set(radius*Math.cos(angle),lip,radius*Math.sin(angle)).multiplyScalar(a.scale).applyMatrix4(transform)
      assert.equal(ground.at(v.x,v.z),marketSurface,'canopy edge '+marketAxis.local([v.x,v.z]))
      rims++
    }
  }
}
console.log({steps,rims,plants,drift,low,high,pair,apart,ceiling})
assert(low>-.0001&&high<.0001)
assert(plants>10000&&drift<1e-7)
assert(pair>.85&&apart>2.1&&ceiling>.7)
