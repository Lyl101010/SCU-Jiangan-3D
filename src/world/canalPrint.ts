import * as T from 'three'
import {seeded} from '../core/geometry'

// Three original ink studies for the virtual campus. The aerial shows
// pale boards and a dark band but cannot resolve the material on display.
// Generate the strip only when walking near it, and never request images.
export function canalPrint(samples:number){
  const canvas=document.createElement('canvas')
  canvas.width=1536
  canvas.height=160
  const g=canvas.getContext('2d')!
  const rnd=seeded(1684)
  const ink='#164e61',shade='#457f89',paper='#f9f5e4',ochre='#c88053'
  const wash='#c2d6cf',sky='#86bcce'
  function r(col:string,x:number,y:number,w:number,h:number){
    g.fillStyle=col;g.fillRect(x,y,w,h)
  }
  function ellipse(col:string,x:number,y:number,w:number,h:number){
    g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
  }
  function stroke(col:string,points:number[][],width=1){
    g.beginPath();g.strokeStyle=col;g.lineWidth=width
    for(const [x,y] of points)g.lineTo(x,y)
    g.stroke()
  }
  function trees(x0:number,x1:number,h:number,n:number,base=122){
    for(let i=0;i<n;i++){
      const x=x0+(x1-x0)*rnd(),s=h*(.38+rnd()*.63)
      const c=rnd()>.45?ink:shade
      r(c,x-.7,base-s*.8,1.4,s*.8)
      ellipse(c,x,base-s*.63,s*.19,s*.36)
      ellipse(c,x+s*.17,base-s*.57,s*.12,s*.23)
      stroke(wash,[[x,base-2],[x-.36,base-s*.8]],.67)
    }
  }
  for(let i=0;i<3;i++){
    g.save()
    g.translate(i*512,0)
    r(paper,0,0,512,160)
    g.beginPath();g.rect(7,7,498,146);g.clip()
    const grad=g.createLinearGradient(0,7,0,128)
    grad.addColorStop(0,sky);grad.addColorStop(1,'#e0ebe3')
    g.fillStyle=grad;g.fillRect(0,0,512,160)
    ellipse(paper,[351,102,395][i],53,24,24)
    for(let j=0;j<13;j++)ellipse(paper,rnd()*512,14+rnd()*45,6+rnd()*34,.5+rnd())
    for(let j=0;j<21;j++){
      const x=rnd()*512,y=92-14*rnd(),w=12+29*rnd()
      r(wash,x,y,w,35);r(sky,x,y+3,w,2)
    }
    if(i===0){
      // Long Bridge over Mingyuan Lake, seen from its western bank.
      trees(0,182,42,37,101)
      trees(323,512,40,35,101)
      r(shade,0,101,512,66)
      for(let j=0;j<130;j++)r(j%4?sky:paper,rnd()*521,102+rnd()*60,2+15*rnd(),.4+rnd())
      for(let j=-1;j<12;j++){
        const x=6+47*j,y=94+.042*x
        r(ink,x,y,7,26)
        r(wash,x+1,y,3,17)
        for(let k=0;k<5;k++)r(ink,x+k*9.4,y-12+k*.39,1.8,12)
        if(j%2){
          r(ink,x+2,y-37,1.4,36)
          ellipse(ochre,x+2,y-38,2.8,2.6)
        }
      }
      for(const [y,c,w] of [[82,ink,1.6],[90,ink,1],[96,ink,5],[94,paper,2.5]] as const)
        stroke(c,[[0,y],[512,y+21.5]],w)
      trees(0,49,63,9,155)
    }else if(i===1){
      // Cylindrical library windows and recessed portal.
      r(shade,112,50,85,73)
      r(paper,129,42,240,81)
      r(ochre,142,51,212,58)
      for(const [x,w,y] of [[258,48,41],[201,47,57],[310,41,56]]){
        r(ink,x-w,y,w*2,52)
        ellipse(ink,x,y+52,w,6)
        for(let j=1;j<23;j++){
          const f=Math.cos(Math.PI*j/23)
          const a=x+w*f,d=6*Math.sqrt(1-f*f)
          r(f<-.32?shade:sky,a,y+d,1.8,51)
        }
        for(let j=0;j<=5;j++){
          g.beginPath();g.strokeStyle=wash
          g.ellipse(x,y+j*10,w,6,0,0,Math.PI);g.stroke()
        }
        ellipse(paper,x,y,w,6)
      }
      r(paper,207,92,157,31);r(ink,239,102,82,20);r(ochre,236,99,89,3)
      for(let j=0;j<7;j++)r(wash,246+j*11,103,1,18)
      r(shade,0,123,512,46)
      for(const y of [125,128,133,140,151])r(paper,0,y,512,1.3)
      trees(10,146,41,15);trees(364,501,34,14)
    }else{
      // The eastern triple arch.
      r(shade,0,122,512,42)
      for(const x of [109,171,200,312,341,403])stroke(wash,[[256+(x-256)*.69,121],[x,159]],1.3)
      for(const [x,w,y] of [[196,20,88],[256,22,78],[316,20,88]]){
        r(ink,x-31,50,62,y-50)
        ellipse(wash,x,y,w,w)
        r(shade,x-31,y,31-w,34);r(ink,x+w,y,31-w,34)
        r(paper,x-w,y,2,34)
        g.beginPath();g.strokeStyle=paper;g.lineWidth=1.5
        g.arc(x,y,w,Math.PI,2*Math.PI);g.stroke()
      }
      r(ochre,158,47,196,5);r(ink,164,42,184,5)
      r(ink,218,31,76,15);r(ochre,213,28,86,4)
      for(const x of [163,220,292,344])r(ink,x,x<210||x>300?38:22,5,14)
      trees(0,143,96,18);trees(365,510,91,19)
    }
    g.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=samples
  const material=new T.MeshLambertMaterial({name:'canalPrint',map,vertexColors:true})
  material.userData.local=true
  return material
}
