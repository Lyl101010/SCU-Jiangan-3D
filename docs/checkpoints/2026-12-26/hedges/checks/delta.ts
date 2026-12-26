import * as T from 'three'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {eastGarden as prior} from './oldGarden'
import {cutHedge as oldCut} from './oldCut'
import {cutHedge} from '../src/model/cutHedge'
import {eastGarden} from '../src/model/eastGarden'
import {Batch,release} from '../src/model/batch'
import {views} from '../src/core/views'
function digest(mk){
 const hash=createHash('sha256')
 mk({quad(...args){hash.update(JSON.stringify(args))}})
 return hash.digest('hex')
}
for(const mode of ['far','band','bed']){
 const args=[2.5,4.5,1.15,5.11,.963,0x8fe7d1,56438,mode]
 const prev=digest(m=>oldCut(m,...args))
 assert.equal(digest(m=>cutHedge(m,...args)),prev)
 console.log(mode,prev)
}
assert.equal(digest(m=>prior(m,false)),digest(m=>eastGarden(m,false)))
const rods=(make)=>digest(m=>make({quad(...args){if(args[5]!=='foliage')m.quad(...args)}},true))
assert.equal(rods(prior),rods(eastGarden))
for(const make of [prior,eastGarden]){
 const material=new T.MeshBasicMaterial({side:T.DoubleSide})
 const batch=new Batch({use:()=>material})
 make(batch,true)
 const group=batch.build('homes-east');group.updateMatrixWorld()
 console.log('meshes',group.children.map(m=>[m.name,m.geometry.getAttribute('position').count,m.geometry.index.count/3]))
 const geometry=group.getObjectByName('foliage').geometry
 const pos=geometry.getAttribute('position'),ix=geometry.index
 let min=1,max=0,area=0
 const skin=[]
 for(let i=0;i<ix.count;i+=3){
   const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,ix.getX(i+j)))
   const ar=new T.Triangle(a,b,c).getArea()
   min=Math.min(min,ar);max=Math.max(max,ar);area+=ar
   assert.ok(ar>1e-6)
 }
 console.log('triangles min area',min,'sum',area)
 for(const key of ['eastFourDoor','eastDiningFace','eastBeds','eastNotch']){
  const {eye,aim,fov}=views[key]
  const cam=new T.PerspectiveCamera(fov,1.5,.1,100)
  cam.position.fromArray(eye);cam.lookAt(...aim);cam.updateMatrixWorld()
  const r=new T.Raycaster()
  let shallow=0,hits=0,bottom=0
  for(let y=1;y<=14;y++)for(let x=0;x<=35;x++){
    r.setFromCamera(new T.Vector2((x-17.5)/17.5,-y/14),cam)
    const hit=r.intersectObject(group,true)[0]
    if(!hit)continue
    hits++
    if(hit.point.y<.09)bottom++
    if(hit.distance<2)shallow++
  }
  console.log(key,'30×14',hits,bottom,shallow)
 }
 release(group);material.dispose()
}
