import assert from 'node:assert/strict'
import {requestData} from '../src/core/dataRequest'

/** In-memory responses only. The browser test separately checks the
 * versioned URL, recovery UI and region that receives the retried tile. */
export async function checkDataRequest(){
  const native=globalThis.fetch
  const counts=new Map<string,number>()
  const retryCodes=new Set(['408','500','502','503','504','lost','stream','twice'])
  const calls:string[]=[]
  try{
    globalThis.fetch=async(url,init)=>{
      const key=String(url)
      const n=(counts.get(key)??0)+1
      counts.set(key,n)
      assert.ok(n<=2)
      assert.equal(init?.priority,'low')
      if(n===2){
        assert.ok(retryCodes.has(key),'unexpected retry '+key)
        assert.equal(init?.cache,'reload')
        calls.push(key)
        if(key==='twice')return new Response('',{status:503})
        return Response.json({key})
      }
      if(key==='ok')return Response.json({key})
      if(key==='json')return new Response('not json')
      if(key==='lost')throw new TypeError('failed to fetch')
      if(key==='stream')return new Response(new ReadableStream({start(c){c.error(new TypeError('interrupted'))}}))
      if(key==='busy')return new Response('',{status:503,headers:{'Retry-After':'120'}})
      return new Response('temporary',{status:Number(key)||503})
    }
    const get=(name:string,signal?:AbortSignal)=>requestData(name,'test.json',signal,'low')
    const pre=new AbortController()
    pre.abort()
    await assert.rejects(get('pre',pre.signal),{name:'AbortError'})
    assert.equal(counts.has('pre'),false)
    const leave=new AbortController()
    const stopped=assert.rejects(get('leaving',leave.signal),{name:'AbortError'})
    setTimeout(()=>leave.abort(),30)
    await Promise.all([...retryCodes,'ok','401','403','404','429','json','busy'].map(async key=>{
      if(key==='twice'||key==='busy')await assert.rejects(get(key),/503/)
      else if(key==='json')await assert.rejects(get(key),SyntaxError)
      else if(retryCodes.has(key)||key==='ok')assert.deepEqual(await get(key),{key})
      else await assert.rejects(get(key),new RegExp(key))
      assert.equal(counts.get(key),retryCodes.has(key)?2:1)
    }))
    await stopped
    assert.equal(counts.get('leaving'),1)
    assert.deepEqual(new Set(calls),retryCodes)
    console.log('Data requests',counts.size,'scenarios, pre-abort, leave, bounded retry, permanent errors')
  }finally{
    globalThis.fetch=native
  }
}
