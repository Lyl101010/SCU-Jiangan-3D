import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Ray,Triangle,Vector3} from 'three'
import {inside,signedArea,touches} from '../src/core/geometry'
import {views} from '../src/core/views'
import type {Campus,Point} from '../src/core/types'
import {plantRoots,canopyProfile,crownScale,type Plant} from '../src/world/planting'
import {eastCrown} from '../src/world/eastCrown'
import {supports} from '../src/model/eastStakes'
import {eastTrees,eastTree,courtWall} from '../src/model/eastCourtPlan'
import {eastGarden} from '../src/model/eastGarden'
import {planting} from '../data/east-court.json'
import {lamps} from '../data/street-furniture.json'

function checkSaplings(data:Campus,trees:Plant[]){
  const root=plantRoots(data),seen=new Set()
  for(const [x,z,h,k] of trees){
    const t=eastTree(x,z)
    if(!t)continue
    assert.deepEqual([x,z,h,k],[t.x,t.z,t.height,4])
    assert.ok(!seen.has(t))
    seen.add(t)
    assert.equal(root(x,z),t.soil)
    assert.equal(crownScale(x,z),t.width)
    assert.equal(canopyProfile(x,z),t.width)
  }
  assert.equal(seen.size,32)
  assert.equal(eastTrees.length,32)
  assert.deepEqual([0,1,2].map(k=>eastTrees.filter(t=>t.band===k).length),[13,12,7])
  const [limbs,tips]=eastCrown(),ends=new Set<string>()
  assert.equal(limbs.length%8,0)
  assert.equal(tips.length%4,0)
  assert.deepEqual(limbs.slice(0,3),[0,-60,0])
  const hash=(a:number[],i:number)=>a.slice(i,i+3).join()
  for(let i=0;i<limbs.length;i+=8){
    if(i)assert.ok(ends.has(hash(limbs,i)),'floating branch')
    assert.ok(limbs[i+1]<limbs[i+4]&&limbs[i+4]<=10200)
    assert.ok(limbs[i+6]>=limbs[i+7]&&limbs[i+7]>0)
    ends.add(hash(limbs,i+3))
  }
  for(let i=0;i<tips.length;i+=4){
    assert.ok(ends.has(hash(tips,i)),'unsupported leaf cluster')
    assert.ok(tips[i+1]>4800&&tips[i+1]<10100)
  }
  assert.ok(tips.length>=400&&tips.length<=600)
  console.log('East saplings',seen.size,'sites',limbs.length/8,'limbs',tips.length/4,'tips')
}

/** SCU Security 1971, photo 5 at 930 × 620. The change in hue runs
 * across the front of one bed, not between its front and rear rows. */
function doorSamples(){
  const {eye,aim,fov,roll}=views.eastFourDoor
  const camera=new PerspectiveCamera(fov,1.5,.1,100)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.rotateZ((roll??0)*Math.PI/180)
  camera.updateMatrixWorld()
  return [450,465,480].flatMap(y=>[30,65,98,355].map(x=>{
    const direction=new Vector3(x/465-1,1-y/310,.5).unproject(camera).sub(camera.position).normalize()
    return {ray:new Ray(camera.position,direction),x,y,distance:Infinity,colour:0}
  }))
}

/** Compare the rendered rows to the grid-snapped inner loops. Include
 * the whole face in the clearance check so a long span can't cross a trunk. */
