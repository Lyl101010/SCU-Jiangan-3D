/** Offline diagnostic build only. Isolate the shadow mask and its receiving
 * surfaces at the real camera, without timing the rest of the campus. */
import assert from 'node:assert/strict'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL)
const [device='desktop',shot='bridgeCycle',weather='sunny']=process.argv.slice(2)
const mobile=device==='mobile'
const {page,browser,errors}=await open(mobile?{width:390,height:844,mobile}:{width:1024,height:668})
page.setDefaultTimeout(90000)
try{
  await page.goto(entry+'?quality=medium&shot='+shot+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m&&m.frames&&!m.drawing&&!m.loading&&!m.fast
  })
  const result=await page.evaluate(()=>{
    const world=window.profileScene
    if(!world)throw Error('Only for VITE_PROFILE=1')
    document.body.dataset.ready='diagnostic'
    const {visitors:v,renderer:r,camera,canvas}=world,light=v.light
    const gl=r.getContext(),pixel=new Uint8Array(4)
    const screen=new light.mask.constructor(canvas.width,canvas.height)
    const scene=new world.scene.constructor()
    const receiver=light.receiver.clone()
    scene.add(receiver)
    const record=()=>({calls:r.info.render.calls,triangles:r.info.render.triangles})
    const read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const test=t=>{
      v.tick(camera,t,'medium',false)
      v.drawShade(r,camera)
      if(r.getRenderTarget()!==screen)throw Error('wrong target')
      if(!v.sunPatches)throw Error('no actor')
      r.render(scene,camera)
    }
    const image=()=>{
      r.setRenderTarget(light.mask)
      const {width:w,height:h}=light.mask
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      r.setRenderTarget(screen)
      let ink=0,edge=0,small=0
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(pixels[(x+w*y)*4]<128)continue
        ink++
        if(y<384){
          if(x%128<2||x%128>125||y%96<2||y%96>93)edge++
        }else{
          small++
          if(x%64<1||x%64>62||y%48<1||y%48>46)edge++
        }
      }
      if(edge||!ink)throw Error('mask edge or empty '+[ink,edge])
      return {ink,edge,small}
    }
    try{
      r.setRenderTarget(screen)
      r.info.reset()
      test(.18)
      const first={...image(),...record(),count:v.sunPatches}
      test(.91)
      const second=image()
      const times=[]
      for(let i=0;i<7;i++){
        read()
        const a=performance.now()
        for(let j=0;j<8;j++)test(.18+j*.039)
        read()
        times.push(+((performance.now()-a)/8).toFixed(3))
      }
      const memory=[r.info.memory.textures]
      for(let k=0;k<3;k++){
        world.showVisitors=false
        if(v.sunPatches||light.receiver.visible)throw Error('stale shadow')
        memory.push(r.info.memory.textures)
        world.showVisitors=true
        test(.18)
        memory.push(r.info.memory.textures)
      }
      const restored=image()
      v.tick(camera,.3,'medium',true)
      const fast=v.sunPatches
      v.tick(camera,.3,'low',false)
      const low=v.sunPatches
      return {size:[canvas.width,canvas.height],first,second,times,memory,restored,fast,low,error:gl.getError()}
    }finally{
      r.setRenderTarget(null)
      screen.dispose()
    }
  })
  console.log(device,shot,JSON.stringify(result))
  assert.equal(result.error,0)
  assert.ok(result.first.ink>50&&result.first.ink!==result.second.ink)
  if(weather==='golden'&&shot==='sun'&&!mobile)assert.ok(result.first.small>50)
  assert.equal(result.first.ink,result.restored.ink)
  assert.ok([2,3].includes(result.first.calls))
  assert.equal(result.fast+result.low,0)
  assert.ok(result.memory.every((m,i)=>m===result.memory[0]-i%2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
