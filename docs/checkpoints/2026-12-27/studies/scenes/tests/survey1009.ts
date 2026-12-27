import {readFileSync} from 'node:fs'
import {Ground} from '../src/navigation/ground'
import {checkScenic} from './scenic'
import {directory,search} from '../src/navigation/directory'
import {scenes,scenicSearch,station} from '../src/navigation/scenic'
import {views} from '../src/core/views'
const data=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
const g=new Ground(data,[trees])
const p=directory(data),q=[...p,...scenicSearch(()=>{})]
for(const word of ['美术馆','翰雅楼','艺术学院','艺术学院入口','艺术学院大台阶','翰雅楼夜景']) console.log(word,search(p,word)[0]?.name,search(q,word).slice(0,3).map(v=>v.name))
for(const item of scenes.filter(s=>s.id.startsWith('art'))){
  const pos=station(g,item.id,views[item.id])
  if(!pos){console.log(item.id,'invalid'); continue}
  const {point:[x,z],look:[u,w]}=pos
  const a=Math.hypot(u-x,w-z)
  let y=g.at(x,z)!,b=0,c=[y],last=[x,z]
  for(let i=1;i<=300;i++){
    const r=x+(u-x)/a*i*.1,t=z+(w-z)/a*i*.1
    const h=g.at(r,t,y)
    if(h===null||Math.abs(h-y)>.28)break
    b=i*.1
    if(i%20===0)c.push(+h.toFixed(3))
    y=h
    last=[r,t]
  }
  console.log(item.id,b,last.map(t=>+t.toFixed(2)),c.join())
}
checkScenic(g,data)
