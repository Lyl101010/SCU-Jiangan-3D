import {open,entry} from './browser.mjs'
const [series='v1',shots='home,library,bridge,qiming,mingyuan,gate,west,east,lake,overview',w='1080',h='720',quality='medium',season='summer']=process.argv.slice(2)
const {browser,page,errors}=await open({width:+w,height:+h,mobile:+w<600})
try{
  for(const name of shots.split(',')){
    const [v,weather='sunny']=name.split('-')
    await page.goto(entry+'?shot='+v+'&quality='+quality+'&weather='+weather+'&season='+season+'&capture=1',{waitUntil:'domcontentloaded',timeout:50000})
    await page.waitForSelector('body[data-ready=campus]',{timeout:50000})
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{const m=window.__metrics();return !m.loading&&!m.drawing&&!m.fast&&m.frames>0},null,{timeout:60000})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const perf=await page.evaluate(()=>window.__metrics())
    if(!(perf.draws>0&&perf.triangles>0))throw Error('No completed geometry for '+name)
    await page.screenshot({path:'artifacts/'+series+'-'+name+'.png',timeout:45000})
    console.log(name,perf.draws,perf.triangles,perf.frames,'frames')
  }
  if(errors.length){console.error(errors);process.exitCode=1}
}finally{await browser.close()}
