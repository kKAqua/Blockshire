import test from 'node:test'
import {reviewConfirmed} from './token-editor.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pagesRoot,publishFiles,verifyFiles,validatePath} from './token-publish.mjs'
import {validateDraft} from './token-metadata.mjs'
import {canEdit,canManageDirectory,editableEntry,executePlan,planEdits,planDirectory,directoryRoot,fileName,repositoryPNG} from './token-sync.mjs'
const row=(collection,id,standard='ERC-1155')=>({collection,id:String(id),standard})
const seed=row('Farm',3000), carrot=row('Farm',3001), farm=row('Farms',0,'ERC-721')
const session={chainId:84532,tag:'ver-004-rc7',rows:[seed,carrot,farm],prepareBatch(){throw Error('unnecessary wallet')}}
function record(row) {
  const external=row.collection==='Farm'
  const baseURI=external?pagesRoot+'ver-004/nft/metadata/Farm/':''
  return {collection:row.collection,token_id:row.id,baseURI,imageOverride:'',storage:external?'external':'inline',
    jsonURL:external?baseURI+fileName(row):null,rawJSON:JSON.stringify({name:'Test '+row.id,image:'https://example.org/default.png',
    attributes:[{trait_type:'Design ID',value:row.id}]})+'\n'}
}
const sources=session.rows.map(r=>editableEntry(session,r,record(r)))
const item=i=>structuredClone(sources[i].draft)
const signal=AbortSignal.timeout(30000)
const marker='f'.repeat(40)
const hash=text=>createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0'+text).digest('hex')
function github(files,{conflict=false,dirty=false}={}) {
  const calls=[]
  const fetcher=async (url,opts)=>{
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.redirect,'error')
    assert.ok(url.startsWith('https://api.github.com/repos/kKAqua/Blockshire/git/'))
    assert.equal(opts.headers.Authorization,'Bearer fake')
    const path=url.split('/git/')[1]
    const body=opts.body && JSON.parse(opts.body)
    calls.push({path,method:opts.method,body})
    if(path==='ref/heads/gh-pages') return Response.json({object:{sha:marker}})
    if(path==='commits/'+marker)return Response.json({tree:{sha:'0'.repeat(40)}})
    if(path.startsWith('trees/')) {
      const sha=path.split('/')[1]
      const i=Number(sha[0])
      const list=i<4?[{mode:'040000',path:files[0].path.split('/')[i],sha:String(i+1).repeat(40),type:'tree'}]:
        files.map(f=>({mode:'100644',path:f.path.split('/').at(-1),sha:dirty?marker:hash(f.before),type:'blob'}))
      return Response.json({sha,tree:list})
    }
    if(path==='trees')return Response.json({sha:'a'.repeat(40)})
    if(path==='commits')return Response.json({sha:'b'.repeat(40)})
    if(path==='refs/heads/gh-pages')return conflict?new Response(null,{status:422}):Response.json({object:{sha:body.sha}})
    throw Error(path)
  }
  return {calls,fetcher}
}
function twoFiles() {
  const edits=[item(0),item(1)]
  for (const d of edits)d.metadata.description='updated 🌱'
  return planEdits(session,sources,edits,validateDraft)
}
test('two edited files update the exact active paths in one non-forced commit with no wallet',async()=>{
  const plan=twoFiles()
  assert.equal(plan.files.length,2)
  assert.equal(plan.changes.length,0)
  const {calls,fetcher}=github(plan.files)
  const published=await publishFiles(plan.files,'fake',{fetcher,signal})
  assert.equal(published.changed,2)
  assert.equal(calls.filter(c=>c.path==='commits').length,1)
  assert.deepEqual(calls.at(-1).body,{sha:'b'.repeat(40),force:false})
  assert.equal(calls.find(c=>c.path==='trees').body.tree.length,2)
  const result=await executePlan(plan,{session,signal,publish:async()=>published,
    verify:async(files,sha)=>verifyFiles(files,sha,{signal,attempts:1,fetcher:async(url,opts)=>{
      assert.ok(!opts.headers?.Authorization)
      return new Response(files.find(f=>url.startsWith(pagesRoot+f.path+'?')).content)
    }})})
  assert.equal(result.ok,true)
})
test('stop before branch update when someone else edits the source, reject unsafe paths and concurrent pushes',async()=>{
  const {files}=twoFiles()
  const mock=github(files,{dirty:true})
  await assert.rejects(publishFiles(files,'fake',mock),/其他人/)
  assert.ok(mock.calls.every(c=>c.method==='GET'))
  await assert.rejects(publishFiles(files,'fake',github(files,{conflict:true})),/冲突/)
  await assert.rejects(publishFiles([files[0],files[0]],'fake',mock),/重复/)
  for (const p of ['../foo','index.html','ver-004/nft/metadata/Farm/../index.html',files[0].path+'?x=1',
      files[0].path.replace('/Farm/','/Farms/'),files[0].path.replace('/Farm/','/../../Farm/')])
    assert.throws(()=>validatePath(p))
})
test('reject duplicate IDs, identity edits, arbitrary inline JSON and empty operations',()=>{
  const one=item(0)
  assert.throws(()=>planEdits(session,sources,[one,one],validateDraft),/重复/)
  one.metadata.attributes[0].value='3001'
  assert.throws(()=>planEdits(session,sources,[one],validateDraft),/身份/)
  assert.throws(()=>planEdits(session,sources,[{...item(2),metadata:{}}],validateDraft),/内联/)
  assert.throws(()=>planEdits(session,sources,[item(0)],validateDraft),/无需/)
  assert.throws(()=>planEdits(session,sources,[{...item(0),token_id:'3002'}],validateDraft),/未知/)
  const change=planEdits(session,sources,[{...item(2),image:'ipfs://images/0.png'}],validateDraft)
  assert.equal(change.changes[0].kind,'image')
  assert.equal(change.changes[0].row.id,'0')
  assert.equal(change.files.length,0)
})
test('prepare the complete collection and never submit a URI before publication and verification',async()=>{
  const target=directoryRoot(session,'Farm','r2')
  const records=[record(seed),record(carrot)]
  assert.throws(()=>planDirectory(session,[records[0]],'Farm',target),/整个集合/)
  const plan=planDirectory(session,records,'Farm',target)
  assert.equal(plan.files.length,2)
  assert.equal(plan.changes.length,1)
  const log=[]
  const options={signal,session:{...session,prepareBatch:async()=>({count:1,send:async()=>{
    log.push('send')
    return {results:[{status:'confirmed'}]}
  }})},review:async()=>true,publish:async()=>{log.push('publish');return {sha:marker,changed:2}},
  verify:async()=>{log.push('verify');throw Error('not ready')}}
  await assert.rejects(executePlan(plan,options),/not ready/)
  assert.deepEqual(log,['publish','verify'])
  const out=await executePlan(plan,{...options,priorCommit:{sha:marker},verify:async()=>log.push('retry verification')})
  assert.equal(out.ok,true)
  assert.deepEqual(log,['publish','verify','retry verification','send'])
  await assert.rejects(verifyFiles(plan.files,marker,{attempts:1,signal,fetcher:async()=>new Response('stale')}),/未通过/)
})
test('005 disallows external JSON publishing and fixed directories, including forged plans',async()=>{
  const s={...session,tag:'ver-005-dev',inlineOnly:true}
  assert.throws(()=>planDirectory(s,[record(farm)],'Farms','https://nft.example.org/ver-005/nft/Farms/metadata/'),/内联/)
  assert.throws(()=>planDirectory(s,[record(farm)],'Farms',''),/内联/)
  assert.equal(canManageDirectory(s,farm),false)
  await assert.rejects(executePlan(twoFiles(),{session:s,signal,publish:()=>assert.fail()}),/链上图片/)
  assert.equal(canEdit(s,farm),true)
  const source=editableEntry(s,farm,record(farm))
  const root=pagesRoot+'ver-005/nft/Farms/images/'
  for(const image of ['https://example.org/x.png',root+'../x.png',root+'%2E%2E/x.png',root+'x.svg',root+'x.png?t=1',root+'x.png#bad']){
    assert.equal(repositoryPNG(image),false)
    assert.throws(()=>planEdits(s,[source],[{...source.draft,image}],validateDraft),/PNG/)
  }
  const plan=planEdits(s,[source],[{...source.draft,image:root+'0.png'}],validateDraft)
  assert.equal(plan.files.length,0)
  assert.equal(plan.changes[0].next,root+'0.png')
  assert.equal(plan.changes[0].kind,'image')
})

