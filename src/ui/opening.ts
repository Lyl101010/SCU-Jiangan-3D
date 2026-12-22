import { resource } from '../core/resources'

/** The artwork is optional. Never preload it on a map-only connection or
 * use it as a readiness signal. CSS keeps the controls in the same places. */
export function openingView(loader:HTMLElement,three:boolean){
  const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
  const light=connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType||'')||
    matchMedia('(prefers-reduced-data:reduce)').matches
  if(!three||light){
    loader.classList.add('plan')
    return
  }
  const picture=loader.querySelector('picture')!
  const image=picture.querySelector('img')!
  const source=picture.querySelector('source')!
  const plan=()=>{
    loader.classList.remove('scenic')
    if(!document.body.dataset.ready)loader.classList.add('plan')
  }
  let pending=''
  const paint=async(url:string)=>{
    if(!url||pending===url)return
    pending=url
    let decoded=true
    try{await image.decode?.()}catch{decoded=false}
    if(pending!==url)return
    pending=''
    if(document.body.dataset.ready||!image.isConnected||url!==image.currentSrc)return
    if(!image.complete)return // the load event can retry an early decode hint
    if(!decoded||!image.naturalWidth)return plan()
    loader.classList.remove('plan')
    loader.classList.add('scenic')
  }
  image.onload=()=>{void paint(image.currentSrc)}
  image.onerror=()=>{pending='';plan()}
  const tall=resource('opening/bridge-tall.webp'),wide=resource('opening/bridge-wide.webp')
  source.srcset=tall
  image.src=wide
  // Submit the decode while the scene modules are still downloading.
  // The application never waits for this work or for a second frame.
  if(typeof image.decode==='function')void paint(matchMedia(source.media).matches?tall:wide)
}

/** Hidden pictures still respond to orientation changes. Disconnect both
 * sources when the visitor enters the campus, including after a timeout. */
export function releaseOpening(loader:HTMLElement){
  const picture=loader.querySelector('picture')
  if(!picture)return
  const image=picture.querySelector('img')!
  image.onload=image.onerror=null
  image.removeAttribute('src')
  picture.querySelector('source')!.removeAttribute('srcset')
  picture.remove()
  loader.classList.remove('scenic')
}
