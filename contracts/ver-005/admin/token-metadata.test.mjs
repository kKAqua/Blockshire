import test from 'node:test'
import assert from 'node:assert/strict'
import {auditToken,auditRows,trustedArt,portraitSVG} from './token-metadata.mjs'
import {displayName,collectMetadata,readJSON,resolveURI,exportPath,validateDraft,filterRows,draftKey} from './token-metadata.mjs'

const house = {collection:'Houses',standard:'ERC-721',name:'Cabin',design:'0',id:'0'}
const higher = {...house,id:String(1n<<200n)}
const farm = {...house,collection:'Farms'}
const seed = {collection:'Farm',standard:'ERC-1155',id:'3000'}
const session = {chainId:84532,addresses:{Houses:'0xabc',Farms:'0xdef'}}
const doc = {image:'https://example.org/0.png',name:'小木屋 🌱',token_id:'0',attributes:[{trait_type:'Token ID',value:'0'}]}
const raw = JSON.stringify(doc)
test('exact full IDs, same design, different contracts and token zero',()=>{
  const rows=[house,higher,farm,seed]
  assert.deepEqual(filterRows(rows,{query:'#0'}),[house,farm])
  assert.deepEqual(filterRows(rows,{query:higher.id}),[higher])
  assert.deepEqual(filterRows(rows,{query:'cab',design:'0',collection:'Houses'}),[house,higher])
  assert.equal(exportPath(higher),'Houses/metadata/'+higher.id+'.json')
  assert.equal(exportPath(house),'Houses/metadata/0.json')
  assert.equal(new Set([house,higher,farm].map(r=>draftKey(session,r))).size,3)
  assert.notEqual(draftKey(session,house),draftKey({...session,chainId:31337},house))
})
test('ERC-1155 substitutes 64 lowercase hex digits only in a URI template',()=>{
  const file='0'.repeat(61)+'bb8.json'
  const path='https://example.org/{id}.json'
  assert.equal(resolveURI(seed,path),'https://example.org/'+file)
  assert.equal(exportPath(seed),'Farm/metadata/3000.json')
  const addresses={Genesis:'0x'+'AB'.repeat(20)}
  const expected='nft/backups/84532/'+addresses.Genesis.toLowerCase()+'/Farm/metadata/3000.json'
  assert.equal(exportPath(seed,{addresses,chainId:84532}),expected)
  assert.notEqual(exportPath(seed,{addresses:{Genesis:'0x'+'ac'.repeat(20)},chainId:84532}),expected)
  assert.equal(resolveURI(house,path),path)
  assert.throws(()=>resolveURI(house,''))
})
test('preserve UTF-8 and original document, reject unsupported scheme and malformed JSON',async()=>{
  const b64='data:application/json;charset=utf-8;base64,'+Buffer.from(raw).toString('base64')
  assert.deepEqual(await readJSON(b64),{raw,doc})
  assert.deepEqual(await readJSON('data:application/json,'+encodeURIComponent(raw)),{raw,doc})
  await assert.rejects(readJSON('data:application/json,[]'))
  await assert.rejects(readJSON('javascript:noop()'))
  await assert.rejects(readJSON('data:application/json;base64,??'))
})
test('draft edits do not mix identities or accept active URLs',()=>{
  assert.deepEqual(validateDraft(raw,house),doc)
  assert.throws(()=>validateDraft(raw,higher))
  assert.throws(()=>validateDraft(JSON.stringify({...doc,attributes:[{trait_type:'Token ID',value:1}]}),house))
  for(const image of ['javascript:1','data:text/html,a','http://example.org','https://a:b@example.org/'])
    assert.throws(()=>validateDraft(JSON.stringify({...doc,image}),house))
  assert.throws(()=>validateDraft(JSON.stringify({...doc,attributes:{}}),house))
  assert.equal(validateDraft(JSON.stringify({...doc,image:'ipfs://abc/0.png'}),house).image,'ipfs://abc/0.png')
})

test('a contract name containing the selected identifier displays it once',()=>{
  assert.equal(displayName(house,{name:'BlockShire House #0'}),'BlockShire House')
  assert.equal(displayName(higher,{name:'Tower #0'}),'Tower #0')
  assert.equal(displayName(house,{name:'Cabin'}),'Cabin')
})
test('batch preserves original JSON, IDs and unresolved URIs without substituting templates',async()=>{
  const signal = new AbortController().signal
  const uri = 'data:application/json,'+encodeURIComponent(raw)
  const read = async row=>({uri:row===farm?'ipfs://abc/0.json':uri,base:'',imageOverride:''})
  const collected=await collectMetadata({...session,read,block:123},[house,farm],signal)
  assert.equal(collected.block,123)
  assert.equal(collected.failed,1)
  const [one,two] = collected.entries
  assert.equal(one.rawJSON,raw)
  assert.equal(one.token_id,'0')
  assert.equal(one.image,doc.image)
  assert.equal(one.jsonURL,null)
  assert.equal(two.jsonURL,'ipfs://abc/0.json')
  assert.equal(two.rawJSON,undefined)
  assert.ok(two.error)
  await assert.rejects(collectMetadata({...session,read},[house],AbortSignal.abort()))
})

