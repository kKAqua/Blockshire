// Original 10-row display alphabet for the stone sign over the market.
const glyphs={
  B:['1111110','1111111','1100011','1100011','1111110','1111110','1100011','1100011','1111111','1111110'],
  L:['110000','110000','110000','110000','110000','110000','110000','110000','111111','111111'],
  O:['0111110','1111111','1100011','1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
  C:['0111110','1111111','1100011','1100000','1100000','1100000','1100000','1100011','1111111','0111110'],
  K:['1100011','1100011','1100111','1101110','1111100','1111100','1101110','1100111','1100011','1100011'],
  S:['0111111','1111111','1100000','1100000','1111110','0111111','0000011','0000011','1111111','1111110'],
  H:['1100011','1100011','1100011','1100011','1111111','1111111','1100011','1100011','1100011','1100011'],
  I:['1111','1111','0110','0110','0110','0110','0110','0110','1111','1111'],
  R:['1111110','1111111','1100011','1100011','1111111','1111110','1101110','1100111','1100011','1100011'],
  E:['111111','111111','110000','110000','111110','111110','110000','110000','111111','111111']
}
export function lettering(canvas){
  const cells=[],starts=[],step=8,h=10*step,top=36,depth=18
  let cursor=0
  for(const ch of 'BLOCKSHIRE'){
    const rows=glyphs[ch]
    starts.push(cursor)
    for(const [y,row] of rows.entries())for(const [x,v] of [...row].entries())
      if(v==='1')cells.push([cursor+x*step,y*step])
    cursor+=step*(rows[0].length+1)
  }
  const w=cursor-step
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
  for(const [i,dx,dy,shape] of [[0,27,0,'ddrdrddld'],[2,2,44,'rrurdr'],[3,35,0,'dlddrdd'],[4,5,66,'dldrrdd'],[5,32,36,'drddlldd'],[6,47,0,'dldddrd'],[8,38,67,'ldddrd'],[9,19,0,'ddlddrd']]){
    let x=starts[i]+dx,y=dy
    for(const dir of shape){
      stamp(x+2,y,2,2,'#e0e0d6')
      stamp(x,y,2,2,'#777b78')
      x+=dir==='l'?-2:dir==='r'?2:0
      y+=dir==='u'?-2:dir==='d'?2:0
    }
  }
  // The sprout shares its stem with the I.
  const leaves=[
    '             1111111',
    '           115555541',
    '          1554444431',
    ' 111111  1544443331 ',
    ' 15555411544333321  ',
    '  154444143332211   ',
    '   133443332111     ',
    '    11233321        ',
    '      111431        ',
    '        1431        ',
    '        1431        ',
    '        1111        '
  ]
  const palette=['','#15211c','#266e3c','#439538','#8acf37','#dbfe69']
  const start=pos(starts[7]+16,0,0)
  leaves.forEach((row,y)=>[...row].forEach((v,x)=>{if(+v)rect(start-30+3*x,3*y,3,3,palette[v])}))
}
