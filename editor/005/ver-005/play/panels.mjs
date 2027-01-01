import {styleBag} from './catalog-goods.mjs?v=d04b8ba9a86d74f4'
import {baseSlot,characterDesign} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {characterCard} from './wardrobe-art.mjs?v=d04b8ba9a86d74f4'
import {inventory,renderInventory,addEquipment,inspectStock} from './inventory.mjs?v=d04b8ba9a86d74f4'
import {walletPlanting} from './starter.mjs?v=d04b8ba9a86d74f4'
import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {claimHomePlan} from './interior.mjs?v=d04b8ba9a86d74f4'
import {wardrobePlan} from './wardrobe-wallet.mjs?v=d04b8ba9a86d74f4'
import {renderDrink} from './beer-ui.mjs?v=d04b8ba9a86d74f4'
import {beerPlan} from './beer.mjs?v=d04b8ba9a86d74f4'
import {formatEther} from '../ethers.min.js'
import {supportsAnimals} from './livestock.mjs?v=d04b8ba9a86d74f4'
import {renderMarket} from './market.mjs?v=d04b8ba9a86d74f4'
import {renderRanch} from './ranch.mjs?v=d04b8ba9a86d74f4'
import {renderAtlas,renderFarmBag} from './atlas.mjs?v=d04b8ba9a86d74f4'
import {renderAlbum} from './album.mjs?v=d04b8ba9a86d74f4'
import {renderForecast} from './forecast.mjs?v=d04b8ba9a86d74f4'
import {renderField,renderFertilizer} from './field.mjs?v=d04b8ba9a86d74f4'
import {renderErrands,toolReadout,purpose} from './errands.mjs?v=d04b8ba9a86d74f4'
import {characterStarter,renderCharacterName} from './admission.mjs?v=d04b8ba9a86d74f4'
import {equipOp} from './draw/pools.mjs?v=d04b8ba9a86d74f4'

export function node(host,tag,value,cls){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(value!=null)el.textContent=value
  host.append(el)
  return el
}
export function button(host,label,click,cls=''){
  const b=node(host,'button',label,cls)
  b.type='button'
  b.onclick=click
  return b
}
export const units=x=>formatEther(x).replace(/\.0$/,'')
const groups=['GenesisCharacters','Houses','Farms','Farm','Items','Wildlife']
const names={profile:'Character',account:'Account',unlocks:'Unlocks',gameSession:'Game session',wardrobe:'Wardrobe',album:'Collection',help:'Field guide',bag:'Your bag',map:'World map',forecast:'Weather forecast',camp:'Camp',market:'Market',tasks:'Tasks',fertilizer:'Use fertilizer',store:'Shop',craft:'Crafting',npc:'Market',well:'Well',pen:'Ranch',plot:'Field'}
export const heading=(section,detail,s)=>section==='npc'?s?.npcs?.find(n=>Number(n.id)===Number(detail.npcId))?.name||'Town':
  section==='plot'?'Plot '+(detail.plot+1):section==='pen'?'Pen '+(detail.pen+1):names[section]||'BlockShire'
