import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import type {Point} from '../src/core/types'
import {overpass,type Ground} from '../src/navigation/ground'
import {approaches,destination} from '../src/navigation/destination'
import {walkPoint,type Place} from '../src/navigation/places'
import {Network,plan,separation,type Landing,type Itinerary} from '../src/navigation/router'
import {walkPoint as avenue} from '../src/model/qimingWalkPlan'
import {gallerySurface} from '../src/model/artCourtPlan'
import {hallBay} from '../src/model/auditoriumPlan'
import {canalAxis} from '../src/model/canalPlan'
import {wingArrival} from '../src/model/wings'
import {officeFrame} from '../src/model/mingyuanPlaza'
import {Guidance} from '../src/navigation/guidance'
import {cell,count,neighbor,clearLine} from '../src/navigation/walkGrid'

export function landing(ground:Ground,point:Point,from?:number):Landing{
  const floor=ground.at(...point,from)
  assert.ok(floor!==null,'inaccessible endpoint '+point)
  return {point,floor}
}

// Feed the polyline back into the movement controller. Any slide, stop,
// change of deck or shortened step invalidates the path.
export function replay(ground:Ground,route:Itinerary,a:Landing,b:Landing,stride:number){
  assert.deepEqual(route.points[0],a.point)
  assert.deepEqual(route.points.at(-1),b.point)
  let length=0,steps=0,floor=a.floor
  const guide=new Guidance(route,b)
  if(route.length>=2.45)assert.ok(guide.update(ground,a,0),'different floors at the same position')
  for(let i=1;i<route.points.length;i++){
    const p=route.points[i-1],q=route.points[i]
    const metres=separation(p,q),n=stride?Math.ceil(metres/stride):1
    length+=metres
    steps+=n
    let at=p
    for(let j=1;j<=n;j++){
      const x=p[0]+(q[0]-p[0])*j/n,z=p[1]+(q[1]-p[1])*j/n
      at=ground.move(at,x-at[0],z-at[1],floor)
      assert.ok(Math.hypot(at[0]-x,at[1]-z)<1e-6,'slid '+p+' to '+q+' at '+x+','+z+' actual '+at)
      const y=ground.at(...at,floor)
      assert.ok(y!==null,'blocked '+at)
      floor=y
      if(j%23===0||j===n){
        const hint=guide.update(ground,{point:at,floor},Math.atan2(q[0]-p[0],p[1]-q[1]))
        if(hint){
          assert.ok(!hint.off,'following own route must not demand a detour')
          assert.ok(Number.isFinite(hint.remaining+hint.angle))
        }
      }
    }
  }
  assert.ok(Math.abs(length-route.length)<.0001)
  assert.ok(Math.abs(floor-b.floor)<.001,'end on wrong level')
  assert.equal(guide.update(ground,b,0),null,'arrival not acknowledged')
  return steps
}

