import {formatEther} from '../ethers.min.js'
import {renderMarket} from './market.mjs?v=003rc4'
import {renderRanch} from './ranch.mjs?v=003rc4'
import {renderAtlas} from './atlas.mjs?v=studio3'
import {renderAlbum} from './album.mjs?v=003rc4'
import {renderForecast} from './forecast.mjs?v=studio3'
import {renderField,renderFertilizer,cycleCareEnabled} from './field.mjs?v=003rc4'
import {renderErrands,toolStatus,purpose} from './errands.mjs?v=003rc4'
import {equipOp} from './draw/pools.mjs?v=003rc4'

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
function bag(host,{state:s,rows,open,perform,performMany}){
  node(host,'h3',units(s.balance)+' SEED')
  if(!s.active)return
  const gear=node(host,'div',null,'album')
  const choices=[]
  for(const e of s.journey.draws){
    for(const id of e.held){
      const row=find(rows,groups[e.pool],id)
      const equipped=e.equipped===id
      const qty=e.quantities?.[Number(id)]
      const el=tile(gear,row,(equipped?'Equipped':'#'+id)+(qty>1n?' · × '+qty:''))
      if(!equipped&&el){
        const op=equipOp(e,id)
        if(op){
          button(el,'Equip',()=>perform(op))
          if(e.held.length===1&&e.equipped==null)choices.push(op)
        }
      }
    }
  }
  if(!gear.childElementCount)node(host,'p','Your character, house and farm will appear here after they arrive.')
  if(choices.length>1)button(host,'Equip together',()=>performMany(choices))
  if(!s.playing)return
  if(s.items[0]>0n)button(host,'Use fertilizer · '+s.items[0]+' in bag',()=>open('fertilizer'),'secondary')
  const supplies=node(host,'div',null,'album')
  function stock(key,amounts,first,second){
    amounts.forEach((value,i)=>{
      if(value<=0n)return
      const id=i<amounts.length/2||!second?first+i:second+i-amounts.length/2
      const card=tile(supplies,find(rows,key,id),'× '+value)
      const tool=key==='Items'&&s.tools.find(t=>t.id===id)
      if(card&&tool){
        node(card,'small',toolStatus(tool))
        node(card,'small',purpose(id),'muted')
      }
    })
  }
  stock('Farm',s.journey.garden.stock,3000,4000)
  stock('Farm',s.goods,5000,6000)
  stock('Items',s.items,7000)
  for(const p of s.ranch.pets)tile(supplies,find(rows,'Wildlife',p.species),'#'+p.id)
  if(!supplies.childElementCount)node(host,'p','Visit the Workshop in the Market to claim your watering can, bucket, hoe, hammer and sickle.','muted')
}
function help(host,{open,state:s,c}){
  const sections=[
    ['Arrive in BlockShire','Connect a wallet on Base Sepolia. Keep a little test ETH for network fees. Your first visit costs 1 test USDC or USDT and grants 1,000 SEED. The game can collect your test token as part of activation.'],
    ['Open your packs','Draw once each for a character, house and farm. Wait for the results, open the packs and equip all three to enter. Use the BlockShire menu on the pack screen to trade for missing cards.'],
    ['Explore','Click or tap to walk. Use WASD or arrow keys to move, Shift to run and E to interact. Follow the path to the Market. B opens your bag and T shows your tasks. Choose Collection to inspect any card. Open Map and select a landmark to travel.'],
    ['Grow your first crop','Plant a seed on an empty plot. Visit the Workshop in the Market for a watering can, fill it at your farm well, then return to the plot to water it. The first manual watering can boost growth. Apply fertilizer from your bag. Claim a sickle at the Workshop before harvesting. Harvesting or clearing a lost crop uses 1 sickle durability per plot.'],
    ['Expand your farm','You start with one plot and no pens. Select a locked plot or pen to see its price. Unlock plots in order with SEED and hoe durability, up to nine plots. Unlock up to three pens with SEED and hammer durability. Claim each tool once at the Workshop.'],
    ['Raise livestock','Each pen holds three animals of one breed. Buy an animal for your bag, then move it into a pen. Fill a bucket at the farm well and bring it to the trough. Check the minimum water level before feeding. It covers a full pen even when only one animal is home. The pen keeps the same care rules until it is empty. Feed on time and collect the produce. Hunger starts after two production cycles. Three cycles without food are fatal. A dead animal keeps its spot until you pay the disposal fee. The fee is 5% of its current shop price, rounded down to whole SEED, with a minimum of 2 and maximum of 10. We suggest keeping at least 50 SEED in reserve at first. Clearing all nine spots can cost up to 90 SEED.'],
    ['Meet the townsfolk','Visit the Tavern, Workshop and produce stall for daily requests. You can hold up to five tasks. Return with the requested goods or finish a watering streak before it expires.'],
    ['Time & weather','Select the clock in the top left to see today and the next six days on your farm. A day lasts 900 game ticks (about 3 minutes at 10×). Each season lasts 90 days. Rain and thunderstorms keep growing crops watered and troughs full without tool wear. Use Record rain in Tasks for watering streaks. Crops that mature in rain have 20% higher expected yield. Rain does not shorten growing time.']
  ]
  if(cycleCareEnabled(c))sections.splice(4,0,['When to water',
    'Check your can’s capacity at the well. Low, medium and high demand crops use one, two or three units per watering. Top up a partly full can at the well. Water every quarter of the crop’s original growing time on this farm. Without moisture, the crop loses 25% of its expected yield at halfway and dies at three quarters. Watering resets the timer. Growth boosts leave these intervals unchanged.'])
  for(const [label,info] of sections){
    const t=node(host,'article')
    node(t,'h3',label)
    node(t,'p',info)
  }
  if(s?.playing){
    const nav=node(host,'div',null,'actions')
    button(nav,'Weather forecast',()=>open('forecast'))
    button(nav,'Open map',()=>open('map'),'secondary')
  }
}
export async function renderPanel(host,ctx){
  const {section,open,close,state:s}=ctx
  if(section==='album')return renderAlbum(host,ctx)
  if(section==='help')return help(host,ctx)
  if(!s)return close()
  if(section==='profile'){
    node(host,'h3','Base Sepolia · Ver. 003')
    node(host,'code',ctx.account)
    node(host,'p',units(s.balance)+' SEED')
    node(host,'p',ctx.mode==='ready'?'Your wallet offers optional smart account setup for grouped actions.':ctx.mode==='supported'?'Your wallet supports grouped actions.':'Your wallet confirms each transaction separately.','muted')
    if(ctx.pending())button(host,'Check previous request',()=>ctx.send())
    if(s.active&&s.journey.draws){
      const {draws,adminSupply}=s.journey
      if(s.playing&&(adminSupply||draws.some(d=>d.state===2||d.state===3)))
        button(host,'Open Genesis packs',ctx.openPacks)
      if(adminSupply){
        const box=node(host,'article')
        node(box,'h3','Genesis draw · Administrator')
        node(box,'p','Each draw mints a real NFT from the shared supply. Your current equipment stays in place.')
        for(const d of draws){
          const name=['Character','House','Farm'][d.pool],left=adminSupply[d.pool]
          const status=d.state===2?'Waiting for delivery':d.state===3?'Claim your result':
            !left?'Sold out':s.mint?'Paused':d.state!==4?'Open your first pack':''
          if(status)node(box,'p',name+' · '+status,'muted')
          else button(box,'Draw '+name.toLowerCase()+' again · '+left+' left',()=>ctx.repeatPack(d.pool))
        }
      }
    }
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
