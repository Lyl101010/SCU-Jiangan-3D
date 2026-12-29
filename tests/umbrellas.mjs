/** Sample one lap per rain umbrella. Expose the rig in the test bundle
 * only. No browser hook or debug API in the production application. */
import {strict as assert} from 'node:assert'
import {Vector3,PerspectiveCamera} from 'three'
import {Visitors,Joint,position,forearm,pairCover,singleCover,diningCenter,
  views,portraits,data,groundWithTrees} from './peopleRig.mjs'
const env={night:{value:0},rain:{value:0},clouds:{value:0}}
const crowd=new Visitors({env},data)
const {people,pose,at}=crowd
const {Sunshade,RightHand,RightLower,Head}=Joint
for(const pair of [true,false]){
  let overhead=Infinity,margin=Infinity,palm=0,wrist=0,n=0,samples=0
  for(const [i,a] of people.entries()){
    if(a.ride||a.glance===-1||(!a.glance&&a.shade>=.909)||!!a.glance!==pair)continue
    const {speed,lap}=a.course
    const {lip,radius}=pair?pairCover:singleCover
    const joint=(j,x=0,y=0,z=0)=>new Vector3(x*a.scale,y*a.scale,z*a.scale).applyMatrix4(pose.bones[j])
    if(pair)assert.equal(people[i+1].glance,-1)
    n++
    for(let t=0;t<lap/speed;t+=.11){
      position(at,a,t)
      crowd.walk(a,t,true,2)
      const center=joint(Sunshade,0,lip)
      palm=Math.max(palm,joint(RightHand,0,-.06,0).distanceTo(joint(Sunshade)))
      wrist=Math.max(wrist,joint(RightHand).distanceTo(joint(RightLower,0,-forearm)))
      // Use the maximum tilt of a rib and a conservative inscribed circle.
      // Measure a 10 cm horizontal radius around the centre of the hair.
      const m=pose.bones[Sunshade].elements
      const tilt=Math.hypot(m[1],m[9])
      const rim=center.y-radius*a.scale*tilt
      const coverage=.91*radius*a.scale*m[5]
      const checkHead=person=>{
        samples++
        const h=new Vector3(0,.302*person.scale,0).applyMatrix4(pose.bones[Head])
        margin=Math.min(margin,coverage-.1-Math.hypot(h.x-center.x,h.z-center.z))
        overhead=Math.min(overhead,rim-h.y)
      }
      checkHead(a)
      if(pair){
        const b=people[i+1]
        position(at,b,t)
        crowd.walk(b,t,false,2)
        checkHead(b)
      }
    }
  }
  console.log(pair?'Shared':'Single',{n,samples,palm,wrist,margin,overhead})
  assert.ok(n>0&&samples>0&&palm<.002&&wrist<.001&&margin>0&&overhead>0)
}

// Check a full lap at the west end. Read sole vertices out of the
// real garment mesh and transform them with the actual ankle matrix.
const ground=await groundWithTrees()
let clearance=Infinity,contact=0,poses=0,surfaces=0,spacing=Infinity,others=Infinity
const west=people.filter(a=>a.course.x===diningCenter[0])
assert.equal(west.length,11)
const points=west.map(()=>new Vector3())
const soles=west.map(a=>[Joint.LeftShoe,Joint.RightShoe].map(j=>{
  const p=a.patterns[2],out=[]
  for(let i=0;i<p.joint.length;i++)if(p.joint[i]===j&&p.pos[3*i+1]<-.0779)
    out.push(new Vector3().fromArray(p.pos,i*3).multiplyScalar(a.scale))
  assert.equal(out.length,9)
  return out
}))
const shoe=new Vector3()
const {lap,speed}=west[0].course
for(let t=0;t<lap/speed+.8;t+=.12){
  for(const [i,a] of west.entries()){
    position(at,a,t)
    crowd.contacts.count=0
    crowd.walk(a,t,a.glance===1,2)
    points[i].set(at.x,0,at.z)
    for(let k=0;k<i;k++){
      const d=points[k].distanceTo(points[i])
      spacing=Math.min(spacing,d)
      if(a.tempo!==west[k].tempo)others=Math.min(others,d)
    }
    for(const side of [-.46,0,.46]){
      const x=at.x-at.s*side,z=at.z+at.c*side
      assert.equal(ground.at(x,z),crowd.paving.height(x,z,false),'blocked '+[x,z])
      surfaces++
    }
    let lower=Infinity
    for(const side of [0,1]){
      const ankle=pose.bones[side?Joint.RightShoe:Joint.LeftShoe]
      for(const v of soles[i][side]){
        shoe.copy(v).applyMatrix4(ankle)
        const y=ground.at(shoe.x,shoe.z)
        assert.ok(y!==null,'shoe blocked '+[shoe.x,shoe.z])
        lower=Math.min(lower,shoe.y-y)
        surfaces++
      }
    }
    poses++
    clearance=Math.min(clearance,lower)
    contact=Math.max(contact,lower)
  }
}
console.log('Youth Plaza',{poses,surfaces,clearance,contact,spacing,others})
assert.ok(spacing>.85&&others>4&&clearance>-.0001&&contact<.0001)

