// Native pixel art. Each layer has its own timing so hooves stay on the
// ground when an animal lowers its head, blinks, flicks its tail or grazes.
const ink={
  '#':'#2a1b30',k:'#1f1627',w:'#fffdf3',
  i:'#fff1d7',j:'#f3d5ae',l:'#cd9d83',m:'#926766',
  n:'#ffcdaf',o:'#f58d87',p:'#bb5a60',
  q:'#fff08a',r:'#ffbc4e',s:'#c67338',
  t:'#ff7561',u:'#cb3942',v:'#8b2540'
}
const milk={...ink,
  a:'#fffbec',b:'#f5e8d8',c:'#ddc6ba',d:'#b298a2',e:'#786071',
  f:'#524052',g:'#382c43',h:'#726071'
}
const wool={...milk,a:'#fffbe3',b:'#ffe7bc',c:'#edc79b',d:'#cb9280',e:'#966666'}
const slate={...ink,
  a:'#b8b2ae',b:'#84869a',c:'#5f607c',d:'#48445f',e:'#363048',
  f:'#595163',g:'#3e3043',h:'#867482'
}
const cocoa={...ink,
  a:'#dda467',b:'#b46c45',c:'#8c4a3b',d:'#623340',e:'#42283a',
  f:'#5d3841',g:'#3c2333',h:'#81504c'
}
const ginger={...cocoa,a:'#ffd382',b:'#df8750',c:'#b65d3c',d:'#883f37',e:'#532939'}