const find=(rows,key,id)=>rows.find(r=>r.collection===key&&String(r.id)===String(id))
function tile(host,asset,label){
  if(!asset)return
  const t=node(host,'div',null,'tile')
  const img=node(t,'img')
  img.alt=asset.name
  img.src=asset.image
  img.loading='lazy'
  node(t,'strong',asset.name)
  if(label)node(t,'span',label,'muted')
  return t
}
function bag(host,ctx){
  const {state:s,rows,open,c,detail={}}=ctx
  if(!s.active)return node(host,'p','Activate your account to open your bag.','muted')
  const {entries,add}=inventory(rows)
  if(s.playing){
    function stock(key,amounts,first,second){
      amounts.forEach((value,i)=>{
        const id=i<amounts.length/2||!second?first+i:second+i-amounts.length/2
        const row=find(rows,key,id)
        if(key==='Farm'&&id>=3000&&id<3016){
          const free=walletPlanting(s,id-3000)
          if(free){
            // The free uses are not transferable inventory. Keep the owned count separate.
            add(key,id,value||free,{badge:'★'+free+(value?' · ×'+value:'')})
            return
          }
        }
        const voucher=key==='Farm'&&id>=5000&&id<=5010&&supportsAnimals(c)
        add(key,id,value,voucher?{name:(row?.name||'Animal')+' voucher'}:{})
      })
    }
    stock('Farm',s.journey.garden.stock,3000,4000)
    stock('Farm',s.goods,5000,6000)
    stock('Items',s.items.slice(0,2),7000)
    addEquipment(add,s,toolReadout,purpose)
    for(const p of s.ranch.pets)add('Wildlife',p.species,1,{badge:'#'+p.id,key:'pet:'+p.id,render:view=>{
      node(view,'p',(p.active?'Equipped · ':'')+p.effects,'muted')
      button(view,'Camp',()=>open('camp',{campTab:'pets'}))
    }})
  }
  if(s.beer?.units)add('Farm',6100,s.beer.units,{name:'Wheat Beer',custom:true,render:view=>{
    const update=renderDrink(view,{rows,heldItem:ctx.heldItem,beer:s.beer,paused:s.trade,vitals:s.vitals,
      drink:async()=>ctx.send(await beerPlan(ctx,s.beer,'drinkBeer')),
      sell:()=>open('market',{sellBeer:true})})
    ctx.onClock?.(()=>{if(view.isConnected)update(s.vitals)})
  }})
  const tabs=renderInventory(host,{entries,detail,onBack:ctx.onBack,
    assignSlot:s.playing&&ctx.assignSlot?(view,item)=>ctx.assignSlot(view,item,ctx.close):undefined,
    inspect:(view,item)=>inspectStock(view,item,ctx)})
  if(s.playing&&s.styleStock){
    const section=node(host,'details',null,'npc-fold')
    node(section,'summary','Item styles')
    const styles=node(section,'div',null,'album')
    styleBag(styles,ctx,tile,button)
    if(!styles.childElementCount)section.remove()
  }
  return tabs
}

