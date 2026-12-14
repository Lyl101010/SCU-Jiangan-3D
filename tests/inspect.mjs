import {open,entry} from './browser.mjs'
const [suffix='',name='current',w=1280,h=800,delay=500]=process.argv.slice(2)
const {browser,page,errors}=await open({width:+w,height:+h,mobile:+w<600})
try {
  await page.goto(entry+suffix,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready]',{timeout:25000}).catch(()=>console.log('ready timeout',page.url()))
  await page.waitForTimeout(+delay)
  console.log(await page.evaluate(()=>({url:location.href,title:document.title,state:document.body.dataset.ready,canvases:Array.from(document.querySelectorAll('canvas')).map(c=>[c.width,c.height]),metrics:window.__metrics?.()})))
  await page.screenshot({path:'artifacts/'+name+'.png',timeout:30000})
  if(errors.length){console.error(errors);process.exitCode=1}
} finally {await browser.close()}
