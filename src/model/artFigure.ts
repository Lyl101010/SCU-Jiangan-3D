import type {Model} from './api'
import type {Vec} from '../core/types'
import {seeded} from '../core/geometry'
import {figure,ground} from './artGalleryGardenPlan'

/** A rough-hewn stone portrait on a sloping block. The photograph
 * establishes a silhouette by the shrubs, not an identity or text. */
export function stoneFigure(m:Model,detail:boolean){
  const [x,z,top]=figure
  const rng=seeded(958201),c=Math.cos(.68),s=Math.sin(.68)
  const at=(u:number,y:number,v:number):Vec=>[x+u*c-v*s,y,z+u*s+v*c]
  const ash=0xb3b0a4,pale=0xcfcabb,granite=0x74746a
  const corners=[[-.268,-.296],[.278,-.296],[.278,.27],[-.268,.27]]
  const plinth=(level:number,r:number,rise:number)=>corners.map(([u,v])=>at(u*r,level-rise*v,v*r))
  const band=(a:Vec[],b:Vec[],color:number,radius=0)=>{
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      const t=1+radius*(rng()-.5)
      m.quad(a[j],a[i],b[i],b[j],color,'stone',undefined,[t*.85,t*.84,t*1.1,t*1.1])
    }
  }
  const foot=plinth(.09,1.039,0),edge=plinth(.886,1,.61)
  band(foot,edge,ash,.14)
  const high=plinth(.944,.89,.61)
  band(edge,high,pale,.19)
  m.quad(high[3],high[2],high[1],high[0],ash)
  // Hand-sized facets around each horizontal section of the stone.
  type Row=[number,number,number,number]
  function carve(u:number,rows:Row[],color:number,n:number){
    const rings=rows.map(([y,a,b,d])=>Array.from({length:n},(_,i)=>{
      const t=2*Math.PI*i/n,r=.956+.081*rng()
      return at(u+r*a*Math.cos(t),y+.009*(rng()-.5),d+r*b*Math.sin(t))
    }))
    for(let i=1;i<rings.length;i++)band(rings[i-1],rings[i],color,.32)
    for(const k of [0,rings.length-1]){
      const p=rings[k],mid=at(u,rows[k][0],rows[k][3])
      for(let i=0;i<n;i+=2){
        const a=p[i],b=p[i+1],d=p[(i+2)%n]
        m.quad(mid,k?d:a,b,k?a:d,color)
      }
    }
  }
  const n=detail?18:10
  carve(0,[[.864,.224,.193,-.02],[1.088,.266,.162,-.067],
    [1.226,.16,.14,-.012],[1.301,.118,.103,0]],pale,n)
  // Short sections gradually change from the forehead to the cheekbones,
  // upper lip and chin. Leave a deep shadow below the brow and jaw.
  carve(0,[[1.151,.089,.098,.058],[1.219,.118,.135,.037],
    [1.271,.126,.139,.022],[1.316,.139,.151,.012],
    [1.352,.135,.127,.006],[1.376,.133,.152,.008],[1.409,.134,.145,.004],
    [1.482,.131,.14,-.009],[1.531,.114,.119,-.026],[1.566,.071,.086,-.039]],pale,n)
  carve(0,[[1.525,.036,.075,-.051],[1.584,.101,.086,-.063],[1.633,.082,.068,-.06],
    [top-.002,.027,.024,-.058]],0xb5b4a3,n)
  carve(-.006,[[.887,.059,.036,.224],[1.011,.096,.06,.193],[1.178,.116,.071,.161],
    [1.248,.123,.061,.107],[1.31,.117,.046,.055]],ash,n)
  if(detail){
    for(const dir of [-1,1]){
      const ridge=(u:number,y:number,v:number,a:number,b:number,d:number,w:number,color:number)=>
        m.beam(at(dir*u,y,v),at(dir*a,b,d),w,w,color,'stone')
      carve(dir*.132,[[1.268,.015,.016,.011],[1.324,.036,.025,.017],[1.368,.025,.027,.013],
        [1.375,.01,.011,.009]],ash,8)
      ridge(.018,1.374,.148,.071,1.381,.133,.024,pale)
      ridge(.071,1.381,.133,.111,1.368,.093,.022,pale)
      ridge(.023,1.349,.131,.078,1.348,.106,.012,0x47493d)
      ridge(.028,1.338,.134,.074,1.339,.113,.012,0x99917e)
      // Deep folds over each ear continue around the top of the head.
      for(let j=0;j<6;j++){
        const a=j*.26
        ridge(.111+.019*Math.sin(a),1.394,.009-.048*a,.115*Math.cos(a),
          1.495+.047*Math.sin(a),.097-.019*a,.012,j%2?ash:0xb7b5a2)
      }
      for(let j=0;j<8;j++){
        const u=.013*j,b=1.164+rng()*.073
        const t=u-.003+.018*rng(),v=.226-.4*u
        const col=[0xb9b7a9,0x8e8d82,0xe0dcc6,0xa9a595][j%4]
        ridge(.011,1.254+j*.003,.179,u+.032,b,v,.017,col)
        ridge(u+.032,b,v,t,1.052,.253-u*.34,.017,col)
        ridge(t,1.052,.253-u*.34,u*.61,.858+.099*rng()+u*.84,.279-u*.3,.014,col)
      }
      ridge(.024,1.254,.176,.096,1.216,.178,.013,pale)
      ridge(.145,1.171,.074,.249,.989,.015,.04,ash)
    }
    carve(0,[[1.28,.025,.018,.166],[1.3,.034,.03,.183],
      [1.321,.021,.021,.183],[1.392,.017,.017,.14]],pale,10)
  }
  for(const [u,v,r] of [[.43,.17,.104],[-.35,.32,.093],[.23,.36,.067],[.87,-.16,.138],[1.093,.14,.104]]){
    carve(u,[[.078,r,.72*r,v],[ground+.23*r,1.23*r,.92*r,v],
      [ground+.85*r,.61*r,.48*r,v-.11*r]],pale,detail?8:6)
  }
}
