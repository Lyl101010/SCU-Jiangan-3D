import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {crownScale,plantRoots,type Plant} from '../src/world/planting'
import {specimenAt,specimenParts} from '../src/world/grove'
import {views} from '../src/core/views'
import {west as galleryWest} from '../src/model/artGalleryPlan'
import {green,east,edge,top,level,stair,toe,lip,terrace} from '../src/model/artLawnPlan'
import spec from '../data/art-garden.json'

/** Check foliage against the entire strip, not just a line of samples at
 * head level. Count the transparent part of each leaf as solid too. */
export function checkArtGarden(data:Campus,plants:Plant[],ground:Ground){
  const shapes=JSON.parse(readFileSync('public/data/boughs.json','utf8'))
  const base=plantRoots(data)
  const boxes:T.Box3[]=[]
  const zone=(x:number,u:number,y:number,v:number,z:number,w:number)=>{
    boxes.push(new T.Box3(new T.Vector3(x,y,z),new T.Vector3(u,v,w)))
  }
  for(let z=top;z<toe;z+=.25){
    zone(stair,edge+.04,level(z+.25),level(z)+2.26,z,z+.25)
    zone(east-.21,east,.08,level(z)+1,z,z+.25)
  }
  for(let z=top;z<lip;z+=.25)zone(-539.9,-537.7,terrace(z+.25),terrace(z)+2.21,z,z+.25)
  zone(-521.5,east,.25,green+2.21,178.82,top)
  zone(-539.5,-536.24,.04,2.16,231.68,toe)

  // Project the nearby crowns back across both signs. A leaf card
  // counts as opaque for this test, even in the holes of its alpha mask.
  const tests:{sight:T.Ray,d:number}[]=[]
  const sight=(view:string,q:T.Vector3)=>{
    const start=new T.Vector3(...views[view].eye)
    const d=start.distanceTo(q)
    tests.push({sight:new T.Ray(start,q.sub(start).normalize()),d})
  }
  for(const view of ['artPassage','artInscription']){
    for(const y of [4.78,5.04,6.27,6.91])
      for(let i=0;i<=32;i++)sight(view,new T.Vector3(-541.91,y,191.18+i*11.43/32))
  }
  for(const view of ['artGallery','galleryPath','galleryPane']){
    for(const y of [7.07,7.36])for(let i=0;i<=24;i++)
      sight(view,new T.Vector3(galleryWest+1.76+i*8.42/24,y,178.12))
  }
  const target=new T.Vector3()
  let faces=0
  const tri=new T.Triangle(),bounds=new T.Box3()
  for(const {to,from,side} of spec.trees){
    const [x,z,h,k]=to
    const at=plants.filter(([a,b])=>x===a&&z===b)
    assert.deepEqual(at,[to],side)
    if(from)assert.ok(!plants.some(([a,b])=>a===from[0]&&b===from[1]))
    assert.equal(ground.at(x,z),null,'tree collision at '+side)
    const {height,angle}=specimenAt(at[0],base(x,z))
    const width=h*crownScale(x,z)
    const matrix=new T.Matrix4().makeRotationY(angle)
      .scale(new T.Vector3(width,h,width)).setPosition(x,height,z)
    for(const part of specimenParts(shapes[k],k)){
      const pos=part.applyMatrix4(matrix).getAttribute('position')
      const ids=part.index!.array
      for(let j=0;j<ids.length;j+=3){
        tri.setFromAttributeAndIndices(pos,ids[j],ids[j+1],ids[j+2])
        bounds.setFromPoints([tri.a,tri.b,tri.c])
        assert.ok(!boxes.some(b=>b.intersectsBox(bounds)&&b.intersectsTriangle(tri)),side+' branch conflict')
        if(bounds.min.z>176&&bounds.min.z<207&&bounds.max.x< -541){
          for(const {sight,d} of tests){
            if(!sight.intersectsBox(bounds))continue
            const hit=sight.intersectTriangle(tri.a,tri.b,tri.c,false,target)
            assert.ok(!hit||hit.distanceTo(sight.origin)>d,'letter hidden by '+side+' at '+target.toArray())
          }
        }
        faces++
      }
      part.dispose()
    }
  }
  console.log('Arts College trees:',spec.trees.length,'stems,',faces,'faces,',boxes.length,'clearance boxes,',tests.length,'sign rays')
}
