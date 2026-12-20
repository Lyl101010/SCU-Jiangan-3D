import type { Pass,Site } from './placeFrame'
import { poolLevel } from '../core/elevation'
import { southLevel } from './southGatePlan'

const cap=1.786,signX=.632,signY=1.039
const panelTints=[0x92533b,0x945740,0xa56648,0x9a5b40,0x985739,0x8a4d36,0x995c45]
/** Across the front from east to west. The outer face of the middle
 * stone course is at v = 0. The pool lies behind it at negative v. */
export function fountainWall({m,detail}:Pass,f:Site,width:number){
  const {p,box,barrier,volume}=f
  barrier(0,0,width+.068,.88,cap)
  // The projection over water is outside the pedestrian area. Keep a
  // low-flying observer clear of both faces of the coping.
  volume(0,-.574,width+.16,.516,poolLevel,cap)
  if(!m)return
  const bottom=poolLevel-.08
  // Bond courses, granite foot, thin shadow lines below each overhang.
  box(0,(bottom+.583)/2,-.332,width,.583-bottom,.708,detail?0x64605b:0x8a8177)
  box(0,.722,-.35,width+.064,.279,.831,0x8a4b36)
  box(0,1.169,-.363,width-.066,.629,.678,detail?0x674939:0x97583f)
  box(0,1.53,-.356,width+.06,.115,.792,0x824830)
  box(0,1.655,-.355,width+.134,.144,.88,0xa76b4e)
  box(0,1.751,-.357,width+.158,.07,.906,0xcb9472)
  box(signX,signY,.097,.904,.624,.05,0x185290,'metal')
  if(!detail)return

  box(0,.113,-.346,width+.018,.093,.764,0x494441)
  box(0,.571,-.353,width+.056,.058,.804,0x50362d)
  box(0,.852,-.351,width+.062,.048,.848,0xb57a5c)
  box(0,1.464,-.358,width+.018,.054,.761,0x573526)
  box(0,1.58,-.357,width+.115,.032,.86,0x60382b)
  box(0,1.71,-.355,width+.154,.026,.902,0xd4a281)
  // Both end stones are cut to length. The offset and pitch come from
  // nine joints visible on either side of the blue panel.
  const edges=[-width/2+.018,...Array.from({length:50},(_,i)=>(i-25)*.643+.204),width/2-.018]
  for(let i=1;i<edges.length;i++){
    const x=(edges[i-1]+edges[i])/2,span=edges[i]-edges[i-1]
    const color=panelTints[(i*17+Math.floor(i/3))%panelTints.length]
    box(x,1.159,-.362,span-.014,.57,.724,color)
    if(i%2===0||i===edges.length-1){
      const left=edges[i===edges.length-1?i-1:i-2],right=edges[i]
      const tone=[0x958a7c,0x877e75,0x8c837e,0x91877e][(i>>1)%4]
      box((left+right)/2,.34,-.334,right-left-.014,.438,.744,tone)
    }
    if(i===edges.length-1)break
    box(edges[i],.72,-.354,.012,.209,.852,0x5e3b30)
    box(edges[i],1.663,-.356,.012,.245,.912,0x755341)
  }
  // Applied enamel panel. Wording is illustrative, see docs/FOUNTAIN.md.
  box(signX,signY,.078,.932,.65,.017,0x333c48,'metal')
  for(const s of [-1,1]){
    box(signX+s*.43,signY,.124,.009,.582,.005,0xcbe1ec,'metal')
    box(signX,signY+s*.287,.124,.866,.009,.005,0xcbe1ec,'metal')
    for(const t of [-1,1])box(signX+s*.406,signY+t*.264,.128,.018,.016,.011,0x8c999c,'metal')
  }
  m.sign('池内湿滑\n请勿入内',p(signX,signY,.133),.758,.485,f.yaw,0xe7f1f5,'sans-serif')
  plazaBands(f,width)
}

function plazaBands({box}:Site,width:number){
  // Inlaid courses and two flush pale inserts on the pedestrian side.
  // These have no raised collision hull, the continuous slab is walkable.
  const span=width+4.388
  box(0,southLevel+.002,5.76,span,.014,.291,0xb7816c)
  box(0,southLevel+.001,11.68,span,.014,.066,0x514843,'metal')
  for(const sign of [-1,1]){
    box(0,southLevel+.004,11.68+sign*.051,span,.017,.027,0xa19381,'metal')
    const x=3.602*sign-.084
    box(x,southLevel+.002,11.486,2.09,.014,.284,0x908c80,'metal')
    box(x,southLevel+.009,11.486,1.934,.014,.205,0x738481,'metal')
    box(x,southLevel+.016,11.486,1.868,.011,.146,0xabc5bc,'metal')
  }
}
