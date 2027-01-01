import {strict as assert} from 'node:assert'
import * as T from 'three'
import type { Campus,Point,Vec } from '../src/core/types'
import {residenceGrid} from '../src/world/eastSlabs'
import {daylight} from '../src/world/twilight'
import {paveWestEight} from '../src/world/westPaving'
import { inside, signedArea, Triangles } from '../src/core/geometry'
import { views } from '../src/core/views'
import { frame } from '../src/model/api'
import { Batch,release } from '../src/model/batch'
import { westCourt,westCourtLamps,westCourtGateOwner } from '../src/model/westCourts'
import { readFileSync } from 'node:fs'
import type { Ground } from '../src/navigation/ground'
import { specimenAt,specimenParts } from '../src/world/grove'
import { plantRoots,crownScale,type Plant } from '../src/world/planting'
import type { Materials } from '../src/world/materials'

// Keep the eight left-hand anchors from the old fit. The right side
// has two floor corners, a globe clipped by the frame and a hinge. The
// earlier near/far identification is documented in WEST_COURTS.
const photo:Point[]=[[272,129],[251,272],[244,435],[180,216],[331,221],[177,619],[319,244],[188,244],
  [996,579],[1071,600],[1064,137],[997,226]]
const sites=[
  [8,'w599579631',[-758.43,531.33],-76],
  [10,'w599573411',[-892.05,390.98],104]
] as const

// The 18 corners on alternate bricks and six offset joints in HQ 8757
// were marked by hand. Test after both interpolation and map rotation.
function checkWestPavers(data:Campus,camera:T.PerspectiveCamera){
  const areas=data.areas.filter(a=>a.id==='west-entry-8')
  const faces=new Triangles()
  for(const {plan} of areas)paveWestEight(faces,plan,.074)
  assert(faces.indices.length>0)
  const mat=new T.MeshBasicMaterial(),mesh=new T.Mesh(faces.bake(),mat)
  const {span,columns,rows,rotation}=residenceGrid
  const m=new T.Matrix3().setUvTransform(0,0,1/span,1/span,rotation,0,0)
  const ray=new T.Raycaster()
  const joint=([x,y]:Point)=>{
    ray.setFromCamera(new T.Vector2(x/540-1,1-y/405),camera)
    const hit=ray.intersectObject(mesh)[0]
    assert.ok(hit?.uv)
    const uv=hit.uv.applyMatrix3(m)
    return [uv.x*columns,uv.y*rows]
  }
  const corners:Point[][]=[
    [[499.5,723],[538,722.5],[575,722.5],[612,722],[649.5,720.5],[688,720]],
    [[501.5,757],[544.5,757.5],[585,758.5],[626.5,758],[670,755],[710,755.5]],
    [[504,798],[549.5,797.5],[594,799],[640,799],[686,796.5],[729.5,795.5]]
  ]
  const error:number[]=[]
  for(const [j,row] of corners.entries())for(const [i,point] of row.entries()){
    const [u,v]=joint(point)
    error.push(Math.hypot((u-i)*.155,(v-j)*.31))
    assert(Math.abs(u-i)<.10&&Math.abs(v-j)<.10,'west 8 paver corner')
  }
  const bonds:Point[]=[[558.5,741],[639.5,739],[729.5,738.5],[564.5,777],[653.5,775.5],[744.5,775.5]]
  for(const [i,point] of bonds.entries()){
    const [u,v]=joint(point)
    assert.equal(Math.floor(u),1+i%3*2)
    assert(Math.abs(v-.5-Math.floor(i/3))<.14,'staggered horizontal joint')
  }
  mat.dispose();mesh.geometry.dispose()
  console.log('West 8 paving, corners, offset joints, mean and max fit (mm)',error.length,bonds.length,
    Math.round(error.reduce((sum,n)=>sum+n,0)*1000/error.length),Math.round(Math.max(...error)*1000))
}

