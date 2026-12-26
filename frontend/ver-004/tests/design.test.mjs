import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const root=['../game/', '../ver-004/play/'].map(dir=>new URL(dir,import.meta.url)).find(dir=>existsSync(new URL('design.mjs',dir)))
const {cleanProject,readDesign,watchDesign,publishedDesign,composeDesign}=await import(new URL('design.mjs',root))
const {default:published}=await import(new URL('design/published.mjs',root))
const {applyChanges,designChanges}=await import(new URL('design/changes.mjs',root))
const packaged=new URL('../data.json',root)
const rows=existsSync(packaged)?JSON.parse(readFileSync(packaged,'utf8')).rows:
  JSON.parse(readFileSync(new URL('../../../contracts/ver-004/admin/catalog.json',root),'utf8'))
    .map(([collection,id,category,name,zh,image,metadata])=>({collection,id:String(id),category,name,zh,image,metadata}))
const catalog=published.catalog.map(({key,id,collection})=>({key,id,collection}))
const project=()=>structuredClone(published.project)
const image=published.cast[2].portrait
const asset=(key,changes={})=>{
  const seed=published.catalog.find(a=>a.key===key)
  const a={key,id:seed.id,collection:seed.collection,generation:1,revision:seed.revision+1,...changes}
  return {id:'final:'+key,topic:'final',key,value:[a],seq:1}
}
test('all published designs resolve to bundled artwork and a complete scene graph',()=>{
  const d=publishedDesign(rows)
  assert.equal(d.rows.length,95)
  assert.equal(published.catalog.length,95)
  for(const id of [7004,7005,7006]){
    const key='Items/1/'+id
    const base=d.rows.find(row=>Number(row.id)===id)
    assert.equal(base.image,rows.find(row=>Number(row.id)===id).image)
    const bad=asset(key,{image:'data:image/svg+xml;base64,bm90LWFsbG93ZWQ='})
    assert.ok(!composeDesign(rows,null,[bad]).rows.find(row=>Number(row.id)===id).image.startsWith('data:image/svg'))
  }
  for(const id of [7004,7005,7006])assert.ok(d.art['studio/Items/1/'+id+'/image'].endsWith('/editor/art/ver-003/nft/icons/'+id+'.svg'))
  assert.equal(d.cast.length,13)
  assert.ok(d.project.scenes.length>=26)
  assert.deepEqual(cleanProject(d.project),d.project)
  for(const v of d.rows){
    assert.ok(v.revision)
    assert.ok(v.image.includes('/editor/art/')||v.image.startsWith('data:image/')||/ver-003\/nft\/icons\/700[456]\.svg$/.test(v.image))
  }
  assert.ok(d.art['estate/1002.webp'].endsWith('1002-bark.png'))
  for(const a of d.cast)assert.ok(d.art[a.sheet])
  assert.equal(d.rows[0].components.race.name,'Human')
  assert.notEqual(d.rows[0].image,rows[0].image)
})
test('farm draw cards and Editor keys share current artwork until a Studio final replaces it',()=>{
  const farms=rows.filter(r=>r.collection==='Farms')
  assert.equal(farms.length,3)
  const d=publishedDesign(farms)
  for(const row of d.rows){
    const key='Farms/1/'+row.id,path='estate/200'+row.id+'.webp'
    assert.ok(row.image.endsWith('/editor/art/estate/farm-004-'+row.id+'.webp'))
    assert.equal(row.image,d.art[path])
    assert.equal(row.image,d.art['studio/'+key+'/image'])
    assert.equal(published.catalog.find(a=>a.key===key).image,path)
    const edited=composeDesign([row],null,[asset(key,{image})])
    assert.equal(edited.rows[0].image,image)
    assert.equal(edited.art[path],image)
    assert.equal(edited.rows[0].metadata,farms.find(a=>a.id===row.id).metadata)
  }
})
test('Studio character artwork and components update together while token facts are immutable',()=>{
  const actor=published.cast[0]
  const key='GenesisCharacters/1/0'
  const final=asset(key,{name:'Lily',image,sheet:image,assets:{portrait:image},motion:actor,metadata:{
    attributes:[{trait_type:'Race',value:'Elven'},{trait_type:'Bonus (bps)',value:'50000'},{trait_type:'Background Color',value:'#123456'}],
    components:{dye:{name:'Tea',hex:'#f1eee5',code:'DYE-01',extra:'bogus'},treasury:{name:'Tea',code:'FEE-01'}}
  },category:'Tool',price:1n})
  const d=composeDesign(rows,null,[final])
  assert.equal(d.cast[0].name,'Lily')
  assert.equal(d.cast[0].race,'Elven')
  assert.equal(d.cast[0].color,'#123456')
  assert.equal(d.cast[0].portrait,image)
  assert.equal(d.art[actor.sheet],image)
  assert.equal(d.rows[0].image,image)
  assert.equal(d.rows[0].price,undefined)
  assert.equal(d.rows[0].category,rows[0].category)
  assert.equal(d.rows[0].metadata,rows[0].metadata)
  assert.deepEqual(d.rows[0].components,{dye:{name:'Tea',hex:'#f1eee5',code:'DYE-01'}})
  assert.deepEqual(d.rows[0].visualTraits,[['Race','Elven'],['Background Color','#123456']])
  assert.deepEqual(d.cast[0].clips,actor.clips)
  assert.equal(published.cast[0].name,'Aqua')
})
test('drafts, malformed clips, off-site assets and attempts to override another NFT never load',()=>{
  const key='GenesisCharacters/1/0',other=publishedDesign(rows)
  const drafts=[
    {...asset(key,{image}),topic:'draft'},
    asset(key,{name:'fake',motion:{cell:[0,1]},image}),
    asset(key,{id:1,image}),
    asset(key,{generation:2,image}),
    asset(key,{revision:1,image})
  ]
  assert.deepEqual(composeDesign(rows,null,drafts),other)
  for(const url of ['javascript:alert(1)','//offsite.example/a.png','data:image/svg+xml;base64,aQ==','https://offsite.example/a.png']){
    const d=composeDesign(rows,null,[asset(key,{image:url,sheet:url,assets:{portrait:url},name:'<img onload=x>'})])
    assert.equal(d.rows[0].image,other.rows[0].image)
    assert.deepEqual(d.cast[0],other.cast[0])
  }
})
test('Editor NPC removals and links survive filtering, without project loadout or executable properties',()=>{
  const p=project(),s=p.scenes.find(s=>s.kind==='market')
  p.loadout={hero:100,house:200,region:3}
  p.flags={'落日':true}
  p.assets=[{path:'user/art.png',data:image},{path:'user/../x.png',data:image}]
  s.settings.props=JSON.parse('{"npc-inn":{"deleted":true,"script":"unsafe"},"__proto__":{"deleted":true}}')
  s.settings.background='https://offsite.example/demo.png'
  s.layers=[
    {id:'visual-01',type:'image',path:'user/art.png',x:34,w:100,h:100,onclick:'unsafe'},
    {id:'visual-02',type:'image',path:'javascript:alert(1)'},
    {id:'visual-03',type:'iframe',path:'user/art.png'}
  ]
  s.links.push({id:'npc-home',key:'npc-home',trigger:'click',source:'visual-01',when:'flag:落日',to:'$farm',write:'落日',value:'toggle',onclick:'unsafe'})
  s.links.push({id:'open-url',key:'out',trigger:'after',to:'https://offsite.example'})
  const d=composeDesign(rows,p),m=d.project.scenes.find(s=>s.kind==='market')
  assert.deepEqual(d.project.loadout,published.project.loadout)
  assert.deepEqual(m.settings.props,{'npc-inn':{deleted:true}})
  assert.equal(m.settings.background,null)
  assert.equal(m.layers.length,1)
  assert.equal(d.art['user/art.png'],image)
  assert.equal(d.art['user/../x.png'],undefined)
  assert.equal(m.links.at(-1).when,'flag:落日')
  assert.equal(m.links.at(-1).to,'$farm')
  assert.ok(!JSON.stringify(d).includes('unsafe'))
})
test('Studio house, tool and pet variants use stable native paths',()=>{
  const p=project(),s=p.scenes.find(s=>s.kind==='farm'&&s.house===2)
  Object.assign(s.settings,{houseLayer:'layer-1',houseWidth:230})
  const d=composeDesign(rows,p,[
    asset('Houses/1/2',{image,assets:{'layer-1':image}}),
    asset('Items/1/7000',{image}),
    asset('Wildlife/1/1',{image,assets:{front:image}})
  ])
  for(const k of ['estate/1002.webp','studio/Houses/1/2/layer-1','items/tools/fertilizer.png','pets/sprout-slime/front.png'])assert.equal(d.art[k],image)
  assert.equal(d.project.scenes.find(t=>t.id===s.id).settings.houseWidth,230)
})
test('publication delta contains no image bytes, and reviewed scene-only changes round-trip',()=>{
  const base=publishedDesign(catalog),p=project()
  p.scenes[0].settings.reveal=.75
  const local=composeDesign(catalog,p,[asset('Items/1/7000',{image})])
  const delta=designChanges(base,local)
  assert.deepEqual(delta.finals.map(f=>f.key),['Items/1/7000'])
  assert.ok(!JSON.stringify(delta).includes('base64'))
  assert.throws(()=>applyChanges(base.project,delta))
  delta.finals=[]
  assert.deepEqual(cleanProject(applyChanges(base.project,delta)),local.project)
})
function fakeStore(p,record){
  const queried=[],listeners={}
  function read(key){
    queried.push(key)
    const r={result:key===p.id?p:key===record.id?record:undefined}
    queueMicrotask(()=>r.onsuccess())
    return r
  }
  const db={transaction(store,mode){
    assert.equal(mode,'readonly')
    assert.ok(['records','projects'].includes(store))
    return {objectStore:()=>({get:read})}
  },close(){}}
  const env={indexedDB:{open(){
    const req={result:db}
    queueMicrotask(()=>req.onsuccess())
    return req
  }},BroadcastChannel:class{
    constructor(){listeners.channel=this}
    close(){delete listeners.channel}
  }}
  return {env,queried,listeners}
}
test('read-only sync reads only project and final keys and falls back without IndexedDB',async()=>{
  const p=project(),record=asset('Items/1/7001',{image})
  const {env,queried}=fakeStore(p,record)
  const d=await readDesign(rows,env)
  assert.deepEqual(d.sync,{editor:true,studio:true})
  assert.equal(d.art['items/tools/feed.png'],image)
  assert.ok(queried.every(k=>k===p.id||k.startsWith('final:')))
  const offline=await readDesign(rows,{})
  assert.deepEqual(offline.sync,{editor:false,studio:false})
  assert.deepEqual(offline.project,published.project)
})
test('watcher coalesces same-origin notifications and unregisters cleanly',async()=>{
  const p=project(),record=asset('Items/1/7001',{image})
  const {env,listeners}=fakeStore(p,record)
  const calls=[]
  const stop=watchDesign(rows,d=>calls.push(d),env)
  await new Promise(resolve=>setTimeout(resolve,10))
  listeners.channel.onmessage({data:['draft:'+record.key]})
  p.scenes[1].settings.heroScale=.6
  for(let i=0;i<3;i++)listeners.channel.onmessage({data:['editor']})
  await new Promise(resolve=>setTimeout(resolve,160))
  assert.equal(calls.length,2)
  assert.equal(calls[1].project.scenes[1].settings.heroScale,.6)
  stop()
  assert.equal(listeners.channel,undefined)
})