const origin='https://meta.example'
const portrait=origin+'/nft/GenesisCharacters/images/looks/1b0b0206d4f6ff03.png'
const controller=new AbortController()
function auditFixture() {
  const image='https://kkaqua.github.io/Blockshire/nft/Houses/images/0.png'
  const base=origin+'/nft/Houses/metadata/0.json'
  const body=JSON.stringify({...doc,image}).replace(']}',',{"trait_type":"Huge","value":9007199254740993}]}')
  const hash='0x'+'ac'.repeat(32)
  const contract='0x'+'ab'.repeat(20)
  const sample={base,body,image,hash,height:579,address:contract.toUpperCase().replace('0X','0x')}
  const calls=[]
  const runner={chainId:84532,addresses:{Houses:contract,Farm:contract},block:550,async atBlock(row,height,blockHash) {
    assert.equal(height,sample.height)
    assert.equal(blockHash,hash)
    if(sample.fail) throw Error('模拟分叉')
    return {uri:sample.base,liveURI:'data:application/json;base64,'+
      Buffer.from(sample.body).toString('base64'),directory:!sample.inline}
  }}
  const options={origin,signal:controller.signal,
    decode:async()=>({width:1024,height:1024,close(){}}),
    async fetcher(url,options) {
      assert.equal(options.credentials,'omit')
      assert.equal(options.redirect,'error')
      assert.equal(options.method,'GET')
      calls.push([url,options.cache])
      if(url.endsWith('.json')) {
        return new Response(sample.served||sample.body,{headers:{'Content-Type':'application/json; charset=utf-8',
          'X-BlockShire-Collection':sample.address,
          'X-BlockShire-Block':String(sample.height),'X-BlockShire-Block-Hash':sample.hash}})
      }
      return new Response(sample.badPNG?'not image':Buffer.from('89504e470d0a1a0a0000000d494844520000040000000400','hex'),
        {headers:{'Content-Type':'image/png'}})
    }}
  return {sample,calls,runner,options}
}

test('read-only refresh reloads the public path and image then verifies both again',async()=>{
  const {sample,calls,runner,options}=auditFixture()
  const result=await auditToken(runner,house,{...options,repair:true})
  assert.equal(result.ok,true,result.error)
  assert.equal(result.dimensions,'1024 × 1024')
  assert.equal(result.block,sample.height)
  assert.deepEqual(calls,[[sample.base,'reload'],[sample.image,'reload'],[sample.base,'no-store'],[sample.image,'no-store']])
  sample.inline=true
  sample.body=sample.body.replace(sample.image,portrait)
  assert.equal((await auditToken(runner,house,options)).directory,false)
  assert.equal(calls.at(-1)[0],portrait)
  assert.equal(trustedArt(origin+'/nft/Wildlife/images/looks/15e11f4100000001.png',origin),true)
})

test('no false success on stale, wrong identity, differing high-precision traits, tampered JSON or image',async()=>{
  for(const [edit,why] of [
    [s=>s.height=548,/落后/],[s=>s.fail=true,/分叉/],[s=>s.hash='oops',/哈希/],
    [s=>s.address='0x'+'ff'.repeat(20),/地址/],
    [s=>s.served=s.body.replace('9007199254740993','9007199254740992'),/不一致/],
    [s=>s.served=s.body.replace('"token_id":"0"','"token_id":"1"'),/编号/],
    [s=>s.base='https://wrong.invalid/0.json',/路径/],
    [s=>s.badPNG=true,/PNG/],
    [s=>s.body=s.body.replace(s.image,'https://bad.invalid/collect'),/未自动访问/],
  ]) {
    const {sample,calls,runner,options}=auditFixture()
    edit(sample)
    const result=await auditToken(runner,house,options)
    assert.equal(result.ok,false)
    assert.match(result.error,why)
    assert.ok(calls.every(([url])=>url.startsWith(origin+'/')||url===sample.image))
  }
  for(const url of [portrait+'?rev=1',portrait.replace('/looks/','/../'),portrait.replace('meta.','meta.bad.'),
    'https://kkaqua.github.io/Blockshire/nft/Houses/images/0.png#bad','javascript:1'])
    assert.equal(trustedArt(url,origin),false)
})

