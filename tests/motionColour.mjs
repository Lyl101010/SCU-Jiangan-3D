/** Compare alternative motion buffers with a floating-point reference.
 * Read the displayed pixels after the same linear filter and transfer.
 * A VITE_PROFILE build running locally on SwiftShader is required. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {RGBFormat,RGBAFormat,UnsignedInt101111Type,HalfFloatType,UnsignedByteType,NoColorSpace,SRGBColorSpace} from 'three'
import {open,entry} from './browser.mjs'

const [tag='motion-colour',root='dist',list='westLamps@night,bridgePhoto@night,wingAutumn@overcast,library@rain,home,overview',size='1000x720',times='0',trial='srgb']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
assert(!process.env.CAMPUS_URL&&Number.isInteger(+times)&&+times>=0&&+times<=8)
const {page,browser,errors}=await open({root,width,height,mobile:width<600})
const report={}
const half=[HalfFloatType,NoColorSpace,RGBAFormat]
const alternate={
  srgb:[[UnsignedByteType,SRGBColorSpace,RGBAFormat],['sRGB',8]],
  packed:[[UnsignedInt101111Type,NoColorSpace,RGBFormat],['linear',11]],
  half:[half,['linear',16]]
}
const [test,encoding]=alternate[trial]
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(w){
      Object.defineProperty(window,'profileScene',{value:w})
      w.prime=()=>new Promise(()=>{window.waiting=true})
    }})
  })
  await page.goto(entry+'?quality=medium&season=summer')
  await page.waitForFunction(()=>window.waiting&&!window.profileScene.outside,null,{timeout:180000})
  for(const key of list.split(',')){
    const {images,...row}=await page.evaluate(({key,formats,times,trial})=>{
      const w=window.profileScene,nav=window.profileNav
      const {camera,canvas,renderer:r}=w,gl=r.getContext()
      if(!w.software||!r.extensions.has('EXT_color_buffer_float'))throw Error('Need software path and float target')
      w.frames=Math.max(w.frames,1)
      const [shot,sky='sunny']=key.split('@')
      nav.mode='aerial'
      nav.start(shot)
      if(nav.preset!==shot)throw Error('Unknown '+shot)
      w.setWeather(sky)
      const t=performance.now()*.001
      w.lastActive=t
      if(!w.render(t,nav.focus,true)||!w.fast)throw Error('No motion')
      const m=w.target,original=m.buffer,{width,height}=canvas
      const input=m.screen.children[0].material.uniforms.source
      const targets=formats.map(([type,space,format])=>{
        const target=original.clone()
        Object.assign(target.texture,{type,format,colorSpace:space,internalFormat:null})
        return target
      })
      const images={},encoding=[],elapsed=[]
      const select=i=>{
        m.buffer=targets[i]
        input.value=m.buffer.texture
      }
      const draw=()=>m.draw(r,w.scene,camera)
      const rgba=i=>{
        select(i)
        draw()
        const raw=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
        if(gl.getError()!==0||!raw.some((v,i)=>i%4!==3&&v>0))throw Error('Readback failed')
        if(!times&&i<3)images[['ref','linear',trial][i]]=canvas.toDataURL().split(',')[1]
        r.setRenderTarget(m.buffer)
        const space=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING)
        const bits=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)
        encoding.push([space===gl.SRGB?'sRGB':'linear',bits])
        r.setRenderTarget(null)
        return raw
      }
      const delta=(ref,row)=>{
        let n=0,sum=0,peak=0,dark=0,shadow=0,large=0
        for(let i=0;i<row.length;i++){
          if(i%4===3)continue
          const d=Math.abs(ref[i]-row[i])
          n++;sum+=d;peak=Math.max(d,peak)
          if(d>3)large++
          if(ref[i]<49){dark+=d;shadow++}
        }
        return {mae:sum/n,peak,large,shadow,dim:dark/Math.max(1,shadow)}
      }
      try{
        const ref=rgba(0),linear=delta(ref,rgba(1)),measured=delta(ref,rgba(2)),check=delta(ref,rgba(0))
        const marker=new Uint8Array(4)
        const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,marker)
        for(let k=0;k<times;k++){
          for(const id of k%2?[2,1,1,2]:[1,2,2,1]){
            select(id)
            draw()
            sync()
            const start=performance.now()
            draw();draw();draw()
            sync()
            elapsed.push([id,(performance.now()-start)/3])
          }
        }
        return {width,height,linear,[trial]:measured,check,elapsed,images,encoding}
      }finally{
        m.buffer=original
        input.value=original.texture
        for(const target of targets)target.dispose()
      }
    },{key,formats:[half,[UnsignedByteType,NoColorSpace,RGBAFormat],test],times:+times,trial})
    report[key]=row
    console.log(key,JSON.stringify(row))
    assert.deepEqual(row.encoding,[['linear',16],['linear',8],encoding,['linear',16]])
    assert.equal(row.check.peak,0,'Floating-point reference changed between captures')
    for(const [id,png] of Object.entries(images))
      await writeFile('artifacts/'+tag+'-'+key+'-'+id+'.png',Buffer.from(png,'base64'))
    await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
