import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import * as T from 'three'
import {hallFrame,waterLobby,classroomEnd,returnWall} from '../src/model/auditoriumPlan'
import type {Ground} from '../src/navigation/ground'
import {lakeLens} from './lakeLens'
import survey from '../data/qiming-hall-study.json'
import refs from '../data/qiming.json'
import bank from '../data/qiming-bridge-study.json'

/** First floor behind the piers. Trace the actual pane and projecting
 * ribs in both LODs. The apparent bright/dark verticals in the photos
 * are less certain than the lettering and edges on the outside wall. */
export function checkLobby(root:T.Group,ground:Ground,detail:boolean){
  const {p,q}=hallFrame
  const {start,pitch,bars,face,trim}=waterLobby
  const ray=new T.Raycaster()
  ray.far=1.64
  let rays=0
  const depth=(u:number,y:number,expected:string)=>{
    ray.ray.origin.fromArray(p(u,y,0))
    ray.ray.direction.fromArray(p(u,y,-1)).sub(ray.ray.origin).normalize()
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit,'gap in first floor at '+[u,y])
    assert.equal(hit.object.name.split('-')[0],expected,'lobby surface '+[u,y])
    rays++
    return -hit.distance
  }
  const jambs=[classroomEnd,...Array.from({length:20},(_,i)=>start+pitch*i)]
  assert.ok(Math.abs(jambs.at(-1)!-returnWall.inner)<1e-4)
  for(let i=1;i<jambs.length;i++){
    const middle=(jambs[i-1]+jambs[i])*.5
    if(i<20){
      for(const y of [.67,2.81,4.01])
        assert.ok(Math.abs(depth(jambs[i],y,'metal')-face-trim)<.002)
    }
    for(const y of [.44,1.67,2.92,4.01])
      assert.ok(Math.abs(depth(middle,y,'glass')-face)<.002)
    for(const y of bars)
      assert.ok(depth(middle,y,'metal')>face+.04)
    assert.equal(ground.at(...q(middle,face+trim+.06)),null,'walked into glass')
    if(i>1&&i<20)assert.notEqual(ground.at(...q(middle,face+trim+.77)),null,'blocked beside lobby')
  }
  const matrices:Record<string,unknown>={}
  const summary=[]
  for(const id of ['hallGlass','hall','hallBank'] as const){
    const v=lakeLens(id)
    const [w,h]=(id==='hallBank'?bank:refs[id]).viewport
    const c=new T.PerspectiveCamera(v.fov,w/h,.1,1800)
    c.position.fromArray(v.eye)
    c.lookAt(...v.aim)
    c.rotateZ(T.MathUtils.degToRad(v.roll??0))
    c.updateMatrixWorld(true)
    const proj=(u:number,y:number,z:number)=>{
      const a=new T.Vector3(...p(u,y,z)).project(c)
      return new T.Vector2((1+a.x)*w/2,(1-a.y)*h/2)
    }
    const marks=survey.lobby[id]
    const delta=marks.frames.map(([i,x])=>proj(jambs[i+1],3.56,face+trim/2).x-x)
    for(const [x,high,low] of marks.bars){
      for(const [y,target] of [[bars[0],low],[bars[1],high]]){
        const a=proj(classroomEnd,y,face+.024)
        const b=proj(returnWall.inner,y,face+.024)
        delta.push(a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)-target)
      }
    }
    const mean=delta.reduce((s,v)=>s+Math.abs(v),0)/delta.length
    const max=Math.max(...delta.map(Math.abs))
    assert.ok(mean<3.25&&max<8,'lobby projection '+[id,mean,max])
    summary.push([id,delta.length,mean.toFixed(2),max.toFixed(2)].join('/'))
    matrices[id]={w,h,world:c.projectionMatrix.clone().multiply(c.matrixWorldInverse).elements}
  }
  if(detail)writeFileSync('artifacts/qiming-lobby.json',JSON.stringify({
    origin:p(0,0,0),u:p(1,0,0),v:p(0,0,1),lobby:waterLobby,matrices
  }))
  console.log('Hall lobby',rays,'rays, 20 stops, 18 clear, n/mean/max px',summary.join(' '))
}
