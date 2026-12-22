/** Compare exactly the same plaza paving with the four-head contribution
 * disabled, enabled and disabled again. The camera looks straight down.
 * Use real terrain outlines and both production shading paths. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const script=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {loadData,loadMap} from './src/core/assets'
    import {Triangles} from './src/core/geometry'
    import {pavingLevel} from './src/core/elevation'
    import {sportsMasts} from './src/model/sportsLamp'
    import {conditions,Materials} from './src/world/materials'
    import {Motion} from './src/world/motion'
    import {Atmosphere} from './src/world/atmosphere'

    window.measure=async()=>{
      const [data,ground]=await Promise.all([loadData('layout.json'),loadMap('ground.webp')])
      const size=320,half=20,env=conditions(),result=[]
      const renderer=new T.WebGLRenderer({alpha:true})
      renderer.setSize(size,size)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const materials=new Materials(env,ground)
      materials.sampling(1)
      await materials.detail(()=>{})
      const motion=new Motion(materials,env.sun.value)
      const scene=new T.Scene(),air=new Atmosphere(scene,materials,renderer)
      air.sky.visible=false
      const camera=new T.PerspectiveCamera(60,1,.13,450)
      camera.up.set(0,0,-1)
      const gl=renderer.getContext()
      const gain={value:0}
      function probe(mat){
        const base=mat.onBeforeCompile
        mat.onBeforeCompile=function(shader,r){
          base.call(this,shader,r)
          const needle='return rgb+nights*pool*'
          if(!shader.fragmentShader.includes(needle))throw Error('Missing plaza shading')
          shader.uniforms.testGain=gain
          shader.fragmentShader='uniform float testGain;\\n'+shader.fragmentShader.replace(needle,'return rgb+testGain*nights*pool*')
        }
      }
      const frame=on=>{
        gain.value=on
        renderer.render(scene,camera)
        const pixels=new Uint8Array(4*size*size)
        gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error('GL readback')
        return pixels
      }
      for(const [name,mast] of Object.entries(sportsMasts)){
        const gym=name==='arena'
        const paving=new Triangles()
        paving.face(data.areas.find(a=>a.id===(gym?'arena-apron':'swim-apron')).plan,pavingLevel.plaza,0xffffff)
        const ground=new T.Mesh(paving.bake(),materials.floor(gym?'arenaPaving':'swimPaving',-2))
        scene.add(ground)
        const [x,z]=mast.foot
        const focus=new T.Vector3(x,pavingLevel.plaza,z)
        camera.position.copy(focus).add(new T.Vector3(0,half*Math.sqrt(3),0))
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        for(const fast of [false,true]){
          if(fast)motion.set(ground,true)
          probe(ground.material)
          for(const sky of ['sunny','dusk','night','afternoon']){
            air.set(sky)
            scene.background=null
            air.tick(camera,focus,half*Math.sqrt(3),'medium',fast)
            if(fast)motion.lighting()
            const off=frame(0),on=frame(1),again=frame(0)
            let lit=0,dimmer=0,remote=0,changed=0,peak=0
            const counts=[0,0,0,0],light=[0,0,0,0]
            for(let i=0;i<on.length;i+=4){
              const u=((i/4%size+.5)/size-.5)*2*half
              const v=(.5-(Math.floor(i/4/size)+.5)/size)*2*half
              const y=.2126*(on[i]-off[i])+.7152*(on[i+1]-off[i+1])+.0722*(on[i+2]-off[i+2])
              for(let k=0;k<4;k++)if(off[i+k]!==again[i+k])changed++
              if(on[i+3]!==off[i+3])throw Error('Outline changed')
              if(y>0)lit++
              if(y<0)dimmer++
              if(y!==0&&u*u+v*v>16.3**2)remote++
              peak=Math.max(peak,y)
              if(on[i+3]<250)continue
              for(const [k,bulb] of mast.bulbs.entries()){
                const a=Math.atan2(bulb[2]-z,bulb[0]-x)
                if((u-mast.throwDistance*Math.cos(a))**2+(v-mast.throwDistance*Math.sin(a))**2<1){
                  light[k]+=y
                  counts[k]++
                }
              }
            }
            result.push({name,sky,fast,lit,peak:+peak.toFixed(2),dimmer,remote,changed,counts,
              beams:light.map((sum,k)=>counts[k]?+(sum/counts[k]).toFixed(2):null)})
          }
          if(fast)motion.set(ground,false)
        }
        scene.remove(ground)
        ground.geometry.dispose()
      }
      renderer.dispose()
      return result
    }
  `},bundle:true,write:false,platform:'browser',define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:320,height:320,root:'public'})
try{
  await page.route(entry+'mast.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'mast.html')
  await page.addScriptTag({content:script.outputFiles[0].text})
  const results=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  assert.equal(results.length,16)
  for(const row of results){
    const {sky,name,fast,lit,peak,dimmer,changed,remote,beams}=row
    console.log(name,fast?'moving':'stationary',sky,lit,peak,beams)
    assert.equal(changed+remote+dimmer,0,JSON.stringify(row))
    if(sky==='night'||sky==='dusk'){
      assert.ok(lit>1000&&peak>8)
      assert.ok(beams.filter(v=>v!==null).length>=3&&beams.every(v=>v===null||v>5))
    }else assert.equal(lit,0)
  }
}finally{await browser.close()}
