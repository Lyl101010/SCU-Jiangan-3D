/** Isolate the real field and both surface programs. Captures are the
 * calibration camera without UI, trees or buildings. -fast runs the
 * moving material at full size. -buffer also includes the smaller target,
 * colour conversion and final edge filter used by the moving renderer. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

const [tag='track',list='sunny,sunny-fast,night,night-fast',tier='medium']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL&&['low','medium','high'].includes(tier))
const before=process.env.TRACK_BASE
if(before)assert.match(before,/^[a-f0-9]{7,40}$/)
const script=await build({
  plugins:[{
    name:'comparison',
    setup(b){
      b.onResolve({filter:/^baseline-motion$/},()=>before?{path:'motion.ts',namespace:'base'}:
        {path:resolve('src/world/motion.ts')})
      b.onLoad({filter:/./,namespace:'base'},()=>({
        contents:execFileSync('git',['show',before+':src/world/motion.ts'],{encoding:'utf8'}),
        resolveDir:resolve('src/world'),loader:'ts'
      }))
    }
  }],
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {views} from './src/core/views'
    import {Triangles} from './src/core/geometry'
    import {conditions,Materials} from './src/world/materials'
    import {Motion,MotionTarget} from './src/world/motion'
    import {Motion as Previous} from 'baseline-motion'
    import {Atmosphere} from './src/world/atmosphere'
    import {track} from './src/model/trackPlan'
    import {viewport} from './data/track-turn.json'

    window.prepare=async tier=>{
      const [data,ground,trees]=await Promise.all([
        loadData('layout.json'),loadMap('ground.webp'),loadMap('trees.webp',true)])
      const env=conditions(),scene=new T.Scene()
      const m=new Materials(env,ground,null,trees)
      m.sampling(tier==='high'?4:1)
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      renderer.info.autoReset=false
      renderer.toneMapping=T.ACESFilmicToneMapping
      const air=new Atmosphere(scene,m,renderer)
      air.sky.visible=false
      const g=new Triangles()
      g.face(data.areas.find(a=>a.id==='w599640325').plan,track.paintHeight,0xffffff)
      const field=new T.Mesh(g.bake(),m.floor('asphalt',0,'running-track'))
      field.receiveShadow=true
      field.layers.set(1)
      scene.add(field)
      if(tier!=='low')await m.detail(()=>{})
      const motion=new Motion(m,env.sun.value)
      const prior=new Previous(m,env.sun.value),target=new MotionTarget()
      const maxPixels={low:135000,medium:175000,high:246000}[tier]
      const {eye,aim,fov,roll}=views.trackTurn
      const [w,h]=viewport
      const camera=new T.PerspectiveCamera(fov,w/h,.13,4700)
      camera.layers.enable(1)
      camera.position.set(...eye)
      const focus=new T.Vector3(...aim)
      camera.lookAt(focus)
      camera.rotateZ(T.MathUtils.degToRad(roll))
      camera.updateMatrixWorld()
      const scale=Math.min(.82,Math.sqrt(maxPixels/(w*h)))
      const size=[Math.floor(w*scale),Math.floor(h*scale)]
      const gl=renderer.getContext()
      const setSize=useBuffer=>{
        const [a,b]=useBuffer?size:[w,h]
        if(renderer.domElement.width!==a||renderer.domElement.height!==b)renderer.setSize(a,b)
      }
      const reset=()=>{
        motion.set(field,false)
        prior.set(field,false)
      }
      window.draw=shot=>{
        const [weather,mode]=shot.split('-')
        reset()
        setSize(mode==='buffer')
        air.set(weather)
        env.clock.value=.35
        scene.background=null
        air.rain.visible=false
        air.tick(camera,focus,camera.position.distanceTo(focus),tier)
        renderer.info.reset()
        if(mode)motion.set(field,true)
        if(mode==='buffer')target.draw(renderer,scene,camera)
        else renderer.render(scene,camera)
        const {calls,triangles}=renderer.info.render
        return {png:renderer.domElement.toDataURL().split(',')[1],calls,triangles,
          fast:field.material.isShaderMaterial===true}
      }
      // Alternate order and discard warm-ups. One synchronised pixel
      // forces completion. Page loading and scene setup are excluded.
      window.timeField=()=>{
        const sample=new Uint8Array(4),elapsed=[[],[]]
        reset()
        setSize(true)
        for(let round=0;round<7;round++){
          for(const i of (round%2?[0,1,1,0]:[1,0,0,1])){
            reset()
            const draw=i?motion:prior
            draw.set(field,true)
            const start=performance.now()
            target.draw(renderer,scene,camera)
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
            if(round)elapsed[i].push(performance.now()-start)
            if(gl.getError()!==gl.NO_ERROR)throw Error('track readback')
          }
        }
        return {size,elapsed}
      }
    }
  `},write:false,platform:'browser',bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:1039,height:693,root:'public'})
try{
  await page.route(entry+'track.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'track.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(q=>window.prepare(q),tier)
  for(const key of list.split(',')){
    const {png,calls,triangles,fast}=await page.evaluate(k=>window.draw(k),key)
    assert(calls>0&&triangles>=36)
    assert.equal(fast,key.endsWith('-fast')||key.endsWith('-buffer'))
    await writeFile('artifacts/'+tag+'-'+key+'.png',Buffer.from(png,'base64'))
    console.log('Track',key,calls,triangles)
  }
  if(before){
    const time=await page.evaluate(()=>window.timeField())
    await writeFile('artifacts/'+tag+'-time.json',JSON.stringify({before,last:list.split(',').at(-1),...time}))
    for(const ts of time.elapsed){
      const data=ts.slice().sort((a,b)=>a-b)
      console.log(time.size,'median / mean ms',.5*(data[5]+data[6]),ts.reduce((a,b)=>a+b,0)/ts.length)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
