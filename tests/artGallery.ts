import assert from 'node:assert/strict'
import * as T from 'three'
import type {Vec} from '../src/core/types'
import {Batch,release} from '../src/model/batch'
import {artGallery} from '../src/model/artGallery'
import {doorL,doorR,doorFace,front,lights,recess,west} from '../src/model/artGalleryPlan'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {geometry} from '../data/art-gallery.json'
import {views} from '../src/core/views'
import {scenicFrame} from '../src/navigation/scenic'
import {entranceAnchors} from '../src/ui/anchors'

const centre=(doorL+doorR)*.5,back=front-recess

function inspect(detail:boolean){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>mat} as unknown as Materials)
  artGallery(batch,detail,6.79)
  const node=batch.build('gallery')
  node.updateMatrixWorld()
  let rays=0
  const range=(eye:Vec,dir:Vec,d:number,tol=.005)=>{
    rays++
    const hits=new T.Raycaster(new T.Vector3(...eye),new T.Vector3(...dir),.001,d+1)
      .intersectObject(node,true)
    const value=hits[0]?.distance
    assert.ok(value!==undefined&&Math.abs(value-d)<tol,
      'gallery ray '+[detail,...eye,...dir]+' expected '+d+', got '+value)
  }
  try{
    for(const ratio of [1.6,390/844]){
      const view=scenicFrame('artGallery',ratio)??views.artGallery
      const eye=new T.Vector3(...view.eye)
      const anchors=entranceAnchors('w604434193',eye)
      assert.equal(anchors?.length,1)
      const delta=new T.Vector3(...anchors![0]).sub(eye)
      const distance=delta.length()
      range(view.eye,delta.normalize().toArray(),distance)
    }
    const z=front+3
    assert.equal(lights[0][2],10)
    for(const [a,b,n] of lights){
      for(let j=0;j<n;j++){
        const x=a+(b-a)*(j+.5)/n
        for(const y of [.66,2.12,2.86,4.6,5.77])range([x,y,z],[0,0,-1],3.059)
        for(const y of geometry.rails)range([x,y,z],[0,0,-1],3.016)
        if(j>0)range([a+(b-a)*j/n,2.86,z],[0,0,-1],3.008)
      }
    }
    for(const x of [doorL-.33,doorR+.31,west+.31]){
      for(const y of [.7,3.2,5.31,6.38])range([x,y,z],[0,0,-1],2.976)
    }
    for(const x of [centre-.56,centre+.58]){
      for(const y of [1.4,2.7,4.01,5.47])range([x,y,z],[0,0,-1],3+recess-.038)
      range([x,1.65,front-.68],[0,1,0],geometry.lintel-1.65)
      range([x,1.65,front-.68],[0,-1,0],1.516)
      range([x,6.45,z],[0,0,-1],2.976)
    }
    for(const d of [-1,1])for(const off of [.1,1,1.77])
      range([centre,1.65,front-off],[d,0,0],geometry.opening*.5-.004)
    return rays
  }finally{
    release(node)
    mat.dispose()
  }
}

export function checkArtGallery(ground:Ground,walls:OrbitWalls){
  const rays=inspect(true)
  assert.equal(inspect(false),rays)
  for(const [a,b] of lights){
    for(let x=a;x<b;x+=.17)assert.equal(ground.at(x,front+.24),null)
  }
  let steps=0
  for(const u of [centre-.96,centre,centre+.96]){
    let x=u,z=front+1.25
    for(const dir of [-1,1]){
      for(let i=0;i<42;i++){
        const next=ground.move([x,z],0,dir*.103,.11)
        x=next[0]
        z=next[1]
        const y=ground.at(x,z,.11)
        assert.ok(y!==null&&Math.abs(y-.11)<.074)
        if(z<front)assert.ok(Math.abs(y-.134)<.002)
        assert.ok(Math.abs(x-u)<.001)
        // Orbit has a .52 m safety margin. Walkers stop .315 m
        // from doorFace, including space for the protruding handles.
        if(z>doorFace+.52)assert.ok(walls.clear([x,y+1.65,z]))
        assert.ok(z>back+.261+.18)
        steps++
      }
      if(dir<0)assert.ok(z>doorFace+.314&&z<doorFace+.316,'entrance or door misplaced')
      else assert.ok(z>front+1)
    }
  }
  assert.ok(!walls.clear([centre,geometry.lintel+.11,front-.72]))
  assert.ok(!walls.clear([centre,2,back-.33]))
  console.log('Art Gallery: %d rays per mesh and %d steps',rays,steps)
}