export async function checkRoutes(ground:Ground,places:Place[],all=false){
  const packed=JSON.parse(readFileSync('public/data/walk.json','utf8'))
  const graph=new Network(packed)
  const show=(id:string)=>landing(ground,walkPoint(places.find(p=>p.id===id)!))
  let cells=0,edges=0
  for(let i=0;i<count;i++){
    if(!graph.grid[i])continue
    cells++
    assert.ok((graph.grid[i]>>4)>=4)
    for(let d=0;d<4;d++){
      const j=neighbor(graph.grid,i,d)
      if(j<0)continue
      edges++
      assert.ok(graph.grid[j])
      assert.equal(neighbor(graph.grid,j,d+4),i)
    }
  }
  console.log('Walk grid',cells,edges,packed.links.length,'crossings')
  assert.ok(cells>400000&&edges>1500000&&packed.links.length)
  // The last stone post blocks a two-metre grid link at the east end
  // of the Long Bridge. Both ends are accessible around a nearby seat.
  const lakeSide=landing(ground,[-116,212]),squareSide=landing(ground,[-114,212])
  const lakeCell=cell(...lakeSide.point),squareCell=cell(...squareSide.point)
  assert.ok(graph.grid[lakeCell]&&graph.grid[squareCell])
  assert.equal(neighbor(graph.grid,lakeCell,0),-1)
  assert.equal(neighbor(graph.grid,squareCell,4),-1)
  assert.equal(clearLine(ground,...lakeSide.point,lakeSide.floor,...squareSide.point,squareSide.floor),false)
  const middle=overpass.q(0,0)
  const upstairs=landing(ground,middle),street=landing(ground,middle,0)
  assert.ok(upstairs.floor>5&&street.floor<1)
  assert.ok((await plan(graph,ground,street,upstairs))!.length>60,'wrong deck')
  assert.equal(await plan(graph,ground,{point:[2000,2000],floor:0},street),null)
  const controller=new AbortController()
  const abort=new Error('cancel')
  controller.abort(abort)
  await assert.rejects(plan(graph,ground,show('long'),show('east'),controller.signal),abort)
  const courtyard=(u:number,v:number)=>landing(ground,officeFrame.q(u,v))
  const stair=landing(ground,[-571.65,118]),under=landing(ground,stair.point,0)
  assert.ok(stair.floor>4&&under.floor<.2)
  assert.ok((await plan(graph,ground,under,stair))!.length>26,'walk to stair foot first')
  const lawn=landing(ground,[-530,184]),passage=landing(ground,lawn.point,0)
  assert.ok(lawn.floor>8&&passage.floor<.2)
  for(const z of [180,182,184,186,188]){
    assert.ok(graph.extra.get(cell(-544,z))?.some(v=>v.next===cell(-516,z)),'missing lower passage row '+z)
  }
  const garden=landing(ground,[-544,184]),river=landing(ground,[-516,184])
  const forecourt=landing(ground,[-562,184]),galleryDoor=landing(ground,[-570.46,176.54])
  const courtEntry=landing(ground,[-545.66,180.08])
  const artWalk=landing(ground,[-582,185.3]),entry=show('w604434193')
  const westBend=landing(ground,[-588,185.8]),eastBend=landing(ground,[-555.9,183.22])
  const cases:[string,Landing,Landing][]=[
    ['garden-long-east',westBend,entry],['garden-long-west',entry,westBend],
    ['garden-wall',westBend,eastBend],['garden-return',eastBend,westBend],
    ['garden-passage',westBend,passage],['garden-path',passage,westBend],
    ['garden-out',artWalk,entry],['garden-back',entry,artWalk],
    ['garden-channel',artWalk,passage],['garden-gallery',passage,artWalk],
    ['passage-to-roof',passage,lawn],['roof-to-passage',lawn,passage],
    ['gallery-east',garden,river],['gallery-west',river,garden],
    ['display-to-doors',passage,forecourt],['display-from-doors',forecourt,passage],
    ['display-to-gallery',courtEntry,galleryDoor],['display-from-gallery',galleryDoor,courtEntry],
    ['gallery-centre',garden,passage],['gallery-return',passage,garden],
    ['gallery-exit',passage,river],['gallery-enter',river,passage],
    ['art-deck-up',under,stair],['art-deck-down',stair,under],
    ['art-arcade',landing(ground,[-576,116]),landing(ground,[-567,119])],
    ['quay-out',lakeSide,squareSide],['quay-in',squareSide,lakeSide],
    ['tree-rows',courtyard(29.4,-47),courtyard(29.4,-64.7)],
    ['rear-doors',courtyard(25.9,-33),courtyard(-4.8,-68)],
    ['skyway',courtyard(-10,2.16),courtyard(24,-45)],
    ['below',landing(ground,overpass.q(0,-8)),landing(ground,overpass.q(0,8))],
    ['start-below',street,landing(ground,overpass.q(0,20))],
    ['up',landing(ground,overpass.q(-39,0)),landing(ground,overpass.q(39,0))],
    ['return',upstairs,street],['bridge-library',show('long'),show('w599647565')],
    ['teaching',show('w604436540'),show('hall')],['far',show('east'),show('w925856181')]
  ]
  // Exercise the registered A wall and the three different crossings.
  // Some of these paths begin or end on a raised landing, others start
  // underneath a beam. The ramp has handrails on both sides.
  const byTree=(u:number,d:number)=>landing(ground,avenue(u,d))
  const hall=(u:number,d:number)=>landing(ground,hallBay.q(u,d))
  const head=(id:string)=>{
    const block=places.find(p=>p.id===id)!.block!
    const portal=wingArrival(block)
    return (x:number,d:number)=>landing(ground,portal.q(x,d))
  }
  const B=head('w604436543'),C=head('w604436542'),D=head('w604436541')
  const qiming:[string,Landing,Landing][]=[
    ['aisle',byTree(12,4.57),byTree(182.8,4.57)],
    ['trunk',byTree(63.42,-4.11),byTree(63.42,3.58)],
    ['D-wall',D(-4,1.42),D(4,1.42)],
    ['C-steps',C(-.11,1),show('w604436542')],
    ['B-steps',show('w604436543'),B(-.11,1)],
    ['two-links',C(-.11,1),B(-.11,1)],
    ['hall-door',show('w604436543'),hall(12.61,1.33)],
    ['hall-ramp',hall(12.61,1.33),hall(24.17,1.33)]
  ]
  cases.push(...qiming)
  // The open centre and crossing are straight. The lateral trips
  // must go round the actual low hedges and the square planted wells.
  const aisle=(u:number,v:number)=>landing(ground,canalAxis.q(u,v))
  const canalEntry:[string,Landing,Landing][]=[
    ['channel-axis',aisle(-54,0),aisle(-3.6,0)],
    ['channel-cross',aisle(-36,-39),aisle(-36,31)],
    ['channel-opening',aisle(-51.1,-9.76),aisle(-25,-9.76)],
    ['channel-wells-north',aisle(-51.1,-16),aisle(-2,-16)],
    ['channel-wells-south',aisle(-53.8,14),aisle(-2,14)],
    ['channel-beds-south',aisle(-57,24),aisle(-32,28)],
    ['channel-beds-north',aisle(-59.4,-32),aisle(-35,-30)],
    ['channel-beds-inner',aisle(-48,-34),aisle(-36,-18)],
    ['channel-beds-outer',aisle(-49,25),aisle(-35,12)]
  ]
  for(const [id,a,b] of canalEntry)cases.push([id,a,b],[id+'-back',b,a])
  const front=(id:string)=>landing(ground,destination(places.find(p=>p.id===id)!))
  const north=front('w599535946'),south=front('w599535947')
  cases.push(['rows-south',north,south],['rows-north',south,north])
  const four=front('w923118807'),five=front('w923118700')
  const six=front('w956998276'),eight=front('w956998274')
  cases.push(['east-to-four',five,four],['east-to-five',four,five])
  for(const end of [four,five,six,eight])assert.equal(end.floor,.056,'outside the East doorway steps')
  if(all)cases.push(['east-to-six',four,six],['east-to-eight',six,eight],['east-leave-eight',eight,six])
  for(const id of Object.keys(approaches)){
    const goal=front(id),view=show(id)
    assert.ok(clearLine(ground,...view.point,view.floor,...goal.point,goal.floor,.42),'doorway '+id)
    for(let i=0;i<16;i++){
      const [x,z]=goal.point
      const step=ground.move([x,z],.72*Math.cos(i*Math.PI/8),.72*Math.sin(i*Math.PI/8))
      assert.ok(separation(goal.point,step)>.7199,'insufficient space at '+id)
    }
    if(all||id==='w599647565')cases.push(['door-'+id,show('long'),goal])
    if(all)cases.push(['leave-'+id,goal,show('long')])
  }
  if(all){
    for(const p of places)cases.push([p.id,show('long'),show(p.id)])
    for(let k=0;k<places.length;k+=3)
      cases.push(['pair-'+k,show(places[k].id),show(places[(k*37+113)%places.length].id)])
  }
  let metres=0,steps=0,misses=0
  const times:number[]=[]
  for(const [name,a,b] of cases){
    try{
      const t=performance.now()
      const route=await plan(graph,ground,a,b)
      times.push(performance.now()-t)
      assert.ok(route,'no path')
      if(name.startsWith('garden-')){
        assert.ok(route.length<separation(a.point,b.point)*1.12,'gallery detour')
        for(let j=1;j<route.points.length;j++){
          const first=route.points[j-1],last=route.points[j]
          const n=Math.ceil(separation(first,last)/.08)
          for(let k=0;k<=n;k++){
            const x=first[0]+(last[0]-first[0])*k/n,z=first[1]+(last[1]-first[1])*k/n
            assert.notEqual(gallerySurface(x,z),'grass','Route through raised grass '+[x,z])
          }
        }
      }
      if(name.startsWith('gallery-')){
        assert.equal(route.points.length,2,'detour inside an open passage')
        assert.ok(Math.abs(route.length-separation(a.point,b.point))<.001)
      }
      if(name.startsWith('display-')){
        assert.ok(!clearLine(ground,...a.point,a.floor,...b.point,b.floor),'straight through the display')
        assert.ok(route.length<separation(a.point,b.point)*1.42,'walk round the court, not the building')
        assert.ok(route.points.some(([x,z])=>x>=-551&&x<=-547&&z>185.5&&z<187),
          'turn between the display and the hedge')
      }
      if(name==='passage-to-roof'||name==='roof-to-passage'){
        assert.ok(route.length>130&&route.length<182,'unexpected route between floors')
        assert.ok(route.points.some(([,z])=>z>247),'must use south end of the roof')
        console.log(name,route.length.toFixed(2),'m')
      }
      if(name.startsWith('quay-')){
        console.log('Bridge landing',name,route.length.toFixed(2),'m',route.points.length,'points')
        assert.ok(route.length<14&&route.points.some(([,z])=>z>214.8),'pass beyond the bench')
      }
      if(qiming.some(([key])=>name===key)){
        console.log('Qiming route',name,route.length.toFixed(2),'m',route.points.length,'points')
        assert.ok(route.length<separation(a.point,b.point)*1.35,'unnecessary detour at '+name)
        if(name==='trunk')assert.ok(route.points.length>2,'cannot walk through a tree')
        if(name==='D-wall'||name==='hall-ramp')assert.equal(route.points.length,2)
        if(name==='C-steps'||name==='two-links')assert.ok(a.floor>.69)
        if(name==='B-steps'||name==='two-links')assert.ok(b.floor>.63)
      }
      if(name.startsWith('channel-')){
        const direct=separation(a.point,b.point)
        const beds=name.startsWith('channel-beds-'),trees=name.startsWith('channel-wells-')
        if(beds||trees){
          assert.ok(route.points.length>2&&route.length>direct,'cut across planting')
          assert.ok(route.length<direct*(beds?2:1.14),'unnecessary detour '+name)
        }else{
          assert.equal(route.points.length,2,'obstacle on the open paving')
          assert.ok(Math.abs(route.length-direct)<.001)
        }
      }
      if(name==='tree-rows'){
        assert.ok(route.length>17.72&&route.length<27,'expected a local detour around three trunks')
        assert.ok(route.points.length>2)
      }
      if(name==='rows-south'||name==='rows-north'){
        assert.ok(route.length>25&&route.length<26,'land at the doors, not the adjacent viewpoints')
        assert.equal(route.points.length,2,'direct path through the tree row')
      }
      if(name==='east-to-four'||name==='east-to-five'){
        assert.ok(route.length>21.5&&route.length<22.3,'use the entrances, not their viewpoints')
        assert.equal(route.points.length,2,'both garden openings must remain reachable from each other')
      }
      if(name==='east-to-six'||name==='east-to-eight'||name==='east-leave-eight'){
        assert.ok(route.length<2*separation(a.point,b.point),'detour around East entrances')
      }
      if(name==='below'||name==='start-below')assert.ok(route.length<31,'underpass detour')
      if(name==='up')assert.ok(route.length<90,'upper deck detour')
      if(name==='return')assert.ok(route.length>60,'incorrect direct descent')
      metres+=route.length
      steps+=replay(ground,route,a,b,all ? .086 : .17)
    }catch(e){
      console.error('FAIL',name,a.point,b.point,(e as Error).message.slice(0,170))
      misses++
    }
  }
  times.sort((a,b)=>a-b)
  console.log('Walk paths',times.length,'cases',Math.round(metres),'m',steps,'steps',
    'plan ms p50 p95 max',...[.5,.95,1].map(q=>Math.round(times[Math.floor(q*(times.length-1))])))
  assert.equal(misses,0)
}