test('post-save readback checks all active URLs at or above receipts and never retries a write',async()=>{
  const plan={changes:[{row:seed,kind:'directory',next:'https://example.org/'},
    {row:farm,kind:'image',priorDirectory:true},{row:farm,kind:'image',priorDirectory:false}],
    verify:[{token:seed},{token:carrot}]}
  const receipts=[{index:0,status:'confirmed',block:510},{index:1,status:'confirmed',block:520},
    {index:2,status:'skipped'}]
  const calls=[]
  const view=await reviewConfirmed(plan,receipts,async row=>{
    calls.push(row.id)
    return row===carrot?{ok:false,error:'invalid image'}:{ok:true,directory:true,block:510}
  })
  assert.deepEqual(calls,[seed.id,carrot.id,farm.id])
  assert.equal(view.total,3)
  assert.match(view.failures[0],/invalid image/)
  assert.match(view.failures[1],/尚未反映/)
  const fresh=await reviewConfirmed(plan,receipts,async()=>({ok:true,directory:true,block:520}))
  assert.deepEqual(fresh,{total:3,failures:[]})
  plan.changes[0].next=''
  receipts[1].status='unknown'
  assert.equal((await reviewConfirmed(plan,receipts,()=>assert.fail())).total,0)
})

test('005 characters and the three independently rendered collections are read-only',()=>{
  for(const token of [row('Apparel',3),row('Furniture',1001),row('Livestock',11,'ERC-721'),row('GenesisCharacters',0,'ERC-721')]) {
    const s={...session,rows:[token],tag:'ver-005-dev',inlineOnly:true}
    assert.equal(canEdit(s,token),false)
    assert.equal(canManageDirectory(s,token),false)
    assert.throws(()=>editableEntry(s,token,record(token)))
  }
})

test('005 post-save reads use the receipt block for inline image changes',async()=>{
  const plan={changes:[{row:farm,kind:'image',priorDirectory:false}]}
  const receipts=[{index:0,status:'confirmed',block:888}]
  const check=(block)=>reviewConfirmed(plan,receipts,async(row,minimum)=>{
    assert.equal(row,farm)
    assert.equal(minimum,888)
    return {ok:true,directory:false,block}
  })
  assert.equal((await check(887)).failures.length,1)
  assert.deepEqual(await check(888),{total:1,failures:[]})
})
