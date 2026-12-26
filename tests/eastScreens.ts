import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import {oldEast} from '../src/model/residencePlan'
import type {Materials} from '../src/world/materials'
import study from '../data/east-pair-study.json'

const eps=.00018
const avg=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length
type Surface={l:number;r:number;lo:number;hi:number;d:number;name:string;red:boolean}

/** Sweep the façade. Between every pair of horizontal edges the union
 * of tile and glazing should exactly cover the nominal wall once. */
function sealed(w:number,h:number,items:Surface[],label:string){
  const heights=[...new Set(items.flatMap(o=>[o.lo,o.hi]))].sort((a,b)=>a-b)
  assert.ok(Math.abs(heights[0])<eps&&Math.abs(heights.at(-1)!-h)<eps,label)
  for(let i=1;i<heights.length;i++){
    if(heights[i]-heights[i-1]<eps)continue
    const y=(heights[i]+heights[i-1])/2
    const row=items.filter(o=>o.lo<y&&o.hi>y).sort((a,b)=>a.l-b.l)
    let u=0
    for(const {l,r} of row){
      assert.ok(Math.abs(u-l)<eps&&r>l,[label,'gap or overlap',u,l,y].join(' '))
      u=r
    }
    assert.ok(Math.abs(u-w)<eps,label+' missing right edge')
  }
}

