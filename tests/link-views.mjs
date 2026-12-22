/** Photograph the fitted SCU angles in the full and moving renderers.
 * For the moving frame, switch off just the contribution of the wall
 * visible behind the far pane and repeat the reference to check stability. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL)
const [tag='skyway',list='mingyuanPhoto,mingyuanPlaza,yimingWalk,yiming']=process.argv.slice(2)
const {browser,page,errors}=await open({width:970,height:650,root:'diagnostic'})
page.setDefaultTimeout(145000)
const results={}
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const key of list.split(',')){
    const [shot,weather='sunny']=key.split('@')
    const query=new URLSearchParams({shot,weather,quality:'medium'})
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>{
      const s=window.__metrics?.()
      return s&&s.frames&&!s.drawing&&!s.loading&&!s.fast&&!s.flight&&s.scale===1
    })
    const {images,...report}=await page.evaluate(shot=>{
      document.body.dataset.ready='probe'
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software||nav.preset!==shot)throw Error('Use a valid preset in a local software diagnostic build')
      const {renderer:r,scene,camera,canvas}=w,gl=r.getContext()
      const images={}
      const pixels=label=>{
        const {width,height}=canvas
        const frame=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,frame)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read '+shot)
        if(label)images[label]=canvas.toDataURL().split(',')[1]
        return frame
      }
      r.setRenderTarget(null)
      r.render(scene,camera)
      pixels('full')
      const t=performance.now()*.001
      camera.position.x+=.014
      w.lastActive=t
      if(!w.render(t,nav.focus,true)||!w.fast)throw Error('not moving')
      const {width,height}=canvas
      const tower=w.landmarks.find(v=>v.id==='w604461376')
      if(!tower.coarse.visible)throw Error('Mingyuan out of range')
      const shaders=new Map()
      tower.coarse.traverseVisible(mesh=>{
        const m=mesh.material
        if(!m?.defines?.OFFICE_GLASS||shaders.has(m))return
        if(!m.fragmentShader.includes('),inside.z);'))throw Error('Missing transmittance comparison')
        shaders.set(m,m.fragmentShader)
      })
      if(!shaders.size)throw Error('no office windows')
      const draw=(mode,label)=>{
        for(const [m,source] of shaders){
          const next=mode==='plain'?source.replace('),inside.z);','),0.);'):source
          if(m.fragmentShader!==next){m.fragmentShader=next;m.needsUpdate=true}
        }
        w.target.draw(r,scene,camera)
        return pixels(label)
      }
      const a=draw('reference','motion'),b=draw('plain','plain'),c=draw('reference'),d=draw('reference')
      let count=0,largest=0,repeat=0,last=0
      const box=[width,height,-1,-1]
      for(let i=0;i<a.length;i+=4){
        let magnitude=0
        for(let j=i;j<i+3;j++){
          magnitude=Math.max(magnitude,Math.abs(a[j]-b[j]))
          if(a[j]!==c[j])repeat++
          if(c[j]!==d[j])last++
        }
        if(magnitude<3)continue
        const x=i/4%width,y=height-1-Math.floor(i/4/width)
        box[0]=Math.min(x,box[0]);box[1]=Math.min(y,box[1])
        box[2]=Math.max(x,box[2]);box[3]=Math.max(y,box[3])
        largest=Math.max(largest,magnitude)
        count++
      }
      return {images,size:[width,height],shaders:shaders.size,count,largest,box:count?box:null,repeat,last}
    },shot)
    for(const [label,png] of Object.entries(images))
      await writeFile('artifacts/'+tag+'-'+key+'-'+label+'.png',Buffer.from(png,'base64'))
    console.log(key,JSON.stringify(report))
    results[key]=report
    await writeFile('artifacts/'+tag+'-link.json',JSON.stringify(results,null,2))
    assert.deepEqual(errors,[])
  }
  for(const [key,r] of Object.entries(results)){
    assert.equal(r.repeat,0,key+' after re-enabling transmission')
    assert.equal(r.last,0,key+' repeat')
    if(key==='mingyuanPhoto'||key==='mingyuanPlaza')assert(r.count>30,key+' missing fins behind glass')
  }
}finally{await browser.close()}
