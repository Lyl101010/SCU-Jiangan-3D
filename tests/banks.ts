import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {bridgeBlocked} from '../src/model/axial'
import {inside} from '../src/core/geometry'
import {turfBase} from '../src/core/groundCover'
import {lakeLevel} from '../src/core/elevation'
import type {Campus,Point,Polygon} from '../src/core/types'
import {checkTerrace} from './terrace'
import {checkLawnStair} from './lawnStair'
import {views} from '../src/core/views'
import {inUpper} from '../src/model/libraryUpper'
import {inStair} from '../src/model/libraryTerrace'
import {bankPlants} from '../src/model/bankPlants'
import {reflectionTrees,radii,axisHeight,centre} from '../src/world/libraryLandscape'
import {terraceFrame} from '../src/model/libraryTerrace'
import {hedgeDistance,terraceLeaves} from '../src/world/terraceLeaves'
import {checkBankCanopy} from './bankCanopy'
import {BankLeaves} from '../src/world/bankLeaves'
import {bankGeometry,continuousBanks} from '../src/model/bankSurface'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'
import {shoreSlopes,shoreHeight,shoreline} from '../src/model/shore'
import {eyeLevel,type Ground} from '../src/navigation/ground'
import {broadTreeParts,lakeTreeParts} from '../src/world/grove'
import {broadView,broadWidth,lakeWidth,lakeCoverage} from '../src/world/libraryGrove'
import {shuimingFront} from '../src/model/shuimingPlan'
import garden from '../data/shuiming-garden.json'
import grove from '../data/library-grove.json'
import edge from '../data/library-grove-edges.json'
import {plantBase,crownScale,type Plant} from '../src/world/planting'

/** Check the actual indexed surface after the terrace, low shrubs and
 * planters have been packed into the same foliage draw. */
function checkLowCrowns(land:T.Group,detail:boolean){
  const mesh=land.getObjectByName('foliage')
  assert.ok(mesh instanceof T.Mesh)
  const geometry:T.BufferGeometry=mesh.geometry
  const {position,normal,uv}=geometry.attributes
  const indices=geometry.index!.array
  const sides=16,bands=detail?6:5
  const neighbours=new Map<number,number>()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    if(x>=-213||z<=38)continue
    assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)))
    const unit=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))
    assert.ok(Math.abs(unit-1)<.00001,'invalid hedge normal')
    neighbours.set(i,0)
  }
  let faces=0
  for(let n=0;n<indices.length;n+=3){
    const i=indices[n],j=indices[n+1],k=indices[n+2]
    if(!neighbours.has(i))continue
    assert.ok(i!==j&&j!==k&&k!==i,'collapsed hedge triangle')
    for(const q of [i,j,k]){
      assert.ok(neighbours.has(q),'crossed material or planter boundary')
      neighbours.set(q,neighbours.get(q)!+1)
    }
    faces++
  }
  const count=edge.shrubs.length
  assert.equal(neighbours.size,count*(bands*sides+1))
  assert.equal(faces,count*(2*bands-1)*sides)
  assert.equal([...neighbours.values()].filter(n=>n===sides).length,count,'one pole per shrub')
  assert.ok([...neighbours.values()].every(n=>n>=3),'open seam')
}

/** Compare the indexed, Float32 geometry with the continuous walking
 * surface, the separate clipped base plane, and the plant root heights. */
