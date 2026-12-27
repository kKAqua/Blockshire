import test from 'node:test'
import assert from 'node:assert/strict'
import {renderAlbum} from '../game/album.mjs'
import {front} from '../game/draw/markup.mjs'
import {cardFor,drawOp} from '../game/draw/pools.mjs'
import {drawCopies,drawToken,tokenTraits,caption,walletRows} from '../game/token-display.mjs'
import {equippedCards} from '../game/plaza-profile.mjs'

const rows=[
  {collection:'GenesisCharacters',category:'Character',id:'11',name:'Yuki'},
  {collection:'Houses',category:'House',id:'2',name:'Treehouse'},
  {collection:'Farms',category:'Farm',id:'1',name:'Coast',visualTraits:[['Design ID',1],['Token ID',123]]},
  {collection:'Wildlife',category:'Pet',id:'7',name:'Fox'}
].map(row=>({...row,image:'sprite.png'}))
const farm=()=>({pool:2,held:[1n],tokens:[19n,0n,4n],designs:{0:1n,4:1n,19:1n},
  state:4,tokenId:1n,mintedToken:4n,equipped:1n,equippedToken:19n,request:1n})
function wallet(){
  return {journey:{draws:[{pool:0,held:[11n]},{pool:1,held:[2n],tokens:[0n],designs:{0:2n}},farm()]},
    ranch:{pets:[0n,15n].map(id=>({id,generation:1,design:7}))}}
}

test('each verified item has one row, with zero valid in every collection',()=>{
  const state=wallet()
  assert.deepEqual(walletRows(rows,state).map(t=>t.tokenId),[11n,0n,0n,4n,19n,0n,15n])
  assert.ok(walletRows(rows).every(t=>t.tokenId==null))
  assert.equal(walletRows(rows,{journey:{draws:[{pool:2,held:[1n]}]}})[2].tokenId,undefined)
  assert.deepEqual(walletRows(rows,{journey:{draws:[{...farm(),designs:{4:1n}}]}}).map(t=>t.tokenId),
    [undefined,undefined,4n,undefined])
  assert.equal(rows[2].tokenId,undefined)
})

