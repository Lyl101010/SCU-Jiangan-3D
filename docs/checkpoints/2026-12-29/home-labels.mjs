import {build} from 'esbuild'
import {open,entry} from '../../../tests/browser.mjs'
import {candidate,choices} from './home-cases.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
assert(!process.env.CAMPUS_URL)
const tag=process.argv[2]||'n1059D'
const cases=Object.fromEntries(Object.entries(choices).filter(([name])=>name!=='old'))
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {catalog} from './src/navigation/places'
 import {Labels} from './src/ui/labels'
 import {bridgeFrame} from './src/model/axialPlan'
 window.boot=async()=>{
 const data=await (await fetch('./data/layout.json')).json()
 const camera=new T.PerspectiveCamera(55,1,.1,5000)
 const nav={camera,places:catalog(data),mode:'aerial',world:{blocks:[],data}}
 const labels=new Labels(document.getElementById('labels'),nav,()=>{})
 let tick=1
 window.measure=({eye,aim,fov})=>{
  camera.aspect=innerWidth/innerHeight;camera.fov=fov;camera.position.fromArray(eye)
  camera.lookAt(...aim);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  labels.draw(tick++)
  const ids=['w599647565','long','r9454822']
  const issues=[]
  const xy=ids.map(id=>{
   const p=document.getElementById('pin-'+id)
   const {left,top,right,bottom,width,height}=p.querySelector('span').getBoundingClientRect()
   const x=left+width/2,y=top+height/2
   if(p.hidden||!width||left<0||top<0||right>innerWidth||bottom>innerHeight||!p.contains(document.elementFromPoint(x,y)))issues.push(id)
   return [Math.round(x),Math.round(y)]
  })
  const rects=['#mini','#tools','#modes'].map(id=>document.querySelector(id).getBoundingClientRect())
  const gaps=[]
  for(const v of [-13.8,-8.5,-3.2,0,3.2,8.5,13.8]){
   const pt=new T.Vector3(...bridgeFrame.p(-4,.18,v)).project(camera)
   const x=(pt.x+1)*innerWidth*.5,y=(1-pt.y)*innerHeight*.5
   const gap=Math.floor(Math.min(x,y,innerWidth-x,innerHeight-y,...rects.map(({left,right,top,bottom})=>Math.max(left-x,x-right,top-y,y-bottom))))
   gaps.push(gap)
  }
  return {xy,issues,gaps}
 }
 }
 `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
const report={}
try{
 const html=await readFile('index.html','utf8')
 await page.route(entry+'candidate.html',route=>route.fulfill({body:html.replace(/<link.*?>/g,'').replace(/<script .*?<\/script>/g,''),contentType:'text/html'}))
 await page.goto(entry+'candidate.html')
 const css=await readFile('src/ui/site.css','utf8')
 await page.addStyleTag({content:css.replace('/title.woff','./title.woff')})
 await page.addStyleTag({content:await readFile('src/ui/gallery.css','utf8')})
 await page.addScriptTag({content:code.outputFiles[0].text})
 await page.evaluate(async()=>{
  document.body.dataset.ready='campus'
  document.body.dataset.mode='aerial'
  document.body.dataset.info='no'
  document.getElementById('ui').hidden=false
  document.getElementById('loader').hidden=true
  await window.boot()
  await document.fonts.ready
 })
 const sizes=[[320,900],[320,568],[360,740],[360,800],[375,667],[390,844],[400,750],[428,926],[430,932],[480,1010],[600,900],[660,780],[700,780],[705,750],[768,910],[768,1024],[1000,862],[1024,768],[1010,703],[984,656],[900,598],[840,560],[960,600],[1136,720],[1280,800],[1344,720],[1440,900],[1512,982],[1920,1080],[2560,1080],[720,480],[740,360],[800,360],[844,390],[926,428],[932,430],[667,375],[568,320]]
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height})
  const result=await page.evaluate(cases=>Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,window.measure(v)])),Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,candidate(v,width/height)])))
  report[width+'x'+height]=result
 }
 await writeFile('artifacts/'+tag+'.json',JSON.stringify(report,null,2))
 for(const k of Object.keys(cases)){
  const hits=Object.entries(report).filter(([s,q])=>q[k].issues.length).map(([s,q])=>[s,q[k].issues].join(':'))
  const gaps=Object.entries(report).map(([s,q])=>q[k].gaps)
  console.log(k,hits.length,hits.join(' '),[3,1,5,'all'].map(i=>gaps.filter(g=>(i==='all'?Math.min(...g):g[i])<0).length))
 }
 if(errors.length)throw Error(JSON.stringify(errors))
}finally{await browser.close()}
