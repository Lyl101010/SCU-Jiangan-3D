/** Exercise the campus controls using real keyboard or touch input. */
import assert from 'node:assert/strict'

export function walkInput(page,mobile,tag){
  const stop=async()=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    await page.waitForFunction(()=>{
      const s=window.__metrics()
      return s.frames>0&&!s.flight&&!s.fast&&!s.drawing&&!s.loading&&s.scale===1
    })
  }
  const save=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:45000})
  const tap=async key=>mobile?page.tap('#'+key):page.click('#'+key)
  const drive=async(forward,until)=>{
    if(!mobile){
      const key=forward?'w':'s'
      await page.keyboard.down('Shift')
      await page.keyboard.down(key)
      try{await until()}finally{
        await page.keyboard.up(key)
        await page.keyboard.up('Shift')
      }
      return
    }
    const cdp=await page.context().newCDPSession(page)
    const rect=await page.locator('#stick').boundingBox()
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2
    const touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy}]
    })
    await touch('touchStart')
    await touch('touchMove',forward?-44:44)
    try{await until()}finally{
      await touch('touchEnd')
      await cdp.detach()
    }
  }

  const search=async(query,title)=>{
    await tap('magnify')
    await page.fill('#query',query)
    await page.waitForFunction(text=>document.querySelector('#match-0')?.textContent.includes(text),title)
    if(mobile)await tap('match-0')
    else await page.keyboard.press('Enter')
    await page.waitForSelector('#info')
    await stop()
    assert.equal(await page.textContent('#placeTitle'),title)
    return page.innerText('#info')
  }
  return {stop,save,tap,drive,search}
}
