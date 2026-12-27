import assert from 'node:assert/strict'
import {artTitle} from '../src/model/artTitle'
import {spur} from '../src/model/artLawnPlan'
import type {Model} from '../src/model/api'
import {Triangles,signedArea} from '../src/core/geometry'
import type {Point} from '../src/core/types'
import lawn from '../data/art-letters.json'
import {shapes as passage} from '../data/passage-letters.json'
import gallery from '../data/gallery-letters.json'

// Check every stroke, including the narrow cavities which disappear if
// a tessellator closes the counters of O, A, R, 四 or 院.
export function checkArtLetters(){
  checkSign(lawn,'COLLEGEofARTS四川大学艺术学院SICHUANUNIVERSITY',8)
  checkSign(gallery,'美术馆ARTGALLERY',4)
  checkSign(passage,'四川大学艺术学院ArtsCollegeofSichuanUniversity',6)
  for(const detail of [false,true])checkFaces(detail)
}

function checkFaces(detail:boolean){
  const mesh=new Triangles()
  artTitle({upright:mesh.upright.bind(mesh)} as Model,detail)
  const {positions:p,indices:ids}=mesh
  let plates=0,back=0
  for(let i=0;i<ids.length;i+=3){
    const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2]
    const x=p[a],y=p[a+1],z=p[a+2]
    assert.ok(x<=spur-.033&&x>=spur-.139)
    assert.ok(z>191.03&&z<202.72&&y>4.45&&y<6.68)
    if(x!==p[b]||x!==p[c])continue
    const det=(p[b+1]-y)*(p[c+2]-z)-(p[c+1]-y)*(p[b+2]-z)
    if(x>spur-.036){
      assert.ok(detail&&det>0,'back of a letter must face east')
      back++
    }else{
      assert.ok(det<0,'west-facing front must face the path')
      plates++
    }
  }
  assert.ok(plates>1700)
  assert.equal(back,detail?plates:0)
}

function checkSign(shapes:Record<string,number[][][][]>,text:string,expected:number){
  const alphabet=[...new Set(text)]
  assert.deepEqual(Object.keys(shapes).sort(),alphabet.sort())
  const solid=new Triangles(),flat=new Triangles()
  let desired=0,holes=0,sideCount=0
  for(const parts of Object.values(shapes))for(const item of parts){
    const profile=item.map(r=>r.map(([u,v]):Point=>[-531+u*.001,3.1+v*.001]))
    const [outer,...inner]=profile.map(r=>Math.abs(signedArea(r)))
    desired+=outer-inner.reduce((a,b)=>a+b,0)
    holes+=inner.length
    sideCount+=profile.reduce((sum,r)=>sum+2*r.length,0)
    solid.upright(profile,239,.12,0xffffff,0xbccdcc)
    flat.upright(profile,239,0,0xffffff,0xbccdcc)
  }
  assert.equal(holes,expected)
  function totals(buffer:Triangles,depth:number){
    const {positions:p,indices:idx}=buffer
    let front=0,back=0,sides=0
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const det=(p[b]-p[a])*(p[c+1]-p[a+1])-(p[c]-p[a])*(p[b+1]-p[a+1])
      if(p[a+2]!==p[b+2]||p[b+2]!==p[c+2]){
        assert.ok(Math.abs(det)<1e-10)
        sides++
      }else if(p[a+2]===239){
        assert.ok(det>0,'invalid front normal')
        front+=det*.5
      }else{
        assert.equal(p[a+2],239-depth)
        assert.ok(det<0,'invalid rear normal')
        back-=det*.5
      }
    }
    assert.ok(Math.abs(front-desired)<1e-7,'letter or counter lost')
    assert.ok(Math.abs(back-(depth?desired:0))<1e-7)
    assert.equal(sides,depth?sideCount:0)
  }
  totals(solid,.12)
  totals(flat,0)
  console.log('Arts College sign:',alphabet.length,'profiles,',holes,'open counters,',
    solid.indices.length/3,'solid and',flat.indices.length/3,'front triangles')
}
