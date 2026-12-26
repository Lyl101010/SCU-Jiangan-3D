import assert from 'node:assert/strict'
import * as T from 'three'
import {blockVolumes} from '../src/core/buildingPlan'
import {Triangles} from '../src/core/geometry'
import type {Vec} from '../src/core/types'
import {frameView,views} from '../src/core/views'
import type {Place} from '../src/navigation/places'
import {aerialAnchors} from '../src/ui/anchors'
import {LabelOcclusion} from '../src/ui/labels'

export function checkLabelOcclusion(places:Place[]){
  let probes=0,blocked=0
  const suite=(g:Triangles,ranges:{place:Place;max:number}[])=>{
    const proxy=new T.Mesh(g.bake(),new T.MeshBasicMaterial({side:T.DoubleSide}))
    const labels=new LabelOcclusion(proxy,ranges)
    const caster=new T.Raycaster()
    return (eye:Vec,aim:Vec,offset=0,near=0)=>{
      const start=new T.Vector3(...eye),dir=new T.Vector3(...aim).sub(start)
      caster.near=near
      caster.far=dir.length()+offset
      caster.set(start,dir.normalize())
      const first=caster.intersectObject(proxy,false)[0]
      const expected=first&&ranges.find(r=>first.faceIndex!<r.max)?.place
      const actual=labels.first(caster)
      assert.equal(actual?.id,expected?.id,'label ray '+[eye,aim,offset,near].join('/'))
      assert.deepEqual(proxy.geometry.drawRange,{start:0,count:Infinity})
      assert.equal(caster.near,near)
      assert.equal(caster.far,new T.Vector3(...aim).distanceTo(start)+offset)
      probes++
      if(actual)blocked++
      return actual
    }
  }
  // Far block first, followed by two coincident near blocks. The ray
  // can hit an edge, start inside a box, or stop exactly on a wall.
  const boxes=new Triangles()
  const faces=[12,3,3].map((x,i)=>{
    boxes.solid([[[x,-1],[x+2,-1],[x+2,1],[x,1]]],0,4,0xffffff)
    return {place:places[i],max:boxes.indices.length/3}
  })
  const box=suite(boxes,faces)
  assert.equal(box([0,2,0],[3,2,0],-.000001),undefined)
  assert.equal(box([0,2,0],[3,2,0]),places[1])
  assert.equal(box([0,4,1],[16,4,1]),places[1])
  assert.equal(box([0,4.0001,1],[16,4.0001,1]),undefined)
  assert.equal(box([0,2,0],[16,2,0],0,5.01),places[0])
  assert.equal(box([4,2,0],[4,5,0]),places[1])
  assert.equal(box([4,2,0],[4,2,.1]),undefined)
  assert.equal(box([4,2,0],[4,2,-2]),places[1])
  assert.equal(box([16,1,-2],[0,3,2]),places[0])

  const campus=new Triangles(),ranges:{place:Place;max:number}[]=[]
  for(const place of places)if(place.block){
    blockVolumes(place.block,(plan,h)=>campus.solid(plan,0,h,0xffffff))
    ranges.push({place,max:campus.indices.length/3})
  }
  const probe=suite(campus,ranges)
  let start=0
  for(const {place,max} of ranges){
    // Take the actual float corner seen by Three, including irregular
    // footprints and courtyards. Also look diagonally from street level.
    const i=campus.indices[start]*3
    const [x,y,z]=campus.positions.slice(i,i+3).map(Math.fround)
    probe([x,y+13,z],[x,y,z])
    probe([x+31.06,1.69,z-24.42],[x,y,z],.000001)
    probe([x+6,1.63,z+8],[place.point[0],place.y+3.2,place.point[1]],-2)
    start=max*3
  }
  for(const ratio of [390/844,1.6]){
    for(const id of ['home','library','lake','bridgePhoto','sun','wingFoyer','eastApproach','eastLane','westLane','gymPass']){
      const {eye,aim}=frameView(id,ratio)??views[id]
      probe(eye,aim)
      for(const pin of ['long','r9454822','w604436540','w599647565']){
        const p=places.find(v=>v.id===pin)!
        for(const to of aerialAnchors(pin,ratio,eye[1])??[[p.point[0],p.y+3.2,p.point[1]]])probe(eye,to,-2)
      }
    }
  }
  assert(blocked>100&&probes-blocked>50)
  console.log('Label occlusion agrees with full mesh',blocked,'hits /',probes,'rays')
}