// Compile contiguous pixels of the same colour once. The fallback also
// works on a canvas implementation with no offscreen surfaces.
function tile(colours, rows){
  const data=rows.trim().split(/\s+/)
  const runs=[]
  for(const [y,row] of data.entries()){
    for(let x=0;x<row.length;){
      let u=x+1
      while(row[u]===row[x])u++
      if(colours[row[x]])runs.push([colours[row[x]],x,y,u-x])
      x=u
    }
  }
  function paint(ctx,x,y){
    for(const [shade,u,v,w] of runs){
      ctx.fillStyle=shade
      ctx.fillRect(x+u,y+v,w,1)
    }
  }
  let bitmap
  return (ctx,x,y)=>{
    if(typeof OffscreenCanvas==='undefined')return paint(ctx,x,y)
    if(!bitmap){
      bitmap=new OffscreenCanvas(Math.max(...data.map(r=>r.length)),data.length)
      paint(bitmap.getContext('2d'),0,0)
    }
    ctx.drawImage(bitmap,x,y)
  }
}
function shade(ctx,rx,ry){
  const band=(w,h,color)=>{
    ctx.fillStyle=color
    for(let j=-h;j<=h;j++){
      const span=Math.round(w*Math.sqrt(1-Math.pow(j/(h+.24),2)))
      ctx.fillRect(-span,j,2*span+1,1)
    }
  }
  band(rx,ry,'#21193234')
  band(Math.ceil(rx*.7),Math.ceil(ry*.65),'#21193243')
}
function eye(c,x,y,closed){
  c.fillStyle=ink.k
  if(closed){c.fillRect(x,y+2,3,1);return}
  c.fillRect(x,y,2,3)
  c.fillStyle=ink.w
  c.fillRect(x,y,1,1)
}
const bell=tile(ink,`
.###
#vs#
#qs#
#wqr#
#qrr#
#sss#
.###
`)
const flank=tile(milk,`
.......##########..............
.....##aaaaafffff###...........
...##haaaaaahhfffffg###........
..#fffaawwabbhfffffggbb###.....
.#hfffaawaaabffffggggbaabb#....
.#ffffaaaaabbbffffffgbaaaab#...
#ffffgbbbabbbbfffffffgaaaabb#..
#fgffgbbbbbbbbbffffgggbbbbcb#..
#ggggcbbbhhfbbbggggggcbbbbcc#..
#cggcbbbhffffbbccccccbbbcgcc#..
#ccccbbfffffgbbccccccbbcgggd#..
#cccbbbffggggcbbbbbbccccgggd#..
#dccbbbggggggccccccccccgggge#..
.#dcccbbggggcccccdddddgggge#...
.#ddcccbcccccddddddddddgge#....
..#ddcddddddddddeeeedddd##.....
...##dddeeeeeee######ddd#......
.....#######ooo#....####.......
............#op#...............
.............##................
`)
const barrel=tile(slate,`
........##########..............
.....###aaaaaabbba###...........
....#aabbbbbbbbbbbbba###........
..##abbbbbbbbbbbbbbbbaab##......
.#abbbbcbbbbbbbbbbbbbbbbbb##....
.#abbbcccccbbbbcccccbbbbbccb#...
#abbcccccccccccccbbbccccbbcc#...
#bbcccccccccccccccbcccccccccc#..
#bcccccccdccccccccccccddccccc#..
#cccccccdcccccccccccddddcccd#...
#ccccccddccccccccccdddccccdd#...
#dccccdddccccccccddddcccccdd#...
#ddccddddccccddddddddcccddde#...
.#dddddddddddddddddddddddde#....
.#ddddddeddddddddeeeeeedee#.....
..#ddddeeeeeeeeeeee#######......
...#ddeee##########.............
....#####.......................
`)
const shaggies=tile(cocoa,`
.........#####.####.............
.....####baaab#bbab###..........
...##baaabbbbbaabbbbbb##........
..#abbbbbccbbbbaabccccba##......
.#abbbbbccbcbbcbbcbccbbbba##....
.#abbbbcbbccbcbbbcbbcbcbcbcb#...
#abbcbccbcccbcbcccbbbcbbcbcc#...
#bbcbcccccbbcccbcccbcccbcccbb#..
#bcbcccbccbccbcccdbccbccdbccc#..
#cccbbcccbbdbccdcbcdcbcccbccc#..
#ccbccddbbdcccdcbbdcbccdcbdcc#..
#ccdccdcbddccbccbdccbdddcbdcd#..
#cddcddccdccbcddcddccddcbdcdd#..
#cddcddcddcddcdccddcddccdcdde#..
#deddedcddcddcddedcddcddeddde#..
#deeeddeddcdedcdecdedcddedde#...
#de#dededdedeeddedeeddedeede#...
#e##deeddede#eee#ddeede#e#ee#...
.#.#ee#eee#e##e##ee#ee###.##....
....##.###.#..#..##.##..........
`)
const dairyFace=tile(milk,`
..........#######.......
.......###ahffbaa##.....
......#haawaffbaaab#....
..####hhfaaagbaawbb###..
.#fhghffhfaabbaabbabhg#.
#fgpoofhgfbbbbaabbfggfg#
#gmoppgggffbbbbaabggooo#
.##ppggggffbbbaabbgppo#.
...##ggggggbbbaabbgg##..
.....#gggggbbbaabbb#....
.....#gggggcbaabbbc#....
.....#gmmggcbbbbblc#....
......#gggcbbbbccc#.....
.......#ecccccddd#......
........##ddddd##.......
..........#####.........
`)
const horns=tile(ink,`
..##.............##.
.#i#.............#j#
.#ij##.........##ij#
.#jjii##.....##jjjl#
..#ljjj#.....#jlll#.
...##ll#.....#mm##..
.....###.....###....
`)
const buffaloHorns=tile(ink,`
.##.....................##..
#i#.....................#j#.
#i#.....................#j#.
#j#.....................#j#.
#ii#...................#ij#.
#jji##...............##jjl#.
.#ljjii###.......###iijll#..
.#mlljjiii#.....#jjjjlllm#..
..##mllljj#.....#jllllmm#...
....##mmml#.....#lmmm##.....
......#####.....#####.......
`)
const yakHorns=tile(ink,`
..##....................##.
.#i#....................#i#
.#j#....................#j#
#ii##..................#ij#
#jjii#................#ijj#
#ljjji##............##ijll#
.#lljjji##........##ijjll#.
..#mlljjj#........#jlllm#..
...##mmll#........#lmm##...
.....#####........#####....
`)
const oxFace=`
.........########.......
.......##abbbbaab##.....
......#abbbbbbbbbbb#....
..####bbbcbcbccbbbcb###.
.#abbcccbcbcccbcbcccbb##
#cbccdbcbbccccccbcdccdb#
#cdmmodcccccccccccdmmmd#
.#dmmdcccdcccccccdcdmd#.
...##dcccddcccdccddd##..
.....#dcccddccdcddd#....
.....#ddcccdccddddd#....
.....#ddddddcddddde#....
......#ddeeededeee#.....
.......#eeeedddee#......
........##edded##.......
..........#####.........
`
const yakFringe=tile(cocoa,`
.....#####.......
...##abbaa###....
..#abbbbbaabb#...
.#babbbcbbbbbb#..
#babccbcbcbbbbb#.
#bbcbccbccbdbbb#.
#bcbccdcccbdcbb#.
#bccdcdcbcdcdbc#.
#cccccdcbdcddcc#.
#ccdeddcded#edd#.
#dd##edce##.###..
.##..#ed#........
......##.........
`)
const muzzle=`
...#######..
..#aawwaaab#
.#aabbbbbbb#
#abbdbbbbdb#
#bbbdbbbbdb#
#cccccccccc#
.##dddddcc#.
...#######..
`
const muzzles=[
  tile({...milk,a:ink.n,b:ink.o,c:ink.p,d:'#84394a'},muzzle),
  tile({...slate,a:'#8b7d8b',b:'#695965',c:'#534452',d:'#302332'},muzzle),
  tile({...cocoa,a:'#e2b48e',b:'#bc8576',c:'#94595a',d:'#533039'},muzzle)
]
const oxFaces=[dairyFace,tile(slate,oxFace),tile(cocoa,oxFace)]
const backs=[flank,barrel,shaggies]
const hoof=`
#bbb#
#bbb#
#cbb#
#ccb#
#dcc#
#dcc#
#dcc#
#eddd#
#ggfg#
.####.
`
const legSets=[milk,slate,cocoa,wool,ginger].map(colours=>[
  tile(colours,hoof),
  tile({...colours,b:colours.d,c:colours.e,d:colours.e},hoof)
])
function legs(ctx,kind,x,y,step,far){
  const lift=step>0?1:0
  legSets[kind][far](ctx,x+step,y-lift-10)
}
const tail=tile(milk,`
..###
.#hhg#
#hfg#
#fg#
#gg#
#gg#
.##
`)
const tailSwing=tile(milk,`
....####
..##hffg#
.#hffgg#
#hfg###
#gg#
.##
`)
function bovine(ctx,id,pose){
  const {t,step,bob,graze,blink,chew}=pose
  shade(ctx,18,4)
  legs(ctx,id,-10,-3,step,1)
  legs(ctx,id,6,-3,-step,1)
  const y=-26-bob
  const colour=[milk,slate,cocoa][id]
  ctx.fillStyle=ink['#'];ctx.fillRect(-20,y+6,5,4);ctx.fillRect(-21,y+8,3,8)
  ctx.fillStyle=colour.c;ctx.fillRect(-20,y+8,1,8)
  if(Math.sin(t*3.8)>.55)tailSwing(ctx,-25,y+13)
  else tail(ctx,-23,y+13)
  legs(ctx,id,-16,0,-step,0)
  legs(ctx,id,0,0,step,0)
  backs[id](ctx,-18,y)
  ctx.fillStyle=ink.v;ctx.fillRect(4,y+14,8,3)
  ctx.fillStyle=ink.u;ctx.fillRect(5,y+14,6,2)
  bell(ctx,6,y+15)
  const hx=graze?12:11,hy=y+(graze?9:0)+(chew?1:0)
  if(id===1)buffaloHorns(ctx,hx-14,hy-6)
  else if(id===2)yakHorns(ctx,hx-14,hy-6)
  else horns(ctx,hx-10,hy-4)
  oxFaces[id](ctx,hx-12,hy)
  eye(ctx,hx-5,hy+8,blink)
  eye(ctx,hx+3,hy+8,blink)
  if(id===2)yakFringe(ctx,hx-8,hy-3)
  if(chew){ctx.fillStyle=ink['#'];ctx.fillRect(hx-2,hy+16,7,3)}
  muzzles[id](ctx,hx-4,hy+10)
}

