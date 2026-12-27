import {thirdBays,thirdRoof,thirdShade,thirdSouth,type thirdPlan} from '../core/eastThirdPlan'
import type {Model,Surface} from './api'
import {elevation} from './residenceFace'

type Wing=ReturnType<typeof thirdPlan>
const pink=0xd4ad9c,clay=0xc89e8b,trim=0xa29e98,ivory=0xe7e7de
const metal=0x566163,shadow=0x393f43,glass=0x586468,opal=0xb1bcbb

/** BWC 1971, photos 6 and 7. The front runs from right to left in the image.
 * Preserve the narrow return next to the high bar. Nothing is added to
 * the footprint of the separate building north-west of the low wing. */
export function thirdWing(m:Model,w:Wing,detail:boolean){
  const {parts,p,yaw,width}=w
  const {low,high,start,end}=thirdRoof
  const box=(x:number,y:number,z:number,a:number,b:number,c:number,tint:number,s:Surface='metal')=>
    m.box(p(x,y,z),[a,b,c],tint,yaw,s)
  const face=(a:number,b:number,lo:number,hi:number,z:number,c:number,s:Surface='metal')=>
    m.quad(p(b,lo,z),p(a,lo,z),p(a,hi,z),p(b,hi,z),c,s)
  const shelf=(a:number,b:number,y:number,z:number,c:number)=>
    m.quad(p(b,y,0),p(b,y,z),p(a,y,z),p(a,y,0),c,'metal')
  const cheek=(x:number,lo:number,hi:number,z:number,c:number)=>
    m.quad(p(x,lo,0),p(x,lo,z),p(x,hi,z),p(x,hi,0),c,'metal')
  for(const {ring:r,u0,height:h} of parts){
    m.prism([r],0,3.18,0x897f74,'stone')
    m.prism([r],3.18,h-3.26,pink,'residenceTile')
    m.prism([r],h-.08,.08,0xaca9a1,'roof')
    // The oblique shot shows a dark rim over a slim opening on the return.
    if(u0===start){
      const side=elevation(m,r[0],r[1])
      side.face(2.99,10.51,.03,1.68,.68,shadow,'darkGlass')
      side.face(side.w/2,high-.19,.045,side.w,.325,trim,'metal')
      if(detail){
        side.box(2.17,11.14,.11,2.96,.118,.26,metal,'metal')
        side.face(2.99,10.51,.057,.067,.68,metal,'metal')
        side.box(.82,(high+low)/2,.109,.12,high-low,.124,ivory,'metal')
      }
    }
    // Only the two gaps between the earlier dormitories have rear bays.
    const rear=elevation(m,r[1],r[2])
    const n=Math.round(rear.w/4.4),pitch=rear.w/n
    for(let i=0;i<n;i++){
      const x=(i+.5)*pitch,u=x+u0
      if(u<20.6||u>37.4&&u<54.8)continue
      for(const y of [1.69,5.31,8.27]){
        rear.face(x,y,.048,pitch*.62,1.69,glass,'darkGlass')
        if(detail){
          rear.face(x,y,.068,.064,1.69,metal,'metal')
          rear.face(x,y-.86,.092,pitch*.66,.078,ivory,'metal')
        }
      }
    }
  }

  // The square surround wraps a narrow glazed casement and a bank of
  // pale louvres. Three on the tall return, two in the shallow centre.
  function casement(x:number,lo:number,span:number,louvres=true){
    const a=x-span/2,b=x+span/2,hi=lo+3.08,y=lo+.96
    face(a,b,lo,hi,.046,glass,'darkGlass')
    if(louvres)face(a,b,lo,y,.062,0xc1c4c0,'metal')
    for(const [l,r] of [[a,a+.17],[b-.17,b]])face(l,r,lo,hi,.217,ivory)
    for(const h of [lo,hi-.16])face(a+.17,b-.17,h,h+.16,.217,ivory)
    if(!detail)return
    for(const u of [a,b])cheek(u,lo,hi,.217,trim)
    for(const u of [a+.17,b-.17])cheek(u,lo+.16,hi-.16,.217,0x878d8c)
    for(const h of [lo,hi,lo+.16,hi-.16])shelf(a,b,h,.217,h===hi?ivory:trim)
    if(!louvres){
      face(a+.17,b-.17,hi-.4,hi-.33,.087,metal)
      return
    }
    for(const u of [x-span*.17,x+span*.17])face(u-.034,u+.034,y,hi-.16,.084,metal)
    for(const h of [y,hi-.70])face(a+.17,b-.17,h,h+.064,.094,metal)
    for(let i=0;i<5;i++){
      const h=lo+.214+i*.152
      m.quad(p(b-.17,h,.182),p(a+.17,h,.182),p(a+.17,h+.102,.083),p(b-.17,h+.102,.083),ivory,'metal')
    }
  }
  for(const x of [40.37,33.59])casement(x,4.74,2.66)
  casement(40.37,8.37,2.66)
  for(const x of [16.99,20.75])casement(x,4.74,2.58)
  for(const u of [start+.243,end-.243])face(u-.243,u+.243,3.18,high-.48,.076,trim,'stone')
  face(start,end,high-.48,high,.076,trim,'stone')
  box((start+end)/2,high+.493,-.232,end-start,.112,.132,shadow)
  for(let i=0;i<5;i++)box(start+.25+(end-start-.5)*i/4,high+.241,-.232,.049,.497,.054,metal)
  if(detail){
    for(const u of [start,end])cheek(u,low,high,.076,trim)
    shelf(start,end,high,.076,ivory)
    for(const u of [15.19,22.56])box(u,6.65,.054,.115,6.96,.173,clay,'residenceTile')
  }

  // Long, vertically shaded windows. The light upper transom crosses
  // all the clear panes. The fins stand in front of the metal grid.
  function ribbon(a:number,b:number,count:number,lo=4.11,hi=8.88){
    face(a,b,lo,hi,.049,glass,'darkGlass')
    face(a,b,hi-1.15,hi,.072,opal,'glass')
    if(detail){
      for(const u of [a,b])cheek(u,lo,hi,.153,clay)
      for(const h of [lo,hi])shelf(a,b,h,.158,trim)
      for(const y of [lo+1.16,(lo+hi)/2,hi-1.15,hi-.6])face(a,b,y,y+.068,.09,metal)
      if(count>2)for(const s of [.25,.75]){
        const u=a+(b-a)*s
        face(u-.039,u+.039,lo,hi,.089,metal)
      }
    }
    for(let i=0;i<count;i++){
      const u=a+(b-a)*(i+1)/(count+1)
      face(u-.056,u+.056,lo,hi,.266,0xc4c2a5)
      if(detail)for(const dx of [-.056,.056])cheek(u+dx,lo,hi,.266,0x9b9e8a)
    }
  }
  for(const [a,b,n] of [[2.06,4.69,4],[5.45,6.40,2],[8.31,10.96,4],[12.03,14.72,5],
    [23.79,26.61,4],[27.86,30.19,3],[43.36,44.52,2],[45.35,48.08,4],[48.78,49.86,2]])
    ribbon(a,b,n)
  // Two common windows link the right edge of photo 7 to the left
  // edge of photo 6. Farther to the south the tall windows step up.
  ribbon(51.91,54.50,4)
  ribbon(55.63,58.25,5)
  const south=thirdSouth
  face(south.start,south.end,3.18,7.92,.037,0x928f89,'stone')
  face(south.start,south.end,7.78,7.92,.12,metal)
  for(const [a,b,n] of [[59.40,60.24,2],[61.27,62.58,3],[63.80,66.38,4],
    [67.46,69.76,4],[70.94,72.23,2],[73.45,75.91,4]])ribbon(a,b,n,8.37,12.42)
  for(let i=0;i<4;i++)casement(south.start+2.17+i*4.09,4.61,2.66,false)
  if(detail){
    const side=elevation(m,w.q(south.start),w.q(south.start,-7.11))
    side.box(1.04,(low+south.high)/2,.102,.12,south.high-low,.134,ivory,'metal')
    side.box(2.93,11.24,.11,2.56,.132,.25,metal,'metal')
    side.face(3.3,10.57,.038,1.68,.8,shadow,'darkGlass')
  }
  // The end beyond the left edge of photo 7 remains an estimate.
  const interval=(width-south.end)/3
  for(let i=0;i<3;i++){
    const x=south.end+.46+i*interval
    ribbon(x,x+2.59,4)
    ribbon(x+3.31,x+5.93,5)
    ribbon(x+6.65,x+7.60,2)
  }

  // No shop names. Only the shadow line below the historical fascia,
  // its support frame, and glazing set behind the piers are represented.
  const bays=thirdBays(width),pitch=width/bays
  for(let j=0;j<bays;j++){
    const a=j*pitch+.28,b=(j+1)*pitch-.28,x=(a+b)/2
    // The moving camera draws the simpler mesh. Both tiers need the same
    // pane extents, street coordinates, transoms and vertical glazing bars.
    // The complete pane uses true street distances for both axes. The
    // reflected view continues across transoms, posts and the next pane.
    m.quad(p(b,.19,.045),p(a,.19,.045),p(a,3.05,.045),p(b,3.05,.045),
      0x698189,'thirdGlass',[b,.19,a,3.05])
    for(const u of [a-.084,b+.084]){
      face(u-.092,u+.092,.10,3.17,.176,0xb8ab99,'stone')
      if(detail)for(const dx of [-.092,.092])cheek(u+dx,.10,3.17,.176,0x786d60)
    }
    for(const u of [x-pitch*.217,x,x+pitch*.217])face(u-.038,u+.038,.19,3.05,.108,metal)
    face(a,b,2.398,2.47,.119,metal)
    face(a,b,.12,.22,.139,trim,'stone')
  }
  const {start:a,end:b,lower,upper,depth}=thirdShade
  const x=(a+b)/2
  box(x,upper-.083,depth/2,b-a,.166,depth,0x888b83)
  box(x,upper-.18,depth-.052,b-a,.182,.106,0x5b625f)
  if(detail){
    for(let i=0;i<=8;i++)box(a+.13+i*(b-a-.26)/8,lower+.056,depth*.46,.085,.112,depth*.96,metal)
    face(a,b,upper-.06,upper-.022,depth+.007,ivory)
  }
}
