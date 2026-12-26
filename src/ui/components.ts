import {createElement, type IconNode, Search, X, ChevronDown, ChevronRight, SlidersHorizontal,
  Scan, Footprints, Sun, Sunrise, SunMedium, SunDim, Sunset, MoonStar, CloudRain, Cloud, Plus, Minus, Expand, Maximize, Minimize,
  Route, Layers, Map, MapPin, Info, CircleHelp, RotateCcw, Pause, Play, SkipBack, SkipForward,
  TreePine, Leaf, LibraryBig, School, Building2, Landmark, Volleyball, Bike, LocateFixed, Link2, Images, ChevronLeft, Camera, Download} from 'lucide'
import type { Category,Weather } from '../core/types'
import {categories,popular,search,type Place,type SearchEntry} from '../navigation/directory'

export const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
export const all=<T extends HTMLElement=HTMLButtonElement>(query:string)=>Array.from(document.querySelectorAll<T>(query))
const icons:Record<string,IconNode>={Search,X,ChevronDown,ChevronRight,SlidersHorizontal,Scan,Footprints,Sun,Sunrise,SunMedium,SunDim,Sunset,
  Cloud,CloudRain,MoonStar,Plus,Minus,Expand,Maximize,Minimize,Route,Layers,Map,MapPin,Info,CircleHelp,
  RotateCcw,Pause,Play,SkipBack,SkipForward,TreePine,Leaf,LibraryBig,School,Building2,Landmark,Volleyball,Bike,LocateFixed,Link2,Images,ChevronLeft,Camera,Download}