const fleece=tile(wool,`
.........#####.............
......###aaaaa###..........
....##aaabbbaabww###.......
...#awabbbaaaaaaaabb##.....
..#aabccaaawaaaacaaaba#....
..#abcaabaaaaabbaaaaabb#...
.#aabbaabbbbaabaabaacbb#...
#awaabbabbbcbbbabbbcbbb#...
#abbbbbccbaabbbbcbbcbcc#...
#bbccbaaaabbbcccbbbbbccd#..
.#bccbbbabbbcccbabbbccc#...
.#cccbbbbbcccaabbcccccc#...
.#dccbcccbbbaabbcccccd#....
..#dccccbbbccccccddcc#.....
...##dcccccccccdddedd#.....
....#ddddddd##ddddd##......
.....###ddd#..#####........
........###................
`)
const puff=tile(wool,`
....####.....
..##aaab##...
.#awabaaa#...
#aabaaabaa#..
#abbbccbbb#..
.#cccccdd#...
..##ddd##....
....###......
`)
const sheepsHead=tile(wool,`
..........#####.....
.......###aaawb##...
......#aawbaaabab#..
.....#aabbcaabaaab#.
.####bbbbbbbbbccbb#.
#hmll#dddccddccdd###
#fmono#hffhffffhfhl#
#gmoogfhfhhhfhhhfgo#
.#ggggfffhhfhhhfgg#.
..##.#gffhhhhhhhf#..
.....#gffhhhjjhhf#..
......#gffjjjjjf#...
.......#ggjlmljg#...
........##gggg#.....
..........####......
`)
const llamaBody=tile(wool,`
.....#######..............
...##aaaaaab###......##...
..#aabbaawaaaaa##...#aa#..
.#abbbbaabbbbbaaa###aab#..
#abbbbaaaacbbbbaabbaabc#..
#abbccbbbabbbbbbbbaaabc#..
#bbccbbacbbbccabbbaabbc#..
#bcbbbaabbbccabbaabbbcd#..
#ccbbbbbcccbbbbbcccbbcd#..
.#ccbbccccccccccbcccdd#...
.#dcccccddcccccccdccd#....
..#dccdddddddddddccd#.....
...#ddd#########ddd#......
....###.........###.......
`)
const scarf=tile(ink,`
#tutu#####
#vuttuuuuv#
.#vvurruv#
..#tuuvvv#
.#ut##u##
.#rur#u#
#turu#s#
#uurv###
#v#vv#
.#.##
`)
const llama=tile(wool,`
..##.........##..
.#ab#.......#ba#.
.#ao#.......#ob#.
.#boo#..####po#..
..#bp###aawbcb#..
..#caawbaaaaba#..
..#aaabbccbbbba#.
.#bbabbaaabaaaa#.
.#bbbcbaaaaacbb#.
..#bbbbbaaaabbb#.
..#bbbaabaaaabb#.
..#bbbbjjjjjbbc#.
..#cbbjiiiiiil#..
...#ccjimmiiij#..
....#cclljljl#...
.....##ddddd#....
.......#####.....
`)
const deerBody=tile(ginger,`
....########...............
..##aabbbbba###............
.#abbbbbbbbbaab###....##...
#abibbbbibbabbbaaab###bb#..
#abbbibbbcibbbbbbcbbbbbi#..
#abbbbbibbbcccbbcbbbcbij#..
#bbbcbcccccbbbbcccbbiijj#..
#bbccbbcccbbccccccbbiijl#..
#ccccbbcccccdcccbciijjl#...
#dcccbbccdddddcccijjjjl#...
.#dcccccddjjjllccjjjjl#....
.#dccddlllliilllljjjl#.....
..#ddd####mmm##ddlll#......
...###....###..#####.......
`)
const deerHead=tile(ginger,`
.........#######......
..###...#aaabbba##..##
.#baa###abbbbbbbab##b#
#bbppbabbbbcbbbbcbbbo#
#bommbbbibbbbibbcbcoo#
.#cpocbcbbbbbccjbccp#.
..###cccbbbbbccbbb##..
.....#ccbbbbbbcbbc#...
.....#dcbbaaabbabc#...
.....#dcbbaabbaaac#...
......#cljjbbbiijj#...
.......#lljjiikkk#...
........##lljjjk#.....
..........#######.....
`)
const antlers=tile(wool,`
....##.............##.....
...#i#.............#j#....
...#j#..##.....##..#j#....
.###j#..#j#...#i#..#j####.
#ijji#..#l#...#j#..#iiji#.
.#lljj###j#...#j###jlll#..
..###ijiij#...#iijji###...
.....##llj#####jll##......
.......#lji#.#ijl#........
........#ll#.#ll#.........
.........##...##..........
`)
const tailTip=tile(ginger,`
.###
#aab#
#bbb#
#bib#
#bjll#
#cjjj#
.#ll#
..##
`)
const coats=[fleece,llamaBody,deerBody]
const shank=`
#bb#
#bb#
#cb#
#cb#
#cc#
#dc#
#dc#
#dc#
#ec#
#ggg#
#fgf#
.###.
`
const shins=[milk,wool,ginger].map(p=>[
  tile(p,shank),
  tile({...p,b:p.d,c:p.e,d:p.e},shank)
])
function flock(ctx,id,pose){
  const {step,graze,bob,t,blink,chew}=pose
  const lamb=id===0,deer=id===2
  shade(ctx,lamb?13:15,3)
  const stride=lamb?Math.round(step/2):step
  const foot=(x,y,shift,far)=>{
    shins[id][far](ctx,x+shift,y-12-(shift>0?1:0))
  }
  const footY=lamb?-2:-3
  foot(-9,footY,stride,1)
  foot(6,footY,-stride,1)
  foot(-13,0,-stride,0)
  foot(2,0,stride,0)
  const y=(lamb?-22:-23)-bob
  const wag=+(Math.sin(t*4)>.2)
  if(deer)tailTip(ctx,-18,y-1-wag)
  else puff(ctx,-18,y+2-wag)
  coats[id](ctx,-15,y)
  const x=graze?13:10
  if(lamb){
    const top=(graze?-14:y)+chew
    sheepsHead(ctx,x-10,top)
    eye(ctx,x-3,top+8,blink)
    eye(ctx,x+4,top+8,blink)
  }else{
    const top=(graze?-17:deer?-31:-35)-bob+chew
    if(!graze){
      const neck=deer?ginger:wool
      ctx.fillStyle=ink['#'];ctx.fillRect(3,top+10,10,13)
      ctx.fillStyle=neck.c;ctx.fillRect(4,top+10,8,12)
      ctx.fillStyle=neck.b;ctx.fillRect(6,top+10,6,12)
      ctx.fillStyle=deer?ink.i:neck.a;ctx.fillRect(9,top+13,3,8)
    }
    scarf(ctx,2,graze?-19:top+15)
    if(deer){
      antlers(ctx,x-12,top-8)
      deerHead(ctx,x-11,top)
      eye(ctx,x-3,top+7,blink)
      eye(ctx,x+4,top+7,blink)
    }else{
      llama(ctx,x-8,top)
      eye(ctx,x-3,top+9,blink)
      eye(ctx,x+3,top+9,blink)
    }
  }
}

