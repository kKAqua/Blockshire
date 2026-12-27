import test from 'node:test'
import assert from 'node:assert/strict'
import {initialLook} from '../game/wardrobe-art.mjs'
import {wardrobeDraft,practiceWardrobe,renderWardrobe,wardrobeStock} from '../game/wardrobe.mjs'
import {wardrobePlan,readLook} from '../game/wardrobe-wallet.mjs'
import {validPlan} from '../game/actions.mjs'
import {transferDetails} from '../game/market.mjs'

const yuki={hero:11,id:11n,issued:true,revision:8n,...initialLook(11)}
const addresses={Apparel:'0x'+'2'.repeat(40)}
test('the final equipped slots alone determine the save flags for all characters',()=>{
  for(let hero=0;hero<13;hero++)for(const outfit of [0,3])for(const headwear of [0,5]){
    const character={...yuki,id:BigInt(hero),hero,...initialLook(hero)}
    const legacy={...character,outfit,headwear,bindOutfit:!outfit,bindHeadwear:!headwear}
    const draft=wardrobeDraft(legacy)
    assert.equal(draft.bindOutfit,!!outfit)
    assert.equal(draft.bindHeadwear,!!headwear)
    const plan=wardrobePlan(character,legacy)
    const [step]=plan.steps
    assert.deepEqual(plan.steps,[{target:'Apparel',method:'save',args:[character.id,
      [outfit,headwear,draft.hair,draft.dye,draft.iris,!!outfit,!!headwear],8n]}])
    assert(validPlan(addresses,plan.steps))
    assert.match(plan.summary,/Worn items transfer/)
    assert.doesNotMatch(plan.summary,/unbound|stays in wallet/i)
    for(const index of [5,6]){
      const forged=structuredClone(step)
      forged.args[1][index]=!forged.args[1][index]
      assert.equal(validPlan(addresses,[forged]),false)
      assert.throws(()=>readLook(forged.args[1]),/Inconsistent equipment/)
    }
  }
})

test('practice reserves each saved piece once and only frees it after a saved removal',()=>{
  const demo=practiceWardrobe({rows:[0,11].map(id=>({id,collection:'GenesisCharacters'}))})
  const [a,b]=demo.characters()
  const available=()=>wardrobeStock(demo.inventory,demo.characters(),b,'outfit',10).available
  const both={...a,outfit:10,headwear:5,bindOutfit:false,bindHeadwear:false}
  assert.equal(available(),1n)
  demo.save(a.id,both)
  const saved=demo.characters()[0]
  assert(saved.bindOutfit&&saved.bindHeadwear)
  assert.equal(available(),0n)
  const removed=wardrobeDraft({...saved,outfit:0,headwear:0})
  assert.equal(available(),0n)
  assert.throws(()=>demo.save(b.id,{...b,outfit:10}),/Unavailable demo look/)
  demo.save(a.id,removed)
  assert.equal(available(),1n)
  assert.equal(demo.characters()[0].bindHeadwear,false)
  demo.save(b.id,{...b,outfit:10})
  assert.equal(demo.characters()[1].outfit,10)
})

test('the real wardrobe previews multiple edits, discards drafts and submits one final look',async t=>{
  function element(tag){
    return {tag,isConnected:true,children:[],style:{setProperty(){}},append(x){this.children.push(x)},
      replaceChildren(){this.children=[]},setAttribute(name,value){this[name]=value},
      getContext:()=>({fillRect(){},clearRect(){}})}
  }
  const original={document:globalThis.document,matchMedia:globalThis.matchMedia}
  t.after(()=>{for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v})
  globalThis.document={createElement:element}
  globalThis.matchMedia=()=>({matches:true})
  const root=element('div'),calls=[]
  renderWardrobe(root,{characters:[yuki],inventory:{11:1n,102:1n,2:1n,103:1n},
    onSave:(character,draft)=>{calls.push(wardrobePlan(character,draft));return true}})
  const all=el=>[el,...el.children.flatMap(all)]
  const match=name=>all(root).find(e=>e.title?.startsWith(name)||e.textContent===name)
  assert(!all(root).some(e=>e.className==='wd-link'||/^(Bind|Unbind)$/.test(e.textContent)))
  match('Remove outfit').onclick()
  assert(match('Save to return this item to your bag.'))
  match('Discard edits').onclick()
  assert(match('Save on chain').disabled)
  match('Overalls').onclick()
  match('Remove headwear').onclick()
  match('Crescent').onclick()
  const save=match('Save on chain')
  assert(!save.disabled)
  assert.equal(calls.length,0)
  await Promise.all([save.onclick(),save.onclick()])
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0].steps,[{target:'Apparel',method:'save',args:[11n,[2,3,6,0xd4f6ff,3,true,true],8n]}])
  assert(save.disabled)
})

test('the market shows both worn IDs, appearance and verified lock at one block',async()=>{
  const id=(1n<<120n)+11n,hash='0x'+'4'.repeat(64),zero='0x'+'0'.repeat(64)
  let look=[2n,3n,6n,0xd4f6ffn,3n,true,true],lock=[hash,1900000000n]
  const at=fn=>(token,block)=>{assert.equal(token,id);assert.deepEqual(block,{blockTag:171});return fn()}
  const c={FarmRoster:{},PaidDraw:{everEquipped:at(()=>true),characterName:at(()=>'Yuki')},
    Apparel:{look:at(()=>look),saleLock:at(()=>lock),saleDigest:at(()=>hash)}}
  const read=()=>transferDetails({c,provider:{getBlockNumber:()=>171}},'GenesisCharacters',id)
  const text=await read()
  assert.match(text,/Overalls #2 \+ Crescent #103/)
  assert.match(text,/Short Bob · #D4F6FF · Sapphire eyes/)
  assert.match(text,/Sale lock until/)
  lock=[zero,1900000000n]
  await assert.rejects(read())
  lock=[zero,0n]
  look=[0n,0n,6n,0xd4f6ffn,3n,false,false]
  assert.match(await read(),/No clothing transfers.*No active sale lock/)
})
