/** Keep the lower lane and each skew bridge separate. Test the actual posed
 * mesh against the guardrails, including at the two curved ends. */
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera,MathUtils} from 'three'
import {Visitors,Joint,avenue,linkPlan,deckY,groundWithTrees,views,data,
  follow,location,position,inside,singleCover} from './peopleRig.mjs'

const env={rain:{value:1},night:{value:0},clouds:{value:1}}
const crowd=new Visitors({env},data)
const {people,at,pose}=crowd
const street=people.filter(a=>a.course===avenue)
const elevated=people.filter(a=>a.course.deck!==undefined)
assert.equal(street.length,3)
assert.equal(elevated.length,3)
const ground=await groundWithTrees()
const slabs=data.areas.filter(a=>a.id==='knowledge'||a.id==='square')
let samples=0
for(let d=0;d<avenue.lap;d+=.094){
  follow(at,avenue,d,0)
  for(const side of [-1.04,-.52,0,.52,1.04]){
    const x=at.x-side*at.s,z=at.z+side*at.c
    assert.equal(ground.at(x,z),.07,'step or obstacle at '+[x,z])
    assert.ok(slabs.some(a=>inside([x,z],a.plan)))
    assert.equal(crowd.paving.height(x,z,false),.056)
    samples++
  }
}
// The underside lights, inner X braces and door pulls encroach on
// the nominal width. Keep both shoes, sleeves and packs in this strip.
const crossings=['B','C','D'].map((k,i)=>{
  const b=data.buildings.find(b=>b.id==='w60443654'+(3-i))
  const span=linkPlan(b.plan[0],k)
  const [edges]=span.strip(1.46,.66)
  const lines=edges.map(([x,z],i)=>{
    const [a,b]=edges[(i+1)%4]
    const norm=Math.hypot(a-x,b-z),dx=(b-z)/norm,dz=(x-a)/norm
    return [dx,dz,-(x*dx+z*dz)]
  })
  const center=span.q(0,span.span*.5)
  for(const l of lines)
    if(l[0]*center[0]+l[1]*center[1]+l[2]<0)for(let i=0;i<3;i++)l[i]*=-1
  const actors=elevated.filter(({course:p})=>Math.hypot(p.x-span.q(0,0)[0],p.z-span.q(0,0)[1])<.002)
  assert.equal(actors.length,1)
  const a=actors[0]
  assert.equal(a.course.deck,deckY)
  assert.ok(!a.shade&&!a.ride&&!a.glance)
  return {a,k,lines}
})

const pos=new Vector3(),matrixPoint=new Vector3()
let clearance=Infinity,ceiling=Infinity,shoeLow=Infinity,shoeHigh=-Infinity
let vertices=0,frames=0
for(const {a,k,lines} of crossings){
  const mesh=a.patterns[2]
  const cycle=a.course.lap/a.course.speed
  for(let t=0;t<cycle;t+=.082){
    position(at,a,t)
    crowd.contacts.count=0
    crowd.walk(a,t,false,2)
    let support=Infinity
    for(let j=0;j<mesh.joint.length;j++){
      pos.fromArray(mesh.pos,j*3).multiplyScalar(a.scale).applyMatrix4(pose.bones[mesh.joint[j]])
      if(mesh.joint[j]===Joint.LeftShoe||mesh.joint[j]===Joint.RightShoe)
        support=Math.min(support,pos.y-deckY)
      for(const edge of lines)
        clearance=Math.min(clearance,pos.x*edge[0]+pos.z*edge[1]+edge[2])
      ceiling=Math.min(ceiling,11.5-pos.y)
    }
    shoeLow=Math.min(shoeLow,support)
    shoeHigh=Math.max(shoeHigh,support)
    frames++
    vertices+=mesh.joint.length
  }
  assert.ok(clearance>0&&ceiling>.42,'bridge clearance '+k+' '+[clearance,ceiling])
}
console.log('Crossings',{vertices,frames,clearance,ceiling,shoeLow,shoeHigh})
assert.ok(shoeLow>-.0001&&shoeHigh<.0001)

let passing=Infinity,shoulders=Infinity,probes=0
const others=street.map(()=>location())
for(let t=0;t<avenue.lap/avenue.speed;t+=.127){
  for(const [i,a] of street.entries()){
    position(at,a,t)
    Object.assign(others[i],at)
    for(let j=0;j<i;j++)passing=Math.min(passing,Math.hypot(at.x-others[j].x,at.z-others[j].z))
    crowd.contacts.count=0
    crowd.walk(a,t,true,2)
    matrixPoint.set(0,singleCover.lip*a.scale,0).applyMatrix4(pose.bones[Joint.Sunshade])
    const across=Math.abs((matrixPoint.z-at.z)*at.c-(matrixPoint.x-at.x)*at.s)
    shoulders=Math.min(shoulders,1.04-Math.abs(a.offset)-across-a.scale*singleCover.radius)
    probes++
  }
}
console.log('Avenue',{samples,probes,passing,shoulders})
assert.ok(passing>1.4&&shoulders>0)

// Screen-space checks at the reference camera. Measure the positions of
// anonymous models only. The scene is live and has no prerecorded frames.
const photo=views.wingAutumn
const camera=new PerspectiveCamera(photo.fov,1024/731,.08,4700)
camera.position.fromArray(photo.eye)
camera.lookAt(...photo.aim)
camera.rotateZ(MathUtils.degToRad(photo.roll))
camera.updateMatrixWorld()
function pixel(a){
  position(at,a,.18)
  pos.set(at.x,a.course.deck??.056,at.z).project(camera)
  return [Math.round(512*(1+pos.x)),Math.round(365.5*(1-pos.y))]
}
const foot=pixel(street[0]),onC=pixel(crossings.find(x=>x.k==='C').a)
assert.ok(Math.hypot(foot[0]-351,foot[1]-693)<15)
assert.ok(Math.hypot(onC[0]-375,onC[1]-315)<19)
env.rain.value=env.clouds.value=0
const seen=[]
const draw=crowd.figures.append.bind(crowd.figures)
crowd.figures.append=(form,...args)=>{seen.push(form);draw(form,...args)}
crowd.tick(camera,.18,'medium',false)
const fine=crowd.figures.elements/3
assert.ok(crowd.nearby&&seen.includes(street[0].patterns[2]))
assert.ok(seen.includes(crossings.find(x=>x.k==='C').a.patterns[1]))
assert.ok(crowd.reflection.height<.1)
crowd.tick(camera,.18,'medium',true)
const fast=crowd.figures.elements/3
assert.ok(fast>0&&fast<fine)
camera.fov=53
camera.updateProjectionMatrix()
seen.length=0
crowd.tick(camera,.18,'medium',false)
assert.ok(!seen.includes(street[0].patterns[2])&&seen.includes(street[0].patterns[1]))
console.log('Avenue lens',{foot,onC,fine,fast})
