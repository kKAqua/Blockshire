// The scene can run offline in an opaque frame. Keep the player-facing
// highlights here, newest first, alongside each release in CHANGELOG.md.
globalThis.createNoticeBoard=function(onVisible,onRename){
  const updates=[
    {
      version:'004',date:'2026-12-28',title:'Choose your equipment',
      notes:[
        'After your farm syncs, open Collection → Equipment before Enter. Select an NFT to review your choices.',
        'Select farm changes the preview. Tap Enter when you are ready to play.',
        'Use Visit farm for an equipped farm. Replacing a farm ends unfinished production and returns animals to your bag.',
        'New Admin draws leave your current equipment in place. A bundle requested earlier can still switch it on delivery.'
      ]
    },
    {
      version:'004',date:'2026-12-28',title:'Meet in the testnet plaza',
      notes:[
        'Tap Join online beside Local in the Market. Read the privacy notice and confirm to meet other testnet players.',
        'Your wallet address, character, position and chat are public in this room. No signature is needed. Practice has its own room.',
        'The count includes you. Tap Leave online to return to local play.'
      ]
    },
    {
      version:'004',date:'2026-12-28',title:'Merchant prices',
      notes:[
        'Trade again without tapping Refresh. The shop checks the latest inventory and block time for each quote.',
        'Tap Review sale at the Produce Vendor to see your proceeds after tax. You can check the price without signing.',
        'If a price check stalls, the buttons unlock after 12 seconds. Your quantity stays in place so you can try again.'
      ]
    },
    {
      version:'004',date:'2026-12-27',title:'Recover a wallet request',
      notes:[
        'Wallet finished but still waiting? Tap SEED, then Recover game. Check that nothing is pending before syncing your farm. Nothing is resent.',
        'Close the panel and tap a tool or seed in your hotbar while your last action confirms.',
        'Tap your SEED balance to check the previous request. The game checks in the background without repeating the same message.',
        'If an inventory update fails after confirmation, the game reloads your farm and checks the original block again.'
      ]
    },
    {
      version:'004',date:'2026-12-27',title:'The fitting room is open',
      notes:[
        'Visit the Clothing Shop. Tap the mirror, the red curtain or the tailor to try on outfits and headwear together.',
        'Turn around, walk or compare with Original. Trying things on is free. Your equipped look stays the same when you leave.'
      ]
    },
    {
      version:'004',date:'2026-12-22',stage:'RC4 preview',title:'Your character’s name',
      notes:[
        'Equip an unnamed character and choose its first name for free in Account. Later changes cost SEED. Review the current price here before paying.',
        'A name stays with its character across trades. Every character earns one starter grant on its first equip.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'Three roads from the square',
      notes:[
        'Look northwest for the plains and north for the snowy highlands. Cross the stone bridge and follow the road past the fishmonger to the coast.',
        'Select your homestead on the map to choose Farm or Ranch. A lock marks land you do not own. Equip another farm from your bag.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'Past the fishmonger',
      notes:[
        'Follow the flagstones past the fishmonger’s steps. A short dirt path winds southeast under the trees.',
        'Watch for fireflies at dusk. The path ends in the woods for now.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'The fishmonger’s loft',
      notes:[
        'Cross the stone bridge from the workshop. The catch is on display under the striped canopy, next to the drying nets.',
        'The flagstones now lead to the steps below the silver fish sign. The lantern and round loft window light up after dusk. The shop remains closed for trade.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'A clear path to the workshop',
      notes:[
        'The old boat has moved away. Follow the flagstones up the workshop steps and open the timber door. For tools and crafting, speak to the smith under the awning on the left.',
        'Across the bridge, the fishmonger now displays the catch in low wooden trays under a slate roof. Trading is still closed.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'The fishmonger’s new shop',
      notes:[
        'Follow the lanterns across the low stone arch. The bridge now rises gently in the middle and meets both banks at the same height.',
        'Look for the blue fish sign and the striped awning on the east bank. Walk up to the ice counter or the steps. The shop is still closed for trade.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'Over the stone bridge',
      notes:[
        'Head east from the Wishing Pool. Cross the stone bridge just south of the fishing boat to visit the fish stall. Trading is not open yet.',
        'Back on the west bank, follow the riverside path behind the Player Market to Caravan Camp. Take the lane past the counter to return to the pool.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'The river bend',
      notes:[
        'Follow the stones past the workshop to the fishing boat. Look across the river for a blue roof and a striped fish stall.',
        'The old footbridge is gone. The path north of the Wishing Pool leads back to your farm.',
        'The market and camp are closer to the pool. Walk west past the tavern steps to explore the shaded trail.'
      ]
    },
    {
      version:'004',date:'2026-12-21',stage:'Editor preview',title:'A new path through the woods',
      notes:[
        'Follow the flagstones west from The Blue Lantern. The camera now stays with you at the edge of the woods.',
        'Take the open south path from the produce storehouse to the two pack alpacas at Caravan Camp.',
        'Watch the smith hammer at the anvil. Pick up your tools under the striped awning or step inside the workshop to look around.',
        'The Player Market has moved to the riverbank. The Trash Bin by its lantern returns discarded items to the treasury.',
        'Check the new board by the tavern for game updates.'
      ]
    },
    {
      version:'004',date:'2026-12-20',stage:'RC4 preview',title:'Shared meals and new companions',
      notes:[
        'Animals in the same pen now share one feeder. It holds 48 meals and feeds the animal with the earliest mealtime first.',
        'Repair a bridge or boat to search for pets. Catch the same species more than once and equip up to three pets by default.',
        'Meet other players in the plaza, chat and visit their farms. The Wishing Pool draws its prizes from the treasury.'
      ]
    },
    {
      version:'003',date:'2026-12-19',stage:'RC5',title:'Room to grow',
      notes:[
        'Use a hoe and hammer to grow your farm from one plot to nine plots and three pens.',
        'Harvest crops and clear wilted plants with a sickle. Track water needs and tool durability in your farm journal and tool rack.'
      ]
    },
    {
      version:'002',date:'2026-12-19',stage:'RC1',title:'Seasons and daily requests',
      notes:[
        'Four seasons and local weather affect crops and livestock. Check the forecast and draw water from the shared well.',
        'Earn SEED by filling daily requests at the tavern, workshop and produce stall.'
      ]
    },
    {
      version:'001',date:'2026-12-15',title:'The first homesteads',
      notes:[
        'The first 13 settlers could draw a Genesis character, house and farm.',
        'Plant and harvest crops, raise animals, tame pets and trade with other players.'
      ]
    }
  ]

  const element=(parent,tag,text)=>{
    const el=document.createElement(tag)
    if(text)el.textContent=text
    parent.append(el)
    return el
  }
  const dialog=element(document.body,'dialog')
  dialog.id='plaza-notices'
  dialog.setAttribute('aria-labelledby','bulletin-title')
  element(dialog,'style',`
    #plaza-notices{
      width:min(542px,calc(100vw - 26px));max-width:none;max-height:none;
      padding:6px;margin:auto;overflow:visible;border:3px solid #281b2a;
      color:#3e2930;background:#755052;
      box-shadow:inset 0 0 0 2px #efbe75,inset 0 4px #8f593d,0 4px #311c2a,0 14px 30px #120c1c88;
      font:500 15px/1.45 var(--pixel);touch-action:pan-y
    }
    #plaza-notices[open]{display:flex;flex-direction:column;height:min(598px,calc(100% - 206px))}
    #plaza-notices::backdrop{background:#100f23a8}
    #plaza-notices header{
      display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px 11px 16px;
      color:#ffe8b1;background:#24243d;border:2px solid #331f2b;
      box-shadow:inset 0 3px #44415a,inset 0 -3px #15162d
    }
    #plaza-notices h2{margin:0;font:bold 22px/1 var(--pixel)}
    #plaza-notices canvas{width:222px;max-width:100%;height:auto;image-rendering:pixelated}
    #plaza-notices button{
      width:42px;height:42px;padding:0;flex:none;border:2px solid #efc27b;outline:2px solid #130f20;
      color:#ffe1a9;background:#443142;border-radius:3px;box-shadow:inset 0 -4px #2b1e32,inset 0 3px #6c4b50;
      font:bold 26px/1 var(--pixel)
    }
    #plaza-notices button:is(:focus-visible,:hover){color:white;background:#85503d;outline-color:#fff6c6}
    #plaza-notices button.rename{
      width:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;
      margin:7px 3px 9px;padding:0 13px;border:2px solid #fff0b6;outline-color:#361c21;
      background:linear-gradient(#ffe5a2 48%,#f2b958 50%);color:#522a21;
      box-shadow:inset 0 -4px #cb782f,0 3px #3e2430;font:700 16px/1.1 var(--pixel)
    }
    #plaza-notices button.rename small{font:bold 13px/1 var(--pixel)}
    #plaza-notices button.rename:is(:hover,:focus-visible){filter:brightness(1.1);outline-color:#fff6c6}
    #plaza-notices section{
      flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;
      user-select:text;padding:0 clamp(15px,5vw,28px);border:2px solid #422631;border-top:0;
      background:linear-gradient(90deg,#e8ba79,#fbe1ac 5%,#ffedc5 50%,#fbe1ac 95%,#e8ba79);
      box-shadow:inset 0 4px #ae6b4170,inset 0 -5px #b4713b50;
      scrollbar-color:#956143 #ebc487;scrollbar-width:thin
    }
    #plaza-notices section:focus-visible{outline:2px solid #435253;outline-offset:-5px}
    #plaza-notices article{padding:22px 0}
    #plaza-notices article+article{border-top:2px dashed #bd8c57}
    #plaza-notices p{
      margin:0;display:flex;align-items:center;flex-wrap:wrap;gap:5px 9px;
      font:bold 12px/1.4 var(--pixel);color:#71442e
    }
    #plaza-notices strong{
      padding:3px 7px;background:#4d4253;color:#fff2c6;
      box-shadow:inset 0 -2px #2e2036
    }
    #plaza-notices article:first-child strong{background:#93412d;box-shadow:inset 0 -2px #641f21}
    #plaza-notices time{margin-left:auto}
    #plaza-notices h3{font:bold 23px/1.14 var(--pixel);margin:12px 0 10px;text-wrap:balance}
    #plaza-notices ul{list-style:none;margin:0;padding:0}
    #plaza-notices li{padding-left:17px;position:relative}
    #plaza-notices li+li{margin-top:8px}
    #plaza-notices li::before{
      content:"";position:absolute;top:.55em;left:2px;width:6px;height:6px;
      background:#a85b32;box-shadow:inset 2px 2px #dc8841;transform:rotate(45deg)
    }
    @media(max-width:440px),(max-height:540px){
      #plaza-notices{font-size:14px}
      #plaza-notices header{padding:6px 8px 7px 12px}
      #plaza-notices article{padding:17px 0}
      #plaza-notices h3{font-size:21px}
      #plaza-notices p{font-size:11px;gap:5px}
    }
    @media(max-width:349px){
      #plaza-notices canvas{width:148px}
      #plaza-notices p{font-size:10px}
    }
    @media(max-height:540px){
      #plaza-notices[open]{height:calc(100% - 132px)}
      #plaza-notices header{padding:2px 6px 3px 12px}
      #plaza-notices button{height:38px}
      #plaza-notices article{padding:12px 0}
    }
    @media(max-height:320px){#plaza-notices[open]{height:calc(100% - 48px)}}
  `)

  // A two-tone title at the same pixel pitch as the game HUD. Keep the
  // accessible name on the heading, independent of the bitmap.
  const header=element(dialog,'header'),title=element(header,'h2')
  title.id='bulletin-title'
  title.setAttribute('aria-label','Game updates')
  const art=element(title,'canvas')
  art.setAttribute('aria-hidden','true')
  art.width=74;art.height=12
  const c=art.getContext('2d')
  const glyphs={
    G:[14,17,16,23,17,17,14],a:[0,0,14,1,15,17,15],m:[0,0,26,21,21,21,21],
    e:[0,0,14,17,31,16,14],u:[0,0,17,17,17,19,13],p:[0,0,30,17,17,17,30,16,16],
    d:[1,1,15,17,17,17,15],t:[0,8,30,8,8,9,6],s:[0,0,15,16,14,1,30]
  }
  for(const dy of [1,0]){
    let x=1
    for(const letter of 'Game updates'){
      if(letter===' '){x+=5;continue}
      glyphs[letter].forEach((line,y)=>{
        c.fillStyle=dy?'#91533b':y<5?'#ffefc4':'#ffcf85'
        for(let j=0;j<5;j++)if(line&(16>>j))c.fillRect(x+j,y+dy+1,1,1)
      })
      x+=6
    }
  }
  const dismiss=element(header,'button','×')
  dismiss.type='button'
  dismiss.setAttribute('aria-label','Close')
  dismiss.autofocus=true
  if(onRename){
    const rename=element(dialog,'button','Rename character')
    rename.type='button'
    rename.className='rename'
    element(rename,'small','SEED ›')
    rename.addEventListener('click',()=>{
      if(!dialog.open)return
      close()
      onRename()
    })
  }
  const list=element(dialog,'section')
  list.tabIndex=0
  list.setAttribute('aria-label','Release notes, newest first')
  const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  for(const {version,date,stage,title,notes} of updates){
    const article=element(list,'article')
    const meta=element(article,'p')
    element(meta,'strong','Ver. '+version)
    if(stage)element(meta,'span',stage)
    element(meta,'time',dateFormat.format(new Date(date))).dateTime=date
    element(article,'h3',title)
    const items=element(article,'ul')
    for(const note of notes)element(items,'li',note)
  }

  function close(){
    if(!dialog.open)return
    dialog.close()
    onVisible?.(false)
  }
  dismiss.addEventListener('click',close)
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
  })
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  return {
    get visible(){return dialog.open},
    open(){
      if(dialog.open)return
      dialog.showModal()
      list.scrollTop=0
      onVisible?.(true)
    },
    close
  }
}