export function checkEastScreens(data:Campus){
  const shot=views[study.view],[width,height]=study.size
  const camera=new T.PerspectiveCamera(shot.fov,width/height,.05,300)
  camera.position.fromArray(shot.eye)
  camera.lookAt(...shot.aim)
  camera.updateMatrixWorld()
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const ray=new T.Raycaster()
  ray.far=2.63
  let openings=0,rays=0,slats=0,plates=0
  const horizontal:number[]=[],vertical:number[]=[],sizes:number[]=[]
  for(const [i,id] of oldEast.entries())for(const detail of [false,true]){
    const b=data.buildings.find(o=>o.id===id)!
    const batch=new Batch({use:()=>material} as unknown as Materials)
    batch.sign=()=>{}
    residence(batch,b,detail)
    const root=batch.build('homes-east')
    root.updateMatrixWorld(true)
    let triangles=0
    for(const o of root.children)if(o instanceof T.Mesh)
      triangles+=o.geometry.index!.count/3*(o instanceof T.InstancedMesh?o.count:1)
    // Splitting the vertical junctions changes only the index buffer.
    if(detail){
      const tile=(root.getObjectByName('residenceTile') as T.Mesh).geometry
      assert.ok(tile.index!.count/3>3500&&tile.index!.count/3<3800)
      assert.equal(tile.attributes.position.count,i?3664:3780,id+' reuses the tile vertices')
      const {position,normal}=tile.attributes
      const a=new T.Vector3(),l=new T.Vector3(),r=new T.Vector3(),n=new T.Vector3()
      const idx=tile.index!
      for(let j=0;j<idx.count;j+=3){
        const u=idx.getX(j)
        a.fromBufferAttribute(position,u)
        n.fromBufferAttribute(normal,u)
        l.fromBufferAttribute(position,idx.getX(j+1)).sub(a)
        r.fromBufferAttribute(position,idx.getX(j+2)).sub(a)
        assert.ok(l.cross(r).dot(n)>1e-7,id+' non-degenerate outward tile triangle')
      }
    }
    assert.ok(triangles<(detail?23500:1800),id+' triangle budget')
    for(const edge of [study.frontEdge,i?6:study.flank.edge]){
      const flank=edge!==study.frontEdge
      const a=b.plan[0][edge],q=b.plan[0][edge+1],w=Math.hypot(a[0]-q[0],a[1]-q[1])
      const f=frame(a,Math.atan2(a[1]-q[1],q[0]-a[0]))
      const hit=(u:number,y:number,d:number,name:string)=>{
        const start=new T.Vector3(...f.p(u,y,2)),p=new T.Vector3(...f.p(u,y,d))
        ray.set(start,p.clone().sub(start).normalize())
        const first=ray.intersectObject(root,true)[0]
        assert.equal(first?.object.name,name,[id,edge,u,y,d].join(' '))
        assert.ok(first.point.distanceTo(p)<.001,id+' visible depth')
        rays++
      }
      const wall:Surface[]=[],holes:Surface[]=[],trim:Surface[]=[]
      let blades=0,lips=0
      for(const o of root.children){
        if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)continue
        const name=o.name
        if(!['residenceTile','mosaic','metal','lit','darkGlass','eastGlass','eastPanel'].includes(name))continue
        const {position:pos,color,uv}=o.geometry.attributes
        for(let j=0;j+3<pos.count;j+=4){
          const [l,d]=f.local([pos.getX(j),pos.getZ(j)])
          const stair=!i&&!flank&&Math.abs(d+3.05)<eps&&Math.abs(l-16.86)<eps
          if(l< -eps||l>=w||d<-.5&&!stair||d>.2)continue
          const [r,t]=f.local([pos.getX(j+2),pos.getZ(j+2)])
          if(r>w+eps||r-l<eps)continue
          const lo=pos.getY(j),hi=pos.getY(j+2)
          if(name==='metal'&&Math.abs(d-.012)<eps&&Math.abs(t-.012)<eps&&Math.abs(hi-lo-.05)<eps)lips++
          if(name==='metal'&&Math.abs(d-.012)<eps&&Math.abs(t+.048)<eps&&hi-lo<.08){
            blades++
            continue
          }
          if(Math.abs(t-d)>eps)continue
          const panel={l,r,lo,hi,d,name,red:color.getX(j)>1.5*color.getY(j)}
          if(name==='eastGlass'){
            const room=uv.getX(j)*.5,flags=uv.getY(j)*.5
            assert.ok(Number.isInteger(room)&&room>=0&&room<29)
            assert.equal(flags%4,flank?0:i+1)
            assert.equal(uv.getX(j+2)-uv.getX(j),1)
            assert.equal(uv.getY(j+2)-uv.getY(j),1)
          }
          if(name==='eastPanel'){
            assert.equal(uv.getX(j+2)-uv.getX(j),1)
            assert.equal(uv.getY(j+2)-uv.getY(j),1)
            assert.ok(Math.abs(r-l-.484)<eps&&Math.abs(hi-lo-1.216)<eps)
            trim.push(panel)
          }else if(name===(detail?'residenceTile':'mosaic')&&Math.abs(d)<eps){
            wall.push(panel)
            if(detail){
              assert.ok(Math.abs(uv.getX(j)-l)<eps&&Math.abs(uv.getY(j)-lo)<eps)
              assert.ok(Math.abs(uv.getX(j+2)-r)<eps&&Math.abs(uv.getY(j+2)-hi)<eps)
            }
          }else if(['lit','darkGlass','eastGlass','metal'].includes(name)&&r-l>(!i&&!flank&&lo<1?.36:.65)&&hi-lo>.9&&
            (detail?d<-.1:Math.abs(d-.035)<eps))holes.push(panel)
        }
      }
      const label=[id,detail,edge].join(' ')
      sealed(w,b.height-.18,detail?wall.concat(holes):wall,label)
      const upper=holes.filter(o=>o.lo>3.88||!i&&!flank&&o.lo>3.6)
      assert.equal(upper.length,16*(flank?5:22),label+' opening count')
      const vents=holes.filter(o=>o.name==='metal')
      assert.equal(blades,detail?10*vents.length:0)
      assert.equal(lips,blades,label+' folded front edges')
      assert.equal(trim.length,detail?(flank?34:i?134:136):0)
      slats+=blades
      plates+=trim.length
      openings+=upper.length
      const project=(u:number,y:number)=>{
        const p=new T.Vector3(...f.p(u,y,0)).project(camera)
        return [(1+p.x)*width*.5,(1-p.y)*height*.5]
      }
      const joint=wall.filter(o=>o.red&&o.lo<eps).map(o=>o.hi).filter(y=>y<b.height-1)
      const cut=Math.max(...joint)
      assert.ok(Math.abs(cut-(flank?28.45:19.32))<.02,label+' cut '+cut)
      if(flank&&!i)assert.ok(Math.abs(project(w*.18,cut)[1]-study.flank.approxJointY)<12)
      const row=(k:number)=>upper.filter(o=>Math.max(0,Math.floor((o.lo-3.88)/3.043))===k).sort((a,b)=>a.l-b.l)
      for(const k of [0,7,15]){
        const items=row(k)
        if(i)items.reverse()
        const {l,r,lo,hi,d,name}=items[0]
        const x=(l+r)/2
        hit(x,(lo+hi)/2,d,name)
        if(detail){
          hit(x,lo+.214,-.028,'metal')
          const o=items[1],y=o.lo+.29*(o.hi-o.lo)/10
          hit((o.l+o.r)/2,y+.0365,-.018,'metal')
          hit((o.l+o.r)/2,y-.025,.012,'metal')
        }
      }
      for(const t of trim.slice(0,2))hit((t.l+t.r)/2,(t.hi+t.lo)/2,t.d,t.name)
      if(i||flank||!detail)continue
      for(const [j,x] of study.firstTwoGroups.centres.entries()){
        const o=row(1)[j]
        const px=project((o.l+o.r)/2,(o.lo+o.hi)/2)[0]
        horizontal.push(Math.abs(px-x))
      }
      const one=[study.windows[0],...study.screens,study.windows[1]]
      for(const [j,col] of one.entries())for(const [k,[a,b]] of col.rows.entries()){
        const o=row(k)[j],x=(o.l+o.r)/2
        const t=project(x,o.hi)[1],l=project(x,o.lo)[1]
        vertical.push(Math.abs((t+l-a-b)/2))
        sizes.push(Math.abs(l-t-(b-a)))
      }
    }
    release(root)
  }
  material.dispose()
  const stats=[horizontal,vertical,sizes].map(s=>[avg(s),Math.max(...s)].map(v=>+v.toFixed(2)))
  console.log('East galleries',openings,'upper apertures,',rays,'rays,',slats,'slats,',plates,'plates, mean/max px (x,y,height)',stats)
  assert.ok(stats[0][0]<1.8&&stats[0][1]<3.5)
  assert.ok(stats[1][0]<13&&stats[1][1]<27)
  assert.ok(stats[2][0]<4&&stats[2][1]<8)
}