export function checkEastGarden(data:Campus,trees:Plant[]){
  checkSaplings(data,trees)
  const beds=data.areas.filter(a=>a.id==='east-rim').map(a=>[a.plan[1]])
  const index=([x,z]:number[])=>beds.findIndex(b=>inside([x,z],b))
  const stems=trees.filter(t=>index(t)>=0)
  const posts=lamps.map(([x,z])=>[x/100,z/100]).filter(p=>index(p)>=0)
  assert.equal(beds.length,9)
  assert.equal(stems.length,11)
  for(const [x,z] of stems)assert.equal(eastTree(x,z)?.soil,planting.soil)
  assert.equal(posts.length,3)
  const braces=supports()
  assert.equal(braces.length,stems.length)
  const low=beds.map(()=>[] as Point[])
  for(const {u,v,h,r,soil,feet} of braces){
    const [x,z]=courtWall.q(u,v),id=index([x,z])
    const t=eastTree(x,z)!
    assert.ok(id>=0&&soil===planting.soil&&h+.083<soil+.394*t.height)
    assert.ok(r>t.height*t.width*.019)
    assert.equal(feet.length,3)
    // Verify the three feet straddle the trunk and are on the bed.
    assert.ok(inside([u,v],[feet.map(([du,dv])=>[u+du,v+dv])]))
    for(const [du,dv] of feet){
      const d=Math.hypot(du,dv)
      const fraction=(.7-soil+.041)/(h-soil+.041)
      const end=1-(1-(r+.009)/d)*fraction
      for(let j=0;j<=10;j++){
        const scale=1+(end-1)*j/10
        const at=courtWall.q(u+du*scale,v+dv*scale)
        assert.equal(id,index(at))
        low[id].push(at)
      }
    }
  }
  const tile=JSON.parse(readFileSync('public/data/tiles/0_-2.json','utf8'))
  assert.ok(tile.plants.every((p:Plant)=>index(p)<0),'duplicate hedge sprites')
  const area=planting.beds.reduce((sum,[a,b],i)=>{
    const [v,w]=i%2?planting.five:planting.four
    return sum+(b-a)*Math.abs(w-v)
  },0)
  for(const detail of [true,false]){
    let triangles=0,soil=0,areaDrawn=0,lowest=1,tallest=0,stakes=0,wraps=0
    const contacts:Point[]=[],shade:Triangle[]=[],sections=beds.map(()=>0)
    const samples=detail?doorSamples():[],hit=new Vector3(),frontBed=index(courtWall.q(14,3.5))
    const first=new Vector3(),second=new Vector3()
    eastGarden({quad(a,b,c,d,colour,key,uv){
      if(key==='wood'||key==='metal'){
        const id=index([a[0],a[2]])
        assert.ok(id>=0&&[a,b,c,d].every(([x,y,z])=>y>.003&&index([x,z])===id))
        if(key==='wood'){
          stakes+=2
          // Intersect the actual shaft edges with the soil. The bottom
          // vertices are underground and offset from the visible feet.
          if(a[1]<planting.soil&&d[1]>planting.soil){
            const t=(planting.soil-a[1])/(d[1]-a[1])
            contacts.push([a[0]+t*(d[0]-a[0]),a[2]+t*(d[2]-a[2])])
          }
        }else wraps+=2
        return
      }
      triangles+=2
      assert.equal(key,'foliage')
      const [p,q,r,s]=[a,b,c,d].map(v=>new Vector3(...v))
      // A folded cap can look closed from the front but show an inverted
      // triangle from the path. Use the same diagonal as the triangle batch.
      Triangle.getNormal(p,q,r,first)
      Triangle.getNormal(p,r,s,second)
      assert.ok(first.dot(second)>0,'folded garden quad')
      if(!uv){
        assert.ok(first.y>0&&second.y>0,'downward soil face')
        if([a,b,c,d].every(p=>p[1]===planting.soil)){
          soil++
          areaDrawn+=Math.abs(signedArea([a,b,c,d].map(([x,,z]):Point=>[x,z])))
        }else{
          const id=index([a[0],a[2]])
          assert.ok(detail&&id>=0&&[a,b,c,d].every(([x,y,z])=>index([x,z])===id&&y>.06&&y<.095))
          // The lighter outside ring must not count as a dark contact.
          if(colour===0x423721)shade.push(new Triangle(p,q,r),new Triangle(p,r,s))
        }
        return
      }
      const ring=[a,b,c,d].map(([x,y,z]):Point=>{
        lowest=Math.min(lowest,y)
        tallest=Math.max(tallest,y)
        return [x,z]
      })
      const id=index(ring[0])
      assert.ok(id>=0&&ring.every(p=>index(p)===id),'shoot outside curb')
      if(detail&&id===frontBed){
        for(const sample of samples){
          const ray=sample.ray
          if(!ray.intersectTriangle(p,q,r,false,hit)&&!ray.intersectTriangle(p,r,s,false,hit))continue
          const distance=ray.origin.distanceTo(hit)
          if(distance<sample.distance){sample.distance=distance;sample.colour=colour}
        }
      }
      sections[id]++
      for(const at of low[id])assert.ok(!touches(at,[ring],.04),'stake inside clipped hedge')
      for(const [x,z] of stems)assert.ok(!touches([x,z],[ring],.34),'tree clearance')
      for(const [x,z] of posts)assert.ok(!touches([x,z],[ring],.40),'lamp clearance')
    }},detail)
    if(detail){
      assert.equal(contacts.length,33*6)
      for(const {u,v,r} of braces)for(let i=0;i<8;i++){
        const angle=i*Math.PI/4
        contacts.push(courtWall.q(u+r*Math.cos(angle),v+r*Math.sin(angle)))
      }
      const ray=new Ray(new Vector3(),new Vector3(0,-1,0))
      for(const [x,z] of contacts){
        ray.origin.set(x,.1,z)
        assert.ok(shade.some(({a,b,c})=>ray.intersectTriangle(a,b,c,false,hit)&&hit.y>planting.soil+.001),
          'missing contact shadow at '+[x,z])
      }
      for(const {x,y,colour} of samples){
        const r=colour>>16,g=colour>>8&255,b=colour&255
        assert.ok(x<80?r>g&&b>g:g>r&&g>b,'unexpected hedge colour at '+[x,y])
      }
      console.log('East 4 hedge',samples.length,'photo rays,',contacts.length,'soil contacts')
    }
    assert.equal(stakes,detail?528:0)
    assert.equal(wraps,detail?660:0)
    assert.equal(soil,beds.length*(detail?3:1))
    assert.ok(Math.abs(areaDrawn-area)<1e-6,'planter soil area')
    if(detail)sections.forEach((n,i)=>{
      // East 4 has a short bed either side of the entrance. Preserve leaf
      // density while keeping the full minimum on the other seven.
      const u=beds[i][0].map(p=>courtWall.local(p)[0])
      const extent=Math.max(...u)-Math.min(...u)
      assert.ok(n>=Math.min(411,62.5*extent),'sparse hedge '+i)
    })
    else {
      // Five sides and two closing quads at either end of each row.
      assert.equal(sections.reduce((a,b)=>a+b),21*9)
      assert.ok(sections.every(n=>n===18||n===27||n===36))
    }
    assert.ok(lowest<=planting.soil&&lowest>.05)
    assert.ok(tallest>=.59&&tallest<.69)
    assert.ok(triangles<=(detail?8894:396))
    console.log('Garden beds',detail?'near':'far',triangles,'triangles, limits',lowest,tallest)
  }
}
