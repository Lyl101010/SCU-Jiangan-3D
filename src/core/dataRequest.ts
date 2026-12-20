// The same versioned GET can recover from a transient connection or Pages
// gateway failure. Never retry an invalid file, a denial or a cancelled tile.
const transient=new Set([408,500,502,503,504])
const pause=360
const maxWait=2000
function delay(header:string|null){
  if(!header)return pause
  const value=header.trim()
  const ms=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-Date.now()
  // If the server asks us to wait longer than the startup budget for one
  // retry, leave the normal fallback available instead of retrying early.
  return Number.isFinite(ms)&&ms<=maxWait?Math.max(pause,ms):null
}
function after(ms:number,signal?:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    if(signal?.aborted)return reject(signal.reason)
    const abort=()=>{
      clearTimeout(timer)
      reject(signal!.reason)
    }
    const timer=setTimeout(()=>{
      signal?.removeEventListener('abort',abort)
      resolve()
    },ms)
    signal?.addEventListener('abort',abort,{once:true})
  })
}

export async function requestData<T>(url:string,file:string,signal?:AbortSignal,priority:RequestPriority='auto'):Promise<T>{
  const decode=(r:Response):Promise<T>=>{
    if(!r.ok)throw new Error(file+' 加载失败 ('+r.status+')')
    return r.json()
  }
  if(signal?.aborted)throw signal.reason
  let wait=pause
  try{
    const r=await fetch(url,{signal,priority})
    const retry=transient.has(r.status)?delay(r.headers.get('Retry-After')):null
    if(retry===null)return await decode(r)
    wait=retry
    // Do not hold the error page while waiting to retry.
    void r.body?.cancel().catch(()=>{})
  }catch(error){
    if(signal?.aborted||!(error instanceof TypeError))throw error
  }
  await after(wait,signal)
  if(signal?.aborted)throw signal.reason
  return decode(await fetch(url,{signal,priority,cache:'reload'}))
}
