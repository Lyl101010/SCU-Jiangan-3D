// Debug build only. Render each exposure at the same simulation time,
// without advancing the wind, visitor poses or the camera between draws.
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='root',shots='eastThirdWalk@sunny,eastThirdAisle@overcast,eastThirdAisle@sunny,eastThirdAisle@rain,archTrees@rain,archTrees@sunny',root='dist']=process.argv.slice(2)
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
        const draws={}
        if(fast){
          const east=w.landmarks.find(b=>b.id==='w604433995')
          if(!east?.coarse.getObjectByName('thirdGlass'))throw Error('Missing East 3 window geometry')
          const probe=(mesh,key)=>{
            const fn=mesh.onBeforeRender
            mesh.onBeforeRender=function(...args){
              if(args[2]===camera&&args[1]===scene){draws[key]=1;mesh.onBeforeRender=fn}
              return fn.apply(this,args)
            }
          }
          probe(east.coarse.getObjectByName('thirdGlass'),'pane')
          probe(w.scene.getObjectByName('curb'),'walk')
          const t=performance.now()*.001+2
          w.lastActive=t
          if(!w.render(t,nav.focus,true)||!w.fast)throw Error('motion was not activated')
          photos.display=r.domElement.toDataURL().split(',')[1]
          if(shot.startsWith('eastThird')){
            const pane=east.coarse.getObjectByName('thirdGlass')
            if(!draws.pane||!pane.material.uniforms?.thirdLayout?.value)throw Error('Moving scene has no street reflections')
            if(!draws.walk)throw Error('Walkway dropped in motion')
            if(!w.details.groundCover.visible)throw Error('Moving shrubs hidden')
            draws.bush=w.details.groundCover.children.reduce((n,m)=>n+(m.visible?m.geometry.drawRange.count/6:0),0)
            if(!draws.bush||frame.w!==1)throw Error('Moving shrubs unloaded')
          }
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
        counts.push({label,changed,darker,positive,peak,repeat,draws})
      }
      return {counts,photos}
    },shot)
    for(const [name,png] of Object.entries(photos))await writeFile('artifacts/'+tag+'-'+key+'-'+name+'.png',Buffer.from(png,'base64'))
    console.log(key,JSON.stringify(counts))
    for(const c of counts){
      if(shot==='archTrees'){
        // All trunks within 18 m here sit on turf above the paving.
        // Their contact belongs to the plaza atlas, never to plantPatch.
        assert.equal(c.changed,0,'extra contact under a raised mound')
        assert.ok(c.peak<=1,'unexpected projection at the tree wells')
      }else if(shot==='eastThirdWalk'){
        // At this angle the only visible trunk base is 16.7 m away, in
        // the 11–18 m fade. Check for a *faint* response to that tree.
        assert.ok(c.darker>0&&c.peak<36,'No falloff near end of range')
      }else assert.ok(c.darker>10&&c.peak>10,'No nearby shade in '+key+' '+c.label)
      assert.ok(c.repeat<Math.max(2,c.changed*.01),'control draw changed')
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
