import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import type {Materials} from '../src/world/materials'
import study from '../data/west-lane-study.json'

const panes=/^(westGlass|darkGlass|lit)$/
const avg=(a:number[])=>a.reduce((s,v)=>s+v,0)/a.length

/** Extract visible glazing from the actual batches. None of the window
 * observations were used to solve the camera in fit_west_lane.py. */
export function checkWestWindows(data:Campus){
  const shot=views.westLane,[w,h]=study.size
  const camera=new T.PerspectiveCamera(shot.fov,w/h,.08,300)
  camera.position.fromArray(shot.eye)
  camera.lookAt(...shot.aim)
  camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
  camera.updateMatrixWorld()
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const ray=new T.Raycaster()
  const take=new Set(study.windows.map(s=>study.buildings[s.block]))
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    for(const b of data.buildings)if(take.has(b.id))residence(batch,b,detail)
    const group=batch.build('homes-west')
    group.updateMatrixWorld(true)
    // Read the on-wall UV gradient in metres, including short strips.
    const cladding=group.getObjectByName('residenceTile') as T.Mesh
    const geo=cladding.geometry as T.BufferGeometry
    const {uv,position}=geo.attributes,index=geo.index!
    assert.ok(index.count>100)
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1)
      const metres=new T.Vector3().fromBufferAttribute(position,a)
        .distanceTo(new T.Vector3().fromBufferAttribute(position,b))
      const repeats=Math.hypot(uv.getX(a)-uv.getX(b),uv.getY(a)-uv.getY(b))
      assert.ok(Math.abs(metres*1.6-repeats)<.00032,'West ceramic tile pitch')
    }
    const local=group.getObjectByName('westGlass') as T.Mesh|undefined
    assert.equal(!!local,detail)
    if(local){
      const attrs=local.geometry.attributes
      assert.equal(attrs.uv.count,58*4)
      for(let i=0;i<attrs.uv.count;i+=4){
        const style=attrs.uv.getX(i)/2,flags=attrs.uv.getY(i)/2
        assert.ok(Number.isInteger(style)&&style>=0&&style<32)
        assert.ok(Number.isInteger(flags)&&flags>=0&&flags<4)
        assert.equal(attrs.uv.getX(i+2)-attrs.uv.getX(i),1)
        assert.equal(attrs.uv.getY(i+2)-attrs.uv.getY(i),1)
      }
    }
    const error:number[]=[],sizes:number[]=[]
    let count=0,checks=0,rays=0
    const hit=(eye:T.Vector3,target:T.Vector3,expected:RegExp)=>{
      ray.set(eye,target.clone().sub(eye).normalize())
      ray.far=eye.distanceTo(target)+.05
      const first=ray.intersectObject(group,true)[0]
      assert.match(first?.object.name??'',expected,'West window '+target.toArray())
      rays++
      return first.point
    }
    for(const {block,edge,centres} of study.windows){
      const r=data.buildings.find(b=>b.id===study.buildings[block])!.plan[0]
      const a=r[edge],b=r[(edge+1)%r.length]
      const len=Math.hypot(b[0]-a[0],b[1]-a[1])
      const f=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
      const point=(x:number,y:number,d:number)=>new T.Vector3(...f.p(x,y,d))
      if(edge===5||edge===7){
        const six=edge===5,apron=point(3.48,8.5,six?.46:.36)
        assert.ok(hit(point(3.48,8.5,2),apron,/^residenceTile/).distanceTo(apron)<.001)
        const room=six?point(5.08,21.8335,-5.65):point(6.21,21.7135,-6.15)
        assert.ok(hit(room.clone().add(new T.Vector3(0,3,0)),room,/^roof/).distanceTo(room)<.001)
        if(!six){
          for(let j=0;j<5;j++){
            const y=3.28+2.82*j
            const front=point(-.81,y+.59,-3.638)
            assert.ok(hit(point(-.81,y+.59,-2.1),front,/^plaster/).distanceTo(front)<.002)
          }
          const bottom=point(-.81,3.21,-5.64)
          assert.ok(hit(point(-.81,.1,-5.64),bottom,/^plaster/).distanceTo(bottom)<.001)
        }else if(detail){
          const pipe=point(10.16,11.01,.185)
          assert.ok(hit(point(10.16,11.01,.71),pipe,/^plaster/).distanceTo(pipe)<.004)
        }
      }
      const openings:{x:number;y:number;d:number;width:number;height:number}[]=[]
      for(const o of group.children){
        if(!(o instanceof T.Mesh)||!panes.test(o.name))continue
        const pos=o.geometry.attributes.position
        const v=(i:number)=>new T.Vector3().fromBufferAttribute(pos,i)
        for(let i=0;i+3<pos.count;i+=4){
          const lo=v(i),hi=v(i+2),mid=lo.clone().lerp(hi,.5)
          const [x,d]=f.local([mid.x,mid.z])
          const reach=mid.y>4?(edge===5&&x<7.69?.46:edge===7&&x>2.82?.36:0):0
          if(x<0||x>len||Math.abs(d-.12-reach)>.002)continue
          const width=lo.distanceTo(v(i+1)),height=hi.y-lo.y,y=mid.y
          assert.ok(width>.7&&width<1.4&&height>1&&height<1.8)
          openings.push({x,y,d,width,height})
          for(const s of [-1,1]){
            const u=x+s*.24*width
            const pane=point(u,y,d)
            assert.ok(hit(point(u,y,1.4),pane,panes).distanceTo(pane)<.001)
            if(y>4){
              assert.ok(hit(camera.position,pane,panes).distanceTo(pane)<.002)
              checks++
            }
          }
          if(detail){
            const sill=y-height*.5-.07
            assert.ok(hit(point(x,sill,1),point(x,sill,reach+.225),/^plaster/).distanceTo(point(x,sill,reach+.225))<.001)
            hit(point(x,y,1),point(x,y,d),width>1?/^metal/:panes)
          }
        }
      }
      count+=openings.length
      const upper=openings.filter(o=>o.y>4).sort((a,b)=>a.x-b.x)
      assert.equal(upper.length,centres.length*5)
      for(const [j,col] of centres.entries()){
        const windows=upper.slice(5*j,5*j+5).sort((a,b)=>b.y-a.y)
        for(const [k,[u,v,,height]] of col.entries()){
          const t=windows[k],p=point(t.x,t.y,t.d).project(camera)
          error.push(Math.hypot((1+p.x)*w/2-u,(1-p.y)*h/2-v))
          const top=point(t.x,t.y+t.height/2,t.d).project(camera)
          sizes.push(Math.abs((top.y-p.y)*h-height))
        }
      }
    }
    console.log('West windows',detail,count,'clear',checks,'rays',rays,
      'centre/height mean/max px',[avg(error),Math.max(...error),avg(sizes),Math.max(...sizes)].map(x=>x.toFixed(2)).join(' '))
    assert.equal(count,58)
    assert.equal(checks,100)
    assert.equal(error.length,47)
    assert.ok(avg(error)<1.8&&Math.max(...error)<3.6)
    assert.ok(avg(sizes)<1&&Math.max(...sizes)<2.5)
    release(group)
  }
  mat.dispose()
}