const types:Record<Category,string>={'校园风光':'TreePine','生活服务':'Building2','教学科研':'School','行政办公':'Landmark','图书文博':'LibraryBig','体育运动':'Volleyball'}
export const weatherText:Record<Weather,[string,string,string]>={sunny:['晴天','Sun','#e59913'],overcast:['阴天','Cloud','#667981'],rain:['雨天','CloudRain','#3172ae'],dawn:['晨光','Sunrise','#df781d'],afternoon:['午后','SunMedium','#c67911'],golden:['夕照','SunDim','#cb711c'],dusk:['黄昏','Sunset','#bd5b30'],night:['夜间','MoonStar','#635798']}
export function icon(name:string){return createElement(icons[name]||MapPin,{'stroke-width':1.87,'aria-hidden':'true',focusable:'false'})}
export const onclick=(id:string,fn:(e:MouseEvent)=>void)=>get(id).addEventListener('click',fn)
export function modal(id:string){get<HTMLDialogElement>(id).showModal()}
let timer=0
let active:Place|null=null
export function notify(msg:string,duration=3200){
  clearTimeout(timer)
  const toast=get('toast')
  toast.hidden=false;toast.textContent=msg
  timer=window.setTimeout(()=>toast.hidden=true,duration)
}
export function initUI(total:number){
  get('buildingCount').textContent=String(total)
  for(const el of all('i[data-icon]'))el.replaceWith(icon(el.dataset.icon!))
  for(const el of all('[data-close]'))el.onclick=()=>el.closest('dialog')!.close()
  for(const el of all<HTMLDialogElement>('dialog')){
    el.addEventListener('click',e=>{
      const rect=el.getBoundingClientRect()
      if(e.target===el&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))el.close()
    })
  }
  all<HTMLAnchorElement>('#credits a').forEach(a=>{a.target='_blank';a.rel='noopener'})
  onclick('about',()=>modal('credits'))
  onclick('copyPlace',async()=>{
    if(!active)return
    const id=active.id
    const link=new URL(location.pathname,location.origin)
    link.searchParams.set('place',id)
    const panel=get('weatherPanel')
    const weather=panel.querySelector<HTMLElement>('[data-sky][aria-pressed=true]')?.dataset.sky
    if(panel.querySelector('[data-season=autumn][aria-pressed=true]'))link.searchParams.set('season','autumn')
    if(weather&&weather!=='sunny')link.searchParams.set('weather',weather)
    try{
      await navigator.clipboard.writeText(link.href)
      notify('地点链接已复制')
    }catch{
      if(active?.id!==id)return
      const field=get<HTMLInputElement>('placeUrl')
      field.hidden=false;field.value=link.href;field.select()
      notify('浏览器限制了剪贴板，请复制选中的链接')
    }
  })
}
export function info(place:Place|null){
  if(active!==place){
    get('placeUrl').hidden=true
    get('info').scrollTop=0
    active=place
  }
  document.body.dataset.info=place?'yes':'no'
  get('info').hidden=!place
  if(!place)return
  const b=place.block,labels=[]
  // A material template does not establish the use of an unidentified building.
  const anonymous=b?.certainty==='unnamed'
  get('category').replaceChildren(icon(anonymous?'Building2':types[place.category]),
    document.createTextNode(anonymous?'用途待核实':place.category))
  get('placeTitle').textContent=place.name
  const confidence=b?.certainty==='group'?'名称核实到楼群':b?.certainty==='inferred'?'位置或名称为推断':b?.certainty==='unnamed'?'暂无可靠楼名':''
  if(b) {
    if(b.evidence.startsWith('公开'))labels.push(b.floors+' 层（公开地图）')
    else if(b.evidence.startsWith('校方至少'))labels.push('至少 '+b.floors+' 层（校方资料）')
    else if(b.evidence.startsWith('校方层数'))labels.push(b.floors+' 层（校方资料）')
    else if(b.evidence.startsWith('设计方'))labels.push(b.floors+' 层（设计方资料）')
    else if(b.evidence.startsWith('卫星估高'))labels.push('主楼约 '+b.height+' 米（卫星影像估算）')
    else if(b.evidence.startsWith('方案屋脊'))labels.push('高跨厂房（楼层推断）')
    else if(b.id==='w604433995')labels.push('主体约 6 层，附楼约 3 层')
    else if(b.evidence.includes('现状待核'))labels.push('现状待核实')
    else if(b.kind==='art')labels.push('主体约 2 至 4 层')
    else if(b.kind==='law')labels.push('约 5 至 7 层（照片估算）')
    else if(!['arena','aquatic'].includes(b.kind))labels.push('约 '+b.floors+' 层')
    if(b.kind==='law')labels.push('临水两段檐高约 21 米和 29 米')
    else if(place.ridge)labels.push('檐高约 '+Math.round(b.height)+' 米，屋脊约 '+Math.round(place.ridge)+' 米')
    else if(!b.evidence.startsWith('卫星估高'))labels.push('模型高约 '+Math.round(b.height)+' 米')
    if(b.id.startsWith('e-')||b.kind==='aquatic')labels.push('轮廓估算')
  }
  let body=place.body
  if(!body&&b) {
    const alias=b.aliases.filter(v=>!v.includes('学生宿舍')&&v.length<18).slice(0,2)
    body=!b.name?'公开资料没有提供可核对的名称，地图编号为 '+b.id+'。':alias.length?'也可以搜索“'+alias.join('”或“')+'”找到这里。':'可从空中查看建筑轮廓，也可前往附近步行。'
  }
  if(confidence&&b?.name)labels.push(confidence)
  get('description').textContent=body||''
  get('evidence').textContent=labels.join(' · ')
  get('evidence').hidden=!labels.length
}
type QuickView=SearchEntry&{open:()=>void}
type Match=Place|QuickView
export class Finder {
  readonly input=get<HTMLInputElement>('query')
  readonly box=get('searchPanel')
  private entries:Match[]=[]
  private cursor=-1
  private category?:Category
  get open(){return !this.box.hidden}
  constructor(private places:Place[],private select:(item:Place)=>void,private before:()=>void=()=>{},private views:QuickView[]=[]){
    const list=get('filters')
    for(const [i,title] of ['推荐',...categories].entries()){
      const btn=document.createElement('button')
      btn.textContent=title
      btn.onclick=()=>{
        this.category=categories[i-1]
        if(i===0)this.input.value=''
        this.draw()
      }
      list.append(btn)
    }
    this.input.addEventListener('input',()=>{if(!this.open)this.show();this.draw()})
    this.input.addEventListener('focus',()=>{if(!this.open)this.show()})
    this.input.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229)return
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.hide()}
      if(['ArrowDown','ArrowUp'].includes(e.key)&&this.entries.length){
        e.preventDefault()
        const i=this.cursor+(e.key==='ArrowDown'?1:-1)
        this.move((i+this.entries.length)%this.entries.length)
      }
      if(e.key==='Enter'&&this.entries.length){e.preventDefault();this.choose(this.entries[Math.max(0,this.cursor)])}
    })
    onclick('magnify',()=>this.show())
    onclick('shortcut',()=>this.show())
    onclick('cancelSearch',()=>this.hide())
    document.addEventListener('keydown',e=>{
      if(e.key==='/'&&!e.isComposing&&!document.querySelector('dialog[open]')&&e.target!==this.input){
        e.preventDefault();this.show()
      }else if(e.key==='Escape'&&this.open){
        e.preventDefault();this.hide()
      }
    },true)
    document.addEventListener('pointerdown',e=>{
      if(this.open&&!(e.target as Element).closest('#searchPanel,#brand'))this.hide()
    },true)
  }
  show(){
    this.before()
    get('top').classList.add('searchOpen')
    get('shortcut').hidden=true;get('cancelSearch').hidden=false
    this.box.hidden=false
    this.input.setAttribute('aria-expanded','true')
    this.input.focus({preventScroll:true})
    this.draw()
  }
  hide(){
    get('top').classList.remove('searchOpen')
    get('shortcut').hidden=false;get('cancelSearch').hidden=true
    this.box.hidden=true
    this.input.value='';this.category=undefined
    this.input.setAttribute('aria-expanded','false');this.input.removeAttribute('aria-activedescendant');this.input.blur()
  }
  private choose(p:Match){
    this.hide()
    if('open' in p)p.open()
    else this.select(p)
  }
  private move(i:number){
    this.cursor=i
    const list=all('#results button')
    list.forEach((btn,j)=>btn.setAttribute('aria-selected',String(i===j)))
    const target=list[i]
    if(!target)return
    this.input.setAttribute('aria-activedescendant',target.id)
    target.scrollIntoView({block:'nearest'})
  }
  private draw(){
    const results=get('results'),q=this.input.value.trim()
    const featured=!this.category&&!q
    const list=q&&this.views.length?[...this.places,...this.views]:this.places
    this.entries=featured?popular.map(id=>this.places.find(p=>p.id===id)!):search(list,q,this.category)
    const tabs=all('#filters button')
    tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(this.category===categories[i-1])))
    get('resultTitle').textContent=featured?'热门地点':this.entries.length+' 个地点'
    results.replaceChildren();results.scrollTop=0;this.cursor=-1
    this.input.removeAttribute('aria-activedescendant')
    if(!this.entries.length){
      const empty=document.createElement('p')
      empty.className='empty';empty.textContent='没有找到匹配的地点。可以换个分类，或试试“一教”“图书馆”。'
      results.appendChild(empty)
    }
    this.entries.forEach((p,i)=>{
      const btn=document.createElement('button')
      btn.id='match-'+i;btn.setAttribute('role','option');btn.setAttribute('aria-selected','false')
      const art=document.createElement('span')
      art.className='symbol'+(p.category==='校园风光'?' park':p.category==='体育运动'?' game':'')
      art.appendChild(icon('open' in p?'Images':types[p.category]))
      const text=document.createElement('span')
      const name=document.createElement('strong'),secondary=document.createElement('small')
      name.textContent=p.name
      const alias=p.aliases.find(s=>q&&s.includes(q)&&!p.name.includes(q))
      secondary.textContent='open' in p?'风景 · 可步行':[p.category,alias||''].filter(Boolean).join(' · ')
      text.append(name,secondary)
      btn.append(art,text,icon('ChevronRight'))
      btn.onclick=()=>this.choose(p)
      results.appendChild(btn)
    })
    if(q&&this.entries.length)this.move(0)
  }
}
