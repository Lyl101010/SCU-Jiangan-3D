/** Compare two moving draws of the same frozen scene. Readback is kept out
 * of the public build. This is a group timing, not an interactive FPS test. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL,'requires an isolated VITE_PROFILE=1 build')
const [tag='runs',spots='home,walk,street@night,qimingDoor,overview',samples='6']=process.argv.slice(2)
const sweep=spots==='all'||spots==='portrait'
// The camera list also imports the computed overview. Bundle it exactly
// as the screenshot checks do, including extensionless TypeScript imports.
const data=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views}=await import('data:text/javascript;base64,'+Buffer.from(data.outputFiles[0].contents).toString('base64'))
const keys=sweep?(process.argv[5]?.split(',')??Object.keys(views)):spots.split(',')
for(const key of keys){
  const view=key.split('@')[0]
  assert(view==='walk'||Object.hasOwn(views,view),'Unknown view '+key)
}
const landmarks=process.env.LANDMARK_ONLY==='1'
const timing=!sweep||process.env.RUN_TIMING==='1'
const inspect=landmarks&&process.env.INSPECT_RUNS==='1'
const rounds=Number(process.env.RUN_ROUNDS??1)
assert(Number.isInteger(rounds)&&rounds>0&&rounds<=8)
if(sweep)assert(!keys.some(k=>k.includes('@')),'sweep uses one sunny page for all viewpoints')
const {browser,page,errors}=await open(spots==='portrait'?{width:390,height:844,mobile:true}:{width:1280,height:800})
page.setDefaultTimeout(180000)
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
    const r=await page.evaluate(({samples,cameraName,landmarks,timing,inspect,rounds})=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software||!Number.isInteger(samples)||samples<1||samples>40)throw Error('check profile and samples')
      document.body.dataset.ready='probe'
      const {surfaces,distant,camera,renderer,canvas,clipping}=w
      const ranges=distant.ranges.map(r=>r.runs)
      const original=distant.ranges.map(r=>({write:(_,stream)=>stream.append(r.first,r.end)}))
      const gl=renderer.getContext(),p=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
      const frame=()=>{
        if(!w.render(t,nav.focus,true)||!w.fast)throw Error('expected a moving frame')
      }
      const toggle=on=>{
        if(!on)clipping.restore()
        w.clipping=on?clipping:undefined
        if(landmarks)return
        if(!on)surfaces.restore()
        w.surfaces=on?surfaces:undefined
        for(let i=0;i<ranges.length;i++)distant.ranges[i].runs=(on?ranges:original)[i]
      }
      const t=performance.now()*.001
      if(cameraName){
        nav.mode='aerial'
        nav.start(cameraName==='walk'?'home':cameraName)
        if(cameraName==='walk')nav.walkHere(true)
      }
      // Two named angles can coincide. Force movement on the first call.
      camera.position.x+=.014
      w.lastActive=t
      frame()
      sync()
      const {width,height}=canvas
      const read=()=>{
        // Render the exact same simulation state twice. Even a second
        // full tick at the same time can update a pose or geometry.
        distant.select(camera,w.cameraFrustum,height)
        w.surfaces?.select(w.cameraFrustum)
        w.clipping?.select(w.cameraFrustum)
        renderer.info.reset()
        w.target.draw(renderer,w.scene,camera)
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
      let difference=0,maximum=0
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
        difference++
        maximum=Math.max(maximum,Math.abs(a[i]-b[i]))
      }
      if(!timing||difference){
        const row={width,height,before,after,difference,maximum}
        if(!difference)return row
        // Determine whether terrain or distant buildings changed.
        const diff=img=>img.reduce((n,x,i)=>n+Number(x!==a[i]),0)
        const affected=[]
        for(let i=0;i<a.length&&affected.length<6;i+=4){
          if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]&&a[i+3]===b[i+3])continue
          affected.push([i/4%width,height-Math.floor(i/4/width)-1,...a.slice(i,i+3),...b.slice(i,i+3)])
        }
        if(inspect){
          const groups=clipping.groups,parts=[]
          for(const {root,items} of groups)if(root.visible){
            for(const item of items){
              const {mesh:m,selection:s}=item
              if(!s||!m.visible)continue
              const active=m.isInstancedMesh?m.count:m.geometry.drawRange.count
              const total=m.isInstancedMesh?m.instanceMatrix.count:m.geometry.index.count
              if(active>=total)continue
              const mat=w.motion.regular.get(m)??m.material
              parts.push({root,item,active,total,owner:w.landmarks.find(l=>l.coarse===root)?.id,
                mat:mat.name,label:mat.userData.physicalArea,boxes:!!m.isInstancedMesh})
            }
          }
          row.parts=[]
          toggle(false)
          const test=selected=>{
            toggle(true)
            clipping.groups=selected
            const d=diff(read())
            toggle(false)
            clipping.groups=groups
            return d
          }
          for(const {root,item,...summary} of parts){
            const alone=test([{root,items:[item]}])
            const rest=alone?test(groups.map(g=>g.root!==root?g:{root,items:g.items.filter(x=>x!==item)})):undefined
            row.parts.push({...summary,alone,rest})
          }
        }
        toggle(false)
        const repeat=diff(read())
        if(landmarks){toggle(true);return {...row,repeat,affected}}
        w.surfaces=surfaces
        const surfacesOnly=diff(read())
        toggle(false)
        for(let i=0;i<ranges.length;i++)distant.ranges[i].runs=ranges[i]
        const buildingsOnly=diff(read())
        toggle(false)
        w.clipping=clipping
        const landmarksOnly=diff(read())
        toggle(true)
        return {...row,repeat,surfacesOnly,buildingsOnly,landmarksOnly,affected}
      }
      const ab=[],ba=[],x=camera.position.x
      // Repeat the same tiny sideways steps in both directions. Keep the
      // clock fixed and include the work of selecting new geometry each time.
      const measure=(on,list)=>{
        toggle(on)
        camera.position.x=x
        frame()
        sync()
        const start=performance.now()
        for(let i=0;i<samples;i++){
          camera.position.x=x-(i%2===0?.014:0)
          frame()
        }
        sync()
        list.push(Math.round((performance.now()-start)/samples))
      }
      // Reverse the order to share cold and warm costs between both cases.
      for(let j=0;j<rounds;j++){
        const order=j%2===0?[false,true,true,false]:[true,false,false,true]
        for(const on of order)measure(on,on?ba:ab)
      }
      toggle(true)
      camera.position.x=x
      frame()
      return {width,height,before,after,difference,maximum,original:ab,clipped:ba}
    },{samples:Number(samples),cameraName:sweep?key:'',landmarks,timing,inspect,rounds})
    if(timing||i%25===0||r.difference)console.log(i+1,key,JSON.stringify(r))
    result[key]=r
    if(timing||i%25===0||r.difference||i+1===keys.length)
      await writeFile('artifacts/'+tag+'-runs.json',JSON.stringify(result,null,2))
    if(timing)assert.equal(r.difference,0,'moving pixels differ at '+key)
    assert.ok(r.after<=r.before)
    assert.deepEqual(errors,[])
  }
  const sum=k=>Object.values(result).reduce((n,v)=>n+v[k],0)
  assert.equal(sum('difference'),0,'different channels across the sweep')
  console.log('PASS',keys.length,'moving views',sum('before'),'to',sum('after'),'triangles. RGBA channel differences',sum('difference'))
}finally{await browser.close()}
