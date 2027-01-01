// Shared by the native plaza editor and its wallet-free preview. Keep paving
// IDs as the sole input. One texture pixel is two world pixels.
function paintMarketLanes(c,stones){
  let layer=paintMarketLanes.cache
  if(!layer){
    const canvas=document.createElement('canvas')
    canvas.width=1620;canvas.height=760
    const kernel=[]
    for(let y=-9;y<=9;y++)for(let x=-16;x<=16;x++){
      const f=1-x*x/256-y*y/81
      if(f>0)kernel.push([x,y,Math.round(255*f*f)])
    }
    layer=paintMarketLanes.cache={canvas,ctx:canvas.getContext('2d'),kernel,previous:new Set()}
  }
  const {canvas,ctx,kernel,previous}=layer
  const center=id=>{
    const row=Math.floor(id/100)
    return [Math.round((id%100*37+row%2*18)/2),Math.round(row*9.5)-100]
  }
  let left=canvas.width,right=0,top=canvas.height,bottom=0
  function dirty(id){
    const [x,y]=center(id)
    // One extra ring accounts for the change from a lone slab to a path.
    left=Math.min(left,x-32);right=Math.max(right,x+33)
    top=Math.min(top,y-18);bottom=Math.max(bottom,y+19)
  }
  for(const id of previous)if(!stones.has(id))dirty(id)
  for(const id of stones)if(!previous.has(id))dirty(id)
  if(right>left){
    layer.previous=new Set(stones)
    redraw(Math.max(0,left),Math.max(0,top),Math.min(canvas.width,right),Math.min(canvas.height,bottom))
  }
  if(!stones.size)return
  c.save()
  c.imageSmoothingEnabled=false
  c.drawImage(canvas,0,200,3240,1520)
  c.restore()

  function hash(x,y){
    let a=Math.imul(x+617,1597334677)^Math.imul(y+41,3812015801)
    a=Math.imul(a^a>>>15,2246822519)
    return (a^a>>>13)>>>0
  }
  function redraw(x0,y0,x1,y1){
    const w=x1-x0,h=y1-y0
    const pixels=ctx.createImageData(w,h),data=new Uint32Array(pixels.data.buffer)
    const coverage=new Uint16Array(data.length)
    const cells=[]
    // Integer addition is order independent, including after a saved plan is
    // reconstructed from a delta or from a sorted list of individual IDs.
    for(const id of stones){
      const [x,y]=center(id)
      if(x<x0-16||x>=x1+16||y<y0-9||y>=y1+9)continue
      cells.push(id)
      for(const [dx,dy,value] of kernel){
        const u=x+dx-x0,v=y+dy-y0
        if(u>=0&&u<w&&v>=0&&v<h)coverage[u+v*w]+=value
      }
    }
    for(let i=0;i<data.length;i++){
      if(coverage[i]<36)continue
      const x=x0+i%w,y=y0+Math.floor(i/w),grain=hash(x,y)
      const patch=hash(x>>2,y>>1),clump=hash(x>>1,y>>1)
      const density=coverage[i]+(patch&63)+(clump&31)+(grain&31)-64
      if(density<56)continue
      // Packed ABGR. The broken, translucent edge lets the original earth
      // and grass show through, including beside the fountain and bridge.
      if(density<96){
        data[i]=patch%7===0?0x9065959c:0x69426b97
      }else{
        const shade=((patch>>>8)&7)+(grain&3)+((hash(x>>4,y>>3)>>>5)&7)-10
        const base=density<140?0x695886bd:density<195?0x985d8dc0:0xc16495c7
        data[i]=base+shade*0x010101
      }
    }
    ctx.putImageData(pixels,x0,y0)
    ctx.save()
    ctx.beginPath();ctx.rect(x0,y0,w,h);ctx.clip()
    const dot=(x,y,a,b,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,a,b)}
    function chip(x,y,width,height,seed){
      const face=['#d3ae84','#c7a482','#cdab88','#d8b88c'][seed&3]
      for(let j=0;j<height;j++){
        const d=Math.abs((j+.5)/height-.5)*2
        const a=Math.floor(width*.26*d*d)+(seed>>j&1)
        const b=Math.floor(width*.35*d*d)+(seed>>(j+5)&1)
        const len=width-a-b
        if(len<1)continue
        dot(x+a+1,y+j+2,len,1,'#6d413844')
        dot(x+a,y+j+1,len,1,'#956344')
        dot(x+a,y+j,len,1,j?face:'#edc692')
        if(j>0&&j<height-1)dot(x+a,y+j,1,1,'#efce98')
      }
      dot(x+(width>>1),y+(height>>1),2,1,'#a5715157')
    }
    for(const id of cells.sort((a,b)=>a-b)){
      const [x,y]=center(id),side=Math.floor(id/100)%2?1:-1
      const neighbours=[-1,1,-100,100,-100+side,100+side].filter(d=>stones.has(id+d)).length
      const seed=hash(id,11),roll=seed%100
      if(!neighbours){
        chip(x-7,y-4,15,7,seed)
      }else if(roll<23||neighbours<3&&roll<49){
        const width=5+(seed>>>10)%7,height=3+(seed>>>16)%3
        chip(x-7+(seed>>>7)%5,y-3+(seed>>>13)%3,width,height,seed)
        if(roll<11)chip(x+4,y+1,4,2,seed>>>1)
      }else if(roll<60){
        const dx=x-6+seed%10
        dot(dx,y,3,2,'#a56b4596');dot(dx,y,2,1,'#eaca8f')
        dot(dx+4,y+2,2,1,'#e5b282')
      }
      if(neighbours<5&&neighbours>0&&seed%3===1){
        const dx=stones.has(id-1)?1:-1
        const u=x+dx*10,v=y+seed%5-2
        dot(u-2,v,5,1,'#805f3b88')
        dot(u-1,v-1,3,1,'#83843d')
        dot(u-2,v-2,1,2,'#a4aa43')
        dot(u+1,v-3,1,2,'#b8bd52')
      }
    }
    ctx.restore()
  }
}
