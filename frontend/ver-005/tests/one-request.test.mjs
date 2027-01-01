import test from 'node:test'
import assert from 'node:assert/strict'
import {validPlan} from '../game/actions.mjs'
import {presentOffer} from '../game/admission.mjs'
import {starterDelivered,starterKit} from '../game/first-equip.mjs'

const a={Genesis:'0x'+'1'.repeat(40),USDC:'0x'+'2'.repeat(40),PaidDraw:'0x'+'3'.repeat(40)}
const pay={target:'USDC',method:'approve',args:[a.Genesis,1000000n]}
const run={target:'Genesis',method:'activateAndDraw',args:[a.USDC,1000000n,1n]}
test('combined entry accepts only one quote and the exact paired allowance',()=>{
  assert.ok(validPlan(a,[run])&&validPlan(a,[pay,run]))
  for(const plan of [[pay],[run,pay],[pay,run,run],[run,{target:'Genesis',method:'drawGenesisBundle',args:[7]}],
    [{...pay,args:[a.PaidDraw,1000000n]},run],[{...pay,args:[a.Genesis,1000001n]},run],
    [{...run,args:[a.PaidDraw,1000000n,1n]}],[{...run,args:[a.USDC,1000000n,0n]}]])assert.equal(validPlan(a,plan),false)
})

test('activation can never split the approval, request a wallet upgrade or charge a sold-out set',t=>{
  const old=globalThis.document
  t.after(()=>{globalThis.document=old})
  for(const [mode,steps,supply,want] of [
    ['supported',2,1,'supported'],['unsupported',1,1,'unsupported'],['ready',1,1,'unsupported'],
    ['ready',2,1,'refresh'],['unsupported',2,1,'refresh'],['supported',2,0,'refresh']]){
    const buttons=[],events=[]
    globalThis.document={createElement(tag){
      const el={append(){},querySelectorAll(){return []}}
      if(tag==='button')buttons.push(el)
      return el
    }}
    presentOffer({replaceChildren(){}},{mode,payment:{price:'1',balance:'1',steps:Array(steps).fill('test')},
      supply:[1n,BigInt(supply),1n],submit:arg=>events.push(arg),refresh:()=>events.push('refresh')})
    assert.equal(buttons.length,1)
    buttons[0].onclick()
    assert.deepEqual(events,[want])
  }
})

test('first entry verifies equipped token serials, issued items, bindings and five tools using the chain snapshot',()=>{
  const h=23n,f=41n
  const draws=[0n,0n,1n].map((tokenId,pool)=>({pool,tokenId,equipped:tokenId,state:4,bundled:true,
    held:[tokenId],request:BigInt(pool+1)}))
  for(const [i,id] of [[1,h],[2,f]])Object.assign(draws[i],{mintedToken:id,equippedToken:id,tokens:[id],designs:{[id]:draws[i].tokenId}})
  const state={playing:true,active:true,journey:{draws,hasWardrobe:true,
    wardrobe:{characters:[{id:0n,issued:true,outfit:3,headwear:0,hero:0,bindOutfit:true}],inventory:{3:1n}},
    interior:{token:h,issued:true,decor:[2189646849,2181264898]},unclaimedFurniture:[]},
    tools:Array.from({length:5},(_,i)=>({id:7002+i,held:1n,claimed:true})),
    farmRoster:{equipped:[Number(f)],bindings:[{key:Number(f),house:Number(h)}]}}
  assert.ok(starterDelivered(state))
  assert.equal(starterKit(state),null)
  for(const alter of [s=>s.tools.pop(),s=>s.tools[0].held=0n,s=>s.journey.draws[1].equippedToken=0n,
    s=>s.journey.draws[1].designs[h]=2n,s=>s.journey.draws[2].tokens=[],
    s=>s.journey.draws[0].equipped=null,s=>s.journey.draws[2].state=2,s=>s.journey.wardrobe.characters[0].issued=false,
    s=>s.journey.wardrobe.inventory[3]=0n,s=>s.journey.interior.decor[0]&=0x7fffffff,s=>s.journey.interior.decor.pop()]){
    const s=structuredClone(state)
    alter(s)
    assert.equal(starterDelivered(s),false)
  }
})
