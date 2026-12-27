/** Exercise both Long Bridge loops. Test the real high-detail geometry
 * when a cyclist catches up with a walker, including the rain canopy. */
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector3} from 'three'
import {Visitors,location,position,bridgeFrame,bridgeSlab,mast,railAxis,
  shadeCapacity,shiftLens,views,data} from './peopleRig.mjs'

const step=process.argv.includes('--fine')?.05:.2
const env={golden:{value:0},dawn:{value:0},clouds:{value:0},rain:{value:0},night:{value:0}}
const crowd=new Visitors({env},data)
const {at,pose,tyres,contacts}=crowd
const v=new Vector3(),wheel=new Matrix4()
const rim=tyres.geometry.getAttribute('position')

// Project bodies, handlebars, wheels and (in rain) umbrellas onto a
// horizontal axis. Any separating plane is enough to prove clearance.
function extent(a,p,t,nx,nz,rain){
  Object.assign(at,p)
  contacts.count=tyres.count=0
  const shade=!a.ride&&(rain&&a.glance===1||a.shade>0&&a.shade<.214+(rain?.695:0))
  if(a.ride)crowd.ride(a,t,2)
  else crowd.walk(a,t,shade,2)
  let reach=-Infinity
  const project=()=>{reach=Math.max(reach,(v.x-p.x)*nx+(v.z-p.z)*nz)}
  const suit=pattern=>{
    const {joint,pos}=pattern
    for(let i=0;i<joint.length;i++){
      v.fromArray(pos,i*3).multiplyScalar(a.scale).applyMatrix4(pose.bones[joint[i]])
      project()
    }
  }
  suit(a.patterns[2])
  if(shade)suit((a.glance?crowd.twinCovers:crowd.covers)[2])
  for(let j=0;j<tyres.count;j++){
    tyres.getMatrixAt(j,wheel)
    for(let i=0;i<rim.count;i++){
      v.fromBufferAttribute(rim,i).applyMatrix4(wheel)
      project()
    }
  }
  return reach
}
function clearance(rider,bike,walker,foot,t,rain){
  const dx=foot.x-bike.x,dz=foot.z-bike.z
  const gap=(x,z)=>{
    const d=dx*x+dz*z
    const sign=d<0?-1:1
    return Math.abs(d)-extent(rider,bike,t,x*sign,z*sign,false)-
      extent(walker,foot,t,-x*sign,-z*sign,rain)
  }
  let best=gap(-bike.s,bike.c)
  if(best<.1){
    const length=Math.hypot(dx,dz)
    best=Math.max(best,gap(-foot.s,foot.c),gap(dx/length,dz/length))
  }
  return best
}

for(const side of [1,-1]){
  const deck=crowd.people.filter(a=>a.course.bridge&&side*a.course.v>0)
  const pts=deck.map(()=>location())
  const counts=[0,0,0]
  let pair=Infinity,other=Infinity,rail=Infinity,lamp=Infinity,cycle=Infinity
  let sunny=Infinity,rain=Infinity,passes=0,closest
  const end=Math.max(...deck.map(a=>a.course.lap/a.course.speed))+1
  for(let k=0;k*step<end;k++){
    const t=k*step
    for(let i=0;i<deck.length;i++){
      const a=deck[i],p=pts[i]
      position(p,a,t)
      const [u,v]=bridgeFrame.local([p.x,p.z])
      if(u<=0&&u>=bridgeSlab.start){
        rail=Math.min(rail,railAxis-side*v,side*v-(bridgeSlab.inner+.13))
        lamp=Math.min(lamp,mast.v-side*v)
        if(!k&&u>=-100)counts[u>=-30?0:u>=-60?1:2]++
      }
      for(let j=0;j<i;j++){
        const b=deck[j],q=pts[j]
        const d2=(p.x-q.x)**2+(p.z-q.z)**2
        if(a.ride!==b.ride){
          cycle=Math.min(cycle,d2)
          if(d2>2.4**2)continue
          const test=wet=>a.ride?clearance(a,p,b,q,t,wet):clearance(b,q,a,p,t,wet)
          sunny=Math.min(sunny,test(false))
          const gap=test(true)
          if(gap<rain)closest=[i,j,t]
          rain=Math.min(rain,gap)
          passes++
        }else if(a.tempo===b.tempo)pair=Math.min(pair,d2)
        else other=Math.min(other,d2)
      }
    }
  }
  console.log('Bridge',side,deck.length,counts,passes,{rail,lamp,pair:Math.sqrt(pair),
    other:Math.sqrt(other),cycle:Math.sqrt(cycle),sunny,rain,closest})
  assert.equal(deck.length,41)
  assert.equal(deck.filter(a=>!a.optional).length,side>0?21:24)
  assert.equal(deck.filter(a=>a.ride).length,3)
  assert.equal(deck.filter(a=>a.glance===1).length,10)
  assert.ok(counts.every(c=>c>=3)&&counts.reduce((a,b)=>a+b)>=14)
  assert.ok(rail>1.4&&lamp>1.3&&pair>.84**2&&other>2.5**2)
  assert.ok(cycle>.85**2&&passes>500&&sunny>.04&&rain>.04)
}

