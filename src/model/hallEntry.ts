import type {Model} from './api'
import {wall,type Face} from './wingFrame'
import {hallFrame as axis,hallBay} from './auditoriumPlan'

const {length,sill,head,windowStart,turn,doorLeft,doorRight}=hallBay
const pitch=(head-sill)/16
const jamb=0x31454c, cover=0x45606a, cap=0x6d858a, trim=0xb3bcbb

/** The side door is below part of the second bay. Do not run the two
 * lowest rails through it. The seven narrower bays turn towards the trees. */
function curtain(face:Face,detail:boolean,side:boolean){
  const {w,box,panel}=face
  const grid=side?[windowStart,doorLeft-.08,doorRight+.08,w-9.75,w-7.29,w-4.63,w-1.88,w]
    :[0,1.02,2.08,3.14,4.08,5.07,6.2,w]
  const lo=grid[0]
  box(lo,w,.021,sill-.09,-.052,.227,0xb4b1a8,'mosaic')
  box(lo,w,sill-.094,sill,-.05,.253,0xd8d5ca)
  for(let i=0;i<grid.length-1;i++){
    const a=grid[i],b=grid[i+1],door=side&&i===1
    panel(a,b,door?sill+2.58:sill,head,.11,
      (side?[0x76969e,0x7f9da3,0x70929e,0x71949f,0x7193a0,0x7c99a1,0x7396a1]:
        [0x6c8589,0x6e888d,0x657e84,0x70878c,0x71898e,0x647f87,0x768d91])[i],'atriumGlass')
  }
  for(const [index,x] of grid.entries()){
    // The projecting outer corner covers the meeting edges of both planes.
    if(index===0&&!side)continue
    const width=x===w&&side?.058:.044
    if(detail){
      box(x-width,x+width,sill,head,-.023,.184,jamb,'metal')
      panel(x-width+.008,x+width-.008,sill,head,.19,cover)
      panel(x+width-.015,x+width-.004,sill,head,.191,cap)
    }else panel(x-width,x+width,sill,head,.18,jamb)
  }
  for(let j=0;j<=16;j++){
    const y=sill+j*pitch
    const band=(a:number,b:number)=>{
      const rim=j===16||!j
      const half=rim?.047:.032
      if(detail){
        box(a,b,y-half,y+half,.087,.16,jamb,'metal')
        panel(a,b,y-.017,y+.024,.166,j===16?jamb:cover)
        if(j<8)panel(a,b,y+.011,y+.023,.168,0x718890)
      }else panel(a,b,y-half,y+half,.155,jamb)
    }
    if(side&&j<3){
      band(lo,grid[1])
      band(grid[2],w)
    }else band(lo,w)
  }
}

function entrance(f:Face,detail:boolean){
  const {box,panel}=f
  const a=doorLeft,b=doorRight,c=(a+b)/2
  const top=sill+2.59,handle=sill+1.09
  panel(a,b,sill,top,.058,0x506765,'atriumGlass')
  for(const x of [a,b])box(x-.078,x+.078,sill,top,-.06,.218,0x374549,'metal')
  box(a-.08,b+.08,top-.062,top+.092,-.05,.216,trim,'metal')
  box(a,b,sill,sill+.048,.065,.268,0x838d91,'metal')
  box(c-.413,c+.413,top+.006,top+.277,.159,.247,0x2275b5,'metal')
  // The lettering is illegible in the public view. Retain only the plate.
  panel(c-.39,c+.39,top+.222,top+.249,.25,0x6fa3c0)
  panel(a,b,sill+.977,sill+1.061,.082,0xf39b46)
  box(c-.018,c+.018,sill,top,.068,.086,0x475456,'metal')
  if(!detail)return
  for(const x of [c-.119,c+.119]){
    box(x-.024,x+.024,handle-.39,handle+.39,.17,.219,trim,'metal')
    for(const y of [handle-.34,handle+.34])
      box(x-.023,x+.023,y-.019,y+.019,.055,.213,0x8e9a9c,'metal')
    panel(x+.007,x+.017,handle-.39,handle+.39,.224,0xd1d6ce)
  }
}

function tower(f:Face,detail:boolean){
  const {box,panel}=f
  const x=windowStart
  box(-.014,3.37,.018,17.83,-2.66,.087,0xf2d373,'facingPanel')
  box(3.32,x,.021,21.56,-4.84,.126,0xe3e0d6,'facingPanel')
  box(3.26,x+.058,21.54,21.78,-4.89,.184,0xd5d3c7,'roof')
  panel(3.315,x,.05,.38,.131,0xb6ada0,'mosaic')
  box(x-.018,x+.061,18.285,19.18,-2.81,-1.23,0x495557,'darkGlass')
  if(!detail)return
  for(const d of [-2.82,-2,-1.22])box(x,x+.082,18.249,19.224,d-.03,d+.03,0x7d8784,'metal')
  box(x,x+.152,18.205,18.27,-2.87,-1.188,0xa29888)
  panel(3.335,x,21.437,21.478,.13,0x978f82)
}

/** Two round silver piers separate the lobby and the deeper rear wall. */
function piers(f:Face,detail:boolean){
  const {box,p,m}=f
  box(turn,9.52,.065,head,-.08,.047,0xb1b4af,'facingPanel')
  for(const x of [7.82,9.21]){
    box(x-.374,x+.374,.035,.38,-.08,.458,0xc7c4b7,'mosaic')
    m.cylinder(p(x,(.38+head)/2,.117),.314,head-.38,trim,'metal',.314,detail?14:8)
    if(detail)for(let i=0;i<8;i++)
      m.cylinder(p(x,sill+2*pitch*i,.117),.32,.029,0x637276,'metal',.32,14)
  }
}

export function hallEntry(m:Model,detail:boolean){
  const corner=axis.q(178.36,-27.24)
  const side=wall(m,axis.q(170.65,-2.5),corner)
  const end=wall(m,corner,hallBay.returnFace.q(turn,0))
  tower(side,detail)
  curtain(side,detail,true)
  curtain(end,detail,false)
  entrance(side,detail)
  piers(end,detail)
  // A thin diagonal cap seals the miter even in the distant model.
  const base=wall(m,side.q(length-.019,.226),end.q(.019,.226))
  base.box(0,base.w,.02,sill,-.111,.017,0xb9b7ab,'mosaic')
  const outer=wall(m,side.q(length-.036,.18),end.q(.036,.18))
  outer.box(0,outer.w,sill,head,-.091,.015,0x2c4147,'metal')
}
