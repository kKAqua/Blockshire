// The BlockShire Pixel capitals, cut from four stone tiles per lit cell.
const glyphs={
  B:['1110','1001','1110','1001','1110'],
  L:['1000','1000','1000','1000','1111'],
  O:['0110','1001','1001','1001','0110'],
  C:['0110','1001','1000','1001','0110'],
  K:['1001','1010','1100','1010','1001'],
  S:['0111','1000','0110','0001','1110'],
  H:['1001','1001','1111','1001','1001'],
  I:['111','010','010','010','111'],
  R:['1110','1001','1110','1001','1001'],
  E:['0111','1000','1110','1000','0111']
}
// V3 sprout on the I, at the native 16 × 16 proportions.
const sprout=[
  '................',
  '...........aaaa.',
  '.aaaa....aabbbca',
  'adeffaa.abbbfdca',
  'acdcccdaafbgcdda',
  '.ahccchgaggcdaa.',
  '..aghhhgahhccaa.',
  '...aaaaicaaaa...',
  '.......aha......',
  '.......aha......',
  '.....jjjhjjj....',
  '...jkllmgmmmj...',
  '...jmllllmmnnj..',
  '...jjmnnnoonj...',
  '....jjjjjjjjj...',
  '................'
]
const palette={
  a:'#221127',b:'#c5e63b',c:'#96ca24',d:'#9ed125',e:'#daef5b',
  f:'#b4dc29',g:'#67a51a',h:'#8abe20',i:'#4b4d20',j:'#502b2b',
  k:'#e79346',l:'#c66536',m:'#b2552f',n:'#974128',o:'#873b26'
}
export function lettering(canvas){
  const cells=[],starts=[],step=8,pitch=2*step,h=5*pitch,top=48,depth=18
  let cursor=0
  for(const ch of 'BLOCKSHIRE'){
    const rows=glyphs[ch]
    starts.push(cursor)
    for(const [y,row] of rows.entries())for(const [x,v] of [...row].entries())
      if(v==='1')for(const u of [0,step])for(const t of [0,step])
        cells.push([cursor+x*pitch+u,y*pitch+t])
    cursor+=pitch*(rows[0].length+1)
  }
  const w=cursor-pitch
  canvas.width=w+20
  canvas.height=top+h+depth+9
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const center=canvas.width/2
  const pos=(x,y,d)=>Math.round(center+(x-w/2)*(1-y*.00068-d*.0032))
  const rect=(x,y,a,b,color)=>{
    c.fillStyle=color
    c.fillRect(x,y,a,b)
  }
  const stamp=(x,y,width,height,color,d=0,pad=0)=>{
    for(let row=y-pad;row<y+height+pad;row++){
      const l=pos(x-pad,row,d),r=pos(x+width+pad,row,d)
      rect(l,top+row+d,r-l,1,color)
    }
  }
  const occupied=new Set(cells.map(([x,y])=>y*1024+x))
  const has=(x,y)=>occupied.has(y*1024+x)
  // Cut the silhouette and taper the two visible sides toward the base.
  const outline='#14171c'
  for(let d=depth;d>=0;d-=2)for(const [x,y] of cells)stamp(x,y,step,step,outline,d,5)
  for(let d=depth;d>=1;d--){
    const side=d>14?'#35363d':d>7?'#52545b':'#62666a'
    const base=d>12?'#282831':d>4?'#383940':'#47484b'
    for(const [x,y] of cells){
      if(!has(x+step,y))stamp(x+step-2,y,2,step,side,d)
      if(!has(x-step,y))stamp(x,y,2,step,side,d)
      if(!has(x,y+step))stamp(x,y+step-2,step,2,base,d)
    }
  }
  for(const [x,y] of cells)stamp(x,y,step,step,'#1c2022',0,2)
  let seed=288911
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const stone=v=>'rgb('+v+','+(v+1)+','+(v-5)+')'
  for(const [x,y] of cells){
    const tone=Math.floor(216-y*.47+random()*13-6)
    stamp(x,y,step,step,stone(tone))
    for(let n=0;n<3;n++){
      const size=random()>.45?2:4
      const fx=2*Math.floor(random()*((step-size)/2+1)),fy=2*Math.floor(random()*3)
      stamp(x+fx,y+fy,size,2,stone(tone+(random()>.6?14:-15)))
    }
    if(!has(x-step,y))stamp(x,y,2,8,'#f2f2e4')
    if(!has(x+step,y))stamp(x+6,y,2,8,'#888987')
    if(!has(x,y-step))stamp(x,y,step,3,'#fffdf0')
    if(!has(x,y+step))stamp(x,y+5,step,3,'#777a7a')
  }
  // A few hand-cut seams in the blocks, with a light edge on the split.
  for(const [i,dx,dy,shape] of [[0,27,0,'ddrdrddld'],[2,2,44,'rrurdr'],[3,35,0,'dlddrdd'],[4,5,66,'dldrrdd'],[5,32,36,'drddlldd'],[6,54,0,'dldddrd'],[8,56,67,'ldddrd'],[9,28,0,'ddlddrd']]){
    let x=starts[i]+dx,y=dy
    for(const dir of shape){
      stamp(x+2,y,2,2,'#e0e0d6')
      stamp(x,y,2,2,'#777b78')
      x+=dir==='l'?-2:dir==='r'?2:0
      y+=dir==='u'?-2:dir==='d'?2:0
    }
  }
  const scale=3
  const left=pos(starts[7]+glyphs.I[0].length*pitch/2,0,0)-8*scale
  sprout.forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v!=='.')rect(left+scale*x,scale*y,scale,scale,palette[v])
  }))
}
