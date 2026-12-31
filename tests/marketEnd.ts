import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {views} from '../src/core/views'
import type {Campus,Vec} from '../src/core/types'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {parking,portal,postFaces,studioAxis,threshold} from '../src/model/marketStudio'
import {marketAxis,marketSurface,marketCycles,creamBike,hydrant,laneLights} from '../src/model/marketLane'
import {daylight} from '../src/world/twilight'
import {market,marketVolumes,marketBarriers,marketHeight,treeWells} from '../src/model/market'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'

export function checkMarketEnd(data:Campus,ground:Ground){
  const shops=data.buildings.filter(b=>/^w59958911[4567]$/.test(b.id))
  const third=shops.find(b=>b.id==='w599589114')!
  let bends=0
  marketVolumes([third],([rim],_,y)=>{
    if(y!==8.31)return
    const expected=[[-6.901,.945],[-13.148,2.264],[-19.994,1.273],[-25.906,1.085],[-28.577,.582]]
    const d=(y-marketSurface)/daylight.y
    for(const [i,[u,v]] of expected.entries()){
      const [x,z]=rim[i]
      const [a,b]=marketAxis.local([x-daylight.x*d,z-daylight.z*d])
      assert.ok(Math.hypot(u-a,v-b)<.002,'market noon eave')
      bends++
    }
  })
  assert.equal(bends,5)
  const plan=shops.find(b=>b.id==='w599589116')!.plan[0]
  const basis=(i:number,ring=plan)=>{
    const [x,z]=ring[i],dx=ring[i+1][0]-x,dz=ring[i+1][1]-z
    return {...frame(ring[i],Math.atan2(-dz,dx)),w:Math.hypot(dx,dz)}
  }
  const front=basis(16),side=basis(17)
  const {p,q,w}=front
  const walls=marketBarriers(shops)
  assert.equal(walls.length,76)
  for(const [r] of walls){
    const [x,z]=r[0]
    assert.equal(ground.at((x+r[2][0])*.5,(z+r[2][1])*.5),null)
  }
  for(const u of [0,1.1,w*.5,w-1,w])assert.equal(ground.at(...q(u,.15)),null)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    const box=batch.box.bind(batch),coords:Vec[]=[]
    // Capture actual luminaires for the offline ground bake. The data
    // never enter the runtime bundle and cannot drift without a test failure.
    const lamps:number[][]=[],arcade:number[][]=[]
    const point=([x,,z]:Vec)=>[Math.round(x*100),Math.round(z*100)]
    const cylinder=batch.cylinder.bind(batch)
    batch.cylinder=(pos,r,h,c,s,t,n)=>{
      if(s==='lit')lamps.push(point(pos))
      cylinder(pos,r,h,c,s,t,n)
    }
    const bands:[Vec,Vec][]=[]
    let high=0
    batch.box=(pos,size,c,yaw,s)=>{
      if(s==='lit'&&pos[1]<4)arcade.push(point(pos))
      if(c===0x066454){
        const strip=frame([pos[0],pos[2]],yaw!)
        const end=(s:number)=>strip.p(s*size[0]/2,pos[1],size[2]/2)
        bands.push([end(-1),end(1)])
      }
      if(c===0x222326&&size[1]===4.55){
        const screen=frame([pos[0],pos[2]],yaw!)
        for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++)
          coords.push(screen.p(i*size[0]*.112,pos[1]+j*size[1]*.19,size[2]*.5))
      }
      if(c===0xe8e9e4)high=Math.max(high,pos[1]+size[1]*.5)
      box(pos,size,c,yaw,s)
    }
    market(batch,shops,detail)
    assert.equal(lamps.length,9)
    if(detail){
      assert.ok(arcade.length>36)
      const src='data/market-lights.json',sample={lamps,arcade}
      if(process.argv.includes('--write-market-lights'))writeFileSync(src,JSON.stringify(sample)+'\n')
      assert.deepEqual(sample,JSON.parse(readFileSync(src,'utf8')),'run npm test -- --write-market-lights and rebake')
      console.log('Market lights',lamps.length,'poles',arcade.length,'under cover')
    }
    const group=batch.build('market')
    group.updateMatrixWorld(true)
    assert.ok(high>18&&high<19.5&&coords.length===45,'screen dimensions')
    const ray=new T.Raycaster()
    function cast(origin:Vec,target:Vec){
      const eye=new T.Vector3(...origin),d=new T.Vector3(...target).sub(eye)
      const distance=d.length()
      ray.set(eye,d.normalize())
      ray.far=distance+.03
      return {hit:ray.intersectObject(group,true)[0],distance}
    }
    // Follow the original four bends, including the asymmetric door in bay
    // 420. A door jamb is forward of its pane. In both meshes the projecting
    // rail must stay clear of the window dividers on the floor above it.
    const north=shops.find(b=>b.id==='w599589117')!.plan[0]
    for(let i=19;i<=22;i++){
      const {p,w}=basis(i,north)
      const expect=(x:number,y:number,z:number,material:string)=>{
        const {hit,distance}=cast(p(x,y,z+.17),p(x,y,z))
        assert.ok(hit&&Math.abs(hit.distance-distance)<.002&&hit.object.name.startsWith(material),
          'shop '+[detail,i,x,y,z,material,hit?.object.name,hit?.distance])
      }
      const door=i===20?w*.626:w*.5
      expect(door,2.385,.291,'metal')
      expect(door+.5,2.385,.226,'darkGlass')
      for(const fraction of [.23,.49,.74])expect(w*fraction,5.815,.202,'metal')
      expect(w*.61,5.382,2.138,'metal')
      const span=(w-.463)/Math.max(4,Math.round((w-.5)/.976))
      expect(.43+span,10.089,2.3715,'metal')
    }
    for(const name of ['youthPhoto','westCafeStreet','marketEnd']){
      for(const target of coords){
        const {hit,distance}=cast(views[name].eye,target)
        assert.ok(hit&&Math.abs(hit.distance-distance)<.052,name+' obstructed screen')
      }
    }
    for(let i=0;i<=30;i++){
      const u=w*i/30
      const {hit}=cast(p(u,1.63,5),p(u,1.63,-.2))
      assert.ok(hit&&hit.distance>4.6,'path in front of screen')
      assert.ok(ground.at(...q(u,1.1))!==null)
    }
    // Ground-level arcade continuity below the new upper floors.
    for(const offset of [.74,1.09,1.28]){
      const end=side.w-.28
      const {hit}=cast(side.p(.28,1.68,offset),side.p(end,1.68,offset))
      assert.ok(!hit,'arcade '+offset)
      for(let i=0;i<80;i++)assert.ok(ground.at(...side.q(.28+i*(end-.28)/80,offset))!==null)
    }
    // Match all three pole axes using two zoom levels. The foreground
    // base is obscured by the panorama controls. Check the visible top.
    const laneError:number[]=[]
    for(const photo of [views.marketLane,views.marketLamps]){
      const view=new T.PerspectiveCamera(photo.fov,1288/864,.05,200)
      view.position.fromArray(photo.eye)
      view.lookAt(...photo.aim)
      view.updateMatrixWorld()
      const read=(p:Vec,x:number,y:number)=>{
        const mark=new T.Vector3(...p).project(view)
        return Math.hypot(805+mark.x*644-x,540-mark.y*432-y)
      }
      if(photo===views.marketLane){
        // Compare the middle seam of the two long fascia panels to
        // readings independent of the poles. Include the bend in the slab.
        assert.equal(bands.length,4)
        const stripe:number[]=[]
        const screen=(p:Vec)=>{
          const a=new T.Vector3(...p).project(view)
          return [805+a.x*644,540-a.y*432]
        }
        const marks=[[397,503.5],[431,511],[505,526],[612,548],[631,552.5],[669,561]]
        for(const [x,y] of marks){
          const [[a,b],[c,d]]=bands[x<575?1:2].map(screen)
          assert(a<x&&x<c)
          stripe.push(Math.abs(b+(d-b)*(x-a)/(c-a)-y))
        }
        assert(Math.max(...stripe)<3.5,'storefront strip '+stripe)
        console.log('Market fascia',marks.length,'readings, max',Math.max(...stripe).toFixed(2),'px')
        const {u,v,h}=laneLights[0]
        laneError.push(read(marketAxis.p(u,h,v),918,348))
        // Vehicle depths are constrained by the walls. Keep the complete
        // model in front of the arcade rather than matching y exactly.
        const parking=[...marketCycles,creamBike]
        for(const [i,{origin:[x,z]}] of parking.entries()){
          const [a,b]=[[340,696],[407,690],[530,677]][i]
          assert.ok(read([x,marketSurface,z],a,b)<32)
        }
      }else{
        for(const [i,[x,y,tx,ty]] of [[922,765,918,609],[1159,770,1152,603]].entries()){
          const {u,v,h}=laneLights[i+1]
          laneError.push(read(marketAxis.p(u,marketSurface,v),x,y),read(marketAxis.p(u,h,v),tx,ty))
        }
        assert.ok(read(marketAxis.p(hydrant[0],marketSurface,hydrant[1]),646,759)<18)
      }
    }
    assert.ok(Math.max(...laneError)<6,'pole marks '+laneError)
    for(const vehicle of [...marketCycles,creamBike]){
      const at=frame(vehicle.origin,vehicle.yaw)
      for(const z of vehicle===creamBike?[-.52,.536]:[-.527,.527]){
        const [x,v]=at.q(0,z)
        assert.equal(ground.at(x,v),null)
        assert.equal(marketHeight(x,v),marketSurface)
        ray.set(new T.Vector3(x,marketSurface+.11,v),new T.Vector3(0,-1,0))
        ray.far=.14
        const hit=ray.intersectObject(group,true)
        for(const name of ['marketPaving','metal-instances'])
          assert.ok(hit.some(o=>o.object.name===name&&Math.abs(o.point.y-marketSurface)<.005),'wheel contact '+name)
      }
    }
    // Actual pedestrian radius is included in ground.at. Check both
    // sides of the foreground pole, then the gap between the twin posts.
    let n=0
    for(const [l,r,s,t] of [[-27,-16,-1.9,-.14],[-27,-16,1.38,3.2],[-9,35,-1.92,1.49]]){
      for(let u=l;u<=r;u+=.18)for(let v=s;v<=t;v+=.18){
        assert.equal(ground.at(...marketAxis.q(u,v)),marketSurface,'west street '+[u,v])
        n++
      }
    }
    console.log('West street',laneError.length,'lamp marks, max',Math.max(...laneError).toFixed(2),'px, six tyres,',n,'crossings')
    // Compare the shopfront with the independent wide-angle panorama.
    const edge=shops.find(b=>b.id==='w599589114')!.plan[0]
    const tx=edge[21][0]-edge[20][0],tz=edge[21][1]-edge[20][1]
    const angle=Math.atan2(-tz,tx)
    const axis=studioAxis({...frame(edge[20],angle),w:Math.hypot(tx,tz),yaw:angle})
    // Both the comparison and everyday camera positions must be walkable.
    for(const {eye} of [views.marketStudioPhoto,views.marketStudio]){
      assert.notEqual(ground.at(eye[0],eye[2]),null,'entry eye')
    }
    const photo=views.marketStudioPhoto
    const camera=new T.PerspectiveCamera(photo.fov,1288/864,.05,200)
    camera.position.fromArray(photo.eye);camera.lookAt(...photo.aim);camera.updateMatrixWorld()
    const errors:number[]=[]
    const mark=(v:Vec,x:number,y:number)=>{
      const point=new T.Vector3(...v).project(camera)
      errors.push(Math.hypot(644*(point.x+1)-x,432*(1-point.y)-y))
    }
    for(const [i,[a,v]] of postFaces.entries()){
      mark(axis.p(a,.12,v),i?1114:177,i?579:603)
      mark(axis.p(a,7.82,v),i?1012:265,i?252:242)
      const x=portal.x+(i?1:-1)*portal.half
      mark(axis.p(x,.12,portal.face),i?761:578,i?588:590)
      mark(axis.p(x+(i?.25:-.25),portal.roof,portal.lip),i?753:573,i?121:118)
    }
    mark([-758.70,4.63,442.52],809,331)
    const worst=Math.max(...errors)
    assert.ok(worst<15,'studio photo '+errors.join(','))
    for(const dx of [.268,.66,1.046]){
      const x=portal.x+dx
      const {hit}=cast(axis.p(x,1.53,4.66),axis.p(x,1.53,-3.8))
      assert.ok(hit&&hit.distance>6.33&&hit.distance<7.12,'visible flight '+hit?.distance)
    }
    for(const [u,v,turn] of parking){
      const at=frame(axis.q(u,v),axis.yaw+turn)
      assert.equal(ground.at(...at.q(0,0)),null)
      for(const z of [-.52,.536]){
        const [x,y]=at.q(0,z),h=marketHeight(x,y)
        assert.ok(h>.10&&h<.11)
        ray.set(new T.Vector3(x,h+.11,y),new T.Vector3(0,-1,0))
        ray.far=.14
        const hits=ray.intersectObject(group,true)
        assert.ok(hits.some(o=>o.object.name==='marketPaving'&&Math.abs(o.point.y-h)<.001))
        assert.ok(hits.some(o=>o.object.name==='metal-instances'&&Math.abs(o.point.y-h)<.005),'scooter tyre '+JSON.stringify(hits.map(o=>[o.object.name,o.point.y])))
      }
    }
    for(const x of [-.91,-.42,.26,.98]){
      const a=axis.q(x,8.67),b=axis.q(x,.51)
      for(const [start,end] of [[a,b],[b,a]]){
        const p=ground.move(start,end[0]-start[0],end[1]-start[1])
        assert.ok(Math.hypot(p[0]-end[0],p[1]-end[1])<.01,'studio lane '+x)
      }
    }
    // Neither louvres nor roof trim should span the two upper columns.
    for(const offset of [-1,0,1]){
      const localX=portal.x+offset
      const {hit}=cast(axis.p(localX,8.41,3.64),axis.p(localX,8.41,2.38))
      assert.ok(!hit,'trim across the opening')
    }
    let apron=0
    const tiles=group.children.find(o=>o.name==='tile')!
    for(let i=-90;i<=90;i+=2)for(let j=3;j<=24;j+=3){
      const [x,z]=axis.q(i/10,j/10)
      const h=marketHeight(x,z)
      ray.set(new T.Vector3(x,.34,z),new T.Vector3(0,-1,0))
      ray.far=.35
      const hit=ray.intersectObject(tiles,false)[0]
      assert.equal(!!hit,h===threshold)
      if(!hit)continue
      assert.ok(Math.abs(hit.point.y-threshold)<.001)
      const y=ground.at(x,z)
      if(y===null)continue
      assert.equal(y,threshold)
      apron++
    }
    assert.ok(apron>315)
    console.log('Covered walkway',apron,'footfalls')
    console.log('Studio',errors.length,'marks, max',worst.toFixed(2),'px, four tyres, entrance and stair')
    const path=group.children.find(o=>o.name==='marketPaving')!
    assert.ok(path instanceof T.Mesh)
    const pos=path.geometry.attributes.position,uv=path.geometry.attributes.uv
    for(let i=0;i<pos.count;i++){
      assert.equal(pos.getX(i),uv.getX(i))
      assert.equal(pos.getZ(i),uv.getY(i))
    }
    const street=frame([-739.53,423.75],.605)
    let streetSamples=0
    for(let i=-155;i<126;i++){
      for(const v of [-38,-23,-15,-8,-4,0,4,8]){
        const [x,z]=street.q(i+.43,v)
        ray.set(new T.Vector3(x,.4,z),new T.Vector3(0,-1,0))
        ray.far=.5
        const hits=ray.intersectObject(path,false)
        const level=marketHeight(x,z)
        assert.equal(!!level,!!hits.length,'street edge '+[i,v,x,z])
        if(!level||level>.11)continue
        assert.ok(Math.abs(hits[0].point.y-level)<.001)
        const floor=ground.at(x,z)
        if(floor!==null)assert.ok(floor>=level-.001)
        streetSamples++
      }
    }
    for(const [x,z] of treeWells){
      assert.equal(ground.at(x,z),null)
      ray.set(new T.Vector3(x+.42,.45,z+.48),new T.Vector3(0,-1,0))
      const hit=ray.intersectObject(group,true)[0]
      assert.ok(hit&&Math.abs(hit.point.y-marketHeight(x+.42,z+.48))<.02)
    }
    assert.ok(streetSamples>850)
    console.log('Shop tiles',streetSamples)
    console.log('Shop corner',detail?'near':'far',walls.length,'barriers, 135 screen and 34 arcade rays')
    release(group)
    mat.dispose()
  }
}
