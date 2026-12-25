// The original Ver. 004 flagstones are now their own removable layer. The
// centre of a slab is (37 * column + 18 * (row % 2), 19 * row). Each row
// below lists the visible columns on the old ground, starting at row 21.
// Keeping that survey separate from the brush preserves hand-placed paths
// at the edge of the woods without permitting new roads across the river.
const plazaPaving=(()=>{
  const oldRows=[
    [35,36,37],[9,35,36,37],[8,11,35,36],[8,9,10,11,12,13,14,15,24,35,36],
    [10,11,12,13,15,22,24,29,30,31,32,34,35,36],[14,15,17,18,24,27,28,30,31,32,33,34,35,36],
    [18,21,22,26,27,28,29,30,31,32,33,34,35,36,56],[18,23,24,25,26,27,28,29,34,35,36,38,53,56],
    [2,3,4,5,20,23,24,26,36,37,38,39,52,53],[5,6,7,22,24,25,26,36,37,38,40,41,42,52,53,55],
    [6,7,8,19,23,24,37,38,39,40,41,43,51,52,53],[7,8,9,10,18,20,21,22,23,38,39,40,41,42,43,44,51,52],
    [7,8,9,11,12,18,19,22,23,38,39,42,44,45,46,47,50,51,52,54],[8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,39,40,41,45,46,47,49,50],
    [9,10,11,12,13,14,15,16,17,18,19,20,22,23,24,39,40,45,46,47,48,49,52],
    [13,14,15,16,18,19,20,22,23,39,40,41,47,48,50,51,52,53,54,78,79,80],
    [13,14,19,21,22,23,38,39,40,48,52,53,54,67,77,78,79],[13,14,22,24,38,39,40,54,68,74,75,77,78,79,80],
    [12,13,22,23,38,39,40,52,53,54,67,68,69,70,71,72,73,74,75,76,77,78,80],[23,24,25,38,39,40,53,54,68,69,71,72,73,74,75,76,77,81],
    [22,23,24,25,38,39,52,68,69,70,71,72,73,74,75,76,82],[13,20,22,24,25,26,36,37,38,39,52],
    [12,13,14,20,21,22,25,26,35,36,37,39,53],[13,14,15,19,20,22,24,25,26,28,33,34,35,36,38,39],
    [13,18,19,20,21,24,25,26,28,29,30,31,32,33,34,36,37,52],[15,17,18,19,20,28,29,30,31,32,34,35,36,39,52,53],
    [14,15,17,23,25,29,31,32,34,36,41,42,51,52],[15,16,17,18,19,25,30,32,35,37,41,42,43,51,52],
    [15,16,17,18,23,24,37,42,44,50,51],[15,17,24,30,31,36,37,44,45,46,48,51,52],
    [15,16,22,23,31,35,37,45,48,50,51],[30,31,32,37,38,46,47,49,50],[21,23,29,30,31,36],
    [21,22,31,32,37,38,39],[19,20,21,22,31,38],[19,20,21,22,30,32,39],
    [17,18,19,20,29,30,31,40],[30,31],[29,30,31,41],[31,41,42],
    [30,31],[19,20,31,42],[20,28,29,30,42],[19,21,22,30],[22,29,30],
    [20,22,28,29],[21,22,23],[21,23,24,27,30,31],[21,22,23,24,26,27,28,29,30,37],
    [22,23,24,26,27,28,29,30,31,32,35,36,37,38,39],[23,24,29,33,34,35,36,37],
    [24,25,28,29,30,31,34,36],[24,27,29,31,32,33,34],[27,29],[28],[29,30],
    [28,29,30],[29,30,31],[29,30],[29,30,31],[29,30],[30],[29],[30,31],
    [29,30,31],[30,32],[31],[30,31]
  ]
  const original=new Set(oldRows.flatMap((cols,index)=>cols.map(col=>(index+21)*100+col)))
  const legal=new Set(original)
  const xy=id=>[id%100*37+(Math.floor(id/100)%2)*18,Math.floor(id/100)*19]
  for(let row=13;row<89;row++)for(let col=1;col<87;col++){
    const id=row*100+col,[x,y]=xy(id)
    const bank=x<2010?townBank:riverBank
    const south=y>=1490&&y<=1660&&x>=1080&&x<=1180
    if(south||[-17,17].every(dx=>[-8,8].every(dy=>inBank(x+dx,y+dy,bank))))legal.add(id)
  }

  // Reuse the market's stepped upper face, chipped edges and warm stone
  // palette. Seeding per cell means stroke direction never changes the art.
  let layer,ctx,stones=new Set(original)
  const top=220
  function draw(id){
    if(!ctx)return
    const [x,y]=xy(id)
    ctx.clearRect(x-18,y-8,37,19)
    if(!stones.has(id))return
    let seed=Math.imul(id,2654435761)>>>0
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const pick=list=>list[Math.floor(random()*list.length)]
    const w=pick([22,26,30,32,34,34]),h=pick([12,14,14,16])
    const face=pick(['#bf9b78','#cba87f','#bea07e','#c4a17d','#d0ae86','#b99777'])
    const left=x+pick([-1,0,1])-w/2,edge=y-h/2
    const corner=pick([2,4,6]),end=pick([2,4,6])
    const dot=(u,v,a,b,ink)=>{ctx.fillStyle=ink;ctx.fillRect(Math.round(u),Math.round(v),a,b)}
    for(let j=0;j<h;j+=2){
      const a=Math.max(0,corner-j,j-h+6),b=Math.max(0,end-j,j-h+corner)
      dot(left+a,edge+j+2,w-a-b,3,'#a07153')
      dot(left+a,edge+j,w-a-b,2,face)
      if(!j)dot(left+a,edge+j,w-a-b,2,'#f6d69774')
      else if(a>0||j<h/2)dot(left+a,edge+j,2,2,'#e9c99399')
      if(j>=h-2)dot(left+a,edge+j,w-a-b,2,'#a87d5d8a')
    }
    for(let i=0;i<4;i++){
      dot(left+5+random()*(w-11),edge+3+random()*(h-7),pick([2,4,6]),2,pick(['#99795a5e','#fff4b330']))
    }
    if(random()<.14){
      dot(x+3,edge,4,3,'#9b7458')
      dot(x+1,edge+3,3,2,'#ac8463')
      dot(x-1,edge+5,2,2,'#ac8463')
    }
    const shadow=Math.max(0,(y-1447)/720,(280-x)/550,(x-2925)/945)
    if(shadow){
      ctx.globalCompositeOperation='source-atop'
      dot(x-18,y-8,37,19,'rgba(18,36,61,'+shadow+')')
      ctx.globalCompositeOperation='source-over'
    }
  }
  function prepare(){
    if(layer)return
    layer=makeCanvas(3240,1490)
    ctx=layer.getContext('2d')
    ctx.translate(0,-top)
    stones.forEach(draw)
  }
  function paint(c){
    if(!layer)prepare()
    c.drawImage(layer,0,top)
  }
  function stroke(from,to,radius,tool){
    if(!Array.isArray(from)||!Array.isArray(to)||from.length!==2||to.length!==2||
       !['pave','erase'].includes(tool)||!Number.isFinite(radius)||radius<=0||
       ![...from,...to].every(Number.isFinite))return false
    const dx=to[0]-from[0],dy=(to[1]-from[1])/.6,dist2=dx*dx+dy*dy
    const set=tool==='pave'
    let changed=false
    const update=id=>{
      if(stones.has(id)===set)return
      if(set)stones.add(id)
      else stones.delete(id)
      draw(id)
      changed=true
    }
    // The fine brush picks the closest slab, even between staggered rows.
    // Sample each crossed cell during fast mouse and touch movements.
    if(radius<=18){
      const n=Math.max(1,Math.min(1024,Math.ceil(Math.sqrt(dist2)/7)))
      for(let i=0;i<=n;i++){
        const a=from[0]+dx*i/n,b=from[1]+dy*.6*i/n
        let nearest=0,best=Infinity
        for(let row=Math.floor(b/19);row<=Math.floor(b/19)+1;row++){
          const col=Math.round((a-(row%2)*18)/37)
          if(row<0||row>89||col<0||col>86)continue
          const id=row*100+col,[x,y]=xy(id),d=(a-x)**2+((b-y)/.6)**2
          if(d<best){best=d;nearest=id}
        }
        if(best<=23**2&&legal.has(nearest))update(nearest)
      }
    }else{
      for(const id of legal){
        const [x,y]=xy(id),u=x-from[0],v=(y-from[1])/.6
        const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dist2||1)))
        if((u-t*dx)**2+(v-t*dy)**2<=radius*radius)update(id)
      }
    }
    return changed
  }
  // Save only the symmetric difference from the original lanes, or a
  // zero marker and a sparse list if starting from bare earth was cheaper.
  function pack(){
    const changes=[]
    for(const id of original)if(!stones.has(id))changes.push(id)
    for(const id of stones)if(!original.has(id))changes.push(id)
    const ids=changes.length>stones.size+1?[0,...stones]:changes
    return ids.sort((a,b)=>a-b)
  }
  function parse(data){
    if(!Array.isArray(data)||data.length>legal.size+1||
       new Set(data).size!==data.length||[...data].some((v,i)=>!(legal.has(v)||(v===0&&i===0))))
      throw Error('石板路数据无效，请使用广场导出的布局')
    return [...data]
  }
  function apply(data){
    const ids=parse(data),prev=stones
    stones=new Set(ids[0]===0?[]:original)
    for(const id of ids)if(id){
      if(stones.has(id))stones.delete(id)
      else stones.add(id)
    }
    for(const id of prev)if(!stones.has(id))draw(id)
    for(const id of stones)if(!prev.has(id))draw(id)
  }
  return {prepare,paint,stroke,pack,parse,apply}
})()
function preparePaving(){plazaPaving.prepare()}
function paintPaving(c){plazaPaving.paint(c)}
function strokePaving(from,to,radius,tool){return plazaPaving.stroke(from,to,radius,tool)}
function resetPaving(clear=false){plazaPaving.apply(clear?[0]:[])}
function packPaving(){return plazaPaving.pack()}
function parsePaving(data){return plazaPaving.parse(data)}
function applyPaving(data){plazaPaving.apply(data)}
