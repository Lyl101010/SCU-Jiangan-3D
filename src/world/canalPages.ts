import * as T from 'three'
import {history} from '../model/canalGardenPlan'
import {seeded} from '../core/geometry'

/** Five original line drawings to distinguish the themes in the guide.
 * No archival images, facsimiles of the panels, copied emblems or prose. */
export function folioMap(){
  const w=1536,h=216
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=history.topics.length*h
  const c=canvas.getContext('2d')!
  const paper='#ecdfc1',ochre='#b77948',red='#8e372c'
  function stroke(points:number[][],colour:string,width=2,fill=false){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    if(fill){c.fillStyle=colour;c.fill()}
    else{c.strokeStyle=colour;c.lineWidth=width;c.stroke()}
  }
  function disc(x:number,y:number,r:number,colour:string){
    c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  for(const [i,title] of history.topics.entries()){
    const rng=seeded(16771+i*799)
    const ink=['#3c6354','#745039','#555745','#406765','#6f5834'][i]
    c.save()
    c.translate(0,i*h)
    const wash=c.createLinearGradient(0,0,0,h)
    wash.addColorStop(0,'#b2a795');wash.addColorStop(.19,paper);wash.addColorStop(.78,'#f0e5cf');wash.addColorStop(1,'#c2b299')
    c.fillStyle=wash;c.fillRect(0,0,w,h)
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(23,14,w-46,h-28)
    c.strokeStyle=ochre;c.strokeRect(32,22,w-64,h-44)
    c.beginPath();c.rect(34,24,w-68,h-48);c.clip()
    for(let j=0;j<28;j++){
      const x=251+j*9.1
      stroke([[x,24],[x+48,h-24]],'#b49d7439',.86)
    }
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=ink;c.font='bold 71px "STKaiti","Kaiti SC","Noto Serif CJK SC","Songti SC",serif'
    for(const [j,glyph] of [...title].entries())c.fillText(glyph,117+j*99,116)
    c.fillStyle=red;c.fillRect(469,102,36,69)
    c.fillStyle=paper;c.font='bold 26px serif'
    c.fillText('江',487,122);c.fillText('安',487,152)
    // Ragged ink wash on the far bank and a disc above its reflection.
    disc(1220-57*i,82,38,'#be623fcc')
    for(let j=0;j<4;j++){
      const ridge=Array.from({length:101},(_,k)=>[530+10*k,117+j*13+
        (16-j)*Math.sin(.113*k+j)+7*Math.cos(.222*k+i)-rng()*9])
      stroke([...ridge,[1530,170],[530,170]],ink+'35',1,true)
    }
    for(let j=0;j<84;j++){
      const x=546+926*rng(),y=166+27*rng()
      stroke([[x,y],[x+5+rng()*69,y]],rng()>.42?ink+'72':'#fff2df93',.8+rng()*1.3)
    }
    const house=(x:number,y:number,scale:number)=>{
      c.save();c.translate(x,y);c.scale(scale,scale)
      stroke([[-93,0],[93,0],[93,-66],[-93,-66]],paper,1,true)
      for(let j=-7;j<=7;j++)stroke([[j*13,-2],[j*13,-70]],ink,4)
      for(const z of [0,-23,-44,-66])stroke([[-97,z],[97,z]],ink,5)
      stroke([[-115,-87],[-79,-79],[-61,-104],[61,-104],[79,-79],[115,-87],[89,-68],[-89,-68]],ink,2,true)
      stroke([[-67,-97],[67,-97]],ochre,4)
      c.restore()
    }
    if(i===0||i===3){
      const ul=i===0?584:633
      for(let x=ul;x<1380;x+=43){
        stroke([[x,160],[x,126],[x+15,118],[x+29,118],[x+43,126],[x+43,160]],ink,5)
        stroke([[x,112],[x,98]],ink,3)
      }
      stroke([[ul-12,113],[1406,113]],ink,8)
      stroke([[ul,100],[1406,100]],ink,3)
      if(i===3)house(1282,103,.59)
    }else if(i===1){
      for(const s of [-1,1])house(1030+s*159,166,.7)
      house(1030,166,1.12)
    }else if(i===2){
      for(let k=0;k<4;k++){
        const x=877+92*k
        stroke([[x,164],[x,70]],ink,17)
        stroke([[x-6,152],[x-6,78]],ochre,3)
      }
      for(let k=0;k<3;k++){
        c.beginPath();c.arc(923+92*k,135,44,Math.PI,2*Math.PI)
        c.lineWidth=6;c.strokeStyle=ink;c.stroke()
      }
      stroke([[833,43],[871,59],[905,56],[905,40],[1116,40],[1116,56],[1153,59],[1193,43],[1154,78],[872,78]],ink,3,true)
    }
    for(const x of i===4?[639,768,893,1017,1156,1322,1400]:[608,698,1360,1453]){
      const y=80+42*rng()
      stroke([[x-6,165],[x,y+17],[x-8,y-27]],ink,6)
      for(let j=0;j<19;j++){
        const a=47*rng()-24,b=rng()*44-25
        stroke([[x,y+45],[x+a,y+b]],ink,1.6)
        disc(x+a,y+b,3+rng()*19,(i===4&&rng()>.56?ochre:ink)+'70')
      }
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}
