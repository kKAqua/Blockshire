// M005 · Gaia Dragon. Approved V5 landing and airborne poses.
const ink='#21152d'
const masks=[
  // Native outline of the neck, torso and tail at each height of the folded wing.
  [[33,17,40],[34,18,40],[35,19,39],[36,20,38],[37,21,37],[38,21,37],[39,21,37],[40,21,37],[41,20,38],[42,20,38],[43,20,38],[44,19,39],[45,18,40],[46,16,42]],
  [[28,27],[29,26],[30,26],[31,26],[32,27],[33,28],[34,28],[35,29],[36,29],[37,29],[38,29],[39,29],[40,28],[41,26],[42,24]],
  [[31,20,42],[32,21,41],[33,22,40],[34,22,40],[35,22,40],[36,22,40],[37,23,39],[38,23,39],[39,23,39],[40,22,40],[41,21,41],[42,20,42],[43,19,43],[44,18,43]]
]
function unfold(frame,v){
  const data=frame.slice()
  for(const [y,l,r] of masks[v]){
    for(let x=0;x<64;x++){
      if(v===1 ? x<l&&!(x<18&&y>=41) : x<l||x>r&&x<(v===0?51:52))data[y*64+x]=null
    }
    if(y>34&&y<43){
      data[y*64+l]=ink
      if(r)data[y*64+r]=ink
    }
  }
  return data
}
// Three lift-off poses, played backwards on landing. Keep the hip anchored,
// turn the knee in under the belly and let the toes hang below the hock.
// No part of the pose is driven by wing phase.
const legInk={k:'#1b0c1f',s:'#225a3e',g:'#2d7640',m:'#468c34',l:'#599328',
  h:'#68a926',p:'#80bc1f',t:'#97cf1c',a:'#e0a668',c:'#fce8b9',b:'#bb7a5d',
  w:'#7e954d',u:'#f8cb77',r:'#d68c5f',d:'#95584d',j:'#f7d9a0'}
