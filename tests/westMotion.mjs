/** Check the actual West lane motion shader and the return to day in a
 * single local profile page. No debugging hooks in the deployed files. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
const [tag='west-motion',root='dist']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL)
const {page,browser,errors}=await open({root,width:1000,height:720})
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      w.prime=()=>new Promise(()=>{window.waiting=true})
    }})
  })
  await page.goto(entry+'?quality=medium&season=summer')
  await page.waitForFunction(()=>window.waiting&&!window.profileScene.outside,null,{timeout:180000})
  for(const name of ['westLamps','westLane','westWalk','westBlueDoor']){
    const {shots,counts}=await page.evaluate(name=>{
      const w=window.profileScene,nav=window.profileNav
      const {camera,canvas,renderer:r,env,motion}=w,gl=r.getContext()
      if(!w.software)throw Error('Expected software rendering')
      w.frames=Math.max(w.frames,1)
      nav.mode='aerial'
      nav.start(name)
      if(nav.preset!==name)throw Error(name)
      const shots={},counts=[]
      const t=performance.now()*.001
      for(const [index,sky] of ['night','overcast','night'].entries()){
        w.setWeather(sky)
        w.lastActive=t+.05*index
        if(!w.render(w.lastActive,nav.focus,true)||!w.fast)throw Error('No moving frame')
        r.setRenderTarget(w.target.buffer)
        const encoding=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING)
        const depth=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)
        r.setRenderTarget(null)
        if(encoding!==gl.SRGB||depth!==8)throw Error('Missing sRGB8 motion target')
        const {width,height}=canvas
        const draw=()=>{
          r.info.reset()
          w.target.draw(r,w.scene,camera)
          const rgb=new Uint8Array(4*width*height)
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
          if(gl.getError()!==0||!rgb.some((v,i)=>v>0&&i%4!==3))throw Error('Readback failed')
          return rgb
        }
        const raw=draw()
        shots[sky]=canvas.toDataURL().split(',')[1]
        const on=env.night.value
        const saved=[]
        // Compare only the clay wall branch. Keep the opal glass,
        // foliage, street surface, sky, view and animation identical.
        for(const [mat,source] of motion.lamps){
          if(!source.includes('laneBounce('))continue
          const restore=mat.fragmentShader
          if((source===restore)!==!!on)throw Error('Lamp routing')
          saved.push([mat,restore])
          mat.fragmentShader=on?source.replace('night*laneBounce(','0.*laneBounce('):source
          mat.needsUpdate=true
        }
        if(!saved.length)throw Error('Missing tile shader')
        const other=draw()
        for(const [mat,text] of saved){
          mat.fragmentShader=text
          mat.needsUpdate=true
        }
        const restored=draw()
        let diff=0,again=0,delta=0
        for(let i=0;i<raw.length;i++){
          if(raw[i]!==other[i])diff++
          if(raw[i]!==restored[i])again++
          delta+=raw[i]-other[i]
        }
        if(again||(!on&&diff)||(on&&(!diff||delta<=0)))throw Error(JSON.stringify({name,sky,diff,again,delta}))
        counts.push([sky,width,height,r.info.render.calls,r.info.render.triangles,diff,delta])
      }
      return {shots,counts}
    },name)
    console.log(name,JSON.stringify(counts))
    for(const [weather,png] of Object.entries(shots))
      await writeFile('artifacts/'+tag+'-'+name+'@'+weather+'.png',Buffer.from(png,'base64'))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
