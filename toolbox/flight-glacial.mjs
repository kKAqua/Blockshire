// M015 · Glacial Dragon. Native 64 px layers, matched to the resting cel.
// From dark indigo through ice blues to the pearl-white claws.
const ice={
  k:'#190831',b:'#190d52',z:'#4266bd',f:'#3668d9',e:'#508ced',r:'#64a3f4',
  q:'#75bbf8',h:'#86d1fc',y:'#ace7fc',x:'#d3edfc',p:'#bfd8fa',s:'#f2f5fb',
  j:'#dbd5e5',l:'#ceb8d4',v:'#aea3dd',n:'#4476dc',t:'#8dbcf2',a:'#faefe9'
}

export function glacialBody(v,standing,drop){
  const cel=standing.slice()
  function clear(x,y,w,h=1){
    for(let i=y;i<y+h;i++)cel.fill(null,64*i+x,64*i+x+w)
  }
  function paint(x,y,rows,step=1){
    for(const line of rows){
      const row=Array.isArray(line)?line[drop-1]:line
      for(let i=0;i<row.length;i++)if(row[i]!=='.')cel[64*y+x+i*step]=ice[row[i]]
      y++
    }
  }
  function restore(x,y,end){
    for(let i=x;i<=end;i++)cel[64*y+i]=standing[64*y+i]
  }
  if(v===0){
    // Remove both membranes, keeping the head fins and the crystal tail.
    const outline=[[20,33],[22,32],[22,32],[22,32],[21,33],[21,33],[21,33],
      [20,34],[20,34],[19,34],[19,34],[17,36],[15,38],[13,39]]
    outline.forEach(([a,b],i)=>{
      const y=34+i
      clear(7,y,a-7)
      clear(b+1,y,(y<42?47:y<45?46:y<47?45:43)-b-1)
    })
    paint(20,38,['.kr','kbh','khq','khh','kq','kh','rh','h'])
    paint(34,38,['.ke','.kh','.kq','kqh','kqh','kqh','kh','rh'],-1)
    paint(39,47,['kkkn','erqr','rrqr','reer','eee','vvl','jlk','kk'])
    if(!drop)return cel
    clear(12,44,30,14)
    clear(42,55,3)
    // Tail base and breast sit behind the arms.
    paint(35,47,['.kkkkkee','kbnrhhq','brqqhhh','rrqrrrr','rreeeee','ertvljl','nellllj','kkljjkk','..kkk'])
    const hind=[
      ['.....krrqk','......keqk','.....krrqk'],
      ['....keqhqk','.....kerhqk','.....kerqk'],
      ['...keqyhqek','....kerhqqk','.....kerhhqk'],
      ['..kerqhqrek','...kerqhqrek','.....krhhqrek'],
      ['.kerqhqrrek','...kerqhqrek','.....kerqhqrek'],
      ['.kerrrreek','...kerrrqrek','.....kerrhhrrek'],
      ['.keerrreek','...kerrrrek','.....kerqhqrek'],
      ['.kerrrrnk','....kerrrrnk','......kerqhqrek'],
      ['.krrqhrnk','....kerrrqnk','......kerrhqrek'],
      ['..kqyhrek','....krqhqrek','.......kerqqrek'],
      ['..krhqpnk','.....krhhqek','.......krqhqrek'],
      ['..kqpljvk','.....krhqpek','.......krhqqek'],
      ['...kkkkk','......kptlvk','.......krhqtzk'],
      ['', '.......kkkk','.......krrqtzk'],
      ['', '', '........kpjlzk'],
      ['', '', '.........kkkk']
    ]
    paint(12,44,hind)
    paint(41,44,hind,-1)
    for(let y=44;y<=51;y++)restore(18,y,35)
    paint(18,44,['.k','kh','kh'])
    paint(35,44,['.k','kh','kh'],-1)
    for(let y=52;y<=55;y++)restore(25,y,28)
    const paw=[
      ['bqhhhhk','bqhhhhk','bqhhhhk'],
      ['kqhhhyk','kqhyhhk','krhyhhk'],
      ['khyxyyk','kqhyyrk','kqhyyrk'],
      ['.kpsjsk','.kpysjk','.ktyptk'],
      ['.kkjlk','..ksjk','..ksjk'],
      ['...kk','...kk','...kk']
    ]
    paint(18,52,paw)
    paint(35,52,paw,-1)
  }else if(v===1){
    // Follow the neck down to the hip. Preserve the crystal at the left tip.
    const left=[26,23,21,20,19,18,18,18,17,17,16,16,16,22]
    const right=[30,32,32,35,34,36,38,39,38,37,35,32,29,26]
    left.forEach((x,i)=>clear(x,32+i,right[i]-x+1))
    paint(25,37,['..............k','............kbe','..........kbrrq',
      '........kberqh','......kberqhq','....kberqhhh','...keqhh','..krr','.kb'])
    if(!drop)return cel
    // Fold the thigh forward, heel back, and point the toes down.
    clear(22,44,14,14)
    paint(22,44,['.....kbrrqhhhh','....kberqhhyhh','kknfeeerqhhhhq','eerqhqhqqrrrer',
      'rrrqhhrqrrebbk','rrrqqrrrrebbkk','eeerreeebkkkkk','vvrrrbbkkkkkk','lvllkkk','jlkk','kk'])
    paint(22,44,[
      ['....krrqqhh','.....krrqhhh','.....krrqhhh'],
      ['...keryyhhr','....kerhyhhr','.....krhyhhq'],
      ['...kqyyyyhqk','....kqyyyhhrk','.....kqyyyhhqk'],
      ['..kqhxyyyhqb','....kqyyxyhhk','.....khyyxyhqk'],
      ['..khyyyyhhrk','....krhyyyhrk','.....kqhyhyhqk'],
      ['..kqhyhhhqbk','....kqhhhhqbk','.....krhhhhhqk'],
      ['..krhhhhqrk','....krhhhqrk','.....kqrhhqrk'],
      ['..krqhqqrk','....krrqqrk','.....krrqqrk'],
      ['..krqqqrbk','...kerqhrk','....kerqhrk'],
      ['..krrqqek','...krqhhrk','....krqhhrk'],
      ['..ktqhhpk','....krqhqk','....krqhqrk'],
      ['...kqpjspk','....krqhqpk','.....krqhqk'],
      ['...krptljk','.....krqypjk','......krhqpk'],
      ['....kkkkk','......ktpjlk','.......krtpk'],
      ['', '.......kkkk','........kpsk'],
      ['', '', '.........kk']
    ])
    // Relaxed forepaws. Retain the original shoulder, elbow and reach.
    clear(36,51,13,6)
    paint(42,51,['kznk','knerk','kerrk','krtpk','.kkk'])
    paint(36,51,[
      ['kqhhhqk','kqhhhqk','kqhhhqk'],
      ['kqhhhhk','.kqhhhqk','.kqhhhqk'],
      ['.khhhyqk','.kqhyhhk','.krhyhhk'],
      ['.khyxyqpk','.kqhhypk','.kqhhpk'],
      ['.kqjspjlk','..ktpsk','.kspqk'],
      ['..kkkkkk','...kkk','..kkk']
    ])
  }else{
    // The far leg is largely hidden behind the curled tail.
    const outline=[[21,33],[22,32],[22,32],[22,32],[22,32],[22,32],[22,32],
      [21,33],[21,33],[20,34],[20,34],[19,35],[19,35],[18,36],[16,38]]
    outline.forEach(([a,b],i)=>{
      clear(7,31+i,a-7)
      clear(b+1,31+i,45-b)
    })
    paint(20,35,['..k','..kr','..kr','.ker','.krq','kerr','krqh','krrq'])
    paint(34,35,['..k','..kr','..kr','.ker','.krq','kerr','krqh','krrq'],-1)
    paint(39,47,['kkkn','erqr','rrqr','reer','eee','vvl','jlk','kk'])
    paint(21,43,['erhh','rhhy','hyhy'])
    paint(34,42,['k','k','k','k'])
    if(!drop)return cel
    clear(12,44,31,16)
    const hind=[
      ['......kfrhhy','......kfrhhy','......kfrhhy'],
      ['.....kfrhyhh','.....kfrhyhh','......krhyhh'],
      ['....kfrhyhhq','.....krhyhhq','......krhyxhq'],
      ['...kerhyhyhq','.....krhyhhq','......krhyxhq'],
      ['...krhyhyhhq','.....krhyhhq','......krhyxhq'],
      ['...krhhhhhqr','.....krhhhqr','......krhhyhq'],
      ['...kerhhhqqr','.....krhhhqr','.......krhhq'],
      ['...knerhhqrr','.....kerhqqr','.......kerhhq'],
      ['...knerhqqrb','.....kerhqqrk','........kerqhqk'],
      ['....krhqqrbk','......kerhqqk','........krrqqrk'],
      ['....krhhqrbk','......krhhqrk','........krrhhqk'],
      ['....kqtqrrbk','.......krhqrk','........krehrnk'],
      ['.....krrrrk','.......krhqrk','........krehrnk'],
      ['......kkkk','........krrrk','.........krrqnk'],
      ['', '.........kkk','.........krrenk'],
      ['', '', '.........kkkk']
    ]
    paint(12,44,hind)
    // Foreshorten the far hock and occlude its upper edge with the tail.
    paint(23,50,[['qr','rr','qq'],['rr','qq','qh'],['bk','rk','hb']])
    paint(28,54,[
      ['....kerrek','..kerrrek','.kerrrek'],
      ['....kerrrk','..kerrqek','.krrhqek'],
      ['....krqek','..krqhqek','.krqhhqk'],
      ['.....kkk','..krrrek','.krrhqek'],
      ['', '...kkkk','.kerrek'],
      ['', '', '..kkkk']
    ])
    const tail=[22,22,23,23,24,24,25,25,26,26,28,30,33]
    tail.forEach((x,i)=>restore(x,44+i,42))
    paint(24,52,[['kb','bk','qb'],['k','k','nb']])
    if(drop===3)paint(26,57,['k','k'])
  }
  return cel
}
