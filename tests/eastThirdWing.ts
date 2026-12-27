import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Polygon} from '../src/core/types'
import {views} from '../src/core/views'
import {inside} from '../src/core/polygon'
import {signedArea} from '../src/core/geometry'
import {blockVolumes} from '../src/core/buildingPlan'
import {thirdId,thirdPlan,thirdRoof,thirdShade,thirdSouth} from '../src/core/eastThirdPlan'
import {Batch,release} from '../src/model/batch'
import {eastResidence} from '../src/model/eastResidences'
import {directory} from '../src/navigation/directory'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import study from '../data/east-third-wing.json'

export function checkThirdWing(data:Campus,ground:Ground){
  assert.equal(thirdId,study.building)
  const b=data.buildings.find(b=>b.id===thirdId)!
  const w=thirdPlan(b.plan[0]),{p,q,width}=w
  const {high,low,start,end}=thirdRoof
  const walls=new OrbitWalls(data)
  const pieces:{plan:Polygon,h:number}[]=[]
  blockVolumes(b,(plan,h)=>pieces.push({plan,h}))
  assert.deepEqual(pieces.map(t=>t.h),[20.1,10.17,14.24,10.17,13.71,10.17])
  const area=pieces.reduce((sum,t)=>sum+Math.abs(signedArea(t.plan[0])),0)
  assert.ok(Math.abs(area-Math.abs(signedArea(b.plan[0])))<1e-6)
  assert.ok(Math.abs(width-101.81138)<1e-4)
  let points=0
  for(let u=-1.31;u<103;u+=.43)for(let v=-79.2;v<1;v+=.69){
    const pt=q(u,v)
    const count=pieces.filter(t=>inside(pt,t.plan)).length
    assert.equal(count,Number(inside(pt,b.plan)),'split footprint '+pt)
    points++
  }
  for(const k of ['w573626727','w573626705','e-east-services']){
    const other=data.buildings.find(t=>t.id===k)!
    const plans:Polygon[]=[]
    blockVolumes(other,plan=>plans.push(plan))
    assert.deepEqual(plans,[other.plan])
  }
  for(let u=.5;u<width;u+=.1){
    for(const v of [.61,1.4,3.4]){
      const h=ground.at(...q(u,v))
      assert.notEqual(h,null,'covered walk '+[u,v])
      assert.ok(walls.clear(p(u,h!+1.64,v)))
    }
    assert.equal(ground.at(...q(u,.16)),null)
    assert.notEqual(ground.at(...q(u,.35)),null)
  }
  assert.ok(!walls.clear(p(12,thirdShade.upper,.8)))
  assert.ok(walls.clear(p(12,2.26,.8)))
  assert.ok(walls.clear(p(12,4.08,.8)))
  assert.ok(!walls.clear(p(35,high+.48,-.23)))
  assert.ok(walls.clear(p(35,high+.9,-3)))
  const south=thirdSouth
  assert.ok(!walls.clear(p(67,south.high-.1,-.9)))
  assert.ok(walls.clear(p(67,south.high+.65,-.9)))
  const close=views.eastThirdFront.eye
  assert.ok(walls.clear(close)&&Math.abs(ground.at(close[0],close[2])!+1.64-close[1])<.002)

  const door=directory(data).find(place=>place.id===thirdId)!
  const [x,z]=door.walk!,[tx,tz]=door.look!
  const d=Math.hypot(tx-x,tz-z)
  for(let i=0;i<d-1.15;i+=.1){
    const a=x+i*(tx-x)/d,c=z+i*(tz-z)/d
    const y=ground.at(a,c)
    assert.notEqual(y,null,'main entrance approach '+i)
    assert.ok(walls.clear([a,y!+1.64,c]),'porch clearance '+i)
  }
  assert.equal(ground.at(tx,tz),null)

  // Coordinates in the reference photo and the built façade have
  // different units. Report the image residual, including the return.
  const [W,H]=study.size
  function compare(view:string,marks:Record<string,number[]>,anchors:Record<string,number[]>){
    const {eye,aim,fov,roll}=views[view]
    assert.ok(walls.clear(eye))
    const camera=new T.PerspectiveCamera(fov,W/H,.1,300)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.rotateZ(T.MathUtils.degToRad(roll!))
    camera.updateMatrixWorld()
    const errors=Object.keys(marks).map(key=>{
      const [u,h,v]=anchors[key],[x,y]=marks[key]
      const a=new T.Vector3(...p(u,h,v)).project(camera)
      return Math.hypot((a.x+1)*W/2-x,(1-a.y)*H/2-y)
    })
    const mean=errors.reduce((a,t)=>a+t,0)/errors.length,max=Math.max(...errors)
    console.log('East 3',view,'photo points',errors.length,'mean/max px',mean.toFixed(2),max.toFixed(2))
    assert.ok(mean<2&&max<4)
  }
  const anchors:Record<keyof typeof study.marks,number[]> = {
    highLeft:[end,high,.076],highRight:[start,high,.076],returnTop:[start,high,-7.11],
    pipe:[37.65,high+.493,-.232],
    upperTrimLeft:[41.70,11.45,.217],upperTrimRight:[39.04,11.45,.217],upperSill:[40.37,8.37,.217],
    lowerTrimLeft:[41.70,7.82,.217],lowerTrimRight:[39.04,7.82,.217],lowerSill:[40.37,4.74,.217],
    singleTrimLeft:[34.92,7.82,.217],singleTrimRight:[32.26,7.82,.217],singleSill:[33.59,4.74,.217],
    leftRibbon:[26.61,8.88,.049],rightRibbon:[23.79,8.88,.049],
    frontRibbon:[14.72,8.88,.049],frontDivider:[12.03,8.88,.049],
    frontNext:[10.96,8.88,.049],frontNextEnd:[8.31,8.88,.049],narrow:[6.40,8.88,.049],
    awningLeft:[thirdShade.end,thirdShade.upper,thirdShade.depth],
    awningRight:[thirdShade.start,thirdShade.upper,thirdShade.depth]
  }
  console.log('East 3 footprint samples',points)
  compare(study.view,study.marks,anchors)
  compare(study.view,study.return,{
    slotNear:[start-.03,10.85,-2.15],slotFar:[start-.03,10.85,-3.83],
    hoodNear:[start-.24,11.199,-.69],hoodFar:[start-.24,11.199,-3.65],
    downpipe:[start-.109,13.2,-.82]
  })
  compare(study.oblique.view,study.oblique.marks,{
    lowerRoof:[south.start,low,0],firstLeft:[58.25,8.88,.049],firstRight:[55.63,8.88,.049],
    nextLeft:[54.5,8.88,.049],nextRight:[51.91,8.88,.049],
    aLeft:[72.23,12.42,.049],aRight:[70.94,12.42,.049],
    bLeft:[69.76,12.42,.049],bRight:[67.46,12.42,.049],
    cLeft:[66.38,12.42,.049],cRight:[63.80,12.42,.049],
    dLeft:[62.58,12.42,.049],dRight:[61.27,12.42,.049],
    eLeft:[60.24,12.42,.049],eRight:[59.40,12.42,.049],
    beltLeft:[70.91,7.92,.12],beltMiddle:[63.76,7.92,.12],beltRight:[south.start,7.92,.12]
  })
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat} as unknown as Materials)
    const signs:string[]=[]
    batch.sign=name=>{signs.push(name)}
    eastResidence(batch,b,detail)
    assert.deepEqual(signs,detail?[b.name]:[])
    const root=batch.build(thirdId)
    root.updateMatrixWorld(true)
    // Include the adjoining six-storey bar, its stairs and projecting
    // balcony bands. Walkers can stand underneath the two canopies.
    const point=new T.Vector3(),matrix=new T.Matrix4()
    let vertices=0
    root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const pos=o.geometry.getAttribute('position')
      const n=o instanceof T.InstancedMesh?o.count:1
      for(let i=0;i<n;i++){
        if(o instanceof T.InstancedMesh)o.getMatrixAt(i,matrix)
        else matrix.identity()
        for(let j=0;j<pos.count;j++){
          point.fromBufferAttribute(pos,j).applyMatrix4(matrix).applyMatrix4(o.matrixWorld)
          if(point.y<1.44)continue
          assert.ok(!walls.clear(point.toArray()),'unguarded '+o.name+' '+point.toArray())
          vertices++
        }
      }
    })
    assert.ok(vertices>2000)
    let rays=0
    function ray(u:number,y:number,v:number,down=false){
      const a=new T.Vector3(...p(u,y,v)),d=down?new T.Vector3(0,-1,0):new T.Vector3(...p(u,y,v-1)).sub(a)
      const hit=new T.Raycaster(a,d.normalize()).intersectObject(root,true)[0]
      assert.ok(hit,[detail,u,y,v].join('/'))
      rays++
      return hit
    }
    // Verify real near and distant roof triangles, including all four
    // cut lines, then test that the camera can pass over the low parts.
    for(let u=.36;u<width;u+=.37)for(const v of [-1.13,-5.68]){
      const top=ray(u,25,v,true),h=u>start&&u<end?high:u>south.start&&u<south.end?south.high:low
      let surface=h
      if(detail&&v===-1.13&&u>start-.24&&u<start)surface=11.199
      assert.ok(Math.abs(top.point.y-surface)<.002,[detail,u,v,h,top.object.name,top.point.y].join('/'))
      assert.ok(!walls.clear(p(u,h,v)))
      // The orbiting camera keeps its 52 cm horizontal clearance against
      // the taller adjacent part even on the low side of a roof step.
      const nearStep=h===low&&(u>start-.52&&u<end+.52||u>south.start-.52&&u<south.end+.52)
      assert.equal(walls.clear(p(u,h+.78,v)),!nearStep,[u,h,v].join('/'))
    }
    for(const [u,h,v,material] of [
      [40.37,9.65,.046,'darkGlass'],[40.37,11.39,.217,'metal'],
      [33.59,6.28,.046,'darkGlass'],[33.59,4.79,.217,'metal'],
      [40.37,6.32,.046,'darkGlass'],[16.99,6.32,.046,'darkGlass'],
      [20.75,6.32,.046,'darkGlass'],[13.375,6.65,.266,'metal'],
      [64.15,9.4,.049,'darkGlass'],[55.87,6.8,.049,'darkGlass'],[65.76,5.9,.046,'darkGlass'],
      [61,7.86,.12,'metal'],[73.05,10,0,'residenceTile'],
      [37,9,0,'residenceTile'],[37,14,.076,'stone'],[10,1.55,.045,detail?'thirdGlass':'darkGlass']
    ] as const){
      const hit=ray(u,h,2)
      assert.ok(Math.abs(2-hit.distance-v)<.003,[detail,u,h,hit.object.name,2-hit.distance].join('/'))
      assert.equal(hit.object.name,material)
    }
    if(detail){
      for(let j=0;j<23;j++)for(const s of [.154,.686]){
        const u=(j+s)*width/23,y=s<.5?1.57:2.78
        const wall=ray(u,y,2)
        assert.equal(wall.object.name,'thirdGlass')
        assert.ok(wall.uv&&Math.abs(wall.uv.x-u)<.001&&Math.abs(wall.uv.y-y)<.001)
      }
    }
    const sideEye=new T.Vector3(...p(start-1.5,10.38,-2.6))
    const dir=new T.Vector3(...p(start,10.38,-2.6)).sub(sideEye)
    const slot=new T.Raycaster(sideEye,dir.normalize()).intersectObject(root,true)[0]
    assert.ok(slot.object.name==='darkGlass'&&Math.abs(slot.distance-1.47)<.002)
    rays++
    const shade=ray(11,6,.8,true)
    assert.ok(Math.abs(shade.point.y-thirdShade.upper)<.002)
    console.log('East 3',detail?'near':'far',rays,'mesh rays',vertices,'guarded vertices')
    release(root)
    mat.dispose()
  }
}
