// One printable plate per site. Every drawing is rendered at its final pixel
// size from the studio model so the export follows the live geometry.
function designBoard(site){
  const out=document.createElement('canvas')
  out.width=2000
  out.height=1400
  const ctx=out.getContext('2d'),small=site.small
  ctx.imageSmoothingEnabled=false
  ctx.textBaseline='middle'
  const ink='#0b151d',jade='#75d9ba',wheat='#fbdb94',paper='#d7eade',
    ruled='#355358',faint='#96b9b6',edge='#628781'
  function stroke(x,y,u,v,color=ruled,width=2){
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    ctx.stroke()
  }
  function text(value,x,y,size,color,px=false,align='left',max=1870){
    ctx.font=px?size+'px Block, monospace':'600 '+size+'px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
    ctx.textAlign=align
    ctx.fillStyle=color
    ctx.fillText(value,x,y,max)
    return Math.min(max,ctx.measureText(value).width)
  }
  function pin(x,y,color){
    ctx.fillStyle=color
    ctx.fillRect(x-3,y-3,6,6)
  }
  // A single continuous isometric grid keeps the sections on the same sheet.
  const wash=ctx.createLinearGradient(0,0,0,1400)
  wash.addColorStop(0,ink)
  wash.addColorStop(.47,'#13252d')
  wash.addColorStop(1,ink)
  ctx.fillStyle=wash
  ctx.fillRect(0,0,2000,1400)
  ctx.save()
  ctx.beginPath()
  ctx.rect(47,179,1906,1092)
  ctx.clip()
  for(const slope of [-1,1])for(let y=-960;y<2360;y+=32)
    stroke(0,y,2000,y+slope*1000,'#95d6c814',1)
  for(let x=104;x<2000;x+=256)for(let y=308;y<1260;y+=256){
    stroke(x-5,y,x+5,y,'#86b3aa44',1)
    stroke(x,y-5,x,y+5,'#86b3aa44',1)
  }
  ctx.restore()
  ctx.lineWidth=2
  ctx.strokeStyle=ruled
  ctx.strokeRect(30,30,1940,1340)
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=1000+i*970,y=700+j*670
    stroke(x,y,x-i*28,y,edge,3)
    stroke(x,y,x,y-j*28,edge,3)
    pin(x,y,wheat)
  }
  // Stacked axonometric layers are the building archive's drawing symbol.
  for(let k=2;k>=0;k--){
    const y=88+18*k
    ctx.beginPath()
    ctx.moveTo(66,y)
    ctx.lineTo(106,y-19)
    ctx.lineTo(146,y)
    ctx.lineTo(106,y+19)
    ctx.closePath()
    ctx.fillStyle=ink
    ctx.fill()
    ctx.strokeStyle=[wheat,jade,edge][k]
    ctx.lineWidth=4
    ctx.stroke()
  }
  const titleEnd=183+text(site.name,183,101,52,paper,false,'left',488)
  text(site.title.toUpperCase(),titleEnd+34,108,28,wheat,true,'left',1330-titleEnd)
  text('BLOCKSHIRE',1920,83,29,jade,true,'right')
  text('广场建筑档案',1742,133,23,faint,false,'right')
  stroke(1768,121,1768,145,edge)
  text('VER 004',1920,134,19,paper,true,'right')
  const x0=48,x1=small?758:732,x2=small?1432:1300,x3=1952,top=180,bottom=1270
  stroke(x0,top,x3,top,edge)
  stroke(x0,bottom,x3,bottom,edge)
  for(const x of [x1,x2]){
    stroke(x,top,x,bottom)
    pin(x,top,jade)
    pin(x,bottom,jade)
  }
  function section(x,y,w,num,cn,en){
    text(num,x+27,y+42,20,jade,true)
    const end=x+82+text(cn,x+82,y+41,26,paper)
    text(en,w+x-27,y+42,16,faint,true,'right',w+x-45-end)
  }
  function draw(mode,turn,x,y,w,h,grey=false){
    const view=renderSite(site,mode,turn,{w,h,grey,fit:true})
    ctx.drawImage(view.canvas,x,y,w,h)
  }
  section(x0,top,x1-x0,'01','外观','EXTERIOR')
  section(x1,top,x2-x1,'02','结构拆分','EXPLODED VIEW')
  draw('outside',0,x0+19,top+78,x1-x0-38,665)
  // The alternate views share a low register beneath the main drawing.
  const split=944,mid=(x0+x1)/2
  stroke(x0,split,x1,split)
  stroke(mid,split,mid,bottom)
  pin(x1,split,edge)
  if(small){
    draw('outside',0,x0+14,split+8,mid-x0-28,257,true)
    draw('outside',2,mid+14,split+8,x1-mid-28,257,true)
  }else{
    draw('outside',1,x0+14,split+8,mid-x0-28,257)
    draw('outside',2,mid+14,split+8,x1-mid-28,257)
  }
  for(let i=0;i<2;i++){
    const x=i?(mid+x1)/2:(x0+mid)/2
    const label=small?['正向白模','反向白模']:['侧后视角','背面视角']
    text(label[i],x,bottom-33,20,faint,false,'center')
  }
  draw('exploded',0,x1+12,top+79,x2-x1-24,921)
  const parts=small?['顶棚','主体','底座']:['屋顶','二层','一层','基座']
  for(let i=0;i<parts.length;i++){
    const width=small?121:111,x=(x1+x2)/2+(i-(parts.length-1)/2)*width
    text(parts[i],x,bottom-43,21,paper,false,'center')
    if(i<parts.length-1)text('↓',x+width/2,bottom-44,18,wheat,true,'center')
  }
  if(small){
    // Integer cell sizes are important for the software rasterizer's buffers.
    for(let i=0;i<3;i++){
      const y=top+363*i
      if(i){stroke(x2,y,x3,y);pin(x2,y,edge)}
      section(x2,y,x3-x2,'0'+(i+3),'转向 '+90*(i+1)+'°','ROTATION')
      draw('outside',i+1,x2+17,y+70,x3-x2-34,279)
    }
  }else{
    const cut=(top+bottom)/2
    stroke(x2,cut,x3,cut)
    pin(x2,cut,edge)
    section(x2,top,x3-x2,'03','一层剖视','GROUND FLOOR')
    section(x2,cut,x3-x2,'04','二层剖视','UPPER FLOOR')
    draw('ground',0,x2+14,top+74,x3-x2-28,454)
    draw('upper',0,x2+14,cut+74,x3-x2-28,454)
  }
  text('设计说明',75,1318,23,wheat)
  stroke(189,1306,189,1330,edge)
  text(site.note,218,1318,22,paper,false,'left',1420)
  text(site.id.toUpperCase(),1921,1318,18,jade,true,'right',235)
  return out
}
