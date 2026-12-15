/** Compare two moving draws of the same frozen scene. Readback is kept out
 * of the public build. This is a group timing, not an interactive FPS test. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL,'requires an isolated VITE_PROFILE=1 build')
const [tag='runs',spots='home,walk,street@night,qimingDoor,overview',samples='6']=process.argv.slice(2)
const sweep=spots==='all'||spots==='portrait'
const keys=sweep?(process.argv[5]?.split(',')??Object.keys((await import('../src/core/views.ts')).views)):spots.split(',')
const {browser,page,errors}=await open(spots==='portrait'?{width:390,height:844,mobile:true}:{width:1280,height:800})
page.setDefaultTimeout(100000)
const result={}
try{
  for(const [i,key] of keys.entries()){
    if(!sweep||!i){
      const [shot,weather='sunny']=(sweep?'home':key).split('@')
      const params={quality:'medium',weather,...(shot==='walk'?{mode:'walk'}:{shot})}
      await page.goto(entry+'?'+new URLSearchParams(params),{waitUntil:'domcontentloaded'})
      await page.waitForSelector('body[data-ready=campus]')
      await page.waitForSelector('#loader',{state:'hidden'})
      await page.waitForFunction(()=>{
        const m=window.__metrics()
        return m.frames>0&&!m.loading&&!m.fast&&!m.flight&&!m.drawing
      })
    }
    const r=await page.evaluate(({samples,cameraName})=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software||!Number.isInteger(samples)||samples<1||samples>40)throw Error('check profile and samples')
      document.body.dataset.ready='probe'
      const {surfaces,distant,camera,renderer,canvas}=w
      const ranges=distant.ranges.map(r=>r.runs)
      const original=distant.ranges.map(r=>({write:(_,out,offset)=>{
        out.set(distant.indices.subarray(r.first,r.end),offset)
        return offset+r.end-r.first
      }}))
      const gl=renderer.getContext(),p=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
      const frame=()=>{
        if(!w.render(t,nav.focus,true)||!w.fast)throw Error('expected a moving frame')
      }
      const select=distant.cover.select
      const toggle=on=>{
        distant.cover.select=on?select:()=>{distant.cover.count=0}
        if(!on)surfaces.restore()
        w.surfaces=on?surfaces:undefined
        for(let i=0;i<ranges.length;i++)distant.ranges[i].runs=(on?ranges:original)[i]
      }
      const t=performance.now()*.001
      if(cameraName)nav.start(cameraName)
      // Two named angles can coincide. Force movement on the first call.
      camera.position.x+=.014
      w.lastActive=t
      frame()
      sync()
      const {width,height}=canvas
      const read=()=>{
        frame()
        const data=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
        return data
      }
      toggle(false)
      const a=read(),before=renderer.info.render.triangles
      toggle(true)
      const b=read(),after=renderer.info.render.triangles
      const channels=new Set()
      for(let i=0;i<b.length;i+=128)channels.add(b[i])
      if(channels.size<12)throw Error('missing visible pixels')
      const screens=distant.cover.count
      let difference=0,maximum=0
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
        difference++
        maximum=Math.max(maximum,Math.abs(a[i]-b[i]))
      }
      if(cameraName){
        const row={width,height,screens,before,after,difference,maximum}
        if(!difference)return row
        // Distinguish time variance, frustum clipping and occlusion.
        const diff=img=>img.reduce((n,x,i)=>n+Number(x!==a[i]),0)
        const affected=[]
        for(let i=0;i<a.length&&affected.length<6;i+=4){
          if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]&&a[i+3]===b[i+3])continue
          affected.push([i/4%width,height-Math.floor(i/4/width)-1,...a.slice(i,i+3),...b.slice(i,i+3)])
        }
        toggle(false)
        const repeat=diff(read())
        toggle(true)
        distant.cover.select=()=>{distant.cover.count=0}
        const noCover=diff(read())
        toggle(false)
        w.surfaces=surfaces
        const surfacesOnly=diff(read())
        toggle(false)
        distant.cover.select=select
        for(let i=0;i<ranges.length;i++)distant.ranges[i].runs=ranges[i]
        const buildingsOnly=diff(read())
        toggle(true)
        return {...row,repeat,noCover,surfacesOnly,buildingsOnly,affected}
      }
      const ab=[],ba=[]
      const measure=(on,list)=>{
        toggle(on)
        frame()
        sync()
        const start=performance.now()
        for(let i=0;i<samples;i++)frame()
        sync()
        list.push(Math.round((performance.now()-start)/samples))
      }
      // Reverse the order to share cold and warm costs between both cases.
      measure(false,ab);measure(true,ba);measure(true,ba);measure(false,ab)
      toggle(true)
      frame()
      return {width,height,screens,before,after,difference,maximum,original:ab,clipped:ba}
    },{samples:Number(samples),cameraName:sweep?key:''})
    if(!sweep||i%25===0||r.difference)console.log(i+1,key,JSON.stringify(r))
    result[key]=r
    if(!sweep||i%25===0||r.difference||i+1===keys.length)
      await writeFile('artifacts/'+tag+'-runs.json',JSON.stringify(result,null,2))
    if(!sweep)assert.equal(r.difference,0,'moving pixels differ at '+key)
    assert.ok(r.after<=r.before)
    assert.deepEqual(errors,[])
  }
  const sum=k=>Object.values(result).reduce((n,v)=>n+v[k],0)
  assert.equal(sum('difference'),0,'different channels across the sweep')
  console.log('PASS',keys.length,'moving views',sum('before'),'to',sum('after'),'triangles. RGBA channel differences',sum('difference'))
}finally{await browser.close()}