// The first software view has no shadow texture yet. Validate its
// default-sun fallback on the same surface the visitor can stand on.
function checkApronShadow(data:Campus,west:T.Group,f:ReturnType<typeof frame>,ground:Campus['areas'][number]['plan'],mat:T.Material){
  const id='w599579632'
  const east=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  east.sign=()=>{}
  westCourt(east,data.buildings.find(b=>b.id===id)!,true)
  const wing=east.build(id)
  wing.updateMatrixWorld(true)
  const casters:T.Mesh[]=[]
  for(const root of [west,wing])root.traverse(node=>{
    if(node instanceof T.Mesh&&node.castShadow)casters.push(node)
  })
  const ray=new T.Raycaster(new T.Vector3(),daylight,.05,40)
  let count=0
  for(let v=-10;v<=12;v+=.5)for(let u=-9;u<=9;u+=.5){
    if(!inside(f.q(u,v),ground))continue
    ray.ray.origin.fromArray(f.p(u,.148,v))
    assert.ok(ray.intersectObjects(casters,false).length,'Uncovered entry at '+u+','+v)
    count++
  }
  release(wing)
  assert.ok(count>650)
  console.log('West 8 sunny courtyard paving checked against both wings',count)
}

/** The reference uses one hand-marked frame. Residuals are a regression
 * for the model, not an estimate of the real campus survey accuracy. */
