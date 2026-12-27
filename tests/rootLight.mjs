// Debug build only. Render each exposure at the same simulation time,
// without advancing the wind, visitor poses or the camera between draws.
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='root',shots='eastThirdAisle@overcast,eastThirdWalk@sunny,libraryBroad@rain',root='dist']=process.argv.slice(2)
assert.ok(!process.env.CAMPUS_URL,'use a local VITE_PROFILE=1 build')
const {browser,page,errors}=await open({width:800,height:536,root})
page.setDefaultTimeout(viewTimeout(180000))
try{
  for(const key of shots.split(',')){
    const [shot,weather='overcast']=key.split('@')
    const params=new URLSearchParams({shot,weather,quality:'low'})
    await page.goto(entry+'?'+params,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.body.dataset.ready==='campus'&&!!window.profileScene)
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames>0&&!m.loading&&!m.fast&&!m.drawing&&!m.flight
    })
    const {counts,photos}=await page.evaluate(shot=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w.software||nav.preset!==shot)throw Error('Unexpected camera or device')
      document.body.dataset.ready='probe'
      const {camera,scene,renderer:r}=w,gl=r.getContext()
      const frame=w.mat.roots.field.plantFrame.value
      const photos={},counts=[]
      const draw=(enabled,name)=>{
        frame.z=+enabled
        r.render(scene,camera)
        const {width,height}=r.domElement
        const p=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,p)
        if(gl.getError())throw Error('Plant lighting failed')
        if(name)photos[name]=r.domElement.toDataURL().split(',')[1]
        return p
      }
      if(frame.z!==1)throw Error('ground patch inactive')
      for(const fast of [false,true]){
        if(fast){
          const t=performance.now()*.001+2
          w.lastActive=t
          if(!w.render(t,nav.focus,true)||!w.fast)throw Error('motion was not activated')
          r.setRenderTarget(null)
        }
        const label=fast?'moving':'still'
        const off=draw(false,fast?'':'before'),on=draw(true,label),back=draw(false)
        frame.z=1
        let changed=0,repeat=0,darker=0,positive=0,peak=0
        for(let i=0;i<off.length;i+=4){
          const d=off[i+1]-on[i+1]
          if(Math.abs(d)>6)changed++
          if(d>6)darker++
          if(d< -6)positive++
          if(Math.abs(off[i+1]-back[i+1])>6)repeat++
          peak=Math.max(peak,d)
        }
        counts.push({label,changed,darker,positive,peak,repeat})
      }
      return {counts,photos}
    },shot)
    for(const [name,png] of Object.entries(photos))await writeFile('artifacts/'+tag+'-'+key+'-'+name+'.png',Buffer.from(png,'base64'))
    console.log(key,JSON.stringify(counts))
    for(const c of counts){
      assert.ok(c.darker>10&&c.peak>10,'No nearby shade in '+key+' '+c.label)
      assert.ok(c.repeat<Math.max(2,c.changed*.01),'control draw changed')
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
