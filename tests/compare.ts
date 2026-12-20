import assert from 'node:assert/strict'
import * as T from 'three'
import type {Vec} from '../src/core/types'
import {views} from '../src/core/views'

/** Fix the cameras before comparing the model. The browser is level.
 * Optional roll recreates the source panorama for angular comparison. */
export function compare(name:keyof typeof views,points:Vec[],pixels:number[][],bound:number,roll=0){
  assert.equal(points.length,pixels.length)
  const v=views[name]
  const cam=new T.PerspectiveCamera(v.fov,1288/864,.1,4600)
  cam.position.fromArray(v.eye)
  cam.lookAt(...v.aim)
  cam.rotateZ(roll*Math.PI/180)
  cam.updateMatrixWorld()
  const err=points.map((x,i)=>{
    const p=new T.Vector3(...x).project(cam)
    return Math.hypot((1+p.x)*644-pixels[i][0],(1-p.y)*432-pixels[i][1])
  })
  const max=Math.max(...err)
  console.log(name,err.length,'marks, mean/max px',(err.reduce((a,b)=>a+b)/err.length).toFixed(2),max.toFixed(2))
  assert.ok(max<bound)
}