export function checkWestEntries(data:Campus){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const camera=new T.PerspectiveCamera(views.westEightPhoto.fov,4/3,.1,800)
  camera.position.fromArray(views.westEightPhoto.eye)
  camera.lookAt(...views.westEightPhoto.aim)
  camera.updateMatrixWorld()
  checkWestPavers(data,camera)
  function project(v:Vec):Point{
    const xy=new T.Vector3(...v).project(camera)
    return [540*(xy.x+1),405*(1-xy.y)]
  }
  for(const [n,id,origin,angle] of sites){
    const f=frame([...origin],angle*Math.PI/180)
    const surface=data.areas.filter(a=>a.id==='west-entry-'+n)
    assert.equal(surface.length,1)
    const g=surface[0].plan,area=Math.abs(signedArea(g[0]))
    assert.ok(area>155&&area<185)
    for(const u of [-1.3,0,1.3])for(let v=-5;v<4;v+=.2)assert.ok(inside(f.q(u,v),g))
    const b=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const signs=new Map<string,Vec>(),lamp=new T.Box3()
    const boxes:{pos:Vec,size:Vec}[]=[]
    b.sign=(text,p)=>{signs.set(text,p)}
    const box=b.box.bind(b),panel=b.quad.bind(b)
    b.box=(p,size,...args)=>{boxes.push({pos:p,size});box(p,size,...args)}
    b.quad=(a,c,d,e,color,key)=>{
      panel(a,c,d,e,color,key)
      if(color===0xfff2d0)for(const p of [a,c,d,e]){
        if(f.local([p[0],p[2]])[0]<0)lamp.expandByPoint(new T.Vector3(...p))
      }
    }
    westCourt(b,data.buildings.find(a=>a.id===id)!,true)
    const root=b.build(id)
    root.updateMatrixWorld(true)
    const unit=root.getObjectByName('fanPanel')
    assert.ok(unit instanceof T.Mesh)
    const uv=unit.geometry.attributes.uv
    for(let i=0;i<uv.count;i+=4){
      assert.ok(Math.abs(uv.getX(i+1)-uv.getX(i)-.84)<.0001)
      assert.ok(Math.abs(uv.getY(i+2)-uv.getY(i)-.53)<.0001)
    }
    const lights=westCourtLamps(n)
    assert.equal(lights.length,2)
    const lightPositions=root.getObjectByName('opal')
    assert.ok(lightPositions instanceof T.Mesh)
    for(const centre of lights){
      const axis=new T.Vector3(...centre)
      const radius=new T.Raycaster(axis,new T.Vector3(0,0,1),0,.3).intersectObject(lightPositions)[0]?.distance
      assert.ok(radius>.221&&radius<.236,'lamp centre inside glass')
    }
    for(const u of [-1.42,-.5,0,.5,1.42]){
      const a=new T.Vector3(...f.p(u,1.68,3.9))
      const direction=new T.Vector3(...f.p(u,1.68,-3.6)).sub(a).normalize()
      assert.equal(new T.Raycaster(a,direction,0,7.5).intersectObject(root).length,0,'open gate '+n)
    }
    if(n===8){
      const poles=boxes.filter(b=>b.size[1]===2.44&&b.size[0]===.8)
      assert.equal(poles.length,2)
      const sign=boxes.find(b=>b.size[0]===.763&&b.size[1]===.5)!
      const corner=(b:typeof sign,u:number,y:number)=>{
        const [x,z]=f.local([b.pos[0],b.pos[2]])
        return f.p(x+u*b.size[0]*.5,y,z+b.size[2]*.5)
      }
      const refs:Vec[]=[lamp.getCenter(new T.Vector3()).toArray(),signs.get('西园八舍')!,signs.get('出口')!,
        corner(poles[0],-1,2.42),corner(poles[0],1,2.42),corner(poles[0],-1,.074),
        corner(sign,1,2.247),corner(sign,-1,2.247)]
      const [u,v]=f.local([poles[1].pos[0],poles[1].pos[2]])
      const inner=u-poles[1].size[0]/2
      const [lx,,lz]=lights[1],bulb=f.local([lx,lz])
      const rail=boxes.find(b=>Math.abs(b.size[0]-2.24)<.0001&&b.pos[1]>2.5&&b.size[1]===.064&&
        f.local([b.pos[0],b.pos[2]])[0]>0)!
      // Recover the hinge-side end of the open rail from the real mesh.
      const [cx,cz]=f.local([rail.pos[0],rail.pos[2]])
      const hinge=boxes.find(b=>b.size[0]===.168&&b.size[1]===.271&&
        f.local([b.pos[0],b.pos[2]])[0]>0)!
      const hingeV=f.local([hinge.pos[0],hinge.pos[2]])[1]
      const start=cx+Math.sqrt((rail.size[0]*.5)**2-(hingeV-cz)**2)
      refs.push(f.p(inner,.074,v-poles[1].size[2]/2),corner(poles[1],-1,.074),
        f.p(bulb[0]-.233,lights[1][1],bulb[1]),f.p(start,rail.pos[1],hingeV))
      const residuals=refs.map((v,i)=>{
        const [u,w]=project(v)
        return Math.hypot(u-photo[i][0],w-photo[i][1])
      })
      const mean=residuals.reduce((a,b)=>a+b)/refs.length
      assert.ok(mean<8&&Math.max(...residuals)<15)
      console.log('West gate No. 8,',refs.length,'marks, mean',mean.toFixed(2),'max',Math.max(...residuals).toFixed(2),'px')
      checkApronShadow(data,root,f,g,mat)
      assert.ok(inside(f.q(-1.63,2.30),g))
      assert.ok(signs.has('邮政编码 610207')&&signs.has('学生社区'))
      const at=(h:number,w:number)=>boxes.find(b=>Math.abs(b.size[1]-h)<1e-5&&Math.abs(b.size[0]-w)<1e-5)!
      const cornerAt=(b:typeof sign,h:number)=>{
        const [x,z]=f.local([b.pos[0],b.pos[2]])
        const point=f.q(x-b.size[0]/2,z+b.size[2]/2)
        assert.equal(westCourtGateOwner('w599579632',point),id)
        return project(corner(b,-1,h))
      }
      const lower=at(1.083,4.28),upper=at(.26,4.28),roof=at(.055,5.26),rim=at(.2,5.26)
      const booth=[cornerAt(lower,.074),cornerAt(upper,upper.pos[1]+upper.size[1]/2),
        cornerAt(roof,roof.pos[1]+roof.size[1]/2),cornerAt(rim,rim.pos[1]-rim.size[1]/2)]
      const window=[[952,552],[956,223],[893,171],[895,205]]
      const errors=booth.map(([x,y],i)=>Math.hypot(x-window[i][0],y-window[i][1]))
      console.log('Service corner offsets',errors.map(v=>v.toFixed(2)))
      assert.ok(Math.max(...errors)<4)
      const sill=at(.086,.384),s=f.local([sill.pos[0],sill.pos[2]])
      const near=s[1]+sill.size[2]/2
      const end=2*cx-start
      const open=start+(near-hingeV)*(end-start)/(2*(cz-hingeV))
      assert.ok(s[0]-sill.size[0]/2-open>.07,'door clears counter')

      // Both levels of detail must clear the centre and retain the
      // hinge-side vertical bar up to the raised top rail.
      const far=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
      const retained=new Map<string,Vec>()
      far.sign=(text,p,_w,_h,_yaw,_colour,_font,_tilt,_lamp,_relief,shared)=>{
        if(shared)retained.set(text,p)
      }
      westCourt(far,data.buildings.find(a=>a.id===id)!,false)
      for(const text of ['西园八舍','出口','学生社区']){
        assert.ok(retained.has(text))
        assert.deepEqual(retained.get(text),signs.get(text),'same position for '+text)
      }
      const simple=far.build(id)
      simple.updateMatrixWorld(true)
      const hits=(mesh:T.Group,a:Vec,b:Vec)=>{
        const pos=new T.Vector3(...a),d=new T.Vector3(...b).sub(pos)
        return new T.Raycaster(pos,d.clone().normalize(),0,d.length()).intersectObject(mesh).length
      }
      for(const mesh of [root,simple]){
        for(const offset of [0,.26,.4]){
          const x=-1.63+offset
          assert.ok(hits(mesh,f.p(x,.15,2.3),f.p(x,.08,2.3)),'cover in both views')
        }
        assert.equal(hits(mesh,f.p(-1.17,.15,2.3),f.p(-1.17,.08,2.3)),0,'outside cover')
        for(let i=-14;i<=14;i++)for(const y of [.21,1.16,1.71,2.02])
          assert.equal(hits(mesh,f.p(i/10,y,3.9),f.p(i/10,y,-4)),0,'open entry')
        for(let i=0;i<10;i++){
          const y=2.39+i*.014
          assert.ok(hits(mesh,f.p(start-.11,y,hingeV),f.p(start+.037,y,hingeV)),'connected gate rail')
        }
      }
      release(simple)
    }else{
      assert(!signs.has('邮政编码 610207')&&!signs.has('学生社区'))
    }
    release(root)
  }
  mat.dispose()
}