export function gaiaBody(v,standing,drop){
  const body=unfold(standing,v)
  if(!drop)return body
  const cel=body.slice()
  function paint(x,y,rows,reverse=false){
    for(const row of rows){
      for(let i=0;i<row.length;i++){
        if(row[i]!=='.')cel[64*y+x+(reverse?-i:i)]=legInk[row[i]]
      }
      y++
    }
  }
  function clear(x,y,w,h){
    for(let i=y;i<y+h;i++)cel.fill(null,64*i+x,64*i+x+w)
  }
  function restore(x,y,end){
    for(let i=x;i<=end;i++)cel[y*64+i]=body[y*64+i]
  }
  // Columns show release, flexion and the held pose. Dots reveal the layer below.
  function key(rows){return rows.map(row=>row[drop-1])}
  if(v===0){
    // Front. Reveal the tail root as the far thigh leaves its standing pose.
    clear(16,44,28,14)
    paint(40,48,['kkk','ggsk','mlmg','lmml','lwwb','abrr','rdbb','kkkk'])
    const rear=key([
      [''               , ''               , ''],
      [''               , ''               , ''],
      ['..kk'           , ''               , ''],
      ['..kmg'          , '...kk'          , ''],
      ['.kmhlgk'        , '...kmgk'        , '....kk'],
      ['.kmlhlgk'       , '..kmlmgk'       , '...kgmgk'],
      ['.kmlhlgk'       , '..kmlhmgk'      , '...kglmk'],
      ['.kmlhmgk'       , '..kglhmgk'      , '...kglmgk'],
      ['..kglmgk'       , '...kgmlmgk'     , '....kgmlgk'],
      ['..kgmlgk'       , '...kgmlmgk'     , '.....kgmlgk'],
      ['..kghmgk'       , '....kmlmgk'     , '.....kgmlmgk'],
      ['..kmlhgk'       , '....kgmlgk'     , '......kglmgsk'],
      ['..kbajbk'       , '.....kmlhgk'    , '......kmlhmgk'],
      ['...kkkk'        , '.....kbajbk'    , '.......kmlmgk'],
      [''               , '......kkkk'     , '.......kgbabk'],
      [''               , ''               , '........kkkk']
    ])
    paint(16,44,rear)
    paint(43,44,rear,true)
    // The elbows stay fixed. The wrists relax inwards while the visible
    // part of each claw shortens to its tip. Keep the standing reach.
    for(let y=44;y<=50;y++)restore(20,y,39)
    for(let y=51;y<=55;y++)restore(28,y,31)
    paint(39,53,['k','k','k'])
    const paw=key([
      ['kghhhhlk', 'kghhhhlk', 'kghhhhlk'],
      ['kmlhhhlk', 'kmlhphlk', 'kmlhphlk'],
      ['.klhphwk', '.klhphmk', '.kmhplmk'],
      ['.kwjucak', '.kmhuwak', '.kmluhwk'],
      ['.kacabjk', '.kjacak',  '..kcbjk'],
      ['..kkkkk',  '..kkkk',   '...kkk']
    ])
    paint(20,51,paw)
    paint(39,51,paw,true)
  }else if(v===1){
    // Side. The thigh rotates forward, the hock folds back, then the small
    // paw turns down. Reveal the tail and belly behind this shorter haunch.
    clear(22,44,14,13)
    paint(22,44,['..kkmgmlhhhppp','..ksgmllhhphhp','..kmllhhlshphl',
      'kkgmllllmgsghh','ksmllllmgsskkk','hmlllllmgsskkk',
      'lhhllllmgsskkk','mmllmggsskkkkk','gmmwwwbkkk',
      'wrrrbkk','rbddkk','ddkk','k'])
    const near=key([
      ['.kkgmlhhpp'     , '..kgmlhhpp'     , '...gmlhhpp'],
      ['..klhpplmhp'    , '...kmlhhppl'    , '....gmhhppp'],
      ['..khpttphsk'    , '...klhpptphk'   , '....klhpptphk'],
      ['..khppttpplk'   , '...klhptttphk'  , '....kmhptttphk'],
      ['..klhpptpphk'   , '...kmhppppphk'  , '.....klhpppphk'],
      ['..kmhpppphlk'   , '...kglhppphlk'  , '.....kmhppphlk'],
      ['..kmhhhhhmgk'   , '....kmhhhhlgk'  , '......kmhhlmgk'],
      ['...kmlhlmgk'    , '....kgmlmlgk'   , '.....kgmllmgk'],
      ['...kgmmmgk'     , '....kgmmmgk'    , '....kgmlmgsk'],
      ['...kgmlhgk'     , '....kmlhmgk'    , '....kmlhmgk'],
      ['...kmlhhmwk'    , '....kmlhhgk'    , '....kmlhmgk'],
      ['....klhlucak'   , '.....khlhmwk'   , '.....kmlhlgk'],
      ['....kgmhabak'   , '.....kmlhuak'   , '......kmlhlgk'],
      ['.....kkkkkk'    , '......kgmajbk'  , '.......kgmhwk'],
      [''               , '.......kkkkk'   , '........kgaak'],
      [''               , ''               , '.........kkk']
    ])
    paint(22,44,near)
    // The far paw sits higher in shadow. Angle the near wrist forward,
    // then turn the toes back towards the chest as the forefoot unloads.
    clear(36,51,12,6)
    const far=key([
      ['ksgsk',  'ksgsk',  'ksgsk'],
      ['ksmgsk', 'ksmgsk', 'ksmgk'],
      ['kgmlgk', 'kgmlgk', 'kglmk'],
      ['kgmbak', 'kgmbk',  'kgbak'],
      ['.kbbdk', '.kbbk',  '.kkk'],
      ['..kkk',  '..kk',   '']
    ])
    const paw=key([
      ['klhhhmk',   'klhhhmk',   'klhhhmk'],
      ['kmhhphk',   '.kmhhplk',  '.kmlhphk'],
      ['.klhphwk',  '.klhphmk',  '.kmlhphlk'],
      ['.kmhwuack', '.kmhhuwk',  '.kmlhwk'],
      ['..kbjacbk', '..kajcak',  '.kcawk'],
      ['...kkkkk',  '...kkkk',   '..kkk']
    ])
    paint(42,51,far)
    paint(36,51,paw)
  }else{
    // Back. Paint behind the tail so its curve stays intact in every pose.
    clear(16,44,32,17)
    const rear=key([
      ['...ksmppphl'    , '...ksmppphl'    , '...ksmppphl'],
      ['..kmlpppphl'    , '...kmlppphl'    , '...kgmlhphl'],
      ['..klhptphhl'    , '...klhppphl'    , '....kmlhphl'],
      ['..khpttpphl'    , '...klhppphl'    , '....kmlhphl'],
      ['..klhpppphl'    , '...kmhppphl'    , '....kmlhphl'],
      ['..klhhppphm'    , '...kmhhpphm'    , '....kgmlhhm'],
      ['..kmlhhhhlg'    , '...kgmlhhlg'    , '....kmlhlg'],
      ['..kgmllhlmg'    , '....kmlhlmg'    , '.....kgmlmg'],
      ['...kmlhhmgsk'   , '....kgmlhmgk'   , '......kmlhmgk'],
      ['...kmlhlmgsk'   , '.....kmlhmgk'   , '......kmlhmgk'],
      ['...kgmlhmgsk'   , '.....kmlhlgsk'  , '......kgmlmgsk'],
      ['...kglllmggk'   , '......kmlhlgsk' , '.......kmlhlgsk'],
      ['...kgmlmmgsk'   , '......kmlhmgsk' , '.......kgmlhlgk'],
      ['....kgggssk'    , '......kglmggsk' , '.......kgmlhgsk'],
      ['.....kkkkk'     , '.......kgmgsk'  , '........kmlmgsk'],
      [''               , '........kkkk'   , '........kglmgsk'],
      [''               , ''               , '.........kkkkk']
    ])
    paint(16,44,rear)
    paint(47,44,rear,true)
    const tail=[24,24,24,24,23,22,22,23,24,25,26,27,30,32]
    tail.forEach((x,i)=>restore(x,44+i,47))
  }
  return cel
}
