/** Fast CSS regression for short or narrow screens. The real flow, including
 * modal scrolling, keyboard navigation and touch, runs in tests/scenic.mjs. */
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {open} from './browser.mjs'
const {browser,page}=await open()
const html=await readFile('index.html','utf8')
const cards=JSON.parse(await readFile('data/scenic.json','utf8'))
try{
  await page.setContent(html.replace(/<link.*?>/g,'').replace(/<script .*?<\/script>/g,''))
  for(const file of ['site','gallery'])await page.addStyleTag({path:'src/ui/'+file+'.css'})
  await page.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  await page.evaluate(cards=>{
    document.body.dataset.ready='campus'
    document.body.dataset.mode='aerial'
    document.body.dataset.info='no'
    document.body.dataset.mini='on'
    document.body.dataset.scenic=''
    document.querySelector('#ui').hidden=false
    document.querySelector('#loader').hidden=true
    document.querySelector('#sceneTitle').textContent=cards.flatMap(c=>[c.title,c.place||'']).sort((a,b)=>b.length-a.length)[0]
    document.querySelector('#sceneStrip').hidden=false
    for(const card of cards){
      const item=document.createElement('button')
      const text=document.createElement('span')
      const img=document.createElement('img')
      img.width=384;img.height=240
      text.textContent=card.title
      text.append(document.createElementNS('http://www.w3.org/2000/svg','svg'))
      item.append(img,text)
      document.querySelector('#sceneGrid').append(item)
    }
  },cards)
  const sizes=[[320,568],[360,800],[375,667],[390,844],[412,915],[540,720],[568,320],[640,360],
    [667,375],[701,900],[740,360],[768,1024],[844,390],[1024,768],[1366,768],[1536,864]]
  const issues=[]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    const result=await page.evaluate(()=>{
      const dialog=document.querySelector('#gallery')
      const grid=document.querySelector('#sceneGrid')
      const failures=[]
      const controls=['#top','#topRight','#modes','#sceneStrip','#mini','#smallMap','#tools']
      function separated(items,space=3){
        for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
          const x=a.getBoundingClientRect(),y=b.getBoundingClientRect()
          if(x.width&&y.width&&x.left<y.right+space&&x.right>x.left&&x.right+space>y.left&&
            x.top<y.bottom+space&&x.bottom+space>y.top)failures.push([a.id||a.textContent,b.id||b.textContent])
        }
      }
      separated(controls.map(id=>document.querySelector(id)))
      for(const b of document.querySelectorAll('#modes button,.sceneBar button')){
        const r=b.getBoundingClientRect()
        if(!r.width||r.left<0||r.right>innerWidth+.01||b.scrollWidth>b.clientWidth+1)failures.push(b.id)
      }
      dialog.showModal()
      separated([...grid.children],5)
      if(grid.scrollWidth>grid.clientWidth+1||dialog.scrollHeight>dialog.clientHeight+1)failures.push('overflow')
      for(const b of grid.children){
        const caption=b.querySelector('span')
        const range=document.createRange()
        range.selectNodeContents(caption.firstChild)
        const icon=caption.querySelector('svg').getBoundingClientRect()
        if(caption.scrollWidth>caption.clientWidth+1||range.getClientRects().length>1||
          range.getBoundingClientRect().right>icon.left)failures.push(['caption',b.textContent])
        const {width:w,height:h}=b.getBoundingClientRect()
        if(h<65||Math.abs(w/h-1.6)>.02){failures.push(['aspect',w,h]);break}
      }
      dialog.close()
      return failures
    })
    if(result.length)issues.push({width,height,result:result.slice(0,5)})
  }
  assert.deepEqual(issues,[])
  console.log('PASS gallery sizes',sizes.length,'from 320 x 568 to 1536 x 864')
}finally{await browser.close()}
