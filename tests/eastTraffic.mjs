/** East 4–5: walk the actual student rig over the same court as the player. */
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Visitors,Joint,data,catalog,groundWithTrees,position,eastCourt as path,location,
  pairCover,singleCover,views,scenicFrame} from './peopleRig.mjs'

const env={night:{value:0},clouds:{value:1},rain:{value:1}}
const crowd=new Visitors({env},data)
const group=crowd.people.filter(a=>a.course===path)
assert.equal(group.length,8)
assert.equal(group.filter(a=>a.glance===1).length,2)
assert.equal(group.filter(a=>!a.optional).length,4)
assert.ok(group.every(a=>!a.ride&&!a.course.bridge&&a.course.deck===undefined))
const ground=await groundWithTrees()
const entries=catalog(data).filter(p=>['w923118807','w923118700'].includes(p.id))
assert.equal(entries.length,2)
const {at,pose}=crowd
const points=group.map(()=>location()),v=new Vector3()
const feet=group.map(()=>[null,null])
const along=(x,z)=>(x-path.x)*path.c+(z-path.z)*path.s
const across=(x,z)=>(z-path.z)*path.c-(x-path.x)*path.s
const {eye:[ex,,ez],aim:[ax,,az]}=views.eastApproach
const axis=Math.hypot(ax-ex,az-ez)
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

// A separating axis through each pair of walkers. Project the transformed
// vertices of all limbs, clothing and bags, including the umbrella hand.
function extent(a,i){
  const p=points[i],other=points[i+a.glance]
  const d=dist(p,other),nx=(other.x-p.x)/d,nz=(other.z-p.z)/d
  const {joint,pos}=a.patterns[2]
  let reach=0
  for(let k=0;k<joint.length;k++){
    v.fromArray(pos,k*3).multiplyScalar(a.scale).applyMatrix4(pose.bones[joint[k]])
    reach=Math.max(reach,(v.x-p.x)*nx+(v.z-p.z)*nz)
  }
  return reach
}

let partners=Infinity,others=Infinity,body=Infinity,umbrella=Infinity,centre=Infinity
let door=Infinity,landing=Infinity,drift=0,contact=0,poses=0,planted=0,shoes=0
for(let t=0;t<path.lap/path.speed+1;t+=.11){
  const covers=[]
  const dry=[],wet=[]
  for(const [i,a] of group.entries())position(points[i],a,t)
  for(const [i,a] of group.entries()){
    Object.assign(at,points[i])
    for(let k=0;k<i;k++){
      const d=dist(points[k],at)
      if(group[k].tempo===a.tempo)partners=Math.min(partners,d)
      else others=Math.min(others,d)
    }
    for(const {walk,look} of entries){
      door=Math.min(door,Math.hypot(at.x-look[0],at.z-look[1]))
      landing=Math.min(landing,Math.hypot(at.x-walk[0],at.z-walk[1]))
    }
    const u=along(at.x,at.z)
    if(u>=path.start&&u<=path.start+path.length)
      centre=Math.min(centre,Math.abs((at.x-ex)*(az-ez)-(at.z-ez)*(ax-ex))/axis)
    const covered=a.glance===1||!a.glance&&a.shade>0&&a.shade<.909
    crowd.contacts.count=0
    if(a.glance===1){
      crowd.walk(a,t,false,2)
      dry[i]=extent(a,i)
    }
    crowd.walk(a,t,covered,2)
    if(a.glance)wet[i]=extent(a,i)
    if(a.glance===-1)
      body=Math.min(body,dist(at,points[i-1])-wet[i]-Math.max(wet[i-1],dry[i-1]))
    const {joint,pos}=a.patterns[2]
    let lowest=Infinity
    for(let k=0;k<joint.length;k++){
      const j=joint[k]
      if((j!==Joint.LeftShoe&&j!==Joint.RightShoe)||pos[k*3+1]>=-.0779)continue
      v.fromArray(pos,k*3).multiplyScalar(a.scale).applyMatrix4(pose.bones[j])
      assert.equal(ground.at(v.x,v.z),.056,'shoe off East court')
      assert.equal(crowd.paving.height(v.x,v.z,false),.056)
      lowest=Math.min(lowest,v.y-.056)
      shoes++
    }
    contact=Math.max(contact,Math.abs(lowest))
    for(const side of [0,1]){
      const f=crowd.feet[side],last=feet[i][side]
      if(!f.lift&&last){
        drift=Math.max(drift,Math.hypot(last[0]-f.u,last[1]-f.v))
        planted++
      }
      feet[i][side]=!f.lift?[f.u,f.v]:null
    }
    poses++
    if(!covered)continue
    const {radius,lip}=a.glance?pairCover:singleCover
    const r=radius*a.scale
    v.set(0,lip*a.scale,0).applyMatrix4(pose.bones[Joint.Sunshade])
    for(const other of covers)umbrella=Math.min(umbrella,dist(v,other)-r-other.r)
    covers.push({x:v.x,z:v.z,r})
    for(let k=0;k<8;k++){
      const x=v.x+r*Math.cos(k*Math.PI/4),z=v.z+r*Math.sin(k*Math.PI/4)
      assert.ok(across(x,z)>5&&across(x,z)<20.5,'umbrella over a flower bed or bench')
      assert.equal(ground.at(x,z),.056,'umbrella off the clear court')
    }
  }
}
console.log('East court',{poses,shoes,contact,planted,drift,partners,others,body,umbrella,door,landing,centre})
assert.ok(poses>6000&&shoes===18*poses&&contact<.0001&&planted>5000&&drift<.0001)
assert.ok(partners>.85&&others>4&&body>.03&&umbrella>2)
assert.ok(door>8&&landing>2&&centre>2)

