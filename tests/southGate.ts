import assert from 'node:assert/strict'
import * as T from 'three'
import {closestSurfaces} from './photoPoints'
import {catalog,walkPoint} from '../src/navigation/places'
import {views} from '../src/core/views'
import study from '../data/south-gate-study.json'
import {frame} from '../src/model/api'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {publicPlaces} from '../src/model/landscape'
import {Batch,release} from '../src/model/batch'
import type {Materials} from '../src/world/materials'
import type {Campus} from '../src/core/types'
import {southGate,southStone,southLevel,southReaders,southScooter} from '../src/model/southGatePlan'
import {inside} from '../src/core/geometry'
import {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'

export function checkSouthStone(data:Campus,ground:Ground,trees:Plant[]){
  const {q,local}=southGate
  const apron=data.areas.filter(a=>southStone(a.id))
  const plain=new Ground(data,[trees],false)
  const crossing=apron.find(a=>a.id==='south-drive')!
  assert.equal(crossing.layer,'road')
  assert.equal(apron.length,3)
  assert.equal(data.ways.find(a=>a.id==='w484339160')?.width,8.8)
  assert.equal(data.ways.filter(a=>a.id.startsWith('w953475813-pass')).length,4)
  // Short local routes bend around the inscription. Their mapped centres
  // remain, with stone on both sides and no asphalt wedges on the apron.
  const drive=data.areas.filter(a=>a.id==='drive')
  let transfer=0
  for(let i=-104;i<=104;i++)for(let j=16;j<=116;j++){
    const pt=q(i*.25,j*.25)
    assert(apron.some(a=>inside(pt,a.plan)),'south forecourt slab '+pt)
    transfer++
  }
  // The two flanking portals open onto paving all the way to the
  // pavement. Test its extent separately from the walkable campus limit.
  for(const sign of [-1,1]){
    for(let i=105;i<=198;i++)for(let j=14;j<=107;j++){
      const pt=q(sign*i*.25,j*.25)
      assert(apron.some(a=>a.layer==='plaza'&&inside(pt,a.plan)),'side forecourt '+pt)
      transfer++
    }
    for(let j=4;j<=26;j++){
      assert(!apron.some(a=>inside(q(sign*51,j),a.plan)),'stone beyond portal')
    }
  }
  for(const side of ['east','west']){
    const way=data.ways.find(w=>w.id==='w953475813-'+side)!
    assert.equal(way.width,4.5)
    for(const point of way.path.slice(0,3)){
      assert(apron.some(a=>inside(point,a.plan)))
      assert(!drive.some(a=>inside(point,a.plan)))
    }
  }
  // Two one-way carriageways, each with three lanes. Check the four rows
  // of dashes between the side junctions and the four solid edges.
  let white=0
  for(const [wayId,centre] of [['w219872348',35.06],['w539235898',47.29]] as const){
    const way=data.ways.find(w=>w.id===wayId)!
    const half=(way.width-.84)/2
    const rows=[-half,-half/3,half/3,half]
    const counts=rows.map(()=>0)
    for(const [x,z,a,b,kind] of data.paint){
      const [u,v]=local([(x+a)/2,(z+b)/2])
      if(Math.abs(u)>11.8||Math.abs(v-centre)>way.width/2)continue
      assert.equal(kind,0,'only white paint on this divided road')
      const row=rows.findIndex(d=>Math.abs(v-centre-d)<.28)
      assert(row>=0,'unexpected lane offset '+v)
      const length=Math.hypot(x-a,z-b)
      assert(row===1||row===2?Math.abs(length-3)<.02:length>10)
      counts[row]++
      white++
    }
    assert(counts.every(n=>n>0),'incomplete markings at '+wayId)
  }
  console.log('South forecourt:',transfer,'stone samples,',white,'white lines on two three-lane carriageways.')
  let open=0,seat=0
  for(let i=-104;i<=104;i++)for(let j=-92;j< -16;j++){
    const u=i*.25,v=j*.25
    const point=q(u,v)
    assert.ok(apron.some(a=>inside(point,a.plan)),'gap between approach and doors '+point)
    const level=ground.at(...point)
    if(level===null){
      assert.ok(Math.abs(u+23.14)<1.4&&Math.abs(v+16.41)<.8,'obstruction at '+point)
      assert.equal(plain.at(...point),southLevel,'ground at bench')
      seat++
    }else{
      assert.equal(level,southLevel)
      open++
    }
  }
  assert.ok(seat>20&&open>15800)
  // White edge stripes stop short. Keep both zebra crossings beyond it.
  const zebra=[0,0]
  for(const [x,z,a,b,type] of data.paint){
    for(const point of [[x,z],[a,b],[(x+a)/2,(z+b)/2]] as const){
      const [u,v]=local([point[0],point[1]])
      if(v>-6||v< -15)continue
      assert.ok(Math.abs(u)>27.2,'road marking over joint '+point)
      if(type===2&&Math.abs(u)<35)zebra[Number(u>0)]++
    }
  }
  assert.ok(zebra.every(n=>n>=3))
  console.log('South gate paving',open,'open,',seat,'at seat, retained crossing markings',zebra)
}

function wallFrame(data:Campus){
  const ring=data.areas.find(a=>a.id==='w604463312')!.plan[0]
  const [x,z]=ring[2],[e,n]=ring[3]
  return frame([(x+e)/2,(z+n)/2],Math.atan2(z-n,e-x))
}

function checkPoolPaths(data:Campus,ground:Ground){
  const {q,p,local}=wallFrame(data)
  const cam=new OrbitWalls(data)
  const pools=data.areas.filter(a=>['w604463305','w604463309','w604463312'].includes(a.id))
  assert.equal(pools.length,3)
  for(const {plan:[points]} of pools){
    const mean=(index:0|1)=>points.reduce((n,a)=>n+a[index],0)/points.length
    assert.equal(ground.at(mean(0),mean(1)),null)
  }
  for(const u of [-15,-8,-1,.63,1,8,15]){
    const start=q(u,5),end=q(u,-5)
    const [x,v]=local(ground.move(start,end[0]-start[0],end[1]-start[1]))
    assert(Math.abs(x-u)<.001&&v>.72&&v<.79,'blocked by north plinth')
    for(const [a,b] of [[5,-5],[-5,5]]){
      const hit=(y:number)=>cam.limit(new T.Vector3(...p(u,y,a)),new T.Vector3(...p(u,y,b)))
      assert(hit(1.71)>.33&&hit(1.71)<.41,'camera clips fountain wall')
      assert.equal(hit(2.65),1)
    }
  }
  for(const u of [-19,-18.5,-18,18,18.5,19]){
    for(let i=0;i<=320;i++)assert.equal(ground.at(...q(u,14-i*.25)),southLevel,'pool walk '+[u,i])
    for(const [a,b] of [[14,-66],[-66,14]]){
      const start=q(u,a),end=q(u,b)
      const reached=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert(Math.hypot(reached[0]-end[0],reached[1]-end[1])<.002)
    }
  }
}

/** The four coping/sign points were read separately from the two base
 * points constraining the camera. Retain the same profile for both LODs. */
function checkWall(root:T.Group,data:Campus,photo:(v:T.Vector3)=>number[],detail:boolean){
  const {p}=wallFrame(data)
  const point=(u:number,y:number,v:number)=>new T.Vector3(...p(u,y,v))
  const refs=[...study.farPoolRim,...study.farNotice]
  const anchor=[point(-16.168,1.786,0),point(16.168,1.786,0),
    point(.18,1.351,.122),point(1.084,.727,.122)]
  const px=closestSurfaces(root,anchor,.001).map(photo)
    .map(([x,y],i)=>Math.hypot(x-refs[i][0],y-refs[i][1]))
  assert(Math.max(...px)<1.8,'rim and panel projections '+px)
  let rays=0
  for(const u of [-15.7,-12,-5,.63,8,14,15.7]){
    const top=new T.Raycaster(point(u,3,-.23),new T.Vector3(0,-1,0),0,3).intersectObject(root)[0]
    assert(top&&Math.abs(top.point.y-1.786)<.005)
    for(const y of [-.59,-.27,.056,.4,.845,1.02,1.415,1.71]){
      const from=point(u,y,-2.8),towards=point(u,y,.51).sub(from).normalize()
      const hit=new T.Raycaster(from,towards,0,2.41).intersectObject(root)[0]
      assert(hit,'open waterline at '+[u,y])
      rays++
    }
  }
  if(detail){
    const band=[point(0,.079,5.76),point(.8,.078,11.68)]
    closestSurfaces(root,band,.001)
  }
  // On every low edge and near the ten mitres there must be one cap
  // surface facing the sky, excluding a hit exactly on an internal seam.
  let caps=0
  for(const area of data.areas){
    if(!['w604463305','w604463309','w604463312'].includes(area.id))continue
    const rim=area.plan[0],middle=area.id==='w604463312'
    const top=middle?.4365:.3735
    for(let i=0;i<rim.length;i++){
      if(middle&&i===2)continue
      const [x,z]=rim[i],[e,n]=rim[(i+1)%rim.length]
      const length=Math.hypot(e-x,n-z)
      for(const along of [.061,.231,.826,length*.263,length*.647,length-.137]){
        for(const d of [-.173,.058,.191]){
          const from=new T.Vector3(x+((e-x)*along+(z-n)*d)/length,.66,z+((n-z)*along+(e-x)*d)/length)
          if(middle&&(i===1&&along>length-1||i===3&&along<1))continue
          const hit=new T.Raycaster(from,new T.Vector3(0,-1,0),0,.35).intersectObject(root)
          const level=hit[0]?.point.y??0
          assert(level>top-.015&&level<top+.0001,'missing coping '+[area.id,i,along,d,level])
          assert(hit.filter(x=>Math.abs(x.point.y-top)<.001).length<=1,'overlap at '+[area.id,i,along,d])
          caps++
        }
      }
    }
  }
  console.log('Low coping samples',caps)
  console.log('Fountain wall px',px.map(x=>x.toFixed(2)),'water-side rays',rays)
}

/** The roof, the glass and side edges were not used to recover either
 * camera. Compare against the rendered geometry rather than the plan. */
function reproject(root:T.Group,data:Campus,detail:boolean){
  const {p}=southGate
  const {viewport:[w,h],visible:[width,height]}=study
  const photo=(name:string,roll:number)=>{
    const {fov,eye,aim}=views[name]
    const camera=new T.PerspectiveCamera(fov,width/height,.1,4400)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    return (v:T.Vector3)=>{
      v.project(camera)
      const x=v.x*width*.5,y=-v.y*height*.5
      return [w*.5+x*Math.cos(roll)-y*Math.sin(roll),h*.5+x*Math.sin(roll)+y*Math.cos(roll)]
    }
  }
  const near=photo('southGatePhoto',study.roll[0])
  const far=photo('southSquarePhoto',study.roll[1])
  checkWall(root,data,far,detail)
  const point=(x:number,y:number,z:number)=>new T.Vector3(...p(x,y,z))
  const sides=[1,-1]
  const cabinets=[...southReaders.east,...southReaders.west]
  const feet=closestSurfaces(root,cabinets.map(([u,v])=>point(u,southLevel,v)),.001)
  const measured=[...study.nearEastCabinetFoot,...study.nearWestCabinetFoot]
  const gap=feet.map(near).map(([x,y],i)=>Math.hypot(x-measured[i][0],y-measured[i][1]))
  assert.equal(gap.length,7)
  console.log('South entrances, cabinet feet in px',gap.map(d=>d.toFixed(2)))
  assert(Math.max(...gap)<6.1)
  const roof=sides.flatMap(s=>[2.7545,-2.4045].map(v=>point(s*15.379,5.71,v)))
  const panes=[32.445,17.283,-17.283,-32.445].map(u=>point(u,4.6,-1.7685))
  const stone=sides.flatMap(s=>[49.05,48,46.4,43.225,42.6,37.6,35.34].map(u=>point(s*u+.5,4.6,-1.919)))
  const samples=closestSurfaces(root,[...roof,...panes,...stone],.001)
  const roofPx=samples.slice(0,4).map(near).map(([x,y],i)=>Math.hypot(x-study.nearRoof[i][0],y-study.nearRoof[i][1]))
  const glassPx=samples.slice(4,8).map(far).map(([x],i)=>Math.abs(x-study.farGlassX[i]))
  const edges=study.farEdgesX.flat()
  const endPx=samples.slice(8).map(far).map(([x],i)=>Math.abs(x-edges[i]))
  const error=(pixels:number[])=>[pixels.reduce((a,b)=>a+b,0)/pixels.length,Math.max(...pixels)].map(x=>x.toFixed(2))
  console.log('Gate projection mean/max px, 4 roof, 4 glass, 14 side edges',error(roofPx),error(glassPx),error(endPx))
  for(const px of [roofPx,glassPx,endPx])assert(Math.max(...px)<5.5)
}

export function checkSouthGate(data:Campus,ground:Ground){
  const {q,p}=southGate
  checkPoolPaths(data,ground)
  const place=catalog(data).find(o=>o.id==='n8825322620')!
  const here=walkPoint(place),look=place.look!
  const reached=ground.move(here,look[0]-here[0],look[1]-here[1])
  assert(Math.hypot(reached[0]-look[0],reached[1]-look[1])<.001,'walk straight from search')
  const entries=[-46.70,-39.60,-12.75,-9.02,9.02,12.75,40.60,47.70]
  const lanes=data.ways.filter(w=>w.id.startsWith('w953475813-pass-'))
  assert.equal(lanes.length,4)
  for(const lane of lanes){
    const [u]=southGate.local(lane.path.at(-1)!)
    assert.equal(lane.width,1.25)
    assert.ok(Math.abs(u-entries[Number(lane.id.slice(-1))+1])<.01)
    if(Math.abs(u)<12)continue
    const v=u<0?-1.1:-1.69
    for(const side of [-1,1]){
      assert.notEqual(ground.at(...q(u+side*.32,v)),null,'open inside reader lane')
      assert.equal(ground.at(...q(u+side*.60,v)),null,'reader narrows outer lane')
      assert.notEqual(ground.at(...q(u+side*.60,-4)),null,'open approach before reader')
    }
  }
  for(const [u,v] of [...southReaders.east,...southReaders.west])
    assert.equal(ground.at(...q(u,v+.57)),null,'entrance cabinet')
  for(const [u,v] of [[20.54,-2.884],[14.65,-.96],[-13.61,-2.04],[-14.42,-2.04]])
    assert.equal(ground.at(...q(u,v)),null,'foreground fixture')
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const model=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    model.sign=()=>{}
    publicPlaces(model,data,detail,'south')
    const group=model.build('south')
    group.updateMatrixWorld()
    reproject(group,data,detail)
    const bike=frame(q(southScooter.u,southScooter.v),southScooter.yaw)
    for(const z of [-.52,.536]){
      const ray=new T.Raycaster(new T.Vector3(...bike.p(0,southLevel+.11,z)),new T.Vector3(0,-1,0),0,.14)
      assert(ray.intersectObject(group).some(hit=>Math.abs(hit.point.y-southLevel)<.005),'tyre on gate paving')
    }
    let triangles=0,lines=0,points=0
    for(const m of group.children)if(m instanceof T.Mesh){
      const length=m.geometry.index?.count??m.geometry.getAttribute('position').count
      triangles+=length/3*(m instanceof T.InstancedMesh?m.count:1)
    }
    for(const u of entries)for(const du of [-.32,0,.32]){
      const x=u+du
      const a=q(x,-5.1),b=q(x,-.5)
      for(let k=0;k<=92;k++){
        assert.notEqual(ground.at(...q(x,-5.1+k*.05)),null,'blocked gate at '+[x,k])
        points++
      }
      for(const [from,to] of [[a,b],[b,a]]){
        const at=ground.move(from,to[0]-from[0],to[1]-from[1])
        assert.ok(Math.hypot(at[0]-to[0],at[1]-to[1])<.02,'south passage '+x)
      }
      for(const y of [.32,1.68,2.08]){
        const origin=new T.Vector3(...p(x,y,-5.1))
        const dir=new T.Vector3(...p(x,y,4.8)).sub(origin)
        const ray=new T.Raycaster(origin,dir.normalize(),0,9.9)
        const hit=ray.intersectObject(group)[0]
        assert.ok(!hit,'gate '+x+' height '+y+' hit '+hit?.object.name+' '+hit?.point.toArray())
        lines++
      }
    }
    for(const x of [-46.70,-39.60,-12.75,-9.02,9.02,40.60,47.70]){
      const ray=new T.Raycaster(new T.Vector3(...p(x,1.68,-.71)),new T.Vector3(0,1,0),0,6)
      const hit=ray.intersectObject(group)[0]
      assert.ok(hit&&hit.point.y>3.4&&hit.point.y<5.1,'missing overhead masonry '+x)
    }
    for(const s of [-1,1]){
      for(let i=0;i<11;i++){
        const y=.524+i*.409
        const start=new T.Vector3(...p(s*19.56,y,-3))
        const axis=new T.Vector3(...p(s*19.56,y,0)).sub(start).normalize()
        const blade=new T.Raycaster(start,axis,0,.989)
        assert(blade.intersectObject(group).length>0,'missing louver '+i)
      }
      for(const u of [7.85,10.31,15.91,22.5,30.43,36.45,43.61,44.17,48.52]){
        assert.equal(ground.at(...q(s*u,-2.03)),null,'pier '+s*u)
      }
    }
    assert.equal(ground.at(...q(0,-1.5)),null)
    console.log('South gate',detail?'near':'far',triangles,'triangles,',points,'samples,',lines,'clear rays')
    release(group)
  }
  material.dispose()
}
