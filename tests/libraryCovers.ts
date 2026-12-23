import {strict as assert} from 'node:assert'
import * as T from 'three'
import {frame} from '../src/model/api'
import {frameView,views} from '../src/core/views'
import {rimSections} from '../src/model/libraryRim'
import study from '../data/library-covers-study.json'
import covers from '../data/library-covers.json'
import patch from '../data/library-west-cover.json'
import {crop} from '../data/library-arc-piers-study.json'
import {west as mirror} from '../data/library-rim-study.json'

type Anchor=(x:number,y:number,z:number)=>T.Vector3
const {p}=frame([-107.5,88.225],Math.atan2(60.63,62.72))
const at:Anchor=(x,y,z)=>new T.Vector3(...p(x,y,z))
const [width,height]=study.crop
const view=views.libraryAerial
const cam=new T.PerspectiveCamera(view.fov,width/height,.1,1100)
cam.position.fromArray(view.eye)
cam.lookAt(...view.aim)
cam.updateMatrixWorld()

/** Check the two assembled meshes. The five tops use fitted points.
 * The middle joint, visible surface, seating and the clear roof opposite
 * are checked separately. A missing part cannot pass on metadata alone. */
export function libraryCoversCheck(group:T.Group,point:Anchor,detail:boolean){
  const error=(value:T.Vector3,[u,v]:number[])=>{
    const q=value.clone().project(cam)
    return Math.hypot(study.size[0]/2+width*q.x/2-u,study.size[1]/2-height*q.y/2-v)
  }
  const ray=new T.Raycaster()
  let rays=0
  function hit(from:T.Vector3,to:T.Vector3){
    ray.set(from,to.clone().sub(from).normalize())
    const first=ray.intersectObject(group,true)[0]
    assert.ok(first,'ray missed library')
    rays++
    return first.point
  }
  const top=(x:number,z:number,ceiling=42)=>hit(at(x,ceiling,z),at(x,0,z)).y
  const offsets:number[]=[]
  const envelope=rimSections.flatMap(line=>line.flatMap(q=>[at(q.x,q.h,q.z),at(q.x,25.79,q.z)]))
  envelope.push(at(-5.04,39.685,-29.43))
  for(const key of Object.keys(covers) as (keyof typeof covers)[]){
    const [x,z,y,w,d]=covers[key]
    const a=x-w/2,b=z-d/2
    const corners=[point(a,y,b),point(a,y,b+d),point(a+w,y,b+d),point(a+w,y,b)]
    envelope.push(...corners)
    const order=key==='blue'?[0,3,2]:[0,1,2,3]
    for(const [i,n] of order.entries())
      offsets.push(error(corners[n],study.tops[key][i]))

    if(key==='near')point(a,study.deck,b)
    else if(key==='pair'){
      for(const sign of [-1,1])
        point(a+.0675,study.deck,z+sign*(.035+.064))
    }else point(a+.0675,study.deck,b+.064)
    // Check where the underside of the shell meets the terrace slab.
    // The two halves of the paired lid have a seam down the middle.
    for(const side of [-1,1]){
      const v=z+.28*d*side
      const base=at(x,study.deck,v)
      for(const sign of [-1,1]){
        const below=base.clone()
        below.y+=.048*sign
        const first=hit(below,base)
        assert.ok(first.distanceTo(base)<.002,key+' shell does not meet deck')
      }
    }
    // The near parapet hides the fourth corner of the blue cover.
    const probes=key==='blue'?[[-.38,-.38],[.36,-.38],[.36,.36]]:
      key==='near'?[[-.48,-.35],[-.48,.35],[.48,0]]:
      [[-.24,-.33],[.27,-.33],[-.24,.33],[.27,.33]]
    for(const [i,j] of probes){
      const target=at(x+w*i,y,z+d*j)
      const dist=hit(cam.position,target).distanceTo(target)
      assert.ok(dist<.115,key+' hidden roof '+[i,j,dist])
    }
  }
  // Keep both lids and the highest portion of the crown away from
  // the control rows when the same link opens on a narrow display.
  for(const [width,height] of [[280,900],[320,897],[390,844],[640,682],[900,800],[1194,796],[1366,768],[844,390]]){
    const pose=frameView('libraryCrown',width/height)!
    const lens=new T.PerspectiveCamera(pose.fov,width/height,.1,1100)
    lens.position.fromArray(pose.eye)
    lens.lookAt(...pose.aim)
    lens.updateMatrixWorld()
    for(const vertex of envelope){
      const q=vertex.clone().project(lens)
      assert.ok(Math.abs(q.x)<.8&&Math.abs(q.y)<.62&&Math.abs(q.z)<1,'library crown framing '+[width,height])
    }
  }
  const mean=offsets.reduce((s,d)=>s+d,0)/offsets.length
  assert.equal(offsets.length,19)
  assert.ok(mean<.6&&Math.max(...offsets)<1.5,'cover corners')
  const [x,z,y,w]=covers.pair
  const joint=[1,-1].map((s,i)=>{
    const a=point(x+s*(w+.035)/2,y+.071,z-.281/2)
    const b=point(x+s*(w+.035)/2,y+.071,z+.281/2)
    return error(a.lerp(b,.5),study.seam[i])
  })
  assert.ok(Math.max(...joint)<1.2,'joint in paired lid')
  // No mirrored copies on the opposite roof.
  for(const u of [15.2,16.86,18.53])for(const v of [-34,-32,-30])
    assert.ok(Math.abs(top(u,v)-study.deck)<.002,'occupied opposite roof')
  // The middle cover spans two offset walls. Sample the slopes and
  // ridge including both returns within one centimetre of each wall.
  const [u0,v0,,a]=covers.near,[u1,v1,,b]=covers.far
  for(const t of [.0004,.17,.49,.74,.9996]){
    const u=(u0+a/2)*(1-t)+(u1-(b-.135)/2)*t
    for(const k of [-.995,-.68,-.27,0,.27,.68,.995]){
      // Cast just below the far eave and the fascia under it.
      const v=v0+(v1-v0)*t+3.966*k
      if(t>.999)assert.ok(Math.abs(top(u,v)-covers.far[2])<.04,'missing overhang')
      const surface=top(u,v,27.84)
      const expected=27.496+.302*(1-Math.abs(k))
      assert.ok(surface>expected-.005&&surface<expected+.054,'open or obstructed strip '+[u,k,surface])
    }
  }
  // The light patch measures only a few pixels. Test its seat, the
  // width of the visible part and the shadow behind the low band.
  const [left,rear,right,end,high]=patch.estimate
  const tips=[[left,rear],[left,end],[right,end],[right,rear]]
  const edges=tips.map(([x,z],i)=>{
    const [u,v]=patch.aerial[i]
    return error(point(x,high,z),[u+crop[0],v+crop[1]])
  })
  assert.ok(Math.max(...edges)<1.7,'west return behind the band')
  const middle=.5*(right+left),midZ=.5*(rear+end)
  const target=at(middle,high,midZ)
  assert.ok(hit(cam.position,target).distanceTo(target)<.02,'small pale roof occluded')
  for(const v of [rear+.11,midZ,end+.07,covers.near[1]-covers.near[4]*.5-.11]){
    const y=v<end?high:high-.014
    assert.ok(Math.abs(top(middle,v,high+.2)-y)<.002,'short return cap')
    assert.ok(Math.abs(top(middle,v,study.deck+.12)-study.deck)<.002,'short return base')
  }
  const v=views.libraryMirror,[mw,mh]=mirror.size
  const lens=new T.PerspectiveCamera(v.fov,mw/mh,.1,900)
  lens.position.fromArray(v.eye)
  lens.lookAt(...v.aim)
  lens.updateMatrixWorld()
  const pt=new T.Vector2()
  let count=0
  for(let x=434.5;x<=460.5;x++)for(let y=174;y<=178;y+=.5){
    ray.setFromCamera(pt.set(2*x/mw-1,1-2*y/mh),lens)
    assert.ok(ray.intersectObject(group,true).length,'sky below the west rim '+[x,y])
    count++
  }
  console.log('West return',count,'covered samples, max corner px',Math.max(...edges).toFixed(2))
  console.log('Library covers',detail?'near':'far',offsets.length,'corners mean/max',
    mean.toFixed(2),Math.max(...offsets).toFixed(2),'joint',joint.map(q=>q.toFixed(2)),rays,'rays')
}