// Compare the per-vertex opacity actually sent to the pavement shader
// with the next unserved distance. A dark final shadow must not pop off
// when another walker overtakes it at the atlas boundary.
const camera=new PerspectiveCamera(52,1.5,.05,4000)
let full=0,tapered=0,farthest=0,nearest=Infinity,maxBefore=0,maxAfter=0
let peak=0,frames=0
function set(id){
  const v=views[id]
  camera.position.fromArray(v.eye)
  camera.lookAt(...v.aim)
  camera.rotateZ((v.roll||0)*Math.PI/180)
  camera.fov=v.fov
  shiftLens(camera,v.shift)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
}
for(const id of ['sun','home','bridgePhoto','bridgeWalk','bridgeCycle','bridgeReturn']){
  set(id)
  for(const quality of ['medium','high'])for(const wet of [0,1]){
    env.golden.value=1-wet
    env.rain.value=wet
    for(let t=0;t<625;t+=17){
      for(const slot of crowd.visible)slot.id=-1
      crowd.tick(camera,t,quality,false)
      const active=crowd.visible.filter(v=>v.id>=0)
      assert.ok(contacts.count>=active.length)
      assert.ok(crowd.figures.count<crowd.figures.capacity)
      peak=Math.max(peak,crowd.figures.count)
      frames++
      if(wet||crowd.sunPatches<shadeCapacity)continue
      const sorted=active.filter(v=>crowd.people[v.id].course.deck===undefined)
        .map(v=>Math.sqrt(v.d2)).sort((a,b)=>a-b)
      const end=sorted[shadeCapacity]
      const h=Math.min(1,Math.max(0,(camera.position.y-2)/20))
      const elevation=h*h*(3-2*h)
      const reach=quality==='high'?74+121*elevation:65+104*elevation
      if(!end||end>=reach)continue
      full++
      nearest=Math.min(nearest,end)
      farthest=Math.max(farthest,end)
      const {vertices,places}=crowd.light
      const curve=x=>x>=1?1:x*x*(3-2*x)
      for(let i=0;i<vertices;i+=4){
        const k=places.getX(i),dist=sorted[k]
        const prior=.96*curve((reach-dist)/(.32*reach))
        const weight=places.getY(i)
        const upper=.96*curve((end-dist)/12)
        assert.ok(weight>=0&&weight<=prior+1e-6&&weight<=upper+1e-6)
        assert.ok(Math.abs(weight-Math.min(prior,upper))<1e-6)
        if(prior-weight>.02)tapered++
        if(end-dist<.5){
          maxBefore=Math.max(maxBefore,prior)
          maxAfter=Math.max(maxAfter,weight)
        }
      }
    }
  }
}
console.log('Bridge shadow slots',{frames,peak,full,nearest,farthest,tapered,maxBefore,maxAfter})
assert.ok(full>0&&tapered>0&&maxBefore>.3&&maxAfter<.005)
