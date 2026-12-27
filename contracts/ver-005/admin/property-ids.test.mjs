import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Interface, ZeroAddress} from 'ethers'
import {propertyHistory,readPropertyDesigns} from './property-ids.mjs'
import {indexEvents} from './chain.mjs'
import {onboardingView,prepareStart} from './onboarding.mjs'
import {applyDemo,design,draftPreview,initial} from './model.mjs'

const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const sample=()=>({plan:json('../config/genesis.dashboard.json'),
  rows:json('./catalog.json').map(([collection,id,category,name,zh])=>({collection,id,category,name,zh}))})
const at={blockTag:456}

test('a reserved farm has no number and two Plains holdings equip by their minted IDs',()=>{
  const view=farm=>onboardingView({active:true,journey:{draws:[
    {pool:0,state:0,held:[]},{pool:1,state:0,held:[]},
    {pool:2,tokenId:0n,...farm},
  ]}},[{collection:'Farms',id:'0',name:'Plains'}])
  const reserved=view({state:3,held:[],tokens:[],designs:{}})
  assert.match(reserved.html,/Claim Plains/)
  assert.doesNotMatch(reserved.html,/Design|#/)
  const minted=view({state:4,mintedToken:7n,held:[0n],tokens:[0n,7n],designs:{0:0n,7:0n}})
  assert.match(minted.html,/Minted · Plains #7/)
  assert.doesNotMatch(minted.html,/Design|#000/)
  assert.deepEqual(minted.ops.map(op=>[op.heading,op.id]),[['Equip Plains #0',0n],['Equip Plains #7',7n]])
})

test('property designs are deduplicated, block-pinned and bounded before any equip',async()=>{
  const seen=[]
  const collection={designOf:(id,block)=>{assert.equal(block,at);seen.push(id);return 0n}}
  const ids=[0n,4n,4n]
  assert.deepEqual(await readPropertyDesigns(collection,ids,at),{0:0n,4:0n})
  assert.deepEqual(seen,[0n,4n])
  for(const invalid of [null,2n**53n,-1n])await assert.rejects(readPropertyDesigns(collection,[invalid],at))
  for(const invalid of [-1n,0x100000000n,null])await assert.rejects(
    readPropertyDesigns({designOf:()=>invalid},ids,at))
  const action={action:'equip',pool:2,id:9n,serialized:true}
  const c={Homestead:{},Farms:{tokensOf:()=>[9n],ownerOf:()=>'owner',designOf:id=>{assert.equal(id,9n);return 0n}}}
  assert.deepEqual((await prepareStart(action,c,{},'owner')).args,[2,9n])
  await assert.rejects(prepareStart(action,c,{},'buyer'))
  c.Farms.designOf=()=>3n
  await assert.rejects(prepareStart(action,c,{},'owner'))
})

test('Dashboard tracks designs independently for the same token number across collections',async()=>{
  const state=initial(sample())
  state.rows.push(design(2,2,3))
  const address=n=>'0x'+String(n).padStart(40,'0')
  const addresses={Houses:address(1),Farms:address(2),OfficialStore:address(3),Treasury:address(4),FarmRoster:address(5)}
  const transfer='event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)'
  const lookup=(name,types)=>({interface:new Interface([transfer]),designOf(id,block){
    assert.equal(block,at)
    seen.push(name+'/'+id)
    return types[id]
  }})
  const seen=[]
  const c={
    Houses:lookup('Houses',[1n,2n,1n]),Farms:lookup('Farms',[2n,0n,1n,2n]),
    OfficialStore:{interface:new Interface(['event Listed(address indexed asset,uint256 indexed id,uint256 listed)'])},
    FarmRoster:{interface:new Interface(['event FarmNamed(uint256 indexed id,string name)'])},
  }
  const log=(name,event,...args)=>({address:addresses[name],...c[name].interface.encodeEventLog(event,args)})
  const mint=(name,id)=>log(name,'Transfer',ZeroAddress,addresses.OfficialStore,id)
  const logs=[mint('Houses',0),mint('Farms',0),mint('Houses',1),mint('Houses',2),
    mint('Farms',1),mint('Farms',2),mint('Farms',3),
    log('Houses','Transfer',addresses.OfficialStore,addresses.Treasury,0),
    log('OfficialStore','Listed',addresses.Houses,2,1),
    log('FarmRoster','FarmNamed',3,'Home')]
  const designs=await propertyHistory(logs,c,addresses,at)
  assert.deepEqual(seen,['Houses/0','Houses/1','Houses/2','Farms/0','Farms/1','Farms/2','Farms/3'])
  indexEvents(state,logs,c,addresses,designs)
  const row=key=>state.rows.find(r=>r.key===key)
  assert.deepEqual(row('1-1-1').tokens,['0','2'])
  assert.deepEqual(row('1-1-1').listed,{2:'1'})
  assert.deepEqual(row('1-1-1').vaults.Treasury,{0:'1'})
  assert.deepEqual(row('1-1-2').tokens,['1'])
  assert.deepEqual(row('2-1-2').tokens,['0','3'])
  assert.equal(row('2-2-3').mapName,'Home')
  assert.throws(()=>indexEvents(initial(sample()),logs,c,addresses),/缺少/)
})

test('Dashboard demo issuance uses the next token in the collection, across repeated designs',()=>{
  const s=draftPreview(sample())
  for(const category of [1,2]){
    const tokens=()=>s.rows.filter(r=>r.c===category).flatMap(r=>r.tokens.map(Number)).sort((a,b)=>a-b)
    assert.deepEqual(tokens(),Array.from({length:13},(_,i)=>i))
    for(const [i,id] of [1,0,1].entries()){
      const key=category+'-1-'+id
      applyDemo(s,{target:'MintController',method:'mintStock',args:[category,1,id],key})
      assert.equal(s.rows.find(r=>r.key===key).tokens.at(-1),String(i+13))
    }
    assert.deepEqual(tokens(),Array.from({length:16},(_,i)=>i))
  }
})