test('audit isolates failures and verifies full decimal and ERC-1155 padded paths, stops on cancellation',async()=>{
  const {sample,calls,runner,options}=auditFixture()
  const results=await auditRows(runner,[higher,seed,house],options)
  assert.deepEqual(results.map(t=>t.ok),[false,false,true])
  assert.equal(calls[0][0],sample.base.replace('0.json',higher.id+'.json'))
  assert.ok(calls[1][0].endsWith('/Farm/metadata/'+'0'.repeat(61)+'bb8.json'))
  await assert.rejects(auditRows(runner,[house],{...options,signal:AbortSignal.abort()}))
  const prior=calls.length
  assert.equal((await auditToken(runner,house,{...options,origin:''})).ok,false)
  assert.equal(calls.length,prior)
})

const svgBody='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#a6e3e1"/><path fill="#110a17" d="M480 64H608V96H480ZM608 96H704V128H608Z"/></svg>'
const packedSVG=(xml)=>'data:image/svg+xml;base64,'+Buffer.from(xml).toString('base64')
const encodeDoc=value=>'data:application/json;base64,'+Buffer.from(JSON.stringify(value)).toString('base64')
test('only self-contained canonical pixel portraits are accepted',()=>{
  assert.equal(portraitSVG(packedSVG(svgBody)),true)
  for (const source of ['<script/>','<foreignObject/>','<image href="https://attacker.invalid"/>',
    '<use href="data:text/html,foo"/>','<style/>','<!--comment-->','<animate/>']) {
    const image=packedSVG(svgBody.replace('</svg>',source+'</svg>'))
    assert.equal(portraitSVG(image),false)
    assert.throws(()=>validateDraft(JSON.stringify({...doc,image}),house))
  }
  for(const source of [svgBody.replace('fill=', 'onload="alert(1)" fill='),svgBody.replace('#a6e3e1','url(https://example.com)'),
    svgBody.replace('M480','&x;M480'),svgBody+'!','<!DOCTYPE svg>'+svgBody])
    assert.equal(portraitSVG(packedSVG(source)),false)
  assert.equal(portraitSVG('data:image/svg+xml;base64,?'),false)
})

test('005 inline character audit checks full identity, direct chain bytes and decoded SVG with no HTTP',async()=>{
  const row={...higher,collection:'GenesisCharacters'}, image=packedSVG(svgBody)
  const uri=encodeDoc({...doc,image,token_id:row.id,attributes:[{trait_type:'Token ID',value:row.id}]})
  const source={uri,liveURI:uri,directory:false}
  let decoded=0
  const s={...session,addresses:{GenesisCharacters:'0xabc'},inlineOnly:true,
    auditBlock:async()=>({height:550,hash:'abc'}),read:async()=>source,
    atBlock:async(token,block,hash)=>{
      assert.deepEqual([token,block,hash],[row,550,'abc'])
      return source
    }}
  const options={signal:controller.signal,fetcher:()=>assert.fail('no external JSON or SVG'),
    decodeSVG:async value=>{assert.equal(value,image);decoded++}}
  const report=await auditToken(s,row,options)
  assert.equal(report.ok,true,report.error)
  assert.equal(report.dimensions,'SVG 1024 × 1024')
  assert.equal(decoded,1)
  assert.equal((await collectMetadata(s,[row],controller.signal)).entries[0].token_id,row.id)
  source.liveURI=uri+' '
  assert.equal((await auditToken(s,row,options)).ok,false)
  for(const bad of [encodeDoc({...doc,image}),uri.replace('data:', 'https://bad.invalid/'),
    encodeDoc({...doc,image:'https://kkaqua.github.io/Blockshire/bad.png',token_id:row.id,attributes:[]})]){
    source.uri=source.liveURI=bad
    assert.equal((await auditToken(s,row,options)).ok,false)
    assert.equal((await collectMetadata(s,[row],controller.signal)).failed,1)
  }
  assert.equal(decoded,1)
})

test('005 pets use the full individual ID for GitHub PNGs and never fetch a JSON mirror',async()=>{
  const row={...higher,collection:'Wildlife'}
  const image='https://kkaqua.github.io/Blockshire/nft/Wildlife/tokens/84532/0x'+'ab'.repeat(20)+'/images/'+row.id+'.png'
  assert.equal(trustedArt(image),true)
  assert.equal(trustedArt(image.replace('/84532/','/84532/../')),false)
  const uri=encodeDoc({...doc,image,token_id:row.id,attributes:[{trait_type:'Token ID',value:row.id}]})
  const {options,calls}=auditFixture()
  const s={...session,inlineOnly:true,auditBlock:async()=>({height:456,hash:'abc'}),
    atBlock:async()=>({uri,liveURI:uri,directory:false})}
  const report=await auditToken(s,row,options)
  assert.equal(report.ok,true,report.error)
  assert.deepEqual(calls,[[image,'no-store']])
})
