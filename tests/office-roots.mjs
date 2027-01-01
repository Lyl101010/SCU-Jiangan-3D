/** Revisit the top step without depending on browser input scheduling.
 * Start a VITE_PROFILE=1 build in diagnostic, then run from the same directory.
 * Real key input and camera collisions are covered separately in officeWalk.mjs.
 */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'This test uses a local diagnostic bundle')
const [tag='roots',skies='sunny']=process.argv.slice(2)
const bundle=await build({entryPoints:['src/model/mingyuanPlaza.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {officeFrame,lobbyHeight}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const eyes=[[10.65,3.59],[11.02,2.44],[11.32,1.76]].map(([u,v])=>officeFrame.p(u,lobbyHeight+1.64,v))
const {browser,page,errors}=await open({width:1072,height:710,root:'diagnostic'})
page.setDefaultTimeout(viewTimeout(110000))
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const weather of skies.split(',')){
    await page.goto(entry+'?mode=walk&place=w604461376&weather='+weather+'&quality=medium',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>{
      const s=window.__metrics?.()
      return s?.mode==='walk'&&s.frames&&!s.drawing&&!s.loading&&!s.fast&&!s.flight&&s.scale===1
    })
    await page.waitForSelector('#loader',{state:'hidden'})
    const {samples:frames,colours}=await page.evaluate(({eyes,height})=>{
      const w=window.profileScene,nav=window.profileNav
      if(!w?.software||nav.mode!=='walk')throw Error('A software diagnostic build is required')
      document.body.dataset.ready='probe'
      const {renderer,scene,camera,canvas}=w
      const gl=renderer.getContext()
      // A transect at u=20.5 m crosses dressed stone, the lawn,
      // the ring road and the mapped pond. All points are clear of trees.
      const field=w.mat.squareMaps.squareField.value.image
      const ctx=field.getContext('2d')
      const strip=ctx.getImageData(field.width/2+20,0,1,field.height).data
      const colours=[6,16,39,66,74,87,96].map(v=>Array.from(strip.subarray(v*4,v*4+3)))
      const samples=[]
      const direction=camera.quaternion.clone()
      const draw=(point,index,fast)=>{
        const [x,y,z]=point
        if(Math.abs((nav.ground.at(x,z)??-1)-height)>.001)throw Error('Not on landing '+index)
        camera.position.set(x,y,z)
        camera.quaternion.copy(direction)
        camera.updateMatrixWorld()
        if(fast)w.target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const {width,height:rows}=canvas
        const data=new Uint8Array(width*rows*4)
        gl.readPixels(0,0,width,rows,gl.RGBA,gl.UNSIGNED_BYTE,data)
        if(gl.getError())throw Error('Readback failed')
        // At the D993 eye height and heading, inspect the gap below the
        // reflected left grove. Count blue-dominant pixels in the glass
        // and retain the same-width row of sky above as a control.
        const count=(top,bottom)=>{
          let sky=0,total=0
          for(let row=0;row<rows;row++){
            const v=(row+.5)*710/rows
            if(v<top||v>=bottom)continue
            for(let col=0;col<width;col++){
              const u=(col+.5)*1072/width
              if(u<36||u>=335)continue
              const j=4*((rows-1-row)*width+col)
              if(data[j+2]>data[j]+36&&data[j+2]>data[j+1]+12&&data[j+2]>131)sky++
              total++
            }
          }
          return [sky,total]
        }
        const png=canvas.toDataURL().split(',')[1]
        samples.push({index,fast,width,rows,sky:count(346,366),gap:count(426,435),png})
      }
      renderer.setRenderTarget(null)
      eyes.forEach((p,i)=>draw(p,i,false))
      camera.position.fromArray(eyes[0])
      const t=performance.now()/1000
      w.lastActive=t
      if(!w.render(t,nav.focus,true)||!w.fast)throw Error('Did not enter motion')
      eyes.forEach((p,i)=>draw(p,i,true))
      return {samples,colours}
    },{eyes,height:lobbyHeight})
    const stone=[97,108,119],grass=[46,81,70],road=[58,67,73],water=[52,92,104]
    assert.deepEqual(colours,[stone,stone,grass,stone,road,water,stone])
    for(const {png,...sample} of frames){
      const file=tag+'-'+weather+(sample.fast?'-motion-':'-full-')+sample.index
      await writeFile('artifacts/'+file+'.png',Buffer.from(png,'base64'))
      console.log(file,JSON.stringify(sample))
    }
    assert.equal(frames.length,eyes.length*2)
    if(weather==='sunny'&&!process.argv.includes('--baseline')){
      for(const {gap,sky,index,fast} of frames){
        const view='landing '+index+(fast?' moving':' still')
        assert.ok(gap[0]<.035*gap[1],view+' has a visible gap below the trees')
        assert.ok(sky[0]>(index===0 ? .73 : .19)*sky[1],view+' is missing the sky')
      }
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