test('the reviewed three-scene layout and both hand-placed market links survive publication without repeat diffs',()=>{
  const delta=JSON.parse(readFileSync(new URL('design-scenes.json',import.meta.url),'utf8'))
  const base=publishedDesign(catalog)
  for(const [id,patch] of Object.entries(delta.scenes)){
    const scene=base.project.scenes.find(s=>s.id===id)
    for(const [key,value] of Object.entries(patch))assert.deepEqual(scene[key],value)
  }
  const market=base.project.scenes.find(s=>s.id==='market')
  assert.equal(market.settings.props['npc-inn'].deleted,true)
  for(const [id,x,y] of [['farm-0-2',364,453],['tavern-0',179,365]]){
    const s=base.project.scenes.find(s=>s.id===id)
    const n=s.layers.find(n=>n.type==='hot'&&n.x===x&&n.y===y)
    assert.ok(n)
    assert.ok(s.links.some(l=>l.trigger==='click'&&l.source===n.id&&l.to==='market'))
    assert.ok(s.links.some(l=>l.trigger==='native'&&l.key==='market'))
  }
  const again=composeDesign(catalog,applyChanges(base.project,delta))
  assert.deepEqual(designChanges(base,again).scenes,{})
})

test('expansion tool art can update through Studio without changing the trusted metadata and category',()=>{
  for(const id of [7004,7005,7006]){
    const key='Items/1/'+id
    const final={id:'final:'+key,topic:'final',key,value:[{key,id,collection:'Items',generation:1,revision:2,
      image,category:'fake',metadata:{},price:1n}]}
    const art=composeDesign(rows,null,[final])
    const tool=art.rows.find(r=>Number(r.id)===id)
    assert.equal(tool.revision,2)
    assert.equal(tool.image,image)
    assert.equal(tool.category,['Hoe','Hammer','Sickle'][id-7004])
    assert.equal(tool.price,undefined)
    assert.equal(tool.metadata,rows.find(r=>Number(r.id)===id).metadata)
  }
})
