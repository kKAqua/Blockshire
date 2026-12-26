import {claimHomePlan} from './interior.mjs?v=2a29bcac484d7862'
import {wardrobePlan} from './wardrobe-wallet.mjs?v=2a29bcac484d7862'
import {renderDrink} from './beer-ui.mjs?v=2a29bcac484d7862'
import {beerPlan} from './beer.mjs?v=2a29bcac484d7862'
import {formatEther} from '../ops/ethers.min.js'
import {supportsAnimals} from './livestock.mjs?v=2a29bcac484d7862'
import {renderMarket} from './market.mjs?v=2a29bcac484d7862'
import {renderRanch} from './ranch.mjs?v=2a29bcac484d7862'
import {renderAtlas,renderFarmBag} from './atlas.mjs?v=2a29bcac484d7862'
import {renderAlbum} from './album.mjs?v=2a29bcac484d7862'
import {renderForecast} from './forecast.mjs?v=2a29bcac484d7862'
import {renderField,renderFertilizer} from './field.mjs?v=2a29bcac484d7862'
import {renderErrands,renderToolRack} from './errands.mjs?v=2a29bcac484d7862'
import {characterStarter,renderCharacterName} from './admission.mjs?v=2a29bcac484d7862'
import {equipOp} from './draw/pools.mjs?v=2a29bcac484d7862'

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
const names={profile:'Your homestead',album:'Collection',help:'Field guide',bag:'Your bag',map:'World map',forecast:'Weather forecast',camp:'Camp',market:'Market',tasks:'Tasks',fertilizer:'Use fertilizer',store:'Shop',craft:'Crafting',npc:'Market',well:'Well',pen:'Ranch',plot:'Field'}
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
  const {state:s,rows,open,perform,performMany,c}=ctx
  node(host,'h3',units(s.balance)+' SEED')
  if(!s.active)return
  if(s.playing&&s.vitals)button(host,'Food & rest',()=>open('vitals'),'secondary')
  if(s.beer?.units){
    const update=renderDrink(host,{rows,beer:s.beer,paused:s.trade,vitals:s.vitals,
      drink:async()=>ctx.send(await beerPlan(ctx,s.beer,'drinkBeer')),
      sell:()=>open('market',{sellBeer:true})})
    ctx.onClock?.(()=>update(s.vitals))
  }
  if(ctx.starter){
    button(host,ctx.starter.label,ctx.starter.run)
    node(host,'p',ctx.starter.items+' · '+ctx.starter.notice,'muted')
  }
  for(const token of s.journey.unclaimedFurniture??[]){
    button(host,'Claim bed + wardrobe · House #'+token,()=>ctx.send(claimHomePlan(token)),'secondary')
  }
  renderFarmBag(host,ctx)
  if(s.playing)renderToolRack(host,{state:s,rows})
  const gear=node(host,'div',null,'album')
  const choices=[]
  const paired=s.farmRoster&&('houses' in s.farmRoster||'bindings' in s.farmRoster)
  for(const e of s.journey.draws){
    if(paired&&e.pool===1){
      for(const asset of s.farmRoster.houses??[]){
        const count=s.farmRoster.bindings.filter(b=>b.house===asset.id).length
        const key=s.farmRoster.bindings.find(b=>b.house===asset.id)?.key
        const label=asset.design==null?count+' assigned · '+(asset.quantity-count)+' free':
          '#'+asset.id+(key==null?' · Free':' · Farm #'+key)
        tile(gear,find(rows,'Houses',asset.design??asset.id)??{name:asset.name,image:''},label)
      }
      continue
    }
    if(e.pool===2&&s.farmRoster){
      // Preserve the optional first-time character + house + farm batch.
      if(!paired&&!s.farmRoster.equipped.length&&e.held.length===1&&e.equipped==null){
        const op=equipOp(e,e.held[0])
        if(op)choices.push(op)
      }
      continue
    }
    for(const id of e.held){
      const profile=e.pool===0?s.journey.characterProfiles?.[id]:null
      const art=find(rows,groups[e.pool],profile?.race??id)
      const alias=e.pool===0?s.journey.characterNames?.[id]:null
      const row=profile||alias?{...art,image:art?.image||'',name:alias||'Character #'+id}:art
      const equipped=e.equipped===id
      const qty=e.quantities?.[Number(id)]
      const el=tile(gear,row,(equipped?'Equipped · ':'')+'#'+id+(profile?' · Gen '+profile.generation:'')+(qty>1n?' · × '+qty:''))
      if(el&&e.pool===0){
        const status=characterStarter(s.journey,id)
        if(status)node(el,'small',status,'muted')
        if(alias!=null){
          if(alias)node(el,'small','Name Status · Named · Renamed · Yes','muted')
          else renderCharacterName(el,id,alias,equipped?ctx.renameCharacter:null)
        }
      }
      if(el&&e.pool===0&&s.journey.wardrobe){
        const item=s.journey.wardrobe.characters.find(c=>c.id===id)
        if(item&&!item.issued)button(el,'Claim original outfit',()=>ctx.send(wardrobePlan(item)),'text')
        if(s.journey.hasWardrobe)button(el,'Dressing Room',()=>ctx.open('wardrobe',{selected:id}),'text')
      }
      if(equipped&&el&&e.pool===0&&ctx.removeCharacter)button(el,'Unequip',ctx.removeCharacter,'text')
      if(!equipped&&el){
        const op=equipOp(e,id)
        if(op){
          button(el,'Equip',()=>perform(op))
          if(e.held.length===1&&e.equipped==null)choices.push(op)
        }
      }
    }
  }
  if(!gear.childElementCount&&!s.farmRoster?.owned?.length)node(host,'p','Your character, house and farm will appear here after they arrive.')
  if(choices.length>1)button(host,'Equip together',()=>performMany(choices))
  if(supportsAnimals(c))button(host,'My animals · Pens & bag',()=>open('market',{animalTab:'mine'}))
  if(!s.playing)return
  if(s.items[0]>0n)button(host,'Use fertilizer · '+s.items[0]+' in bag',()=>open('fertilizer'),'secondary')
  const supplies=node(host,'div',null,'album')
  function stock(key,amounts,first,second){
    amounts.forEach((value,i)=>{
      if(value<=0n)return
      const id=i<amounts.length/2||!second?first+i:second+i-amounts.length/2
      tile(supplies,find(rows,key,id),(key==='Farm'&&id>=5000&&id<=5010&&supportsAnimals(c)?'Adoption voucher · ':'')+'× '+value)
    })
  }
  stock('Farm',s.journey.garden.stock,3000,4000)
  stock('Farm',s.goods,5000,6000)
  stock('Items',s.items.slice(0,2),7000)
  for(const p of s.ranch.pets)tile(supplies,find(rows,'Wildlife',p.species),'#'+p.id)
  if(!supplies.childElementCount)supplies.remove()
}
function help(host,{open,state:s,rows=[],practice=false,c}){
  const lifecycle=practice||supportsAnimals(c)
  const routes=[
    ['First day',[
      ['cottage-key','Activate your wallet','Connect on Base Sepolia. Keep some test ETH for fees. Check the test USDC price before activating. Activation opens paid Genesis draws at the Wishing Pool without a character. The first wallet to equip a character gets free planting for one farm. Open Account to name an unnamed character for free. For later changes, use the noticeboard beside the tavern.'],
      ['GenesisCharacters','Open your packs','Draw once each for a character, house and farm. Open the packs when they arrive. A character lets you manage all equipped farms. Assign one house per farm in your bag to enter. To trade for a missing card, use the BlockShire menu on the pack screen.'],
      ['map','Walk to the Market','Click or tap to walk. Use WASD or arrow keys to move, Shift to run and E to interact. Follow the path south or choose Market on the map.'],
      [7002,'Claim your starter tools','Talk to the Workshop owner for a watering can, bucket, hoe, hammer and sickle. Claim each once for free. Network fees apply. Replace broken or traded tools with SEED or trade with another player.'],
      [3000,'Start your farm','Select an open plot. Starter planting covers wheat on the plains, sugarcane on the coast or potatoes in the highlands. The first qualifying sowing chooses one crop and farm. Sell produce at the market for SEED. Check the Crops guide for watering and harvesting.']
    ]],
    ['Crops',[
      [3000,'Choose a seed','Check the local growing time and water demand on the empty plot. Each watering uses one, two or three units, depending on the crop.'],
      [7002,'Visit the well','Fill the watering can at your farm well. You can top it up before it is empty. Return to the plot to water. The first manual watering can boost growth.'],
      [7000,'Watch the soil','Follow each plot’s watering schedule. Dry soil can cost you yield or kill the plant. Watering or rain resets the timer. Fertilizer in your bag speeds up growth without changing care intervals.'],
      [7006,'Harvest or clear','Bring a sickle to harvest a ripe crop or clear a dead one. Both use durability. A dead crop gives no produce and blocks the plot until cleared.'+
        (lifecycle?' Harvest before the lifespan limit set at planting. Even a ripe, well-watered crop can expire.':'')],
      [7004,'Open more land','You start with one plot. Select the next locked plot to check its SEED and hoe cost. Expand in order up to nine plots.']
    ]],
    ['Ranch',[
      [7005,'Open a pen','You start without pens. Spend SEED and hammer durability at each gate. You can open three pens, each with three spots for one breed.'],
      [5000,'Move animals in',lifecycle?'Buy an adoption voucher at the ranch and redeem it in an empty spot. Its lifespan starts on adoption. Withdrawal and sale stop unfinished production. Completed produce goes to the current owner.':
        'Buy an animal at the ranch and move it from your bag into an empty spot.'],
      [7003,'Fill the trough','Fill a bucket at your farm well and bring it to the pen. The minimum water level for feeding covers a full pen, even with just one animal.'],
      [7001,'Feed on time','Hunger reduces yield before production stops. Check the deadlines in your pen. Rain fills water only. '+
        (lifecycle?'Animals cannot eat or drink in the bag. Move them back to a pen in time to feed them. Care never extends their maximum lifespan.':
        'Feed by hand before starvation or return idle animals to your bag.')],
      [4000,'Automatic feeder','Unlock with SEED and stock one feeder for all three spots. The animal due first eats first. If there is too little food for a tie, priority rotates. Collect by hand and feed with water to start a new cycle.'],
      [6000,'Collect and care','Collect produce as it becomes ready. '+(lifecycle?
        'A dead animal is still an NFT. Return it to your bag, sell it or pay to dispose of it. ':'Clear a dead animal to free its spot. ')+
        'Check the fee for each breed and keep SEED in reserve.']
    ]],
    ['Town & sky',[
      ['map','Travel and check your gear','Select a landmark on Map to travel. Press B for your bag. Select a tool to see its condition and water level. Open Collection to inspect any card.'],
      [6000,'Trade produce','Sell crops at the produce stall or animal products at the Tavern. Each item has its own pool. Review the current total, tax and price impact. A quote expires after two minutes.'],
      [6100,'Brew Wheat Beer','Visit the Blue Lantern with wheat in your bag. Brew a batch, then drink from your bag or list it on the player market. Drinking never replaces a meal bonus. The cooldown uses real time.'],
      [4000,'Take requests','Visit the Tavern, Workshop and produce stall for daily requests. Press T to check up to five active tasks. Read release notices in your house mailbox. Enter the Genesis draw at the Wishing Pool. Harvest or craft after accepting. Watering days need not be consecutive.'],
      ['Farms','Watch the forecast','Select the clock in the top left for today and six more days. A game day lasts 900 ticks. Each season lasts 90 days. The forecast shows effects on yield and survival.'],
      [7002,'Let the rain help','Rain and thunderstorms water growing crops and keep troughs full without tool wear. Rain does not speed growth. For an active watering task, use Record rain in Tasks while a crop is growing.']
    ]]
  ]
  if(s?.farmRoster)routes[0][1].push(['Farms','Manage your farms',
    'Equip a farm in your bag, then assign a house to open it. Each farm needs a separate house. Pick Farm or Ranch on the map to travel. Plots and pens stay on their farm. Your bag and SEED travel with you.'])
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
  if(section==='profile'){
    node(host,'h3','Base Sepolia · Ver. 004')
    node(host,'code',ctx.account)
    node(host,'p',units(s.balance)+' SEED')
    node(host,'p',ctx.mode==='ready'?'Your wallet offers optional smart account setup for grouped actions.':ctx.mode==='supported'?'Your wallet supports grouped actions.':'Your wallet confirms each transaction separately.','muted')
    if(ctx.pending())button(host,'Check previous request',()=>ctx.send())
    if(s.active&&s.journey.draws){
      const {draws,adminSupply}=s.journey
      const id=draws[0]?.equipped
      if(s.journey.wardrobe&&s.journey.hasWardrobe)button(host,'Dressing Room',()=>open('wardrobe'),'primary')
      else if(s.journey.wardrobe)node(host,'p','Place a wardrobe in one of your houses to open the Dressing Room. Check your bag for unclaimed furnishings.','muted')
      if(id!=null)node(host,'p',characterStarter(s.journey,id),'muted')
      if(id!=null&&s.journey.characterNames?.[id]!=null){
        const card=node(host,'article')
        const hero=s.journey.characterProfiles?.[id]
        const display=hero?'Generation '+hero.generation:find(ctx.rows,'GenesisCharacters',id)?.name||'Genesis'
        node(card,'strong',display+' · Character #'+id)
        renderCharacterName(card,id,s.journey.characterNames[id],ctx.renameCharacter)
      }
      if(!s.playing&&ctx.c.PaidDraw)button(host,'Wishing Pool',()=>open('wish'),'secondary')
      if(s.playing&&(adminSupply||draws.some(d=>d.state===2||d.state===3)))
        button(host,'Open Genesis packs',ctx.openPacks)
      if(adminSupply){
        const box=node(host,'article')
        node(box,'h3','Genesis draw · Administrator')
        node(box,'p','Each draw mints a real NFT from the shared supply. Your current equipment stays in place.')
        if(ctx.redraw){
          button(box,ctx.redraw.title,ctx.redraw.run)
          node(box,'p','1 wallet request · '+ctx.redraw.notice,'muted')
        }
        for(const d of draws){
          const name=['Character','House','Farm'][d.pool],left=adminSupply[d.pool]
          const status=d.state===2?'Waiting for delivery':d.state===3?'Claim your result':
            !left?(s.journey.adminStock?.[d.pool]>0n?'Draw with character':'Sold out'):s.mint?'Paused':d.state!==4?'Open your first pack':''
          if(status)node(box,'p',name+' · '+status,'muted')
          else button(box,'Draw '+name.toLowerCase()+' again · '+left+' left',()=>ctx.repeatPack(d.pool))
        }
      }
    }
    if(s.playing&&s.vitals)button(host,'Food & rest',()=>open('vitals'))
    if(s.active)button(host,'Equipment & bag',()=>open('bag'))
    button(host,'Refresh',()=>ctx.refresh(),'secondary')
    button(host,'Guide',()=>open('help'),'secondary')
    button(host,'Disconnect from game',ctx.disconnect,'secondary')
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