export function checkBanks(data:Campus,ground:Ground,trees:Plant[]){
  const strips=shoreSlopes(data)
  assert.equal(strips.filter(s=>!s.profile.slot).length,14)
  assert.equal(strips.filter(s=>s.profile.slot).length,2)
  for(const strip of strips.filter(s=>s.profile.slot)){
    assert.equal(bankPlants(strip).length,0)
    for(const row of strip.sections)for(const [x,,z] of row)
      assert.ok(bridgeBlocked(x,z)&&ground.at(x,z)===null,'closed under both inner rails')
  }
  const water=data.areas.find(a=>a.id==='r9454822')!.plan
  const flat:Polygon[]=JSON.parse(readFileSync('public/data/earth.json','utf8'))
  const cover=data.areas.filter(a=>a.layer==='wood'||a.layer==='grass').map(a=>a.plan)
  const within=(p:Point,g:Polygon[])=>g.some(plan=>inside(p,plan))
  const mat=new T.MeshBasicMaterial()
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  const surfaces=continuousBanks(strips)
  assert.equal(surfaces.length,14)
  const slopes=surfaces.map(strip=>new T.Mesh(bankGeometry(strip,data.areas),mat))
  let cells=0,walk=0,steep=0,wet=0,landed=0,cut=0,turf=0,cap=0,max=0,belowGrade=0
  let higher=0,upper=0
  const joins={plain:0,wood:0,grass:0}
  for(const [i,mesh] of slopes.entries()){
    const {position,normal}=mesh.geometry.attributes
    const indices=mesh.geometry.index!.array
    const points=surfaces[i].sections
    assert.equal(position.count,points.length*points[0].length)
    assert.equal(indices.length,6*(points.length-1)*(points[0].length-1))
    for(let j=0;j<position.count;j++){
      assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,j).length()-1)<.0001)
    }
    if(!surfaces[i].profile.slot){
      const {color,uv}=mesh.geometry.attributes
      // Unlike the renderer, sample *all* end rows and the diagonal of each
      // final quad. A future map change should expose any mixed land cover.
      const expected=(x:number,z:number)=>{
        const top=data.areas.find(a=>(a.layer==='wood'||a.layer==='grass')&&inside([x,z],a.plan))?.layer
        return top==='wood'||top==='grass'?top:'plain'
      }
      for(const [r,section] of points.entries()){
        for(const j of [11,12]){
          const [x,,z]=section[j],idx=r*section.length+j
          const key=expected(x,z)
          joins[key]++
          const tone=new T.Color().fromBufferAttribute(color,idx)
          assert.equal(tone.getHex(),turfBase[key],'bank colour at '+[i,r,j])
          assert.equal(uv.getX(idx),position.getX(idx))
          assert.equal(uv.getY(idx),position.getZ(idx))
          assert.equal(normal.getY(idx),1)
          if(r&&j===12){
            const [u,,v]=points[r-1][11]
            assert.equal(expected((x+u)*.5,(z+v)*.5),key,'bank cover at '+[i,r])
          }
        }
      }
    }
    const read=(k:number)=>new T.Vector3().fromBufferAttribute(position,indices[k])
    for(let j=0;j<indices.length;j+=3){
      const a=read(j),b=read(j+1),c=read(j+2)
      const n=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a))
      assert.ok(n.y>0&&n.lengthSq()>1e-10,'bank face '+i+'/'+j)
      const {x,y,z}=a.add(b).add(c).multiplyScalar(1/3)
      const level=shoreHeight(x,z)
      assert.ok(level!==undefined&&level+.011>=y,'missing bank triangle '+i+'/'+j)
      cells++
      if(level-y>.011){
        if(inUpper(x,z)){upper++;continue}
        assert.ok(inStair(x,z),'unexpected bank overlap at '+[x,z])
        higher++;continue
      }
      const standing=ground.at(x,z)
      if(level<-.25){
        if(standing===null)steep++
        else assert.ok(standing>=0&&inside([x,z],water),'unprotected steep bank '+[x,y,z,standing])
      }else if(standing!==null&&Math.abs(standing-level)<.008)walk++
      if(y>lakeLevel+.04&&y<-.069&&!inside([x,z],water)){
        assert.ok(!within([x,z],flat),'flat ground above bank '+[x,y,z])
        cut++
        assert.ok(!within([x,z],cover),'flat grass above bank '+[x,y,z])
        turf++
      }
    }
    for(let j=1;j+1<points.length;j++){
      const row=points[j]
      const [x,y,z]=row[0]
      assert.ok(y<lakeLevel)
      if(inside([x,z],water))wet++
      const last=row.at(-1)!
      if(within([last[0],last[2]],flat))cap++
    }
  }
  assert.equal(joins.wood+joins.grass+joins.plain,surfaces.filter(s=>!s.profile.slot).reduce((total,s)=>total+2*s.sections.length,0))
  assert.ok(joins.plain&&joins.wood&&joins.grass)
  console.log('bank shoulder vertices',joins)
  const stand=[...grove.east,...grove.west,...edge.broadleaf.filter(p=>p.length>4)]
  const registered=new Set<number>()
  for(const [x,z] of trees){
    const top=shoreHeight(x,z)
    if(top===undefined)continue
    ray.set(new T.Vector3(x,4,z),down)
    const hit=ray.intersectObjects(slopes,false)[0]
    if(!hit)continue
    const y=plantBase(x,z)
    if(y<0)belowGrade++
    max=Math.max(max,Math.abs(y-hit.point.y))
    landed++
    const ix=stand.findIndex(([u,v])=>x===u&&z===v)
    if(ix>=0){
      assert.equal(stand[ix][3]===2?lakeWidth(x,z):broadWidth(x,z),stand[ix][4])
      assert.equal(crownScale(x,z),stand[ix][4])
      assert.ok(ground.at(x,z)===null,'passable trunk '+[x,z])
      registered.add(ix)
    }
  }
  console.log('Bank triangles',cells,'walk',walk,'steep',steep,'clip',cut,turf,'overlap',higher,upper,
    'water and land joints',wet,cap,'trees',landed,belowGrade,'delta',max.toFixed(5))
  checkTerrace(data,ground,slopes.find((_,i)=>surfaces[i].profile.seed===1)!)
  assert.equal(cells,9336)
  const getStrip=(seed:number)=>strips.find(s=>s.profile.seed===seed)!
  // Shared seams, including all crests and toes. The two short banks
  // stop before the raised terrace and its back bevel, even in wind.
  for(const [seed,prev,end] of [[23,22,0],[25,26,-1]]){
    const strip=getStrip(seed)
    const seam=strip.sections.at(end)!
    assert.equal(seam,getStrip(prev).sections.at(-1-end))
    const joined=surfaces.find(s=>s.sections.includes(seam))!
    assert.equal(joined.sections.filter(row=>row===seam).length,1)
    const joint=joined.sections.indexOf(seam)
    assert.ok(joint>0&&joint+1<joined.sections.length,'split bank normal')
    const stations=joined.profile.rows
    assert.ok(stations.every((r,i)=>!i||r[5]>stations[i-1][5]))
    assert.ok(strip.profile.rows.every(r=>r[6]>=2.5&&r[6]<=4),'vertical grass lip')
    // Verify both halves of every quad before triangle winding is fixed.
    for(let i=1;i<strip.sections.length;i++)for(let j=1;j<13;j++){
      const a=strip.sections[i-1],b=strip.sections[i]
      const direction=(u:number[],v:number[],w:number[])=>
        (v[0]-u[0])*(w[2]-u[2])-(v[2]-u[2])*(w[0]-u[0])
      assert.ok(direction(a[j-1],b[j-1],b[j])>.0001&&direction(a[j-1],b[j],a[j])>.0001,
        'folded bank at '+[seed,i,j])
    }
    for(const row of strip.sections)for(const [x,,z] of row)
      assert.ok(x<=-362.166||z<53.49||z>64.91,'sloping deck')
    const grass=bankPlants(strip)
    assert.ok(grass.filter(p=>p[1]>-.12).length>100,'bare lookout shoulder')
    for(const [x,,z,h] of grass)
      assert.ok(x+h<=-362.166||z+h<=53.49||z-h>=64.91,'plant on the landing')
  }
  const [ex,ey,ez]=views.bendStone.eye
  assert.ok(Math.abs((ground.at(ex,ez)??-10)+eyeLevel-ey)<.001,'stone lookout height')
  for(const z of [55,58.56,ez,60.3,62.4,64.03]){
    const x=-367.5
    const y=ground.at(x,z)
    assert.ok(y!==null)
    const [a,b]=ground.move([x,z],12,0,y)
    assert.ok(a>ex&&a< -359.15&&Math.abs(b-z)<.01&&ground.at(a,b)===.122,
      'blocked approach or open lookout rail '+[a,b])
  }
  assert.equal(higher,39) // only soil under the library steps
  assert.equal(upper,26) // raised terrace under the lakeside trees
  assert.ok(wet===375&&cap===375&&steep>3200&&walk>4700&&cut>2800)
  // Nine of the twelve island-side trees stand on a bank triangle.
  // Two of the nine are on its lower (negative) side.
  // Three of the seven moved trees are on the high side of the graded
  // bank. The raised lawn and the flat verge are counted separately.
  // The two new groups and broadleaf trees replace 29 old placements,
  // including 7 trees below grade. Three broad crowns on the crest
  // replace seven more trees, none of them below grade.
  // The staggered lawn leaves these two retained trees on ordinary
  // flat ground, inland of the shortened dry shoulder.
  for(const [x,z] of [[-202.3,85.7],[-206.9,77.1]]){
    assert.ok(trees.some(p=>p[0]===x&&p[1]===z))
    assert.equal(shoreHeight(x,z),undefined)
    assert.equal(plantBase(x,z),0)
    assert.ok(within([x,z],flat))
    assert.equal(ground.at(x,z),null,'solid tree')
  }
  assert.ok(max<.001&&landed===250&&belowGrade===63)
  assert.equal(registered.size,47)
  // From the reference point, the top and bottom of each cylindrical
  // projection must reproduce the direction of its tree in the campus.
  const reflected=reflectionTrees(trees)
  // The nine Shuiming forecourt trees are also in the 155 m reflection band.
  const forecourt=[...garden.wells,...garden.grove]
  assert.equal(forecourt.length,9)
  for(const [u,v] of forecourt){
    const [a,b]=shuimingFront.q(u,v)
    assert.equal(reflected.filter(s=>Math.hypot(s.x-a,s.z-b)<.08).length,1)
  }
  // The former roundabout row lost three trees from the outer band
  // when replanted beside the canal. Check every source coordinate, not
  // just the count, without using the renderer's rectangular prefilter.
  const [cx,cz]=terraceFrame.q(centre[0],centre[1])
  const expected=trees.filter(([x,z,,k])=>{
    const d=Math.hypot(x-cx,z-cz)
    return d>=34&&d<=155&&k<6
  }).map(([x,z])=>[x,z])
  assert.deepEqual(reflected.map(({x,z})=>[x,z]).sort(),expected.sort())
  assert.equal(reflected.filter(s=>s.special).length,44)
  for(const s of reflected){
    const [u,v]=terraceFrame.local([s.x,s.z])
    const tree=trees.find(t=>t[0]===s.x&&t[1]===s.z)!
    const angle=(s.azimuth-.5)*Math.PI*2
    const ratio=s.d/radii[s.band]
    assert.ok(Math.hypot(u-centre[0]-s.d*Math.cos(angle),v-centre[1]-s.d*Math.sin(angle))<1e-8)
    assert.ok(Math.abs(axisHeight+(s.ground-axisHeight)*ratio-plantBase(s.x,s.z))<1e-8)
    assert.ok(Math.abs(s.height*ratio-tree[2])<1e-8)
    assert.ok(s.span>0&&s.span<.15&&s.ground> -5&&s.ground+s.height<32)
  }
  console.log('Reflected tree directions',reflected.length)
  const forms=JSON.parse(readFileSync('public/data/boughs.json','utf8'))
  const [trunk,crown]=broadTreeParts(forms[7])
  const wide=stand.filter(p=>p[3]===1)
  assert.deepEqual(wide.map(([x,z])=>broadView(x,z)),[0,1,2])
  trunk.computeBoundingBox()
  crown.computeBoundingBox()
  const wideLow=Math.min(...wide.map(p=>crown.boundingBox!.min.y*p[2]))
  console.log('Spread crowns',wide.length,'min height',wideLow.toFixed(3))
  assert.ok(wideLow>2.01&&wideLow<3.5)
  assert.ok(trunk.boundingBox!.min.y<0&&trunk.boundingBox!.min.y>-.03)
  trunk.dispose();crown.dispose()
  const [bark,sprays]=lakeTreeParts(forms[6])
  bark.computeBoundingBox()
  sprays.computeBoundingBox()
  assert.ok(bark.boundingBox!.min.y<0&&bark.boundingBox!.min.y>-.02)
  const low=sprays.boundingBox!.min.y
  const clearance=Math.min(...stand.filter(p=>p[3]===2).map(p=>low*p[2]))
  assert.ok(clearance>2.01)
  assert.ok(lakeCoverage(.5,.04,()=>false)&&!lakeCoverage(.82,.04,()=>true))
  assert.ok(lakeCoverage(.5,.56,y=>y>.4&&y<.51))
  sprays.dispose();bark.dispose()
  console.log('Grove',registered.size,'base checks, lowest leaf',clearance.toFixed(2))
  for(const detail of [false,true]){
    const model=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const beam=model.beam.bind(model)
    let visible=0
    model.beam=(a,b,w,h,c,s)=>{
      if(c===0x7c7869){
        visible++
        for(const t of [.06,.5,.94]){
          const x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2])
          const floor=shoreHeight(x,z)!
          assert.ok(a[1]-h/2<lakeLevel&&floor<a[1]+h/2&&floor>lakeLevel-.012,
            'stone lip clear of soil '+floor)
        }
      }
      beam(a,b,w,h,c,s)
    }
    shoreline(model,data,detail,'library')
    assert.equal(visible,6)
    const land=model.build('shore-library')
    checkLawnStair(data,ground,land,detail)
    checkLowCrowns(land,detail)
    release(land)
  }
  checkBankCanopy(data)
  let tufts=0,rootDelta=0
  const groups=Array<number>(8).fill(0)
  for(const strip of strips)for(const [x,y,z,h,,,,,hue,kind=0] of bankPlants(strip)){
    groups[kind]++
    if(kind===5||kind===7){
      assert.ok([22,23,25,26].includes(strip.profile.seed)&&h>0&&h<1.65&&hue>=0&&hue<=1)
    }else if(kind){
      assert.ok(strip.profile.seed===1&&h>0&&h<3&&hue>=0&&hue<=1)
      assert.ok(!inStair(x,z,.13+.55*h),'reed over stone')
    }
    const level=shoreHeight(x,z)
    assert.ok(level!==undefined&&y>lakeLevel)
    rootDelta=Math.max(rootDelta,Math.abs(level-y))
    tufts++
  }
  assert.deepEqual(groups,[12420,329,227,484,0,889,0,590])
  const grass=new BankLeaves(data,new T.Texture(),{env:{},groundMap:new T.Texture()} as unknown as Materials)
  const near=new T.Vector3(-182.6,1.79,136.5)
  // The east gate now contains the last three sets of tree wells.
  // Go above the campus to check the empty state independently of new planting.
  const origin=new T.Vector3(521,410,-310)
  grass.update(origin,true)
  assert.equal(grass.root.children.length,0)
  grass.update(new T.Vector3(521,1.75,-310),true)
  const wells=grass.root.children.map(m=>m.name)
  assert.ok(wells.includes('长廊 · 树池草 canal-arch'))
  assert.ok(wells.every(name=>name.startsWith('长廊 · 树池草')))
  grass.update(new T.Vector3(...views.canalGrove.eye),true)
  const canal=grass.root.children as T.Mesh<T.InstancedBufferGeometry>[]
  assert.ok(canal.some(m=>m.name==='历史文化长廊 · 桥上绿篱'))
  let disposed=0
  for(const m of canal){
    const g=m.geometry
    assert(g.getAttribute('rootSize').count===g.instanceCount&&g.instanceCount>0)
    g.addEventListener('dispose',()=>disposed++)
  }
  const buffers=canal.length
  grass.update(origin,false)
  assert.equal(disposed,buffers)
  assert.equal(grass.root.children.length,0)
  grass.update(near,true)
  const group=grass.root.children.length
  let released=0,instances=0
  assert.ok(group>0&&group<strips.length)
  for(const m of grass.root.children as T.Mesh<T.InstancedBufferGeometry>[]){
    instances+=m.geometry.instanceCount
    m.geometry.addEventListener('dispose',()=>released++)
  }
  grass.update(near,false)
  assert.equal(grass.root.visible,false)
  grass.update(origin,false)
  assert.equal(grass.root.children.length,0)
  assert.equal(group,released)
  // At one position in the opposite park a change of lens alone resolves
  // the far side. The ordinary field of view should retire those instances.
  const bank=new T.Vector3(...views.libraryNorth.eye)
  const hedges=()=>grass.root.getObjectByName('明远湖 · 岸草 1')
  grass.update(bank,true)
  assert.equal(hedges(),undefined)
  const projection=1/Math.tan(views.libraryNorth.fov!*Math.PI/360)
  const hedgeRange=hedgeDistance(bank.x,bank.z,projection)
  assert.ok(hedgeRange>32&&hedgeRange<46&&hedgeDistance(bank.x,bank.z,1.84)>102)
  const atlas=new T.Texture()
  const hedge=terraceLeaves(atlas,{env:{},quayLight:''} as unknown as Materials)
  assert.equal(hedge.geometry.index!.count,4345*6)
  assert.equal(hedge.geometry.attributes.position.count,4345*4)
  hedge.geometry.computeBoundingBox()
  const bounds=hedge.geometry.boundingBox!
  assert.ok(bounds.max.z>60&&bounds.min.z<17&&bounds.min.x< -220)
  assert.ok(hedge.material.vertexShader.includes('projectionMatrix[1][1]'))
  hedge.material.dispose()
  hedge.geometry.dispose()
  atlas.dispose()
  grass.update(bank,true,projection)
  assert.ok(hedges())
  grass.update(bank,true)
  assert.equal(hedges(),undefined)
  grass.update(origin,false)
  // The river has separate north/south foliage batches. Check both
  // boxes and that leaving the area actually releases the two buffers.
  grass.update(new T.Vector3(...views.riverEntry.eye),true)
  const river=grass.root.children.filter(m=>m.name.startsWith('江安河')) as T.Mesh<T.InstancedBufferGeometry>[]
  assert.equal(river.length,2)
  let cleared=0
  for(const m of river){
    const g=m.geometry
    const stems=g.getAttribute('rootSize')
    assert(stems.count===g.instanceCount&&stems.count>3000&&stems.count<5800)
    for(const v of stems.array)assert(Number.isFinite(v))
    g.addEventListener('dispose',()=>cleared++)
  }
  grass.update(origin,false)
  assert.equal(cleared,2)
  assert.equal(grass.root.children.length,0)
  console.log('Bank plants',tufts,'root delta',rootDelta.toFixed(6),'near',instances,'released',released)
  assert.ok(rootDelta<.001&&tufts>4500)
  for(const m of slopes)m.geometry.dispose()
  mat.dispose()
}
