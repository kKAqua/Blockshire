import {formatEther} from '../ethers.min.js'
import {renderMarket} from './market.mjs'
import {renderRanch} from './ranch.mjs'
import {renderField,renderFertilizer,cycleCareEnabled} from './field.mjs?v=care2'
import {renderErrands} from './errands.mjs?v=care2'
import {equipOp} from './draw/pools.mjs'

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
const captions=['Characters','Houses','Farms','Produce & livestock','Items','Pets']
const names={profile:'Your homestead',album:'Collection',help:'Field guide',bag:'Your bag',map:'Travel',camp:'Camp',market:'Market',tasks:'Tasks',fertilizer:'Use fertilizer',store:'Shop',craft:'Crafting',npc:'Market',well:'Well',pen:'Ranch',plot:'Field'}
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
function album(host,{rows,open,detail}){
  const key=detail.collection||groups[0]
  const tabs=node(host,'div',null,'tabs')
  for(const [i,g] of groups.entries())
    button(tabs,captions[i],()=>open('album',{collection:g}),g===key?'':'secondary')
  const gallery=node(host,'div',null,'album')
  for(const row of rows.filter(r=>r.collection===key)){
    const t=tile(gallery,row,row.category)
    if(row.visualTraits?.length){
      const d=node(t,'details')
      node(d,'summary','Traits')
      for(const [name,value] of row.visualTraits)node(d,'p',name+' · '+value,'muted')
    }
  }
}
function bag(host,{state:s,rows,open,perform,performMany}){
  const nav=node(host,'div',null,'actions')
  if(s.active)button(nav,'Player market',()=>open('market'))
  button(nav,'Collection',()=>open('album'),'secondary')
  node(host,'h3',units(s.balance)+' SEED')
  if(!s.active)return
  const gear=node(host,'div',null,'album')
  const choices=[]
  for(const e of s.journey.draws){
    for(const id of e.held){
      const row=find(rows,groups[e.pool],id)
      const equipped=e.equipped===id
      const el=tile(gear,row,equipped?'Equipped':'#'+id)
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
      if(value>0n)tile(supplies,find(rows,key,i<amounts.length/2||!second?first+i:second+i-amounts.length/2),'× '+value)
    })
  }
  stock('Farm',s.journey.garden.stock,3000,4000)
  stock('Farm',s.goods,5000,6000)
  stock('Items',s.items,7000)
  for(const p of s.ranch.pets)tile(supplies,find(rows,'Wildlife',p.species),'#'+p.id)
  if(!supplies.childElementCount)node(host,'p','Visit the Workshop in the Market to claim your watering can and bucket.','muted')
}
function help(host,{open,state:s,c}){
  const sections=[
    ['Arrive in BlockShire','Connect a wallet on Base Sepolia. Keep a little test ETH for network fees. Your first visit costs 1 test USDC or USDT and grants 1,000 SEED. The game can collect your test token as part of activation.'],
    ['Open your packs','Draw once each for a character, house and farm. Wait for the results, open the packs and equip all three to enter. Browse the player market from your bag if a collection has sold out.'],
    ['Explore','Click or tap to walk. Use WASD or arrow keys to move, Shift to run and E to interact. Follow the path to the Market. B opens your bag and T shows your tasks.'],
    ['Grow your first crop','Plant a seed on an empty plot. Visit the Workshop in the Market for a watering can, fill it at your farm well, then return to the plot to water it. The first watering advances growth. Apply fertilizer from your bag. Harvest on the plot when it’s ready.'],
    ['Meet the townsfolk','Visit the Tavern, Workshop and produce stall for daily requests. You can hold up to five tasks. Return with the requested goods or finish a watering streak before it expires.'],
    ['Time & weather','A day lasts 900 game ticks (30 minutes). Each season lasts 90 days. Ordinary rain at dawn restores up to an hour of moisture. Crops that mature in rain have 20% higher expected yield. Rain does not shorten growing time.']
  ]
  if(cycleCareEnabled(c))sections.splice(4,0,['When to water',
    'Each crop has a watering schedule based on its growing time on your farm. Water every quarter of that time. Without moisture, the crop loses 25% of its expected yield at halfway and dies at three quarters. Watering resets the timer. Growth boosts leave these intervals unchanged.'])
  for(const [label,info] of sections){
    const t=node(host,'article')
    node(t,'h3',label)
    node(t,'p',info)
  }
  if(s?.playing)button(host,'Open map',()=>open('map'))
}
export async function renderPanel(host,ctx){
  const {section,open,close,state:s,travel}=ctx
  if(section==='album')return album(host,ctx)
  if(section==='help')return help(host,ctx)
  if(!s)return close()
  if(section==='profile'){
    node(host,'h3','Base Sepolia · Ver. 002')
    node(host,'code',ctx.account)
    node(host,'p',units(s.balance)+' SEED')
    node(host,'p',ctx.mode==='ready'?'Your wallet offers optional smart account setup for grouped actions.':ctx.mode==='supported'?'Your wallet supports grouped actions.':'Your wallet confirms each transaction separately.','muted')
    if(ctx.pending())button(host,'Check previous request',()=>ctx.send())
    if(s.active)button(host,'Equipment & bag',()=>open('bag'))
    button(host,'Refresh',()=>ctx.refresh(),'secondary')
    button(host,'Guide',()=>open('help'),'secondary')
    button(host,'Disconnect from game',ctx.disconnect,'secondary')
    return
  }
  if(section==='bag')return bag(host,ctx)
  if(section==='market')return renderMarket(host,ctx)
  if(!s.playing)return close()
  if(section==='map'){
    const places=node(host,'div',null,'grid')
    for(const [id,name,desc] of [['farm','Farm','Crops, well and home'],['ranch','Ranch','Livestock and troughs'],['market','Market','Stalls, Workshop and Camp'],['tavern','Tavern','Maid and animal produce']]){
      const t=node(places,'article')
      node(t,'p',desc,'muted')
      button(t,name,()=>travel(id))
    }
    const nav=node(host,'div',null,'actions')
    for(const [key,label] of [['market','Player market'],['camp','Camp']])button(nav,label,()=>open(key),'secondary')
    return
  }
  if(section==='fertilizer')return renderFertilizer(host,ctx)
  if(['plot','well'].includes(section))return renderField(host,ctx)
  if(['pen','camp'].includes(section))return renderRanch(host,ctx)
  if(['store','craft'].includes(section))return renderMarket(host,ctx)
  if(['npc','tasks'].includes(section))return renderErrands(host,ctx)
  close()
}