const mallard={...milk,a:'#68cc89',b:'#359a72',c:'#266971',d:'#1b4b5c',e:'#272b4e'}
const cobalt={...milk,a:'#5ae2dc',b:'#329dbb',c:'#376ab2',d:'#37448e',e:'#2b295b'}
const feet=tile(ink,`
#r#..
#r#..
#rs#.
#rrr#
.###.
`)
const plumage=tile(milk,`
.##.............
#da##.....####..
#dab##..##aab#..
.#dca###baaabb#.
.#ddbaaaaaaabb#.
..#bcabbbbbbbbc#
..#bbaabccbbccc#
..#dcbbcdbccccc#
...#dccccccccd#.
....##ddddd###..
......#####.....
`)
const folded=tile(milk,`
..###..
.#waa##
#abbba#
#bcbcc#
#cccdd#
.####..
`)
const comb=tile(milk,`
..##.#....
.#tu#u#...
.#uutu#...
.##iv##...
#abbabb#..
#abaabb#..
#bbbbbc#..
.#bboo#rr#
.#dcb#ss#.
..##bv#...
...#tu#...
....##....
`)
const down=tile(milk,`
.##................
#gb###...##...##...
.#gggb###ii###ij#..
.#hhabbbbbbiiijll#.
..#haaaabbbbjlmll#.
..#bbcccccbcllmll#.
...#ccdcdddcllmmm#.
....#ddcdddddmm##..
.....##########....
`)
const wing=tile({...milk,o:'#536ca8',p:'#38417c'},`
.....#####..
..###hhfhh#.
.#hhhhfffff#
#fooppggggg#
#cbbbggeee##
.#########..
`)
const drake=tile(mallard,`
...####.....
..#aaab#....
.#abbcbb#...
.#abbbbb#...
.#bbcbbc#...
.#bcdcccs##.
..#dcc#qrrr#
..#dccd#ss#.
..#dbbd###..
..#wwww#....
..#ljjll#...
...#####....
`)
const nibble=tile(mallard,`
..####......
.#aabb#.....
#abbccc#....
#bbccbcb#...
#bcccccc#...
#dcdcccd#...
.#dcccdcs##.
..#cdd#qrrr#
...####rrss#
.......####.
`)
const lowCrest=tile(cobalt,`
....##......
.##.ab.##...
.#ba##ab#...
..#######...
....####....
#####abc#...
bbcdbccbc#..
cccdiciic#..
cccdbccci#..
cdcdddcccd#.
dddddccc#rr#
#####dd#rss#
.....###.##.
`)
const crest=tile(cobalt,`
..##.#.##.......
.#ba#a#ab#......
..##.####.......
...#.#.#........
....###.........
...#aab##.......
..#abbbcb#......
..#bcibccc#.....
..#ccjjcwc#.....
..#cccccc#rr#...
...#cddcd###....
...#bcdd#.......
...#bcdd#.......
..#abcdd#.......
..#bcddcd#......
..#ccddcd#......
.#cccddcdd#.....
.#dcddddd#......
..##ddd##.......
....###.........
`)
const fan=tile(mallard,`
...............#######.................
...........####aabccba####.............
.......####bbabbbccbbbbbaa##...........
......#abbaabbbccdcbbcbcbbba###........
.....#abbbbbbbcccdccbcbcbcbbaab#.......
...##abbbbccbbbccdccbcbccbbbbbbb##.....
..#aabbcbccbbbcccdccbcbcccbccbbbba#....
..#bbbcbccbcbccccdccbcccbcbcccbbbb#....
.#abcbcbcccbccdccdcccbdcbcbcccbbbb#....
#abbcbccbcbdccdccdccbdccdccbccbbbb#....
#abcbbcccbccdcdccdccddccdccbccbbbba#...
#bbbcccccbccddcccdccdcccdbcccbcccba#...
#abcbbccccbcdcdccdccdccddcccbccccbb#...
#abcbbbbcccbcdcdcdcdcdcddccbccccbba#...
#bbbbccbbbbccccdcdcdccdcccbcccbbaab#...
#bbbcccccbbbcccdcdcdccdccbccbbbcca#....
.#bbbbbbccbbbbccddddcdccbcbbcccbbb#....
.#bbbbcbbbbbbbccddddccdcbccbbbcbba#....
..#bbbcccbbccccddedcddccbbbccccbb#.....
..#bbcccccccbbccdeddccbbbcccbbaab#.....
...#bbbcccccccccdedcccbccccbbaab#......
....#bbbbbccbbbcdecccbbbbbbbbba#.......
.....##bcccccccddedccccccbbba##........
.......###bbcccddedccccbbb###..........
..........####ddddddd####..............
..............#######..................
`)
const plume=tile(cobalt,`
..ddd..
.dbqbd.
dbqrrbd
dqrccrd
drcwkcd
.cdkdc.
..cbc..
...b...
`)
const wingSpread=tile(mallard,`
.....#####....
...##ababba#..
..#abbbcbbb#..
.#bcccbcccbb#.
#bccdccdccbc#.
#cddcddcddcc#.
.###ddddd###..
....#####.....
`)
const spots=[[1,10],[5,4],[10,1],[16,-1],[22,1],[27,5],[28,12],[23,15],[4,16],[10,10],[20,9]]
function bird(ctx,id,pose){
  const {step,bob,blink,t,graze}=pose
  const hen=id===0,duck=id===1
  const y=(hen?-14:duck?-12:-13)-bob
  const lift=step===0?0:Math.sign(step)
  const peck=graze&&Math.sin(t*10)>.1
  shade(ctx,hen?8:duck?10:13,2)
  feet(ctx,-4+lift,-5-(lift>0?1:0))
  feet(ctx,1-lift,-5-(lift<0?1:0))
  if(hen){
    plumage(ctx,-9,y)
    folded(ctx,-6,y+3+lift)
    const x=peck?2:0,top=peck?-10:y-5
    comb(ctx,x,top)
    eye(ctx,x+4,top+5,blink)
  }else if(duck){
    down(ctx,-12,y)
    wing(ctx,-11,y+2+lift)
    const x=peck?3:0,top=peck?-10:y-7
    const head=peck?nibble:drake
    head(ctx,x,top)
    eye(ctx,x+4,top+3,blink)
  }else{
    // One feather shakes after the next. The centre quills are shorter,
    // leaving the head visible even at the low point of a step.
    const x=-20+lift,top=y-18
    fan(ctx,x,top)
    for(const [u,v] of spots){
      const angle=t*3+u*.28
      const sway=Math.round(.65*Math.sin(angle))
      plume(ctx,x+u+sway,top+v+Math.round(.7*Math.cos(angle)))
      if(Math.cos(angle)>.9){
        ctx.fillStyle=ink.w
        ctx.fillRect(x+u+sway+3,top+v+3,1,1)
      }
    }
    wingSpread(ctx,-8,y)
    if(peck){
      lowCrest(ctx,1,-13)
      eye(ctx,7,-6,blink)
    }else{
      crest(ctx,-3,y-10)
      eye(ctx,3,y-3,blink)
    }
  }
}

