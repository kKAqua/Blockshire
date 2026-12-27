import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Interface} from '../ops/ethers.min.js'
import {directory,typeURL,planCall,validateType,matchingChanges} from './chain.mjs'

const readJSON=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const catalog=readJSON('designs.json')
const root='https://kkaqua.github.io/Blockshire/ver-004/nft/'
const target='0xcD22E4E08198Ca1ec4cD7eD3b5c01696f8a1adB2'
const collections={Farm:'0x2C3cB91E50F65fC45059730fbB5A5ef9B617bf80',Items:'0x19502aA1123cB3290E2049Cc39945F9EF4b97c12'}
const base=c=>root+'metadata/'+c+'/'
const abi=new Interface([
 'function setBaseURI(address,string)',
 'event BaseURIChanged(address indexed collection,string uri)',
 'event ImageChanged(address indexed collection,uint256 indexed id,string uri)'
])

test('two RC7 Genesis collection calls cover the 55 Farm and 7 Items metadata files',()=>{
 for(const [c,address] of Object.entries(collections)){
  assert.equal(directory(catalog,c),base(c))
  const call=planCall(catalog,c)
  assert.equal(call.to,target)
  assert.equal(call.value,'0x0')
  assert.equal(call.data,abi.encodeFunctionData('setBaseURI',[address,base(c)]))
  const types=catalog.templates.filter(t=>t.collection===c)
  assert.equal(types.length,c==='Farm'?55:7)
  for(const t of types){
   const url=typeURL(catalog,c,String(t.design))
   assert.equal(url,base(c)+t.design.toString(16).padStart(64,'0')+'.json')
   assert.equal(url,root+t.path)
   assert.equal(readJSON(t.path).image,root+t.image)
  }
 }
})

test('directory writes cannot target individual tokens, other collections or an alternate origin',()=>{
 for(const c of ['GenesisCharacters','Houses','Farms','Wildlife','Livestock','Apparel','Furniture','Genesis','Farm/../Items','farm','',undefined]){
  assert.throws(()=>directory(catalog,c))
  assert.throws(()=>planCall(catalog,c))
 }
 for(const artRoot of ['https://example.org/','http://kkaqua.github.io/Blockshire/ver-004/nft/',root+'../']){
  assert.throws(()=>planCall({...catalog,artRoot},'Items'))
 }
})

test('a URI can only be constructed for an ID registered under that exact collection',()=>{
 for(const [c,id] of [['Farm','7002'],['Items','3000'],['Farm','3016'],['Farm','0'],['Items','7007'],['Farm','../3000'],['Farm','-1'],['Farm','3000.json'],['Furniture','1001']]){
  assert.throws(()=>typeURL(catalog,c,id))
 }
})

// Simulate the on-chain subset independently of the Studio-only fields.
function wateringCan(){
 const doc=readJSON(catalog.templates.find(t=>t.collection==='Items'&&t.design===7002).path)
 const attributes=[
  {trait_type:'Generation',value:'Genesis'},
  {trait_type:'Generation ID',value:1},
  {trait_type:'Design ID',value:'7002'},
  {trait_type:'Category',value:'Watering can'},
  {trait_type:'Variant',value:'0'},
  {trait_type:'Well cost (bps)',value:100},
  {trait_type:'Durability',value:24},
  {trait_type:'Uses per fill',value:3}
 ]
 doc.attributes=doc.attributes.filter(a=>['Collection','Standard'].includes(a.trait_type))
 doc.attributes.push(...structuredClone(attributes).reverse())
 return {doc,rendered:{name:'BlockShire Watering can #7002',attributes}}
}
const check=(doc,rendered)=>validateType(catalog,'Items','7002',doc,rendered)

test('the Studio document may add fields and reorder traits while preserving actual chain values',()=>{
 const {doc,rendered}=wateringCan()
 assert.doesNotThrow(()=>check(doc,rendered))
 assert.doesNotThrow(()=>check(doc,{...rendered,image:doc.image}))
 assert.throws(()=>check(doc,{...rendered,image:root+'images/Items/7003.png'}))
 assert.throws(()=>validateType(catalog,'Items','7003',doc,rendered))
})

test('missing metadata, redirected or substituted images and trait drift stop the write',()=>{
 const {doc,rendered}=wateringCan()
 for(const image of [undefined,'','https://example.org/7002.png',doc.image+'?v=1',root+'images/Items/7003.png']){
  assert.throws(()=>check({...doc,image},rendered))
 }
 for(const change of [{description:''},{name:''},{attributes:[]},{attributes:null}]){
  assert.throws(()=>check({...doc,...change},rendered))
 }
 const rest=doc.attributes.filter(a=>a.trait_type!=='Durability')
 assert.throws(()=>check({...doc,attributes:rest},rendered))
 for(const value of [23,'24',null]){
  assert.throws(()=>check({...doc,attributes:[...rest,{trait_type:'Durability',value}]},rendered))
 }
 for(const [trait_type,value] of [['Collection','Farm'],['Standard','ERC-721'],['Generation ID',2],['Design ID','7003']]){
  const attributes=doc.attributes.map(a=>a.trait_type===trait_type?{trait_type,value}:a)
  assert.throws(()=>check({...doc,attributes},rendered))
 }
 for(const trait_type of ['Durability','Personal wear',' Durability']){
  assert.throws(()=>check({...doc,attributes:[...doc.attributes,{trait_type,value:24}]},rendered))
 }
})

function change(c,url=base(c)){
 return {address:target,...abi.encodeEventLog('BaseURIChanged',[collections[c],url])}
}
function receipt(logs){
 return {status:'0x1',blockHash:'0x'+'ab'.repeat(32),blockNumber:'0x123',transactionHash:'0x'+'cd'.repeat(32),logs}
}

test('one successful receipt may cover both collections in either event order',()=>{
 const one=receipt([change('Farm')])
 const both=receipt([change('Items'),change('Farm')])
 assert.equal(matchingChanges(catalog,['Farm'],[one]),one)
 assert.equal(matchingChanges(catalog,['Farm','Items'],[both]),both)
})

test('each selected directory needs exactly one matching Genesis event from a successful receipt',()=>{
 const farm=change('Farm'),items=change('Items')
 const image={address:target,...abi.encodeEventLog('ImageChanged',[collections.Farm,3000,base('Farm')])}
 for(const log of [items,image,{...farm,removed:true},{...farm,address:collections.Farm},change('Farm',base('Items')),change('Farm',base('Farm').slice(0,-1))]){
  assert.throws(()=>matchingChanges(catalog,['Farm'],[receipt([log])]))
 }
 const success=receipt([farm])
 assert.throws(()=>matchingChanges(catalog,['Farm'],[{...success,status:'0x0'}]))
 assert.throws(()=>matchingChanges(catalog,['Farm'],[receipt([farm,farm])]))
 assert.throws(()=>matchingChanges(catalog,['Farm','Farm'],[success]))
 assert.throws(()=>matchingChanges(catalog,['Farm','Items'],[success]))
 assert.throws(()=>matchingChanges(catalog,['Farm'],[]))
 assert.throws(()=>matchingChanges(catalog,[],[receipt([])]))
})
