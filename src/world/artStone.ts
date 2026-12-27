// Pale, split-face blocks on the art stair. Pack mixed sizes into a
// repeating grid, then weather each face and break up the grout edges.
// No image samples, downloaded maps or per-frame work.
export function artStone(ctx:CanvasRenderingContext2D,n:number,rand:()=>number){
  const cells=32,unit=n/cells
  const used=new Uint8Array(cells*cells)
  const pixels=ctx.createImageData(n,n),p=pixels.data
  const field=(width:number)=>{
    const grid=Float32Array.from({length:width*width},()=>rand()-.5)
    return (x:number,y:number)=>{
      const a=x*width/n,b=y*width/n,i=Math.floor(a),j=Math.floor(b)
      const s=j*width,t=(j+1)%width*width,k=(i+1)%width
      const u=a-i,v=b-j
      return (grid[s+i]*(1-u)+grid[s+k]*u)*(1-v)+(grid[t+i]*(1-u)+grid[t+k]*u)*v
    }
  }
  const cloud=field(7),split=field(55),grain=field(169)
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const open=(u:number,v:number)=>u<cells&&v<cells&&!used[u+v*cells]
    if(!open(i,j))continue
    let w=1,h=1
    const length=rand()
    if(length<.68&&open(i+1,j)){
      w=length<.19&&open(i+2,j)?3:2
    }
    if(rand()<(w===1?.53:.33)){
      h=2
      for(let u=0;u<w;u++)if(!open(i+u,j+1))h=1
    }
    for(let v=0;v<h;v++)used.fill(1,i+(j+v)*cells,i+w+(j+v)*cells)
    const value=197+rand()*43,ochre=rand()*19-10
    for(let y=j*unit;y<(j+h)*unit;y++)for(let x=i*unit;x<(i+w)*unit;x++){
      const offset=(x+n*y)*4
      const dx=x+.5-i*unit,dy=y+.5-j*unit
      const s=split(x,y),g=grain(x,y),r=rand()-.5
      const a=Math.min(dx,dy),b=Math.min(w*unit-dx,h*unit-dy)
      const join=Math.min(a,b)+.78*r+.82*g+.74*s
      const light=join<.61?-42:join<2.17?(a<b?22:-20):0
      const c=value+light+29*cloud(x,y)+38*s+42*g+35*r
      p[offset]=c+ochre*.46
      p[offset+1]=c
      p[offset+2]=c-ochre
      p[offset+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
}
