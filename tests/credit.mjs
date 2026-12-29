/** Check the visible data credit over both extreme backgrounds, including
 * an iOS-sized bottom inset. All layout comes from the site's HTML and CSS. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {open} from './browser.mjs'

const sizes=[[320,568],[360,640],[390,844,34],[412,915],[540,720],[430,390],
  [545,335],[568,320],[640,360],[700,560],[701,561],[844,390,21,44],
  [912,412],[1024,768],[1280,800],[1366,768]]
const {browser,page}=await open()
try{
  const client=await page.context().newCDPSession(page)
  const html=await readFile('index.html','utf8')
  await page.setContent(html.replace(/<link.*?>/g,'').replace(/<script .*?<\/script>/g,''))
  for(const file of ['site','gallery','route'])await page.addStyleTag({path:'src/ui/'+file+'.css'})
  await page.evaluate(()=>{
    document.querySelector('#ui').hidden=false
    document.querySelector('#loader').hidden=true
    Object.assign(document.body.dataset,{ready:'campus',mode:'aerial',info:'no',mini:'on'})
  })
  const issues=[]
  let runs=0,minimum=Infinity
  for(const [width,height,bottom=0,edge=0] of sizes){
    await page.setViewportSize({width,height})
    await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom,left:edge,right:edge}})
    const list=await page.evaluate(({bottom,edge})=>{
      const line=document.querySelector('footer'),link=line.querySelector('a')
      const out=[]
      const rgba=rgb=>rgb.match(/[\d.]+/g).map(Number)
      function luminance(rgb){
        return rgb.reduce((l,c,i)=>{
          const v=c/255
          return l+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
        },0)
      }
      for(const mode of ['campus','framing','fallback']){
        const body=document.body
        body.dataset.ready=mode==='fallback'?'fallback':'campus'
        body.toggleAttribute('data-framing',mode==='framing')
        const rect=line.getBoundingClientRect(),css=getComputedStyle(line)
        const problems=[]
        if(!rect.width||rect.left<edge-.01||rect.right>innerWidth-edge+.01||
           rect.bottom>innerHeight-bottom+.01||rect.height>21)problems.push(['bounds',rect.toJSON()])
        if(link.href!=='https://www.openstreetmap.org/copyright'||!link.textContent.includes('contributors'))
          problems.push('source')
        for(const item of [link,line.querySelector('button')]){
          const r=item.getBoundingClientRect()
          if(!r.width||!item.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
            problems.push(['covered',item.tagName])
        }
        for(const id of ['centerDock','mini','smallMap','tools','stick','fallbackNote']){
          const el=document.getElementById(id)
          if(!el)continue
          const r=el.getBoundingClientRect()
          if(r.width&&r.height&&r.right>rect.left&&r.left<rect.right&&r.bottom>rect.top-2&&r.top<rect.bottom+2)
            problems.push(['overlap',id,rect.top-r.bottom])
        }
        const bg=rgba(css.backgroundColor),a=bg[3]??1
        const ink=luminance(rgba(getComputedStyle(link).color).slice(0,3))
        const contrast=Math.min(...[0,255].map(tone=>{
          const fill=luminance(bg.slice(0,3).map(v=>a*v+(1-a)*tone))
          return (Math.max(ink,fill)+.05)/(Math.min(ink,fill)+.05)
        }))
        if(contrast<4.5||parseFloat(css.fontSize)<10)problems.push(['contrast or size',contrast,css.fontSize])
        out.push({mode,contrast,problems})
      }
      return out
    },{bottom,edge})
    for(const {mode,contrast,problems} of list){
      minimum=Math.min(minimum,contrast)
      if(problems.length)issues.push([width,height,mode,problems])
      runs++
    }
  }
  console.log('Map data credit',runs,'layouts, minimum contrast',minimum.toFixed(2),'failures',issues.length)
  assert.deepEqual(issues.slice(0,6),[])
}finally{await browser.close()}
