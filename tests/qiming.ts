import assert from 'node:assert/strict'
import * as T from 'three'
import { daylight,sunrise } from '../src/world/twilight'
import { lakeLevel } from '../src/core/elevation'
import {checkCases} from './qimingCases'
import {checkHallWindows,checkHallReturn,checkHallRoof} from './hallSurvey'
import {checkBayShade} from './bayShade'
import {checkLobby} from './hallLobby'
import {checkHallEntry} from './hallEntry'
import {checkRear} from './qimingReturn'
import {checkWalkApron} from './qimingWalkEdge'
import {checkAvenue} from './qimingWalk'
import {checkQimingRoof} from './qimingRoof'
import {summerQiming} from './lakeSummer'
import study from '../data/qiming.json'
import plaza from '../data/qiming-plaza.json'
import {writeFileSync} from 'node:fs'
import {views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {orbitMinimum} from '../src/navigation/orbitWalls'
import {clearOfQiming} from './libraryPortrait'
import {inside} from '../src/core/geometry'
import {Batch,release} from '../src/model/batch'
import {qiming} from '../src/model/teaching'
import {bridgeFrame,bridgeSill} from '../src/model/axialPlan'
import {gripY,railAxis} from '../src/model/bridgeHardware'
import {hallFrame,panel} from '../src/model/auditoriumPlan'
import {gardenHedges,hedgeBarriers} from '../src/model/qimingGarden'
import {midDoor,clayBays,clayPitch,grid,qimingStorey,bay,classroomShift,classroomPier,classroomRails,classroomRib} from '../src/model/qimingArcade'
import {frame} from '../src/model/api'
import {eyeLevel,type Ground} from '../src/navigation/ground'
import {directory} from '../src/navigation/directory'
import {walkPoint} from '../src/navigation/places'
import {approachPitch} from '../src/navigation/landings'
import type {Campus, Point, Vec} from '../src/core/types'
import type {Materials} from '../src/world/materials'

const {p,q,local}=frame([-62.49,187.81],Math.atan2(-79.89,-110.65))
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

// Use the application's search result and walking pose. The post visible
// after a deliberate turn should never conceal the door at first arrival.
// Cover the central 40% of the 390 x 844 viewport and the same angular
// band on wider screens, before and after four metres of forward input.
function checkDoorView(root:T.Group,ground:Ground,data:Campus){
  // Start between the pillars and the panes to isolate the frames.
  // Check both sides of the three pairs at both levels of detail.
  const normal=new T.Vector3(...hallFrame.p(0,0,-1)).sub(new T.Vector3(...hallFrame.p(0,0,0)))
  const ray=new T.Raycaster(undefined,normal,0,1)
  const panel=(x:number,y:number,name:string,v:number)=>{
    ray.ray.origin.fromArray(hallFrame.p(x,y,-2.2))
    const first=ray.intersectObject(root,true)[0]
    const mat=first?.object.name.split('-')[0]
    assert.ok(mat===name||name==='darkGlass'&&mat==='glass','lost '+name+' at '+x+'/'+y)
    const [,depth]=hallFrame.local([first.point.x,first.point.z])
    assert.ok(Math.abs(depth-v)<.003,'bad door depth '+depth)
  }
  for(const i of [2,3,4]){
    const x=grid(i)
    panel(x,1.2,'metal',-2.887)
    for(const s of [-1,1]){
      panel(x+s*.47,1.2,'darkGlass',-2.914)
      panel(x+s*.47,1.443,'metal',-2.894)
      panel(x+s*bay*.401,1.28,'metal',-2.887)
    }
  }
  const place=directory(data).find(p=>p.id==='w604436540')!
  const [x,z]=walkPoint(place),[u,v]=place.look!
  const d=Math.hypot(u-x,v-z),floor=ground.at(x,z)!
  const heading=Math.atan2(u-x,z-v)
  const cam=new T.PerspectiveCamera(69,390/844,.13,32)
  cam.rotation.set(approachPitch(place.block!.height,floor+eyeLevel,d),-heading,0,'YXZ')
  const cast=new T.Raycaster()
  for(const metres of [0,2,4]){
    const [a,b]=ground.move([x,z],metres*(u-x)/d,metres*(v-z)/d,floor)
    cam.position.set(a,ground.at(a,b)!+eyeLevel,b)
    cam.updateMatrixWorld(true)
    for(let k=-5;k<=5;k++){
      cast.setFromCamera(new T.Vector2(k*.08,0),cam)
      const hit=cast.intersectObject(root,true)[0]
      assert.ok(hit,'no entrance at '+metres+' m')
      const [s,t]=hallFrame.local([hit.point.x,hit.point.z])
      assert.ok(Math.abs(s-midDoor)<bay/2&&t< -2.7&&t> -3.16,
        'entrance hidden after '+metres+' m by '+hit.object.name+' at '+s+'/'+t)
    }
  }
}

// Test the built depth of every row, including at the model switch.
// Walk from plaster to glazing to plaster on both sides of a pier.
function checkLakeOpenings(root:T.Group,detail:boolean){
  const axis=new T.Vector3(...p(0,0,0)).sub(new T.Vector3(...p(0,0,1))).normalize()
  const ray=new T.Raycaster(new T.Vector3(),axis,0,1.46)
  const visible=new Set(['metal','glass','lit','darkGlass','plaster','brick'])
  const meshes=root.children.filter(o=>visible.has(o.name.split('-')[0]))
  let hits=0
  const probe=(u:number,height:number,kind:string)=>{
    ray.ray.origin.fromArray(p(u,height,1))
    const hit=ray.intersectObjects(meshes,false)[0]
    assert.ok(hit,'gap at '+[u,height])
    const label=hit.object.name.split('-')[0]
    const pane=['glass','lit','darkGlass'].includes(label)
    assert.equal(pane?'pane':label,kind,'wrong surface at '+[u,height])
    if(kind==='brick'||kind==='plaster')assert.ok(hit.distance<1)
    if(kind==='pane'&&height<16.6)assert.ok(hit.distance>1,'window is proud of wall')
    hits++
    return 1-hit.distance
  }
  const {left,right,count,grille,blind}=clayBays
  for(let floor=0;floor<3;floor++)for(let i=0;i<count;i++){
    const a=left+clayPitch*i,y=2.1+floor*qimingStorey
    const glass=i===blind?'brick':'pane'
    // The upper limits measured in SCU 40421 are 16 and 7 of 44 pixels,
    // slightly less than the glass behind the returns.
    for(const side of [-1,1]){
      probe(a+clayPitch*(.42+.14*side),y,glass)
      probe(a+clayPitch*(.918+.054*side),y,i===count-1?'brick':glass)
    }
    for(const t of [.14,.75])probe(a+clayPitch*t,y,'brick')
  }
  const step=(right-left-.12)/grille
  for(let i=0;i<grille;i++){
    const x=left+.06+i*step
    if(i)probe(x,14.5,'metal')
    probe(x+.5*step,14.5,'pane')
  }
  for(let i=1;i<=37;i++){
    const x=grid(i)
    probe(x,23.1,'metal')
    for(const side of [-1,1]){
      probe(x+.75*side,23.1,'pane')
      probe(x+1.37*side,23.1,'plaster')
    }
  }
  // The sixth and fifth floor centres are about 13 px apart per
  // 44 px repeat in SCU 40421. Follow a vertical ridge, and check
  // which side of it is open, independently of steppedFloors.
  assert.ok(classroomShift/bay>.28&&classroomShift/bay<.32)
  assert.ok(classroomShift+classroomRib.width<=classroomPier)
  let ridges=0,gaps=0
  for(let j=1;j<=5;j++)for(let i=1.5;i<=36.5;i++){
    if(j<4&&i>15.5)continue
    const x=grid(i)-classroomShift/2,y=2.1+j*qimingStorey
    if((j===3||j===4)&&i>=6.5&&i<=10.5){
      if(i!==6.5){
        ray.ray.origin.fromArray(p(x,y,1))
        assert.equal(ray.intersectObjects(meshes,false).length,0,'terrace blocked at '+[i,j])
        gaps++
      }
      continue
    }
    assert.ok(Math.abs(probe(x,y,'plaster')-classroomRib.face)<.001)
    const left=j===2||j===4
    for(const side of [-1,1])probe(x+.7*side,y,(side<0)===left?'plaster':'pane')
    ridges++
  }
  assert.equal(ridges,107)
  assert.equal(gaps,8)
  // Locate both rails and the glass immediately above them on the
  // fixed half of each full opening. A short bay adjoins the terrace.
  const [low,high]=classroomRails
  assert.ok(low>1.15&&low<1.24&&high>2.70&&high<2.78)
  let windows=0
  for(let j=1;j<=5;j++)for(let i=1;i<=(j<4?15:37);i++){
    if((j===3||j===4)&&i>6&&i<11)continue
    const x=grid(i)+.46-(j===2||j===4?classroomShift:0)
    for(const h of classroomRails){
      probe(x,j*qimingStorey+h,'metal')
      probe(x,j*qimingStorey+h+.19,'pane')
    }
    windows++
  }
  assert.equal(windows,111)
  // From the photographed side the apparent width of a reveal can be
  // much larger than its depth. Check both sides of the first five
  // ridges at the actual camera, for each of the upper storeys.
  const eye=new T.Vector3(...views.qiming.eye)
  const oblique=new T.Raycaster()
  for(let j=1;j<=5;j++)for(let i=1.5;i<=5.5;i++){
    const x=grid(i)-classroomShift/2
    for(const side of [-1,1]){
      const target=new T.Vector3(...p(x+.675*side,2.1+j*qimingStorey,classroomRib.face))
      oblique.set(eye,target.sub(eye).normalize())
      const hit=oblique.intersectObjects(meshes,false)[0]
      assert.ok(hit)
      const label=hit.object.name.split('-')[0]
      const pane=['glass','lit','darkGlass'].includes(label)
      assert.equal(pane?'pane':label,(side<0)===(j===2||j===4)?'plaster':'pane',
        'square view blocked at '+[i,j,side])
    }
  }
  console.log('Lake openings',detail?'near':'far',hits,'surface rays')
}

// At oblique angles the hidden back of the corner glass used to
// show through the return. Sweep both sides of the folded edge from
// the two actual top corners. A reveal must cover the whole frame.
function checkGoldEdge(root:T.Group,rear:Vec,corner:Vec){
  const edge=new T.Vector3(...corner)
  const axis=edge.clone().sub(new T.Vector3(...rear)).normalize()
  const out=new T.Vector3(-axis.z,0,axis.x)
  const panes=root.children.filter(o=>/^(metal|glass)-instances$/.test(o.name))
  assert.equal(panes.length,2)
  const ray=new T.Raycaster()
  ray.far=.19
  for(const [width,normal] of [[axis,out],[out,axis]]){
    ray.ray.direction.copy(normal).negate()
    for(const y of [5.2,12.16,23])for(const u of [.055,.13,.21,.28,.34]){
      ray.ray.origin.copy(edge).addScaledVector(width,-u).addScaledVector(normal,.1).setY(y)
      const hit=ray.intersectObjects(panes,false)[0]
      assert.ok(!hit,'frame behind the folded corner lacks clearance '+[u,y,hit?.object.name,hit?.distance])
    }
  }
}

function reprojection(parts:Record<string,Vec>,data:Campus){
  let count=0
  const results=Object.entries(study).map(([key,ref])=>{
    const aim=views[key],[w,h]=ref.viewport
    const camera=new T.PerspectiveCamera(aim.fov,w/h,.1,700)
    camera.position.set(...aim.eye)
    camera.lookAt(...aim.aim)
    camera.rotateZ(T.MathUtils.degToRad(aim.roll??0))
    shiftLens(camera,aim.shift)
    camera.updateMatrixWorld()
    if(key==='qiming'){
      // 34851 shows only brick around these eight pixels. A good fit
      // to the roof can still put the nearest points on the ring road.
      assert.ok(camera.position.y>=orbitMinimum(camera.position,data),'Camera would move after settling')
      assert.deepEqual(plaza.viewport,ref.viewport)
      assert.equal(plaza.brick.length,8)
      const pick=new T.Raycaster()
      const on=(id:string,y:number)=>{
        const v=pick.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())
        assert.ok(v,'Plaza ray above horizon')
        return data.areas.some(a=>a.id===id&&inside([v.x,v.z],a.plan))
      }
      for(const [x,y] of plaza.brick){
        pick.setFromCamera(new T.Vector2(2*(x+.5)/w-1,1-2*(y+.5)/h),camera)
        assert.ok(on('knowledge',.056)&&!on('zigzag',.092),'Qiming brick at '+[x,y])
      }
    }
    const errors=Object.entries(ref.marks).map(([k,[x,y]])=>{
      assert.ok(parts[k],key+' missing '+k)
      const v=new T.Vector3(...parts[k]).project(camera)
      const dist=Math.hypot(w*(v.x+1)*.5-x,h*(1-v.y)*.5-y)
      assert.ok(dist<21,key+' '+k+' '+dist.toFixed(2)+' px')
      return dist
    })
    if('reflections' in ref){
      const reflected=Object.entries(ref.reflections).map(([k,[x,y]])=>{
        const [px,py,pz]=parts[k]
        const v=new T.Vector3(px,2*lakeLevel-py,pz).project(camera)
        return Math.hypot(w*(v.x+1)*.5-x,h*(1-v.y)*.5-y)
      })
      const mean=reflected.reduce((a,b)=>a+b,0)/reflected.length
      assert.equal(reflected.length,17)
      assert.ok(Math.max(...reflected)<26&&mean<15,'lake projection '+mean)
      console.log('Hall reflection marks',reflected.length,mean.toFixed(2),Math.max(...reflected).toFixed(2))
    }
    count+=errors.length
    const mean=errors.reduce((a,b)=>a+b,0)/errors.length
    assert.ok(mean<6.7,key+' mean reprojection '+mean)
    return mean.toFixed(2)+'/'+Math.max(...errors).toFixed(2)
  })
  assert.equal(count,63)
  return results.join(' ')
}

