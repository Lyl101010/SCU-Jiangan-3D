/** Outdoor West 6–7 loop. Check posed shoes and the occupied umbrella
 * rims in both directions, including the half-circles at the ends. */
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Visitors,Joint,data,groundWithTrees,position,gardenPath as p,location,pairCover,singleCover} from './peopleRig.mjs'

const env={night:{value:0},rain:{value:1},clouds:{value:1}}
const crowd=new Visitors({env},data)
const walkers=crowd.people.filter(a=>a.course===p)
assert.equal(walkers.length,15)
assert.equal(walkers.filter(a=>a.glance===1).length,3)
assert.equal(walkers.filter(a=>!a.optional).length,7)
assert.ok(!p.bridge&&p.deck===undefined&&walkers.every(a=>!a.ride))
const {pose,at,paving}=crowd
const ground=await groundWithTrees()
const soles=walkers.map(a=>[Joint.LeftShoe,Joint.RightShoe].map(j=>{
  const skin=a.patterns[2],pts=[]
  for(let i=0;i<skin.joint.length;i++)if(skin.joint[i]===j&&skin.pos[3*i+1]<-.0779)
    pts.push(new Vector3().fromArray(skin.pos,i*3).multiplyScalar(a.scale))
  assert.equal(pts.length,9)
  return pts
}))
const points=walkers.map(()=>location()),v=new Vector3(),fixed=walkers.map(()=>[null,null])
let low=Infinity,high=-Infinity,drift=0,planted=0,poses=0,shoes=0,covers=0
let partners=Infinity,others=Infinity,margin=Infinity,edge=Infinity,min=Infinity,max=-Infinity
const right=(x,z)=>(z-p.z)*p.c-(x-p.x)*p.s
const along=(x,z)=>(x-p.x)*p.c+(z-p.z)*p.s
for(let t=0;t<p.lap/p.speed+1;t+=.11){
  const umbrellas=[]
  for(const [i,a] of walkers.entries()){
    position(at,a,t)
    Object.assign(points[i],at)
    for(let j=0;j<i;j++){
      const d=Math.hypot(points[j].x-at.x,points[j].z-at.z)
      if(a.tempo===walkers[j].tempo)partners=Math.min(partners,d)
      else others=Math.min(others,d)
    }
    const shade=a.glance===1||!a.glance&&a.shade>0&&a.shade<.909
    crowd.contacts.count=0
    crowd.walk(a,t,shade,2)
    let lower=Infinity
    for(const side of [0,1]){
      const bone=pose.bones[side?Joint.RightShoe:Joint.LeftShoe]
      for(const corner of soles[i][side]){
        v.copy(corner).applyMatrix4(bone)
        assert.equal(ground.at(v.x,v.z),.075,'blocked pavement '+[v.x,v.z])
        const y=paving.height(v.x,v.z,false)
        assert.equal(y,.074)
        lower=Math.min(lower,v.y-y)
        shoes++
      }
      const f=crowd.feet[side],prev=fixed[i][side]
      if(f.lift===0&&prev){
        drift=Math.max(drift,Math.hypot(prev[0]-f.u,prev[1]-f.v))
        planted++
      }
      fixed[i][side]=f.lift===0?[f.u,f.v]:null
    }
    low=Math.min(low,lower)
    high=Math.max(high,lower)
    poses++
    if(!shade)continue
    const {radius,lip}=a.glance?pairCover:singleCover
    const r=radius*a.scale
    v.set(0,lip*a.scale,0).applyMatrix4(pose.bones[Joint.Sunshade])
    for(const [x,z,other] of umbrellas)
      margin=Math.min(margin,Math.hypot(v.x-x,v.z-z)-r-other)
    umbrellas.push([v.x,v.z,r])
    edge=Math.min(edge,3.2-Math.abs(right(v.x,v.z))-r)
    min=Math.min(min,along(v.x,v.z)-r)
    max=Math.max(max,along(v.x,v.z)+r)
    covers++
  }
}
console.log('West lane', {poses,shoes,low,high,drift,planted,partners,others,covers,margin,edge,min,max})
assert.ok(poses>13000&&shoes===poses*18&&planted>12000&&drift<.0001)
assert.ok(low>-.0001&&high<.0001)
assert.ok(others>1.48&&partners>.85)
assert.ok(covers>6000&&margin>.05&&edge>.26&&min>14&&max<81)
