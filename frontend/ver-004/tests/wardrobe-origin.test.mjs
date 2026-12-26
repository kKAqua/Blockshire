import test from 'node:test'
import assert from 'node:assert/strict'
import {initialLook,paintLook} from '../game/wardrobe-art.mjs'
import {readWardrobe} from '../game/wardrobe-wallet.mjs'

function frame(hero,look,dir='front',moving=false){
  const colors=[]
  const ctx={fillRect(x,y){colors[y*32+x]=this.fillStyle}}
  paintLook({getContext:()=>ctx},hero,look,dir,moving?3:0,moving)
  return colors
}

test('unissued sets show no clothing, even when Studio has a native outfit',async()=>{
  const ids=Array.from({length:13},(_,i)=>BigInt(i))
  const c={
    GenesisCharacters:{identity:id=>[1n,id]},
    Apparel:{
      balanceOfBatch:(_,items)=>items.map(()=>0n),
      look:id=>{
        const {hair,dye,iris}=initialLook(id)
        return [0n,0n,BigInt(hair),BigInt(dye),BigInt(iris),false,false]
      },
      issued:()=>false,
      revision:()=>0n
    }
  }
  const gear=await readWardrobe(c,'wallet',{draws:[{held:ids,equipped:0n}]},{blockTag:81})
  const snapshot=structuredClone(gear)
  for(const item of gear.characters){
    const hero=item.hero
    for(const dir of ['front','left','back','right']){
      const moving=dir!=='front'
      const original=frame(hero,{...initialLook(hero),outfit:0,headwear:0},dir,moving)
      assert.deepEqual(frame(hero,item,dir,moving),original)
      if(initialLook(hero).outfit&&dir==='front')assert.notDeepEqual(frame(hero,{...initialLook(hero),issued:true},dir,moving),original)
    }
    assert.equal(item.outfit,0)
    assert.equal(item.headwear,0)
    assert.equal(item.issued,false)
  }
  assert.deepEqual(gear,snapshot)
  assert.ok(Object.values(gear.inventory).every(n=>n===0n))
})

test('an issued character keeps customized clothing or deliberately cleared slots',()=>{
  const outfit=initialLook(3)
  assert.equal(outfit.outfit,1)
  assert.equal(outfit.headwear,3)
  const empty={...outfit,outfit:0,headwear:0,bindOutfit:false,bindHeadwear:false}
  for(const draft of [empty,{...empty,outfit:2},{...outfit,headwear:0,bindHeadwear:false}]){
    const saved=frame(3,{...draft,issued:true})
    assert.deepEqual(saved,frame(3,draft))
    assert.notDeepEqual(saved,frame(3,outfit))
  }
  assert.equal(initialLook(10).outfit,0)
  assert.equal(initialLook(10).headwear,0)
})

test('draw and album only show outfits read from issued tokens',async t=>{
  const {withGenesisCards,applyLook}=await import('../game/wardrobe-art.mjs')
  const {publishedDesign}=await import('../game/design.mjs')
  const {cardFor}=await import('../game/draw/pools.mjs')
  const {albumCard}=await import('../game/album.mjs')
  const {default:published}=await import('../game/design/published.mjs')
  const {createHash}=await import('node:crypto')
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  let count=0
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas')
    count++
    const digest=createHash('sha256')
    const ctx={fillRect(x,y,w,h){digest.update([this.fillStyle,x,y,w,h].join(':'))}}
    return {getContext:()=>ctx,toDataURL:()=>digest.digest('hex')}
  }}
  const source=publishedDesign(published.catalog.map(r=>({...r,id:String(r.id)})))
  const characters=Array.from({length:13},(_,hero)=>({id:BigInt(hero),hero,...initialLook(hero),issued:true}))
  assert.equal(withGenesisCards(source),source)
  const original=withGenesisCards(source,{characters})
  assert.equal(count,13)
  assert.equal(original.cast,source.cast)
  const first=new Set()
  for(let hero=0;hero<13;hero++){
    const id=BigInt(hero)
    const row=original.rows.find(r=>r.collection==='GenesisCharacters'&&r.id===String(id))
    const drawn=cardFor(original.rows,0,id)
    const claimed=applyLook(source,hero,{...initialLook(hero),issued:true})
    assert.equal(drawn.url,cardFor(claimed.rows,0,id).url)
    assert.equal(drawn.url,albumCard(row).url)
    assert.equal(drawn.url,original.art['studio/GenesisCharacters/1/'+hero+'/image'])
    assert.notEqual(drawn.url,cardFor(source.rows,0,id).url)
    first.add(drawn.url)
  }
  const empty=withGenesisCards(source,{characters:characters.map(c=>({...c,issued:false}))})
  assert.equal(new Map(cardFor(empty.rows,0,12n).traits).get('Outfit'),'NULL')
  assert.notEqual(cardFor(empty.rows,0,12n).url,cardFor(original.rows,0,12n).url)
  assert.equal(first.size,13)
  assert.equal(new Map(cardFor(original.rows,0,12n).traits).get('Outfit'),'Grand Robe')
  assert.equal(new Map(cardFor(original.rows,0,3n).traits).get('Headwear'),'Crescent')
  for(let i=0;i<source.rows.length;i++)if(source.rows[i].collection!=='GenesisCharacters')
    assert.equal(source.rows[i],original.rows[i])
})
