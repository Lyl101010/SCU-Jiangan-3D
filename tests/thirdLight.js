/** Compare the real merged panes at rest, moving and restored. Use a
 * second pass without the tree records to isolate their contribution. */
import * as T from 'three'
import {views} from '../src/core/views'
import {thirdId,thirdPlan} from '../src/core/eastThirdPlan'
import {streetRows,perRow} from '../src/world/thirdView'

export function thirdProbe({root,camera,focus,sky,read,snap,motion,moving,compare,data,m,env}){
  const glass=root.getObjectByName('thirdGlass')
  const saved=glass.material
  const mask=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.,0.,1.,1.);}',toneMapped:false
  })
  const {p}=thirdPlan(data.buildings.find(b=>b.id===thirdId).plan[0])
  const shots={front:views.eastThirdFront,walk:views.eastThirdWalk,
    pane:{eye:p(11.04,1.715,5.35),aim:p(11.04,1.68,.045),fov:38}}
  const layout=m.streetMaps.thirdLayout.value,{width,data:table}=layout.image
  const original=table.slice(),result={}
  for(const [view,shot] of Object.entries(shots)){
    camera.position.fromArray(shot.eye)
    camera.fov=shot.fov
    camera.updateProjectionMatrix()
    camera.lookAt(focus.fromArray(shot.aim))
    camera.updateMatrixWorld()
    sky('overcast')
    glass.material=mask
    const pixels=read(),ids=[]
    glass.material=saved
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]===255&&!pixels[i+1]&&pixels[i+2]===255)ids.push(i)
    }
    if(ids.length<1000)throw Error('No street glass visible in '+view)
    for(const weather of ['overcast','sunny','rain','night']){
      sky(weather)
      const first=read()
      if(weather==='overcast'||weather==='night')snap(view+'-'+weather)
      if(weather==='overcast'){
        const delta=other=>ids.filter(i=>[0,1,2].some(c=>Math.abs(other[i+c]-first[i+c])>4)).length
        table.fill(0,0,width*4*streetRows.length*perRow)
        layout.needsUpdate=true
        const missing=delta(read())
        table.set(original)
        layout.needsUpdate=true
        const again=delta(read())
        env.autumn.value=1
        const autumn=delta(read())
        env.autumn.value=0
        result[view]={count:ids.length,missing,again,autumn}
      }
      motion.set(root,true)
      if(glass.material===saved||glass.material.uniforms.thirdLayout.value!==layout)
        throw Error('Street glass lost tree and facade positions while moving')
      const fast=read(),frame=read(moving)
      motion.set(root,false)
      const restored=read()
      compare(view,weather,'thirdGlass',ids,first,fast,frame,restored)
    }
  }
  mask.dispose()
  layout.dispose()
  return result
}
