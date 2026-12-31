// Check the texture and the lenses on a VITE_PROFILE=1 diagnostic build.
// Use the real built surfaces. Do not derive the samples from the painter.
import assert from 'node:assert/strict'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [root='diagnostic']=process.argv.slice(2)
const {browser,page,errors}=await open({root,width:1065,height:624})
page.setDefaultTimeout(viewTimeout(130000))
try{
  await page.goto(entry+'?shot=shuimingAerial&quality=medium&capture=1',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames>1&&!m.loading&&!m.fast&&!m.drawing
  })
  const report=await page.evaluate(()=>{
    const scene=window.profileScene
    if(!scene)throw Error('Use the local diagnostic build')
    const lab=scene.landmarks.find(o=>o.id==='r9454823')
    if(!lab?.detail)throw Error('Missing the window frames on arrival')
    const tile=lab.current.getObjectByName('labRoof')
    const {map}=tile.material
    if(map!==lab.coarse.getObjectByName('labRoof').material.map)throw Error('Second roof texture')
    const {width,height}=map.image
    const pixels=map.image.getContext('2d').getImageData(0,0,width,height).data
    let sum=0,min=255,max=0
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]!==255)throw Error('Hole in surface')
      sum+=pixels[i]
      min=Math.min(min,pixels[i])
      max=Math.max(max,pixels[i])
    }
    const {position:pos,normal,uv}=tile.geometry.attributes
    const x=pos.getX(19),z=pos.getZ(19)
    const a=Math.atan2(pos.getZ(18)-z,pos.getX(18)-x)
    let count=0,maxError=0,margin=Infinity
    for(let i=0;i<pos.count;i++)if(normal.getY(i)>.99){
      const dx=pos.getX(i)-x,dz=pos.getZ(i)-z
      const localX=dx*Math.cos(a)+dz*Math.sin(a)+4
      const localZ=dz*Math.cos(a)-dx*Math.sin(a)+4
      const at=map.offset.clone().fromBufferAttribute(uv,i).applyMatrix3(map.matrix)
      maxError=Math.max(maxError,Math.hypot(at.x*192-localX,at.y*96-localZ))
      margin=Math.min(margin,localX,192-localX,localZ,96-localZ)
      count++
    }
    // Keep the eye fixed and reset the preset hysteresis on lens changes.
    const c=scene.camera,start=c.fov,states=[],clock=performance.now()/1000
    document.body.dataset.ready='probe'
    for(const fov of [61.278466,start,52,start]){
      c.fov=fov
      c.updateProjectionMatrix()
      scene.reframe()
      scene.prepare(clock+.25*(states.length+1))
      if(lab.current.getObjectByName('labRoof').material.map!==map)throw Error('Rebuilt roof map')
      states.push(lab.detail)
    }
    return {width,height,min,max,mean:sum/(width*height),margin,count,maxError,flip:map.flipY,
      states,gl:scene.renderer.getContext().getError()}
  })
  console.log('Shuiming',report)
  assert.deepEqual([report.width,report.height,report.count,report.flip],[512,256,48,false])
  assert.ok(report.mean>190&&report.mean<230&&report.max-report.min>100)
  assert.ok(report.maxError<.001&&report.margin>0)
  assert.deepEqual(report.states,[false,true,false,true])
  assert.equal(report.gl,0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