// At both turnarounds a walker may briefly cross the shared walk axis.
// Try a new launch every half second. Count a 72 cm strip in the first
// three metres ahead, excluding the same close-up cutout as tick().
const dx=(ax-ex)/axis,dz=(az-ez)/axis
for(const speed of [1.68,4.12]){
  let longest=0,samples=0,crossings=0
  for(let delay=0;delay<path.lap/path.speed;delay+=.5){
    let run=0
    for(let k=0;k*speed<=60*20;k++){
      const t=k/20,x=ex+t*speed*dx,z=ez+t*speed*dz
      const blocked=group.some(a=>{
        position(at,a,t+delay)
        const u=(at.x-x)*dx+(at.z-z)*dz,v=(at.x-x)*dz-(at.z-z)*dx
        return u>0&&u<3&&Math.abs(v)<.36&&u*u+v*v>=.32
      })
      samples++
      if(blocked)crossings++
      run=blocked?run+1:0
      longest=Math.max(longest,run)
    }
  }
  console.log('East walk axis',speed,{samples,crossings,seconds:longest/20})
  assert.ok(longest/20<1&&crossings<samples*.01)
}

// Over a full lap there should always be a nearby walker for both shared
// views. Low quality and software motion retain the same small subset.
let peak=0,frames=0
for(const ratio of [900/588,390/844]){
  for(const name of ['eastLane','eastApproach']){
    const view=scenicFrame(name,ratio)??views[name]
    const camera=new PerspectiveCamera(view.fov,ratio,.05,2220)
    camera.position.set(...view.eye)
    camera.lookAt(...view.aim)
    camera.updateMatrixWorld()
    for(const [quality,fast] of [['low',false],['medium',false],['high',false],['medium',true]]){
      for(let i=0;i<36;i++){
        env.rain.value=i%2
        crowd.tick(camera,i*path.lap/path.speed/36,quality,fast)
        const {figures,contacts,tyres}=crowd
        assert.ok(crowd.nearby&&figures.count&&figures.count<figures.capacity)
        assert.ok(contacts.count>0&&contacts.count<=contacts.instanceMatrix.count)
        assert.equal(tyres.count,0)
        assert.equal(crowd.reflection?.height,.056)
        peak=Math.max(peak,figures.count)
        frames++
      }
    }
  }
}
const away=new PerspectiveCamera()
away.position.set(2000,20,2000)
away.updateMatrixWorld()
crowd.tick(away,0,'medium',false)
assert.ok(!crowd.nearby&&!crowd.reflection&&!crowd.figures.mesh.visible&&!crowd.contacts.visible)
console.log('East pedestrian frames',{frames,peak})