function checkSquare(data:Campus,ground:Ground){
  const by=(id:string)=>data.areas.filter(a=>a.id===id)
  const turf=by('qiming-lawn')[0].plan
  const rim=by('qiming-rim')[0].plan
  assert.equal(rim.length,2)
  assert.equal(by('qiming-light').length,3)
  const edges=new Map<string,number>()
  for(const area of data.areas){
    if(area.id!=='knowledge'&&!area.id.startsWith('qiming-'))continue
    for(const ring of area.plan)for(let i=0;i<ring.length;i++){
      const key=[ring[i].join(','),ring[(i+1)%ring.length].join(',')].sort().join('/')
      edges.set(key,1+(edges.get(key)??0))
    }
  }
  for(const ring of rim)for(let i=0;i<ring.length;i++){
    const key=[ring[i].join(','),ring[(i+1)%ring.length].join(',')].sort().join('/')
    assert.equal(edges.get(key),2,'unsealed edge '+key)
  }
  const lanes=by('qiming-light')
  const beds=hedgeBarriers()
  assert.equal(beds.length,3)
  const groundAt=(u:number,v:number)=>ground.at(...bridgeFrame.q(u,v))
  let count=0
  gardenHedges({box([x,y,z],[w,h,d],tint,yaw,key){
    if(key!=='foliage')return
    const basis=frame([x,z],yaw??0)
    assert.ok(y+h/2>.7&&y+h/2<.9)
    for(const i of [-1,1])for(const j of [-1,1]){
      const point=basis.q(i*w/2,j*d/2)
      assert.ok(beds.some(b=>inside(point,b))&&lanes.some(a=>inside(point,a.plan)))
      assert.equal(ground.at(...point),null)
    }
    count++
  }})
  assert.equal(count,3)
  // The arc now sits between the wall and the end of the walk.
  const sample:Point=bridgeFrame.q(59,7.6)
  assert.equal(ground.at(...sample),.07)
  assert.ok(lanes.some(a=>inside(sample,a.plan))||by('qiming-dark').some(a=>inside(sample,a.plan))||
    by('knowledge').some(a=>inside(sample,a.plan)))
  assert.ok(inside(bridgeFrame.q(59,15),turf))
  assert.equal(groundAt(59,15),null)
  for(const v of [2.1,8.97,15.27,22.15])for(const offset of [-1,0,1]){
    const a=bridgeFrame.q(69,v+offset),b=bridgeFrame.q(80,v+offset)
    assert.ok(distance(ground.move(a,b[0]-a[0],b[1]-a[1]),b)<.02,'blocked hedge aisle')
  }
  console.log('Qiming garden, shared paving edges, low hedges and 12 clear crossings')
}

