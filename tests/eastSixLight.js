/** Offline masks for the stone plinth, two-storey entrance and windows
 * of the younger East Garden tower. The production renderer supplies
 * the materials. Do not move the observer between the four passes. */
import * as T from 'three'
import {views} from '../src/core/views'

export function sixProbe({root,camera,focus,sky,read,snap,motion,moving,compare,metrics,percentile,air,renderer}){
  const names=['foyerGlass','stone','eastGlass','residenceTile','towerScreen']
  const labels=names.map((name,i)=>new T.ShaderMaterial({
    vertexShader:`
      void main(){
        vec4 local=vec4(position,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4('+((i+1)*32)+'./255.,1.,0.,1.);}',
    side:T.DoubleSide,toneMapped:false
  }))
  const parts=[]
  root.traverse(mesh=>{
    const k=names.indexOf(mesh.name.replace(/-instances$/,''))
    if(k>=0)parts.push({mesh,material:mesh.material,mask:labels[k]})
  })
  const samples={}
  for(const view of ['eastSix','eastSixLobby','eastSixSill','eastSixRooms']){
    const o=views[view]
    camera.position.fromArray(o.eye)
    camera.fov=o.fov
    camera.updateProjectionMatrix()
    focus.fromArray(o.aim)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    sky('overcast')
    for(const {mesh,mask} of parts)mesh.material=mask
    const codes=read()
    for(const {mesh,material} of parts)mesh.material=material
    const picks=names.map(()=>[])
    for(let i=0;i<codes.length;i+=4){
      if(codes[i+1]!==255||codes[i+2]!==0||codes[i]%32)continue
      const part=picks[codes[i]/32-1]
      if(part)part.push(i)
    }
    samples[view]=picks.map(ids=>ids.length)
    for(const weather of ['overcast','sunny','rain','night']){
      sky(weather)
      const first=read()
      const label=view+'-'+weather
      if(weather!=='rain')snap(label)
      motion.set(root,true)
      const fast=read(),buffer=read(moving)
      if(weather==='overcast')snap(label+'-fast')
      motion.set(root,false)
      const restored=read()
      for(const [i,area] of picks.entries()){
        if(area.length<275)continue
        const stride=Math.ceil(area.length/22000)
        const ids=stride===1?area:area.filter((v,j)=>j%stride===0)
        compare(view,weather,names[i],ids,first,fast,buffer,restored)
        const result=metrics.at(-1)
        result.rgb=[0,1,2].map(k=>percentile(ids.map(j=>first[j+k]),.5))
        result.pixels=area.length
      }
    }
    if(view==='eastSixRooms'){
      // A weather change can arrive mid-gesture. The previous shadow
      // camera must not project the old sun onto the newly lit walls.
      const receivers=parts.filter(p=>p.mesh.receiveShadow&&/^(residenceTile|stone)/.test(p.mesh.name))
      const shade=(key)=>{
        const held=read()
        for(const {mesh} of receivers)mesh.receiveShadow=false
        const off=read()
        for(const {mesh} of receivers)mesh.receiveShadow=true
        let count=0
        for(const i of [...picks[1],...picks[3]])if(Math.abs(held[i+1]-off[i+1])>5)count++
        samples[key]=count
        if(renderer.shadowMap.needsUpdate||!air.sun.shadow.map)throw Error('No settled shadow for '+key)
      }
      for(const [from,to] of [['sunny','dusk'],['dusk','sunny'],['sunny','rain']]){
        sky(from)
        read()
        motion.set(root,true)
        if(from==='sunny')shade('sunnyDepth')
        // Tick in motion so the sun changes but the old map is retained.
        air.set(to)
        air.tick(camera,focus,camera.position.distanceTo(focus),'medium',true)
        motion.lighting()
        shade(from+'-'+to)
        motion.set(root,false)
      }
    }
  }
  for(const mask of labels)mask.dispose()
  return samples
}