/** The courtyard photograph places the crown, not its obscured root.
 * Check the planting against the derived grass gap and actual branches. */
export function checkWestEntryTree(data:Campus,ground:Ground,trees:Plant[]){
  const plant=trees.find(([x,z])=>x===-738.3&&z===524.3)
  assert(plant)
  const [x,z,h,k]=plant
  const y=plantRoots(data)(x,z)
  assert.deepEqual([h,k,y],[7.1,4,0])
  assert.equal(ground.at(x,z),null)
  const gate=frame([-758.43,531.33],-76*Math.PI/180)
  const {angle}=specimenAt(plant,y)
  const geometry=specimenParts(JSON.parse(readFileSync('public/data/boughs.json','utf8'))[k],k)
  const w=h*crownScale(x,z),c=w*Math.cos(angle),s=w*Math.sin(angle)
  const camera=new T.PerspectiveCamera(views.westEightPhoto.fov,4/3,.1,800)
  camera.position.fromArray(views.westEightPhoto.eye)
  camera.lookAt(...views.westEightPhoto.aim)
  camera.updateMatrixWorld()
  const point=new T.Vector3()
  let lowest=Infinity,foot=Infinity,top=Infinity,spans=0
  const screen=new T.Box2()
  for(const [part,g] of geometry.entries()){
    const pos=g.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getZ(i),dx=c*a+s*b,dz=c*b-s*a
      const [u,v]=gate.local([x+dx,z+dz])
      const height=h*pos.getY(i)
      // The two nearest building sides are at v=-24.74 and u=+3.05.
      assert(v> -24.4&&u<2.7,'clear of the stepped wing')
      if(Math.hypot(dx,dz)>.82)lowest=Math.min(lowest,height)
      if(!part){foot=Math.min(foot,height);continue}
      point.set(x+dx,y+height,z+dz).project(camera)
      const px=540*(1+point.x),py=405*(1-point.y)
      screen.expandByPoint(new T.Vector2(px,py))
      top=Math.min(top,py)
      if(px>=400&&px<=512&&py>208&&py<276)spans++
    }
    g.dispose()
  }
  // The lower rim of a tapered branch crosses the ground. No gap
  // under the root and no low limb over either verge.
  assert(foot<=0&&foot>-.06,'root should reach just below grade')
  assert(lowest>2.19,'clear trunk at walk height')
  assert(top>188&&top<229&&screen.min.x<411&&screen.max.x>498&&spans>60,'crown through the gate')
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8
    assert.notEqual(ground.at(x+.63*Math.cos(a),z+.63*Math.sin(a)),null)
  }
  console.log('West gate tree',spans,'leaf vertices, top row, foot and verge clearance',
    [top,foot,lowest].map(v=>v.toFixed(2)))
}