function wardrobe(host,ctx){
  const {state:s,rows,detail={},perform,performMany}=ctx
  if(!s.active)return node(host,'p','Activate your account first.','muted')
  const {draws=[],characterNames,characterProfiles}=s.journey
  const roster=s.farmRoster
  const paired=roster&&('houses' in roster||'bindings' in roster)
  const initial=detail.wardrobeTab??(s.playing?'look':draws[0]?.equipped==null?'characters':'farms')
  const tabs=panelTabs(host,[['look','Outfits'],['characters','Characters'],['farms','Farms']],{
    label:'Wardrobe',initial,onChange:show
  })
  function show(key){
    detail.wardrobeTab=key
    const pane=tabs.panes[key]
    if(pane.firstChild)return
    if(key==='look')return ctx.outfits(pane)
    if(key==='characters'){
      if(ctx.starter){
        const starter=node(pane,'div',null,'stack')
        button(starter,ctx.starter.label,ctx.starter.run)
        node(starter,'small',ctx.starter.items+' · '+ctx.starter.notice,'muted')
      }else if(!paired){
        const choices=draws.filter(e=>e.equipped==null&&e.held.length===1&&
          !(e.pool===2&&roster?.equipped.length)).map(e=>equipOp(e,e.held[0])).filter(Boolean)
        if(choices.length>1)button(pane,'Equip together',()=>performMany(choices))
      }
      if(!draws[0]?.held.length)node(pane,'p','No characters yet.','muted')
    }else{
      renderFarmBag(pane,ctx)
      if(ctx.saleDetails&&ctx.c?.Furniture)for(const asset of roster?.houses??[]){
        if(asset.design!=null)button(pane,'Sale details · House #'+asset.id,()=>ctx.saleDetails('house',asset.id),'text')
      }
      for(const token of s.journey.unclaimedFurniture??[])
        button(pane,'Claim bed + wardrobe · House #'+token,()=>ctx.send(claimHomePlan(token)),'secondary')
    }
    for(const e of draws){
      if((e.pool===0)!==(key==='characters')||e.pool===1&&paired||e.pool===2&&roster)continue
      for(const id of e.held){
        const character=e.pool===0
        const profile=character?characterProfiles?.[id]:null
        const alias=character?characterNames?.[id]:null
        const template=find(rows,groups[e.pool],profile?baseSlot(13,profile.race):id)
        const item=character&&s.journey.wardrobe?.characters.find(c=>c.id===id)
        const row=item?characterCard(template,item):template
        const current=e.equipped===id
        const card=node(pane,'article',null,'wardrobe-card')
        const head=node(card,'div',null,'bar')
        if(row?.image){
          const icon=node(head,'img',null,'icon')
          icon.src=row.image
          icon.alt=''
        }
        node(head,'strong',(alias||characterDesign(profile)?.name||row?.name||['Character','House','Farm'][e.pool])+' #'+id)
        if(current)node(head,'b','Equipped')
        const op=equipOp(e,id)
        if(op)button(head,'Equip',()=>perform(op))
        if(!character)continue
        const status=[profile?'Generation '+profile.generation:'',characterStarter(s.journey,id)].filter(Boolean)
        if(status.length)node(card,'small',status.join(' · '),'muted')
        if(current&&alias==='')renderCharacterName(card,id,alias,ctx.renameCharacter)
        if(ctx.saleDetails&&ctx.c?.Apparel)button(card,'Sale details',()=>ctx.saleDetails('character',id),'text')
        if(item&&!item.issued)button(card,'Claim original outfit',()=>ctx.send(wardrobePlan(item)),'text')
        if(current&&ctx.removeCharacter)button(card,'Unequip',ctx.removeCharacter,'secondary')
      }
    }
  }
  show(tabs.active)
}
function help(host,{open,state:s,rows=[],practice=false,c}){
  const lifecycle=practice||supportsAnimals(c)
  const routes=[
    ['First day',[
      ['cottage-key','Activate your wallet','Connect on Base Sepolia. Keep some test ETH for fees. Check the test USDC price before activating. Activation opens paid Genesis draws at the Wishing Pool without a character. The first wallet to equip a character gets free planting for one farm. Choose a first name for free in Wardrobe under Characters. For later changes, use the noticeboard beside the tavern.'],
      ['GenesisCharacters','Open your packs','Draw once each for a character, house and farm. Open the packs when they arrive. A character lets you manage all equipped farms. Assign one house per farm in Collection to enter. To trade for a missing card, use the BlockShire menu on the pack screen.'],
      ['map','Walk to the Market','Click or tap to walk. Use WASD or arrow keys to move, Shift to run and E to interact. Follow the path south or choose Market on the map.'],
      [7002,'Your starter tools','Your first pack request adds a watering can, bucket, hoe, hammer and sickle to your bag. Replace broken or traded tools with SEED or trade with another player.'],
      [3000,'Start your farm','Select seeds in the hotbar, then visit an empty plot. Starter planting covers wheat on the plains, sugarcane on the coast or potatoes in the highlands. The first qualifying sowing chooses one crop and farm. Sell produce at the market for SEED. Check the Crops guide for watering and harvesting.']
    ]],
    ['Crops',[
      [7002,'Select an item','Tap a slot, use 1–9 or scroll on the farm. Select the same slot again for empty hands. Open an item in Bag to choose its slot and hold it. A star marks free plantings.'],
      [3000,'Choose a seed','Select the seed you want to plant, including free seeds. Check the local growing time and water demand on the empty plot. Each watering uses one, two or three units, depending on the crop.'],
      [7002,'Visit the well','Select the watering can, fill it at the farm well, then tap the crop or walk up and press E. The first manual watering can boost growth.'],
      [7000,'Watch the soil','Follow each plot’s watering schedule. Dry soil can cost you yield or kill the plant. Watering or rain resets the timer. Select fertilizer to speed up growth without changing care intervals.'],
      [7006,'Harvest or clear','Select a sickle in the hotbar to harvest a ripe crop or clear a dead one. Both use durability. A dead crop gives no produce and blocks the plot until cleared.'+
        (lifecycle?' Harvest before the lifespan limit set at planting. Even a ripe, well-watered crop can expire.':'')],
      [7004,'Open more land','You start with one plot. Hold a hoe and visit the next locked plot to expand. Expand in order up to nine plots.']
    ]],
    ['Ranch',[
      [7005,'Open a pen','You start without pens. Select a hammer, then visit the next gate to spend SEED and hammer durability. You can open three pens, each with three spots for one breed.'],
      [5000,'Move animals in',lifecycle?'Buy an adoption voucher at the ranch, select it in the hotbar and redeem it in an empty spot. Its lifespan starts on adoption. Withdrawal and sale stop unfinished production. Completed produce goes to the current owner.':
        'Buy an animal at the ranch and move it from your bag into an empty spot.'],
      [7003,'Fill the trough','Select a bucket, fill it at your farm well and bring it to the pen. The minimum water level for feeding covers a full pen, even with just one animal.'],
      [7001,'Feed on time','Select the required crop for a normal meal or Feed for a boosted meal. Check the deadlines in your pen. Rain fills water only. '+
        (lifecycle?'Animals cannot eat or drink in the bag. Move them back to a pen in time to feed them. Care never extends their maximum lifespan.':
        'Feed by hand before starvation or return idle animals to your bag.')],
      [4000,'Automatic feeder','Unlock with SEED and select the required crop to stock one feeder for all three spots. The animal due first eats first. If there is too little food for a tie, priority rotates. Collect by hand and feed with water to start a new cycle.'],
      [6000,'Collect and care','Collect produce as it becomes ready. '+(lifecycle?
        'A dead animal is still an NFT. Return it to your bag, sell it or pay to dispose of it. ':'Clear a dead animal to free its spot. ')+
        'Check the fee for each breed and keep SEED in reserve.']
    ]],
    ['Town & sky',[
      ['map','Travel and check your gear','Select a landmark on Map to travel. Press B for your bag. Select a tool to see its condition and water level. Open Collection to inspect any card.'],
      [6000,'Trade produce','Sell crops at the produce stall or animal products at the Tavern. Each item has its own pool. Review the current total, tax and price impact. A quote expires after two minutes.'],
      [6100,'Brew Wheat Beer','Visit the Blue Lantern with wheat in your bag. Brew a batch, then select it in the hotbar to drink from your bag, or list it on the player market. Drinking never replaces a meal bonus. The cooldown uses real time.'],
      [4000,'Take requests','Visit the Tavern, Workshop and produce stall for daily requests. Press T to check up to five active tasks. Read release notices in your house mailbox. Enter the Genesis draw at the Wishing Pool. Harvest or craft after accepting. Watering days need not be consecutive.'],
      ['Farms','Watch the forecast','Select the clock in the top left for today and six more days. A game day lasts 900 ticks. Each season lasts 90 days. The forecast shows effects on yield and survival.'],
      [7002,'Let the rain help','Rain and thunderstorms water growing crops and keep troughs full without tool wear. Rain does not speed growth. For an active watering task, use Record rain in Tasks while a crop is growing.']
    ]]
  ]
  if(s?.farmRoster)routes[0][1].push(['Farms','Manage your farms',
    'Equip a farm in Collection, then assign a house to open it. Each farm needs a separate house. Pick Farm or Ranch on the map to travel. Plots and pens stay on their farm. Your bag and SEED travel with you.'])
  if(practice){
    routes[0][1].splice(0,2,
      [4000,'Practice on the Plains','Try growing wheat and raising chickens. Your practice SEED and tools last until you leave. Nothing is minted or saved to a wallet.'],
      [7006,'Use the farm journal','Choose Journal to check all plots and pens. Select the clock to change rain or skip time. In the live game, weather and time come from the chain.'])
  }
  const nav=node(host,'nav',null,'kit-routes')
  nav.setAttribute('aria-label','Guide chapters')
  const list=node(host,'ol',null,'kit-trail')
  list.setAttribute('aria-live','polite')
  function show(index){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    list.replaceChildren()
    const [name,steps]=routes[index]
    list.setAttribute('aria-label',name)
    steps.forEach(([key,label,info],i)=>{
      const step=node(list,'li')
      const icon=node(step,'div',null,'kit-icon')
      const src=key==='map'||key==='cottage-key'?'../../art/items/icons/'+key+'.png':
        typeof key==='string'?find(rows,key,0)?.image:find(rows,key>=7000?'Items':'Farm',key)?.image
      if(src){
        const img=node(icon,'img')
        img.alt=''
        img.src=src
      }
      node(icon,'span',String(i+1))
      const copy=node(step,'div',null,'kit-copy')
      node(copy,'h3',label)
      node(copy,'p',info)
    })
  }
  const buttons=routes.map(([title],i)=>button(nav,title,()=>show(i),'secondary'))
  show(s?.playing&&!practice?1:0)
  if(s?.playing){
    const links=node(host,'div',null,'actions')
    button(links,practice?'Time & rain':'Weather forecast',()=>open('forecast'))
    button(links,'Open map',()=>open('map'),'secondary')
  }
}
export async function renderPanel(host,ctx){
  const {section,open,close,state:s}=ctx
  if(section==='album')return renderAlbum(host,ctx)
  if(section==='help')return help(host,ctx)
  if(!s)return close()
  if(section==='wardrobe')return wardrobe(host,ctx)
  if(section==='profile'){
    const id=s.journey?.draws?.[0]?.equipped
    node(host,'p',id==null?'No character equipped.':(s.journey.characterNames?.[id]||'Character')+' #'+id)
    return
  }
  if(section==='account'){
    const routes=[['wallet','Wallet']]
    if(s.active&&s.journey?.draws&&s.journey.adminSupply)routes.push(['draw','Admin'])
    const {panes}=routes.length===1?{panes:{wallet:host}}:panelTabs(host,routes,{
      label:'Account',initial:ctx.detail?.accountTab,onChange:key=>{if(ctx.detail)ctx.detail.accountTab=key}})
    const {wallet}=panes
    node(wallet,'h3','Base Sepolia · Ver. 005')
    node(wallet,'code',ctx.account)
    node(wallet,'p',units(s.balance)+' SEED')
    node(wallet,'p',ctx.mode==='ready'?'Your wallet offers optional smart account setup for grouped actions.':ctx.mode==='supported'?'Your wallet supports grouped actions.':'Your wallet confirms each transaction separately.','muted')
    if(!ctx.practice&&s.active&&ctx.c?.UnlockCatalog)button(wallet,'Unlocks',()=>open('unlocks'),'secondary')
    if(!ctx.practice&&ctx.gameSession){
      const live=ctx.gameSession.current()
      button(wallet,live?'Game session · Farm #'+live.farm:'Game session',()=>open('gameSession'),'secondary')
    }
    if(!s.playing&&s.active&&ctx.c?.PaidDraw)button(wallet,'Wishing Pool',()=>open('wish'),'secondary')
    if(s.playing&&s.vitals)button(wallet,'Food & rest',()=>open('vitals'),'secondary')
    const requestBox=node(wallet,'div',null,'stack')
    let shownRequest
    function updateRequest(){
      const pending=ctx.pending?.()
      requestBox.hidden=!pending
      if(!pending){shownRequest=null;requestBox.replaceChildren();return}
      const snapshot=JSON.stringify(pending,(_,v)=>typeof v==='bigint'?String(v):v)
      if(shownRequest===snapshot)return
      shownRequest=snapshot
      requestBox.replaceChildren()
      const text=pending.session?'A sponsored request is pending. Check its status before submitting another action.':
        pending.unverified?'Receipt not verified. Refresh your farm before continuing.':
        pending.sync?'Confirmed. Updating your game.':
        pending.hash?'Check this transaction in your wallet.':
        pending.id?'Check the group of actions in your wallet.':
        'No request ID returned. Check your wallet activity before continuing.'
      node(requestBox,'p',text,'muted')
      if(pending.hash)node(requestBox,'code',pending.hash)
      if(pending.id){
        const id=pending.id
        node(requestBox,'code',(pending.session?'Game session ':'Group ')+(id.length>24?id.slice(0,10)+'…'+id.slice(-8):id))
      }
      button(requestBox,'Check previous request',()=>ctx.send())
      if(pending.session||!ctx.reviewRequest||!(pending.id||pending.hash))return
      button(requestBox,'Recover game',()=>{
        requestBox.replaceChildren()
        node(requestBox,'p','Check wallet activity first. Continue only if nothing is pending.','warn')
        node(requestBox,'p','Sync your farm and set aside this local request. This cannot cancel or resend it. Check your inventory before repeating an action.','muted')
        if(pending.id)node(requestBox,'p','Further actions will use separate confirmations this session.','muted')
        button(requestBox,'Nothing pending · Sync farm',async()=>{
          requestBox.replaceChildren()
          node(requestBox,'p','Checking wallet and syncing farm…','muted').setAttribute('role','status')
          try{await ctx.reviewRequest(pending)}
          finally{shownRequest=null;updateRequest()}
        })
        button(requestBox,'Back',()=>{shownRequest=null;updateRequest()},'secondary')
      },'secondary')
    }
    updateRequest()
    ctx.onRequestChange?.(updateRequest)
    if(s.active&&s.journey.draws){
      const {draws,adminSupply}=s.journey
      if(s.playing&&(adminSupply||draws.some(d=>d.state===2||d.state===3)))
        button(panes.draw??wallet,'Open Genesis packs',ctx.openPacks)
      if(adminSupply){
        const box=node(panes.draw,'article')
        node(box,'h3','Genesis draw · Administrator')
        node(box,'p','New draws use shared supply and keep your current equipment. Equip NFTs in Collection.')
        if(ctx.redraw){
          button(box,ctx.redraw.title,ctx.redraw.run)
          node(box,'p','1 wallet request · '+ctx.redraw.notice,'muted')
        }else if(ctx.mode!=='supported'&&s.journey.adminStock?.every(x=>x>0n))
          node(box,'p','Drawing all three together requires a wallet that supports grouped actions.','muted')
        if(draws.some(d=>d.bundled&&(d.state===2||d.state===3)))
          node(box,'p','A previous bundle can still change equipment on delivery.','warn')
        for(const d of draws){
          const name=['Character','House','Farm'][d.pool],left=adminSupply[d.pool]
          const status=d.state===2?'Waiting for delivery':d.state===3?'Claim your result':
            !left?(s.journey.adminStock?.[d.pool]>0n?'Draw a character first':'Sold out'):s.mint?'Paused':d.state!==4?'Open your first pack':''
          if(status)node(box,'p',name+' · '+status,'muted')
          else button(box,'Draw '+name.toLowerCase()+' again · '+left+' left',()=>ctx.repeatPack(d.pool))
        }
      }
    }
    button(wallet,'Refresh',()=>ctx.refresh(),'secondary')
    button(wallet,'Disconnect from game',ctx.disconnect,'secondary')
    return
  }
  if(section==='bag')return bag(host,ctx)
  if(section==='market')return renderMarket(host,ctx)
  if(!s.playing)return close()
  if(section==='map')return renderAtlas(host,ctx)
  if(section==='forecast')return renderForecast(host,ctx)
  if(section==='fertilizer')return renderFertilizer(host,ctx)
  if(['plot','well'].includes(section))return renderField(host,ctx)
  if(['pen','camp'].includes(section))return renderRanch(host,ctx)
  if(['store','craft'].includes(section))return renderMarket(host,ctx)
  if(['npc','tasks'].includes(section))return renderErrands(host,ctx)
  close()
}
