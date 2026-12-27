/** Check the links people use to enter a specific view of the published campus.
 * An unknown place, scene or shot can still return HTTP 200 and open home.
 * Only the active guide and index are checked. Keep historic handoffs intact.
 */
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {views} from '../src/core/views'
import {placeId,type Place} from '../src/navigation/directory'
import {sceneSettings} from '../src/navigation/scenic'

export function checkGuide(places:readonly Place[]){
  const ids=new Set(places.map(p=>p.id))
  const campus='https://lyl101010.github.io/SCU-Jiangan-3D/'
  const keys=new Set(['place','scene','shot','from','to','mode','weather','season','quality','flat','white'])
  const targets=new Set<string>()
  let checked=0,files=0
  for(const page of ['README.md','docs/SCREENSHOTS.md','BUILDING_STATUS.md']){
    const source=readFileSync(page,'utf8')
    for(const [,href] of source.matchAll(/\]\(([^\s)]+)\)/g)){
      const context=page+' → '+href
      if(!href.startsWith('https://lyl101010.github.io/')){
        if(!/^(?:\w+:|#|\/\/)/.test(href)){
          const path=resolve(dirname(page),decodeURIComponent(href.split(/[?#]/)[0]))
          assert(existsSync(path),context)
          files++
        }
        continue
      }
      assert(href.startsWith(campus),context)
      const {searchParams:q,pathname}=new URL(href.replaceAll('&amp;','&'))
      assert.equal(pathname,new URL(campus).pathname,context)
      q.forEach((value,key)=>{
        assert(keys.has(key)&&q.getAll(key).length===1,context)
        if(key!=='white'&&key!=='flat')assert(value,context)
      })
      const {scene,preset,weather,season}=sceneSettings(q)
      if(q.has('scene'))assert.equal(scene?.id,q.get('scene'),context)
      if(q.has('shot'))assert.equal(preset,q.get('shot'),context)
      if(preset)assert(Object.hasOwn(views,preset),context)
      if(q.has('weather'))assert.equal(weather,q.get('weather'),context)
      if(q.has('season'))assert.equal(season,q.get('season'),context)
      if(q.has('mode'))assert(['walk','tour'].includes(q.get('mode')!),context)
      if(q.has('quality'))assert(['low','medium','high'].includes(q.get('quality')!),context)
      assert.equal(q.has('from'),q.has('to'),context)
      for(const key of ['place','from','to']){
        if(q.has(key))assert(ids.has(placeId(q.get(key))),context)
      }
      targets.add(href)
      checked++
    }
  }
  console.log('Guide',checked,'links to',targets.size,'campus URLs and',files,'local references')
}