test('draw uses the verified mint or exact selected copy, never another item of the same kind',()=>{
  const e=farm()
  assert.deepEqual(drawCopies(e,1n),[0n,4n,19n])
  assert.equal(drawToken(e,1n),4n)
  assert.equal(drawToken(e,1n,0n),0n)
  assert.equal(drawToken(e,1n,19n),19n)
  assert.equal(drawToken(e,1n,1n),undefined)
  const c={...cardFor(rows,2,1n),tokenId:drawToken(e,1n)}
  assert.match(front(c),/<span>#4<\/span>/)
  assert.match(caption(c),/ · #4$/)
  assert.deepEqual(tokenTraits(c.tokenId,[...c.traits,['design_id',1],['Terrain','Coast']]),
    [['Token ID','4'],['Terrain','Coast']])
  e.state=3
  assert.equal(drawToken(e,1n),undefined)
  assert.doesNotMatch(drawOp(e).summary,/#|design/i)
  assert.equal(drawToken(e,1n,0n),0n)
  e.state=4
  e.tokens=[0n,19n]
  assert.equal(drawToken(e,1n,4n),undefined)
  assert.equal(drawToken(e,1n),undefined)
  assert.equal(drawToken({...e,transferred:true},1n),undefined)
  assert.equal(drawToken({...e,tokenId:2n,transferred:true},1n),19n)
  assert.equal(drawToken({...e,tokenId:2n,equippedToken:undefined},1n),undefined)
})

test('profile uses verified house and farm keys, ignoring scene indices and preview names',()=>{
  const scene={hero:11,house:2,farm:1,pets:[6],name:'Demo'}
  assert.deepEqual(equippedCards(rows,scene).map(c=>c.tokenId),Array(4).fill(undefined))
  const profile={...scene,characterId:'11',houseId:20n,farmId:0n,petDetails:[{id:15n}]}
  assert.deepEqual(equippedCards(rows,profile).map(c=>c.tokenId),[11n,20n,0n,15n])
})

test('collection card, title, attributes, keyboard return and transfers stay on the chosen copy',async t=>{
  let focus
  class Node {
    children=[]; style={}; isConnected=true
    append(...nodes){this.children.push(...nodes)}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this[k]=v}
    closest(){return null}
    focus(){focus=this}
    remove(){}
  }
  globalThis.document={createElement:()=>new Node()}
  t.after(()=>delete globalThis.document)
  const host=new Node(),state=wallet()
  let detail
  const open=async(_,next)=>{
    detail=next
    host.replaceChildren()
    await renderAlbum(host,{rows,open,state,detail})
  }
  await open('album',{collection:'Farms'})
  const tiles=host.children[1].children
  assert.equal(tiles.length,3)
  assert.match(tiles[0]['aria-label'],/#0\b/)
  await tiles[1].onclick()
  const [back,page]=host.children,[art,info]=page.children
  assert.match(art.innerHTML,/<span>#4<\/span>/)
  assert.match(info.children[0].children[0].textContent,/ · #4$/)
  const attrs=info.children[2].children
  assert.equal(attrs[0].textContent,'Token ID')
  assert.equal(attrs[1].children[0].textContent,'4')
  assert.ok(!attrs.some(t=>t.textContent==='Design ID'))
  const selected=detail
  await back.onclick()
  assert.equal(focus,host.children[1].children[1])
  state.journey.draws[2].tokens=[0n,19n]
  await open('album',selected)
  assert.equal(host.children[1].className,'book-grid')
  state.journey.draws[2].tokens=[]
  await open('album',{collection:'Farms'})
  await host.children[1].children[0].onclick()
  const [preview,summary]=host.children[1].children
  assert.doesNotMatch(preview.innerHTML,/Design 0|No\. 0|<span>#\d/)
  assert.doesNotMatch(summary.children[0].children[0].textContent,/#/)
  assert.ok(!summary.children[2].children.some(t=>/design|token id/i.test(t.textContent)))
})

test('pack gallery distinguishes identical farms, preserves #0 and drops a transferred copy',async t=>{
  const {renderDraw}=await import('../game/draw/index.mjs')
  class Element {
    nodes={};handlers={};dataset={};style={setProperty(){},removeProperty(){}}
    classList={toggle(){},add(){},remove(){}}
    querySelector(selector){return this.nodes[selector]??=new Element()}
    querySelectorAll(){return []}
    attachShadow(){return this.querySelector('shadow')}
    getContext(){return null}
    addEventListener(name,fn){this.handlers[name]=fn}
    replaceChildren(child){if(child)child.parentNode=this;this.child=child}
    setAttribute(){}
    showModal(){this.open=true}
    close(){this.open=false}
    remove(){}
    closest(){return this}
    focus(){}
  }
  const mock={document:{createElement:()=>new Element()},window:new Element(),
    matchMedia:()=>({matches:true}),requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},
    ResizeObserver:class {observe(){}disconnect(){}}}
  Object.assign(globalThis,mock)
  const host=new Element(),state=wallet(),e=state.journey.draws[2]
  const opts={account:'Alice',rows,state}
  const close=renderDraw(host,opts)
  t.after(()=>{close();Object.keys(mock).forEach(k=>delete globalThis[k])})
  const root=host.child.attachShadow(),album=root.querySelector('.album')
  const click=(op,token)=>root.handlers.click({target:Object.assign(new Element(),{dataset:{op,kind:'2',id:'1',token}})})
  const front=()=>root.querySelector('[data-op="flip"]').querySelector('.result').innerHTML
  click('album')
  assert.match(album.innerHTML,/Coast #0<\/small><small>Owned/)
  assert.match(album.innerHTML,/Coast #19<\/small><small>Equipped/)
  assert.match(album.innerHTML,/Coast #4<\/small><small>Open pack/)
  click('view','0')
  assert.match(front(),/<span>#0<\/span>/)
  click('flip')
  const zoom=root.querySelector('.zoom')
  assert.match(zoom.innerHTML,/<span>#0<\/span>/)
  e.tokens=[4n,19n]
  renderDraw(host,opts)
  assert.doesNotMatch(front(),/<span>#\d/)
  assert.equal(zoom.open,false)
  click('album')
  assert.doesNotMatch(album.innerHTML,/Coast #0/)
  assert.match(album.innerHTML,/Coast #4<\/small><small>Open pack/)
})