const artists={
  chicken:(ctx,pose)=>bird(ctx,0,pose),
  duck:(ctx,pose)=>bird(ctx,1,pose),
  peacock:(ctx,pose)=>bird(ctx,2,pose),
  sheep:(ctx,pose)=>flock(ctx,0,pose),
  alpaca:(ctx,pose)=>flock(ctx,1,pose),
  reindeer:(ctx,pose)=>flock(ctx,2,pose),
  cow:(ctx,pose)=>bovine(ctx,0,pose),
  buffalo:(ctx,pose)=>bovine(ctx,1,pose),
  yak:(ctx,pose)=>bovine(ctx,2,pose)
}

export function drawAnimal(ctx,species,x,y,time,opts={}){
  if(!Object.hasOwn(artists,species))return
  const t=time+(opts.phase||0),scale=opts.scale??1
  const step=opts.walking?Math.round(Math.sin(t*10)*2):0
  const graze=!!opts.eating&&!opts.walking
  const bob=opts.walking?+(step===0):+(Math.sin(t*2.4)>.65)
  const blink=(t+4)%3.6<.125,chew=graze&&Math.sin(t*12)>.14
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  ctx.scale(opts.left?-scale:scale,scale)
  ctx.imageSmoothingEnabled=false
  artists[species](ctx,{t,step,bob,blink,graze,chew})
  ctx.restore()
}