// Verify visible students against a per-person reference with no route culling.
const centre=crowd.centre.clone()
let frames=0,peak=0,parasols=0,singles=0,shared=0,folded=0
for(const id of ['home','library','bridgeWalk','youthWalk','westCafe','eastPorch','qiming','qimingDoor','wingAutumn','wingLinkC','marketWindow','street','marketLane','marketEnd','westLane','westWalk','westCycle','eastLane','eastApproach']){
  for(const phone of [false,true]){
    const view=phone&&portraits[id]||views[id]
    const camera=new PerspectiveCamera(view.fov??53,phone?390/844:16/9,.05,2220)
    camera.position.set(...view.eye)
    camera.lookAt(...view.aim)
    camera.updateMatrixWorld()
    for(let k=0;k<64;k++){
      const quality=['medium','high','low'][k%3],fast=k%7===4,t=k*5.73
      // Check both dry evening and night as well as sunshine. Keep
      // alternating wet and dry so reused slots must clear both flags.
      env.rain.value=k%2
      env.night.value=k%8===0 ? .49 : k%8===2 ? 1 : 0
      crowd.tick(camera,t,quality,fast)
      const far=fast?162:quality==='low'?231:quality==='high'?490:375
      let count=0
      for(const [i,a] of people.entries()){
        if((fast||quality==='low')&&a.optional)continue
        position(at,a,t)
        centre.center.set(at.x,1+(a.course.deck??0),at.z)
        const e=camera.position
        if(e.distanceToSquared(centre.center)>far*far||Math.abs(e.y-centre.center.y)<1.5&&(at.x-e.x)**2+(at.z-e.z)**2<(a.ride?.93:.32))continue
        if(!crowd.view.intersectsSphere(centre))continue
        const actor=crowd.visible[count++]
        assert.equal(actor.id,i)
        assert.equal(actor.at.x,at.x)
        assert.equal(actor.at.z,at.z)
        if(env.rain.value){
          assert.equal(actor.pair,a.glance===1)
          assert.equal(actor.shade,actor.pair||a.shade>0&&a.shade<.909)
          if(actor.pair)shared++
          else if(actor.shade)singles++
        }else{
          assert.equal(actor.pair,false)
          const sunny=a.shade>0&&a.shade<.214
          if(env.night.value){
            assert.equal(actor.shade,false)
            if(sunny)folded++
          }else{
            assert.equal(actor.shade,sunny)
            if(actor.shade)parasols++
          }
        }
      }
      assert.equal(crowd.figures.count>0,count>0)
      assert.ok(crowd.contacts.count>=count&&crowd.contacts.count<=3*count)
      assert.ok(crowd.figures.count<crowd.figures.capacity)
      assert.ok(crowd.tyres.count<=crowd.tyres.instanceMatrix.count)
      assert.equal(crowd.reflectedWheels.instanceMatrix,crowd.tyres.instanceMatrix)
      peak=Math.max(peak,crowd.figures.count)
      frames++
    }
  }
}
assert.ok(parasols&&singles&&shared&&folded)
console.log('Visible canopy samples',{parasols,singles,shared,folded})
console.log('Visibility',{frames,peak,people:people.length,low:people.filter(a=>!a.optional).length})
