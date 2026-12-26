import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {views} from '../src/core/views'
import {checkSixEntry} from './sixEntry'
import {checkSixPaving} from './sixPaving'
import type {Campus} from '../src/core/types'
import {frame} from '../src/model/api'
import {inside} from '../src/core/polygon'
import {courtPlan,courtWall,eastApron,sixWall,sixSupports,eastTree} from '../src/model/eastCourtPlan'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import {sixNeighbours} from '../src/model/eastNeighbours'
import {oldEast,newEast} from '../src/model/residencePlan'
import {lawSpec,lawFront} from '../src/model/lawPlan'
import {foyerView,stemCount,wallCount,sillIndex} from '../src/world/foyerView'
import type {Plant} from '../src/world/planting'
import {doorOrder,residenceDoor,entryLamps} from '../src/model/residencePlan'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'

/** Check the first visible material, including the eaves, rails and
 * vertical fins. An opening behind a solid wall would fail these rays. */
export function checkEastTowers(data:Campus,ground:Ground,trees:Plant[]){
checkSixPaving(data,ground)
  for(const [id,k,x,z,u,v] of sixNeighbours){
    const b=data.buildings.find(b=>b.id===oldEast[id])!
    assert.equal(b.height,53.26)
    const ring=b.plan[0]
    assert.deepEqual(ring[k],[x,z])
    assert.deepEqual(ring[(k+1)%ring.length],[u,v])
  }
  const area=data.areas.filter(a=>['east-setts','east-lane','east-border','east-band','east-return','drive'].includes(a.id))
  const {band,interval,borderDepth}=courtPlan
  for(const v of [-5.11,-2.41,.34,2.82,4.63]){
    const paving=(u:number)=>{
      const p=eastApron.q(u,v)
      const matches=area.filter(a=>inside(p,a.plan))
      assert.equal(matches.length,1,'unique east paving at '+[u,v])
      if(u<0)assert.notEqual(ground.at(...p),null,'clear road at '+[u,v])
      else assert.equal(ground.at(...p),.056,'level court at '+[u,v])
      return matches[0]
    }
    assert.match(paving(-.17).id,/^(drive|east-return)$/)
    for(const u of [.08,.71,borderDepth-.08])assert.equal(paving(u).id,'east-border')
    assert.match(paving(borderDepth+.07).id,/^east-(lane|setts)$/)
    for(let j=0;j<8;j++){
      const u=band+j*interval
      assert.equal(paving(u).id,'east-band')
      for(const d of [-.24,.24])assert.match(paving(u+d).id,/^east-(lane|setts)$/)
    }
  }
  const planters=data.areas.filter(a=>a.id==='east-rim')
  assert.equal(planters.length,9)
  for(const bed of planters){
    const ring=bed.plan[1]
    const x=ring.reduce((s,p)=>s+p[0]/ring.length,0),z=ring.reduce((s,p)=>s+p[1]/ring.length,0)
    assert.equal(ground.at(x,z),null)
  }
  assert.deepEqual(courtWall.q(0,0),data.buildings.find(b=>b.id==='w923118807')!.plan[0][3])
  const view=foyerView(data,trees)
  assert.equal(view.image.height,11)
  const records=view.image.data
  assert.equal(records.byteLength,3344)
  for(let i=0;i<11;i++){
    const k=4*(i*view.image.width+sillIndex)
    assert.ok(Math.abs(records[k]-(i===9?lawSpec.porch.frame:i===8?.446:i===6?.214:.14))<.001)
    assert.equal(records[k+2],i===8?2:+(i===10),'the two tower entrances use separate rows')
    if(i!==9)assert.ok(Math.abs(records[k+1]-(i===8?2.904:i===6?2.446:3.21))<.001)
  }
  const front=4*9*view.image.width
  const {left,right,glass}=lawSpec.porch
  let centre=false
  for(let i=0;i<stemCount;i++){
    const k=front+4*i
    if(Math.abs(records[k])<1.2&&records[k+1]>55)centre=true
    assert.ok(records[k+1]>.7&&records[k+2]>1,'tree in front of the law door')
    const [x,z]=lawFront.q((left+right)/2+records[k],glass+records[k+1])
    assert.ok(trees.some(([a,b,h])=>Math.hypot(x-a,z-b,records[k+2]-h)<.001))
  }
  assert.ok(records.every(Number.isFinite))
  assert.ok(centre,'tree across the lawn in the glass')
  for(const [id,other] of [['w923118807','w923118700'],['w923118700','w923118807']]){
    const base=doorOrder.indexOf(id)*view.image.width*4
    const facing=data.buildings.find(b=>b.id===other)!.plan[0]
    const [a,c]=facing.slice(3,5),span=Math.hypot(a[0]-c[0],a[1]-c[1])
    let nearest=Infinity,width=0
    for(let i=0;i<wallCount;i++){
      const j=base+4*(stemCount+2*i)
      const u=-records[j]/records[j+2]
      const d=records[j+1]+u*records[j+3]
      if(u>0&&u<1&&d>0&&d<nearest){nearest=d;width=records[j+6]}
    }
    assert.ok(nearest>27&&nearest<30&&Math.abs(span-width)<.01,id+' wall across the court')
    for(let i=0;i<stemCount;i++){
      const k=base+i*4
      // The two trees beside East 4 clear its lower tread by >65 cm.
      // The right-hand tree also appears across the lane in East 5.
      if(id===oldEast[1]&&Math.abs(records[k])<6){
        const {f,x}=residenceDoor(data.buildings.find(o=>o.id===id)!)!
        const [a,b]=f.q(x+records[k],.39+records[k+1])
        assert.ok(Math.hypot(a-216.5,b+527.6)<.001&&records[k+1]>24)
      }else assert.ok(Math.abs(records[k])>(id===oldEast[0]?2.34+.65:6)&&records[k+1]>2,id+' clear door reflection')
    }
  }
  const six=data.buildings.find(b=>b.id===newEast)!
  const door=residenceDoor(six)!
  const glassRow=doorOrder.indexOf(newEast)*view.image.width*4
  let slim=0
  for(let i=0;i<stemCount;i++){
    const j=glassRow+i*4
    const tree=eastTree(...sixWall.q(door.x+records[j],.395+records[j+1]))
    if(!tree){
      assert.ok(records[j+3]>=0)
      continue
    }
    assert.ok(Math.abs(records[j+2]-tree.height)<.001)
    assert.ok(Math.abs(records[j+3]+.78*tree.width)<.0001)
    if(tree.band===1)slim++
  }
  assert.equal(slim,6)
  view.dispose()
  const walls=new OrbitWalls(data)
  // Hold out the neighbouring tower when transferring the construction
  // photo. The modelled corner falls just inside the mesh screen in SCU
  // 17707. This tests the comparison camera, not a building address.
  for(const id of ['eastEightOuter','eastEightGate','eastSevenOuter'] as const){
    const {eye,aim,fov}=views[id]
    assert.ok(walls.clear(eye))
    assert.notEqual(ground.at(eye[0],eye[2]),null)
    if(id!=='eastEightOuter')continue
    const camera=new T.PerspectiveCamera(fov,586/734,.1,300)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    const other=data.buildings.find(b=>b.id==='w956998275')!
    const [a,b]=other.plan[0][6]
    const corner=new T.Vector3(a,other.height,b).project(camera)
    assert.ok(Math.abs(293*(1+corner.x)-546)<1&&Math.abs(367*(1-corner.y)-315)<1)
    assert.ok(corner.z>0&&corner.z<1)
  }
  const row=sixSupports()
  assert.equal(row.length,6)
  const wide=six.plan[0]
  assert.deepEqual(sixWall.q(0,0),wide[7])
  assert.ok(Math.abs(sixWall.local(wide[8])[1])<.001)
  for(const {u,v,h,r,outline} of row){
    const t=eastTree(...sixWall.q(u,v))!
    assert.ok(t?.band===1&&h+.083<t.height*.394&&r>.019*t.width*t.height)
    assert.ok(inside([t.x,t.z],[outline]))
    for(const [x,z] of outline){
      assert.equal(ground.at(x,z),null,'pole through walking space')
      assert.ok(!walls.clear([x,.14,z]))
      assert.ok(walls.clear([x,h+.68,z]))
    }
    assert.ok(!walls.clear(sixWall.p(u,h,v)))
  }
  // Use the same day-to-day footpath as the low cameras beside the doors.
  for(const d of [3.49,4.55,5.8])for(let i=0;i<=310;i++){
    const p=sixWall.q(i*.1,d)
    const y=ground.at(...p)
    assert.ok(y===.075||y===.056,'blocked Six entrance path '+[...p,y])
    assert.ok(walls.clear([p[0],1.69,p[1]]))
  }
  const ray=new T.Raycaster()
  // The near balconies of 4 and 5 now recess the glazing behind v=0.
  ray.far=4.1
  let openings=0,litPanes=0,frontPanes=0,pilasterRays=0
  const panes=[0,0,0],distant=new Map<string,boolean>()
  for(const [index,id] of ['w923118807','w923118700','w956998276'].entries()){
    const b=data.buildings.find(o=>o.id===id)!
    const r=b.plan[0]
    const basis=(i:number)=>{
      const a=r[i],end=r[(i+1)%r.length]
      return {...frame(a,Math.atan2(a[1]-end[1],end[0]-a[0])),w:Math.hypot(end[0]-a[0],end[1]-a[1])}
    }
    const front=basis(index===2?7:3)
    for(const detail of [false,true]){
      const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
      const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
      batch.sign=()=>{}
      residence(batch,b,detail)
      const group=batch.build('homes-east')
      group.updateMatrixWorld(true)
      group.traverse(o=>{
        if(o instanceof T.Mesh){
          const g=o.geometry as T.BufferGeometry
          assert.ok(g.getAttribute('position').array.every(Number.isFinite),id+' position')
          assert.ok(g.index&&g.index.count%3===0,id+' triangles')
          if(o instanceof T.InstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),id+' transforms')
        }
      })
      if(index===2){
        const corner=(p:T.BufferAttribute,i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(a=>Math.round(a*1000)).join('/')
        for(const o of group.children){
          if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)continue
          const {position,uv}=o.geometry.attributes
          const pane=o.name==='eastGlass'
          if(detail?!pane:!['darkGlass','glass','lit'].includes(o.name))continue
          for(let i=0;i<position.count;i+=4){
            const key=corner(position,i)+' '+corner(position,i+2)
            if(!detail){
              distant.set(key,o.name==='lit')
              continue
            }
            const flags=uv.getY(i)/2,kind=Math.floor(flags/8),bay=flags%4
            assert.ok(Number.isInteger(flags)&&[0,3].includes(bay))
            assert.equal(uv.getY(i+2)-uv.getY(i),1)
            assert.equal(uv.getX(i+2)-uv.getX(i),1)
            assert.ok(uv.getX(i)>=0&&uv.getX(i)<58)
            const lit=!!(flags&4)
            assert.equal(distant.get(key),lit,'room changed between distances '+key)
            if(lit)litPanes++
            if(bay===3)frontPanes++
            panes[kind]++
          }
        }
        if(detail){
          assert.deepEqual(panes,[9,268,56])
          assert.equal(frontPanes,215)
          assert.ok(litPanes>58&&litPanes<121)
        }
      }
      const hit=(f:typeof front,u:number,y:number,re=/^(darkGlass|lit)$/)=>{
        const eye=new T.Vector3(...f.p(u,y,3.5))
        ray.set(eye,new T.Vector3(...f.p(u,y,0)).sub(eye).normalize())
        const first=ray.intersectObject(group,true)[0]
        assert.match(first?.object.name||'',re,[id,detail,u,y].join(' '))
        openings++
        return 3.5-first.distance
      }
      if(index<2){
        const end=basis(index?4:2)
        const u=.195*(front.w-2.46)/5.5+.24
        for(let k=1;k<17;k++){
          const step=(b.height-.69-3.88)/16,base=3.88+(k-1)*step
          const pane=hit(front,index?front.w-u:u,base+step*.60,detail?/^eastGlass$/:/^(lit|darkGlass)$/)
          assert.ok(Math.abs(pane-(detail?-.482:.035))<.001,id+' balcony glazing depth')
          hit(end,index?end.w-3.31:3.31,base+step*.66)
        }
      }else{
        // Six has one long window, an unequal pair, then three pairs
        // of low windows with the divider carried down to the base.
        const baseGlass=detail?/^eastGlass$/:/^darkGlass$/
        for(const [x,h] of [[3.11,1.36],[5.54,2.22],[7.414,1.129],
            [10.47,1.12],[11.35,2.16],[12.89,2.17],[13.8,2.03],
            [33.36,1.43],[37.23,1.44],[40.26,1.42],[44.13,1.43],[47.16,1.34],[51.03,1.35]]){
          assert.ok(Math.abs(hit(front,x,h,baseGlass)-.076)<.002)
        }
        for(const [x,h] of [[5.53,.68],[10.8,.51],[12.95,1.37],[13.72,.75]]){
          assert.ok(Math.abs(hit(front,x,h,/^stone$/))<.002)
        }
        for(const x of [35.31,42.21,49.11])
          assert.ok(Math.abs(hit(front,x,1.52,detail?/^towerScreen$/:/^mosaic$/)-(detail?.236:.186))<.002)
        // Four pilasters. Cast across their outside face at two depths,
        // then down through the cap and up through the lower closure.
        for(const side of [front,basis(4)]){
          const pitch=side===front?8.97:(side.w-1.6)/4
          const left=side===front?16.92:.8+pitch
          const low=side===front?7.25:6.71*.47
          for(const sign of [-1,1]){
            const edge=left+pitch*(.321+sign*.294)
            const outer=edge+sign*.35
            const exact=(start:number[],end:number[])=>{
              const eye=new T.Vector3(...start),point=new T.Vector3(...end)
              ray.set(eye,point.clone().sub(eye).normalize())
              const first=ray.intersectObject(group,true)[0]
              assert.equal(first?.object.name,'plaster')
              assert.ok(first.point.distanceTo(point)<.001,'unsealed gallery pier')
              pilasterRays++
            }
            for(const depth of [.331,.758]){
              for(const y of [9.99,24,47.81])
                exact(side.p(outer+sign*.239,y,depth),side.p(outer,y,depth))
            }
            const x=edge+sign*.175
            exact(side.p(x,b.height+.31,.71),side.p(x,b.height,.71))
            // The underside at the front is flush with the entrance cap.
            if(side!==front)exact(side.p(x,low-.29,.53),side.p(x,low,.53))
          }
        }
        // Metalwork on the paired galleries ends at the grey cornice.
        for(const x of [5.6385,12.5385,28.4085,35.3085,42.2085,49.1085]){
          for(const h of [8.23,23.75,47.53]){
            const z=hit(front,x,h,detail?/^towerScreen$/:/^mosaic$/)
            assert.ok(Math.abs(z-(detail?1.112:1.043))<.002)
          }
        }
        if(detail){
          const strips=(group.getObjectByName('towerScreen') as T.Mesh).geometry
          // Nine upper runs, five lower pieces and three short drops.
          assert.equal(strips.index!.count,17*6)
          const uv=strips.getAttribute('uv')
          assert.equal(uv.count,17*4)
          for(let i=0;i<uv.count;i+=4){
            assert.ok(Math.abs(uv.getX(i+1)-uv.getX(i)-2.4)<.001)
            assert.ok(uv.getY(i+2)-uv.getY(i)>1.8)
          }
          for(const x of [5.6385,12.5385]){
            assert.ok(Math.abs(hit(front,x,4.5,/^towerScreen$/)-1.112)<.002)
            assert.ok(Math.abs(hit(front,x,6.12,/^residenceTile$/)-1.043)<.002)
          }
        }
        if(detail){
          for(const [x,h] of [[3.97,.85],[10.51,.81],[13.82,1.79],[33.76,.30]]){
            assert.ok(Math.abs(hit(front,x,h,/^stone$/)-.215)<.002)
          }
          // An oblique line of sight into the long window strikes the
          // side return before it can see the edge of the glass.
          for(const [edge,sign] of [[2.9285,-1],[7.6285,1]]){
            const eye=new T.Vector3(...front.p(edge+sign*1.18,1.54,1.1))
            const aim=new T.Vector3(...front.p(edge,1.54,.097))
            ray.set(eye,aim.clone().sub(eye).normalize())
            const first=ray.intersectObject(group,true)[0]
            assert.equal(first.object.name,'plaster')
            assert.ok(first.point.distanceTo(aim)<.008)
          }
        }
        for(let k=2;k<16;k++)hit(front,4.29,6.71+(k-2+.625)*(b.height-.64-6.71)/14,detail?/^eastGlass$/:/^(darkGlass|lit)$/)
        checkSixEntry(group,detail,front,ground,walls)
        for(const h of [1.54,4.1])assert.ok(Math.abs(hit(front,22.91,h,/^foyerGlass$/)-.395)<.01)
        if(detail){
          const metal=/^metal(-instances)?$/
          const pitch=9.75/9
          for(const sign of [-1,1]){
            const bar=22.57+(2+sign*.75)*pitch
            for(const side of [-1,1]){
              const u=bar+side*.105
              assert.ok(Math.abs(hit(front,u,1.845,metal)-.6025)<.001)
              for(const y of [1.56,2.12]){
                // Check the mounting stems from one side, behind the grip.
                const eye=new T.Vector3(...front.p(u+side*.066,y,.456))
                const end=new T.Vector3(...front.p(u,y,.456))
                ray.set(eye,end.sub(eye).normalize())
                const first=ray.intersectObject(group,true)[0]
                assert.match(first?.object.name||'',metal)
                assert.ok(Math.abs(first.distance-.045)<.001)
              }
            }
            const mid=22.57+sign*4.3
            assert.ok(Math.abs(hit(front,mid,2.24,metal)-.4885)<.001)
            assert.ok(Math.abs(hit(front,mid,4.465,metal)-.4735)<.001)
            assert.ok(Math.abs(hit(front,mid,.46,metal)-.492)<.001)
          }
        }
        // Avoid the vertical mortar joint on the axis of each stone pier.
        for(const x of [16.3,28.84]){
          assert.ok(Math.abs(hit(front,x,1.95,/^stone(-instances)?$/)-1.02)<.01)
        }
        for(const x of [15.5,17,22.57,28,29.61]){
          assert.equal(ground.at(...front.q(x,.9)),null)
          assert.ok(!walls.clear(front.p(x,1.65,.9)))
          assert.ok(walls.clear(front.p(x,1.65,2.05)))
          assert.ok(ground.at(...front.q(x,2.05))!==null)
        }
      }
      release(group)
      mat.dispose()
    }
  }
  let entrances=0
  const lights:number[][]=[]
  for(const b of data.buildings){
    const entry=residenceDoor(b)
    if(!entry)continue
    const {f,x,tower}=entry
    for(const offset of entryLamps(entry.width,tower))lights.push(
      f.q(x+offset,tower?.81:1.65).map(v=>Math.round(v*100)))
    const start=f.q(x,3.9),wall=f.q(x,0)
    const stop=ground.move(start,wall[0]-start[0],wall[1]-start[1])
    const [,v]=f.local(stop)
    const limit=tower?1.02:.57
    assert.ok(v>=limit+.314&&v<limit+.41,b.id+' door stop '+v)
    const six=b.id===newEast
    assert.equal(ground.at(...stop),six?.446:tower?.1845:.214)
    assert.equal(ground.at(...f.q(x,tower?1.78:1.38)),six?.316:tower?.11:.15)
    if(six)assert.equal(ground.at(...f.q(x,2.09)),.186)
    assert.ok(!walls.clear(f.p(x,1.6,limit+.23)))
    assert.ok(walls.clear(f.p(x,1.74,1.75)))
    if(!tower){
      assert.ok(!walls.clear(f.p(x,3.03,1.75)))
      assert.ok(walls.clear(f.p(x,4.1,1.75)))
    }
    entrances++
  }
  assert.equal(entrances,10)
  const path='data/residence-lights.json'
  if(process.argv.includes('--write-residence-lights'))writeFileSync(path,JSON.stringify(lights)+'\n')
  assert.deepEqual(lights,JSON.parse(readFileSync(path,'utf8')),'update residence lights and rebake')
  assert.equal(openings,258)
  assert.equal(pilasterRays,60)
  console.log('East 4–6 façade rays',openings,'and portal clearances, East 6 panes',panes.join('/'),'lit',litPanes)
}
