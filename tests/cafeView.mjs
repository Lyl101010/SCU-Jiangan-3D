/** Check actual overlay rectangles against the raised west dining sign.
 * tests/youth.ts checks the mesh, foliage spacing and projection separately. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {open,entry} from './browser.mjs'
const tag=process.argv[2]||'dining'
const campus=JSON.parse(await readFile('public/data/layout.json','utf8'))
const wall=campus.buildings.find(b=>b.id==='w599571305').plan[0]
const [x,z]=wall[15],dx=wall[16][0]-x,dz=wall[16][1]-z
const length=Math.hypot(dx,dz)
const corners=[]
for(const t of [1.2,3.3])for(const y of [6.3,15.3])
  corners.push(new T.Vector3(x+dx*t/length,y,z+dz*t/length))
const {page,browser,errors}=await open({width:390,height:844,mobile:true})
page.setDefaultTimeout(90000)
const stable=async mode=>{
  await page.waitForFunction(goal=>{
    const s=window.__metrics?.()
    return s&&s.mode===goal&&s.frames>0&&!s.flight&&!s.loading&&!s.fast&&!s.drawing&&s.scale===1
  },mode)
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  return page.evaluate(()=>window.__metrics())
}
try{
  for(const [width,height,weather] of [[390,844,'sunny'],[320,844,'night'],[760,960,'sunny']]){
    await page.setViewportSize({width,height})
    await page.goto(entry+'?scene=westCafe&quality=medium&weather='+weather,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    const s=await stable('aerial')
    assert.equal(s.scene,'westCafe')
    assert.equal(s.presentedWeather,weather)
    const camera=new T.PerspectiveCamera(s.fov,width/height,.05,500)
    camera.position.set(...s.camera)
    camera.lookAt(...s.focus)
    camera.updateMatrixWorld()
    const points=corners.map(p=>p.clone().project(camera))
    const X=points.map(v=>(1+v.x)*width/2),Y=points.map(v=>(1-v.y)*height/2)
    const box=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)]
    await page.screenshot({path:'artifacts/'+tag+'-'+width+'.png'})
    assert.ok(box[0]>8&&box[1]>90&&box[2]<width-8&&box[3]<height-140,'outside safe area')
    const covered=await page.evaluate(([l,t,r,b])=>{
      return [...document.querySelectorAll('button:not([hidden])')].filter(el=>{
        const v=el.getBoundingClientRect()
        return v.width&&v.height&&v.right>l&&v.left<r&&v.bottom>t&&v.top<b
      }).map(el=>el.id||el.textContent.trim())
    },box)
    assert.deepEqual(covered,[],'overlapping buttons '+covered)
    if(width===390){
      await page.tap('#walk')
      const walk=await stable('walk')
      assert.ok(Math.hypot(walk.camera[0]-s.camera[0],walk.camera[2]-s.camera[2])<.02)
      assert.ok(Math.abs(walk.heading-s.heading)<.01)
    }
    console.log('PASS',width,height,weather,'lettering',box.map(Math.round),entry)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