export function checkQiming(data:Campus,ground:Ground){
  checkSquare(data,ground)
  checkWalkApron(data,ground)
  const building=data.buildings.find(b=>b.kind==='qiming')!
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const model=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const piers:number[]=[]
    const box=model.box.bind(model)
    const marks:Record<string,Vec>={}
    const gold:Vec[][]=[],strips:Vec[][]=[],endLights:Vec[]=[]
    const skin:Vec[]=[],supports:Vec[]=[],openings:Vec[]=[]
    const reveals:Vec[][]=[],nearWall:Vec[][]=[],sideLights:Vec[]=[]
    const quad=model.quad.bind(model),cylinder=model.cylinder.bind(model)
    model.quad=(a,b,c,d,tint,key,uv)=>{
      if(key==='skylight')strips.push([a,d,c,b])
      if(key==='facingPanel'){
        if(tint===0xffde81)gold.push([a,b,c,d])
        else if(tint===0xf5eee1)skin.push(a,b,c,d)
      }
      // Locate the recessed pane behind each aperture without the outer sash.
      const [x,v]=local([a[0],a[2]])
      // Read each opening at the outer edges of both jambs. The inner
      // sash and open casements are offset from the finished wall.
      const jamb=local([c[0],c[2]])[0]
      const far=Math.abs(x-panel.b)<1e-6&&jamb<x-.1
      const near=Math.abs(x-panel.a)<1e-6&&jamb>x+.1
      if(key==='stone'&&b[1]>a[1]&&(near||far)){
        const wall=far?reveals:nearWall
        const pair=wall.at(-1)
        if(!pair||pair.length===4)wall.push([a,b])
        else{
          assert.equal(a[1],pair[0][1])
          assert.equal(b[1],pair[1][1])
          pair.push(b,a)
        }
      }
      const recess=Math.min(Math.abs(x-panel.a),Math.abs(x-panel.b))
      if((key==='lit'||key==='darkGlass')&&v>=panel.root&&Math.abs(recess-.225)<.001&&v<panel.nose){
        const z=local([c[0],c[2]])[1]
        openings.push([x,(a[1]+c[1])*.5,v*.67+z*.33])
      }
      quad(a,b,c,d,tint,key,uv)
    }
    model.cylinder=(xyz,r,h,...rest)=>{
      if(h>7&&xyz[1]-h/2<lakeLevel)supports.push([xyz[0],xyz[1]+h*.5,xyz[2]])
      cylinder(xyz,r,h,...rest)
    }
    let labels=0
    model.sign=(name,pos,w,h,angle,_colour,_family,_tilt,_lamp,_relief,shared)=>{
      if(name!=='启明楼  A座')return
      assert.ok(shared)
      assert.deepEqual(pos,hallFrame.p(midDoor,3.381,.147))
      assert.deepEqual([w,h],[3.89,.565])
      labels++
    }
    model.box=(pos,size,c,...args)=>{
      const [u,v]=local([pos[0],pos[2]])
      if(v> -1.18&&v<-.51&&size[1]>3.9&&size[1]<4&&u<29&&size[0]<.55)piers.push(u)
      if(u>176&&v< -4.3&&v> -5.4&&(args[1]==='lit'||args[1]==='darkGlass'))sideLights.push(pos)
      const [dx,dy,dz]=size.map(v=>v/2)
      const point=frame([pos[0],pos[2]],args[0]||0).p
      const edge=(x:number,y:number,z=dz)=>point(x,pos[1]+y,z)
      if(u>134&&u<135.2&&v<-6&&v>-13&&pos[1]>22&&args[1]==='glass')endLights.push(edge(dx,0,0))
      // Read positions from actual box corners, not from the fitting script.
      if(c===0xf4d373){
        marks.edge=edge(dx,dy)
        marks.crown=edge(dx,dy,-dz)
      }else if(c===0xaeada4)marks.foot=edge(-dx,dy)
      else if(c===0xbabbb6){
        marks.ledgeLeft=edge(-dx,-dy)
        marks.ledgeRight=edge(dx,-dy)
      }else if(args[1]==='brick'&&dx>5&&dx<9&&pos[1]>13){
        // Read the terrace lip and the full clay backing by material
        // and size. Changing the finish must not move a survey point.
        marks.holeFoot=edge(-dx,dy)
        marks.holeEnd=edge(dx,dy)
      }else if(args[1]==='brick'&&dx>30&&dy>5){
        marks.tiles=edge(-dx,dy)
        marks.redEnd=edge(dx,dy)
      }else if(c===0xe7e5da&&Math.abs(v)<.5&&dx>60)marks.tail=edge(dx,dy)
      else if(c===0xe7e5da&&Math.abs(v)<.5&&dx>32){
        marks.split=edge(-dx,0)
        marks.last=edge(dx,0)
      }else if(c===0x777874)marks.endFoot=edge(dx,0)
      box(pos,size,c,...args)
    }
    qiming(model,building,detail)
    // Six corners, a front and back with two quads each, six edge
    // returns. Each edge occurs twice in opposite directions.
    assert.equal(gold.length,10)
    const directed=new Set<string>()
    for(const points of gold)for(let i=0;i<4;i++){
      directed.add(points[i]+'>'+points[(i+1)%4])
    }
    assert.equal(directed.size,40)
    for(const key of directed)assert.ok(directed.has(key.split('>').reverse().join('>')))
    // Read the six survey points on the built front, not the plan.
    const [[rearDrop,inset,corner,rear],,[joint,lowInset,low,top]]=gold
    assert.deepEqual(joint,inset)
    assert.deepEqual(top,corner)
    Object.assign(marks,{rearDrop,inset,corner,rear,lowInset,low})
    assert.equal(piers.length,7)
    assert.equal(labels,1)
    const root=model.build(building.id)
    root.updateMatrixWorld(true)
    clearOfQiming(root)
    checkLakeOpenings(root,detail)
    checkDoorView(root,ground,data)
    if(detail)checkBayShade(root)
    checkGoldEdge(root,rear,corner)
    checkCases(root,ground,data,detail)
    checkQimingRoof(root,detail)
    checkAvenue(root,ground,detail)
    checkRear(root,ground,detail)
    checkHallEntry(root,ground,detail)
    checkLobby(root,ground,detail)
    const ray=new T.Raycaster()
    const lake=data.areas.find(a=>a.id==='r9454822')!.plan
    // Lower and upper ends of the cheek are both screened at dawn.
    // The classroom roof does not shade the full wall at midday.
    const eastLight=new T.Raycaster(undefined,sunrise.clone(),.27,61)
    for(const [v,h] of [[panel.bend,panel.deck+.3],[panel.lip-.24,panel.top-.21],[panel.nose-.33,panel.deck+.2]]){
      eastLight.ray.origin.fromArray(hallFrame.p(panel.a-.23,h,v))
      assert.ok(eastLight.intersectObject(root,true).length,'Lost morning shade on the auditorium')
      eastLight.ray.direction.copy(daylight)
      assert.equal(eastLight.intersectObject(root,true).length,0,'Unexpected midday shadow near water')
      eastLight.ray.direction.copy(sunrise)
    }
    assert.equal(supports.length,4)
    for(const [i,[x,y,z]] of supports.entries()){
      assert.ok(inside([x,z],lake))
      assert.equal(ground.at(x,z),null)
      // The fast shader omits direct dawn light on these four columns.
      // Start just outside their radius, above water and below the
      // bearing. Check the sunward surface and both grazing directions.
      const shadow=new T.Raycaster(undefined,sunrise,.05,42)
      const k=.724/Math.hypot(sunrise.x,sunrise.z)
      for(const side of [-.97,0,.97]){
        const f=Math.sqrt(1-side*side)
        for(const h of [lakeLevel+.54,y-2.16]){
          shadow.ray.origin.set(x+(sunrise.x*f-sunrise.z*side)*k,h,z+(sunrise.z*f+sunrise.x*side)*k)
          const hit=shadow.intersectObject(root,true)[0]
          assert.ok(hit&&hit.distance>.2,'Qiming dawn support must be sheltered '+[i,side,h])
        }
      }
      const n=[2,1,4,3][i]
      marks['column'+n]=[x,lakeLevel,z]
      marks['cap'+n]=[x,y-.33,z]
    }
    for(const pt of skin){
      const [u,v]=local([pt[0],pt[2]])
      const left=u<(panel.a+panel.b)/2,top=pt[1]>(panel.top+panel.deck)/2
      if(v>panel.nose-.001)marks[left?top?'hall':'bottom':top?'far':'farBase']=pt
      if(v<panel.root+.001)marks[left?top?'upstream':'downstream':top?'farRear':'farFoot']=pt
    }
    const errors=reprojection(marks,data)
    // Numerical data only, for the optional offline camera study after npm test.
    checkHallWindows(nearWall,reveals,sideLights)
    checkHallReturn(root,building,ground)
    checkHallRoof(root,detail,strips,endLights)
    if(detail){
      writeFileSync('artifacts/qiming-markers.json',JSON.stringify(marks))
      // The stone edging in axial.ts is 0.237 m wide, centred at +0.084.
      const line=(v:number,h:number)=>[-300,-50].map(u=>bridgeFrame.p(u,bridgeSill+h,v))
      writeFileSync('artifacts/qiming-bridge.json',JSON.stringify({
        reveals,lakeLevel,rail:line(railAxis,gripY),curb:line(railAxis+.237/2,.084+.172/2),
        axis:[bridgeFrame.p(0,0,0),bridgeFrame.p(1,0,0)]
      }))
    }
    summerQiming(marks,ground)
    assert.equal(openings.length,28)
    let deep=0
    for(const [x,y,v] of openings){
      const side=x<(panel.a+panel.b)/2?1:-1
      // Start just outside the actual wall so each ray crosses a reveal.
      const eye=new T.Vector3(...p(x-.45*side,y,v)),center=new T.Vector3(...p(x,y,v))
      ray.set(eye,center.sub(eye).normalize())
      const hit=ray.intersectObjects(root.children,false)[0]
      assert.ok(hit&&hit.distance>.07&&hit.distance<.46,'wall covering small window '+[x,y,v,hit?.distance,hit?.object.name])
      if(hit.distance>.401)deep++
    }
    assert.ok(deep>=24,'too many windows are blocked')
    const down=new T.Vector3(0,-1,0)
    // Include the stone nosing and mats as well as the paved threshold.
    const target=root.children.filter(o=>o.name==='paving'||o.name==='stone')
    const physical=(u:number,v:number)=>{
      ray.set(new T.Vector3(...p(u,1,v)),down)
      return ray.intersectObjects(target,false)[0]?.point.y
    }
    const pass=(u:number,v:number,x:number,z:number)=>{
      const a=q(u,v),b=q(x,z)
      const end=ground.move(a,b[0]-a[0],b[1]-a[1])
      assert.ok(distance(end,b)<.02,'blocked at '+local(end))
    }
    let maxError=0
    for(let i=0;i<piers.length;i++){
      const x=piers[i]
      assert.equal(ground.at(...q(x,-.83)),null)
      if(!i)continue
      const u=(piers[i-1]+x)/2
      pass(u,2,u,-2.19)
      pass(u,-2.19,u,2)
      assert.equal(ground.at(...q(u,-2.91)),null)
      for(const v of [.121,.043,-.041,-.159]){
        const sill=physical(u,v)
        assert.ok(sill!==undefined&&sill>.05,'gap between plaza and stair')
      }
      // Probe the visible top on both sides of each nosing. Also check
      // the tread centre, where the foot should be on a flat surface.
      for(const k of [0,1,2]){
        const edge=-.126-k*.46
        for(const offset of [-.23,-.001,.001]){
          const floor=physical(u,edge+offset),walk=ground.at(...q(u,edge+offset))
          assert.ok(floor!==undefined&&walk!==null)
          assert.ok(Math.abs(floor-(offset>0?(k>0?.08+.12*k:.069):.2+.12*k))<.005)
          if(offset===-.23)assert.ok(Math.abs(walk-floor)<.005)
          maxError=Math.max(maxError,Math.abs(walk-floor))
        }
      }
      for(let j=0;j<=70;j++){
        const v=-.159-j*.032
        const height=ground.at(...q(u,v))
        assert.notEqual(height,null)
        const floor=physical(u,v)
        assert.ok(floor!==undefined,'missing tread '+u+'/'+v)
        maxError=Math.max(maxError,Math.abs(floor-height!))
      }
    }
    pass(piers[0]+.7,-2.08,piers.at(-1)!-.7,-2.08)
    pass(piers.at(-1)!-.7,-2.08,piers[0]+.7,-2.08)
    pass(midDoor,6.57,midDoor,-2.35)
    assert.ok(maxError<.068,'stair mismatch '+maxError)
    const triangles=root.children.reduce((n,o)=>{
      const g=(o as T.Mesh).geometry
      return n+(g.index!.count/3)*(o instanceof T.InstancedMesh?o.count:1)
    },0)
    console.log('Qiming',detail?'near':'far',triangles,'triangles, 6 clear bays, tread error',maxError.toFixed(3),'m, 63 points',errors,'px, recessed',deep)
    release(root)
    mat.dispose()
  }
}
