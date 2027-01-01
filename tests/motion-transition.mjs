/** Compare the fast opening view with the original unshadowed draw, then
 * draw it again, using the same scene and clock. Local diagnostic builds. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='transition',root='diagnostic',device='desktop',weather='sunny',views='home,walk,library,bridgePhoto,qimingGarden,gymPass,swimPorch,trackTurn,gate,street,southGate',quality='medium']=process.argv.slice(2)
const mobile=device==='mobile'
const audit=process.argv.includes('--check-empty')
const {browser,page,errors}=await open({root,...(mobile?{width:390,height:844,mobile}:{width:1280,height:800})})
page.setDefaultTimeout(340000)
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      world.prime=()=>new Promise(()=>{window.measuring=true})
    }})
  })
  await page.goto(entry+'?quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.measuring&&!window.profileScene.outside)
  const report=await page.evaluate(({list,audit})=>{
    const w=window.profileScene,nav=window.profileNav
    const {camera,scene,atmosphere:{sun},renderer:r}=w
    const gl=r.getContext(),render=r.render,runs=[]
    const check=()=>{
      if(!w.software||sun.castShadow||sun.shadow.map||r.shadowMap.needsUpdate||r.getRenderTarget())
        throw Error('Unexpected light or target state at arrival')
    }
    check()
    let lights=[]
    r.render=function(s,c){
      if(s===scene&&c===camera&&r.getRenderTarget()===w.target?.buffer){
        let receivers=0
        scene.traverseVisible(o=>{if(o.receiveShadow)receivers++})
        lights.push([sun.castShadow,receivers])
      }
      return render.call(this,s,c)
    }
    const read=()=>{
      check()
      const buf=w.target.buffer,{width,height}=buf
      const pixels=new Uint8Array(width*height*4)
      r.setRenderTarget(buf)
      try{gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)}
      finally{r.setRenderTarget(null)}
      if(gl.getError()!==gl.NO_ERROR||!pixels.some((p,i)=>i%4!==3&&p))throw Error('Failed readout')
      return pixels
    }
    const difference=(a,b)=>{
      let changed=0,max=0
      for(let i=0;i<a.length;i++){
        const d=Math.abs(a[i]-b[i])
        if(d){changed++;max=Math.max(max,d)}
      }
      return [changed,max]
    }
    w.stagedStart='aerial'
    try{
      for(const name of list.split(',')){
        nav.mode='aerial'
        nav.start(name==='walk'?'home':name)
        if(name==='walk')nav.walkHere(true)
        else if(nav.preset!==name)throw Error('Unknown '+name)
        w.frames=0
        lights=[]
        if(!w.render(performance.now()*.001,nav.focus,true)||!w.fast)throw Error('Opening required')
        const prepare=w.atmosphere.shadowView(camera.position.distanceTo(nav.focus),w.quality)
        const a=read()
        w.target.draw(r,scene,camera)
        const b=read()
        w.target.draw(r,scene,camera,prepare?sun:undefined)
        const c=read()
        let remaining=0
        scene.traverseVisible(o=>{if(o.receiveShadow)remaining++})
        const run={name,prepare,lights,remaining,delta:difference(a,b),restored:difference(a,c)}
        runs.push(run)
        // Additional checks below use new draws. Keep the three main
        // receiver counts above independent of temporary visibility.
        lights=[]
        const again=shadow=>{
          w.target.draw(r,scene,camera,shadow?sun:undefined)
          return read()
        }
        if(audit){
          const empty=w.surfaces.hidden.filter(m=>m.geometry.drawRange.count===0)
          try{
            for(const m of empty)m.visible=true
            run.empty={n:empty.length,delta:difference(a,again(prepare))}
          }finally{for(const m of empty)m.visible=false}
        }
        // Under the daytime sun the West 8 forecourt is in shade before
        // a shadow map exists. Check the change only on pixels where its
        // surface is drawn. Removing it must restore the exact control.
        if(prepare&&['sunny','overcast'].includes(w.weather)&&run.delta[0]){
          const apron=[]
          scene.traverseVisible(o=>{if(o.material?.defines?.WEST_APRON)apron.push(o)})
          if(apron.length){
            try{
              for(const m of apron)m.visible=false
              const d=again(true),e=again(false)
              const outside=difference(d,e)
              let missed=0
              for(let i=0;i<a.length;i+=4){
                let changed=false,covered=false
                for(let c=0;c<4;c++){
                  changed||=a[i+c]!==b[i+c]
                  covered||=a[i+c]!==d[i+c]||b[i+c]!==e[i+c]
                }
                if(changed&&!covered)missed++
              }
              run.apron={n:apron.length,outside,missed}
            }finally{for(const m of apron)m.visible=true}
          }
        }
      }
    }finally{r.render=render}
    return {size:[w.target.buffer.width,w.target.buffer.height],weather:w.weather,quality:w.quality,runs}
  },{list:views,audit})
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
  console.log('size',report.size,report.quality,report.weather)
  for(const s of report.runs)console.log(s.name,'delta',s.delta,s.restored,'light and receivers',s.lights)
  assert.equal(report.weather,weather)
  assert.equal(report.quality,quality)
  for(const s of report.runs){
    if(audit)assert.deepEqual(s.empty.delta,[0,0],s.name+' with empty draws')
    if(s.apron&&['westEightGate','westEightPhoto','westEightPortrait'].includes(s.name)){
      assert.deepEqual(s.apron.outside,[0,0],s.name+' without the apron')
      assert.equal(s.apron.missed,0,s.name+' pixels changed outside the apron')
    }else assert.deepEqual(s.delta,[0,0],s.name)
    assert.deepEqual(s.restored,[0,0],s.name)
    const original=[false,s.remaining],arrival=s.prepare?[true,0]:original
    assert.deepEqual(s.lights,[arrival,original,arrival],s.name)
  }
  if(audit)assert.ok(report.runs.some(s=>s.empty.n>0),'Missing empty surface sample')
  assert.equal(report.runs.some(x=>x.prepare),quality!=='low'&&weather!=='rain')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
