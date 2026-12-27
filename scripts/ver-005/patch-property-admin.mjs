// Keep shared 004 files untouched. Run after the catalog edits in the
// isolated 005 build, before the version directories are renamed.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPropertyAdmin(root){
  function edit(file,changes){
    const path=join(root,'contracts/ver-004/admin',file+'.mjs')
    let src=readFileSync(path,'utf8')
    for(const [before,after] of changes){
      if(src.split(before).length!==2)throw Error('Review property IDs in '+file+' near '+before.slice(0,60))
      src=src.replace(before,()=>after)
    }
    writeFileSync(path,src)
  }
  edit('../scripts/deploy-core',[
    ["    requireMethod(name,'tokensOf','address','uint256[]')",`    requireMethod(name,'tokensOf','address','uint256[]')
    requireMethod(name,'designOf','uint256','uint32')
    requireMethod(name,'serialOf','uint256','uint32')`]
  ])
  edit('../scripts/nft-catalog',[
    ["assert.equal(value('Design ID'),String(t.typeId))",`if (standard==='ERC-721') {
          assert.equal(value('Token ID'),String(id))
          assert.equal(value('Design ID'),undefined)
        } else assert.equal(value('Design ID'),String(t.typeId))`]
  ])
  edit('../scripts/rounds.test',[
    ["assert.equal(attr(display,'Design ID').value,'0')",`assert.equal(attr(display,'Token ID').value,'0')
  assert.equal(attr(display,'Design ID'),undefined)`],
    ['assert.equal(await a.c.Houses.ownerOf(2),who)',`assert.equal(await a.c.Houses.ownerOf(0),who)
  assert.equal(await a.c.Houses.designOf(0),2n)`],
    ['await send(a.c.Homestead.equip(1,2))','await send(a.c.Homestead.equip(1,0))'],
    ['assert.equal(await c.Houses.ownerOf(2),last.address)',`assert.equal(await c.Houses.ownerOf(12),last.address)
  assert.equal(await c.Houses.designOf(12),2n)
  assert.equal(await c.Houses.serialOf(12),0n)`],
    ['const id = generation + 1',`const id = generation + 1
    const token = await c.Houses.totalSupply()`],
    ['await assert.rejects(c.Houses.tokenURI(id))','await assert.rejects(c.Houses.tokenURI(token))'],
    ['c.Genesis.generationOf(a.Houses,id)','c.Genesis.generationOf(a.Houses,token)'],
    ['const house = await c.Houses.traits(id)','const house = await c.Houses.traits(token)'],
    ['const data = await c.Houses.tokenURI(id)','const data = await c.Houses.tokenURI(token)'],
    ['const duplicate = 2n**32n + BigInt(id)',`const duplicate = token + 1n
    assert.equal(await c.Houses.serialOf(token),0n)
    assert.equal(await c.Houses.serialOf(duplicate),1n)
    assert.equal(read('Token ID'),String(token))
    assert.equal(await c.Houses.designOf(token),BigInt(id))
    assert.equal(attributes.some(t=>['Design ID','Variant'].includes(t.trait_type)),false)`],
    ['readGeneration(c.Genesis,a.Houses,id,a.OfficialStore)','readGeneration(c.Genesis,a.Houses,token,a.OfficialStore)'],
    ["assert.equal(await at('Houses').ownerOf(2), who)",`assert.equal(await at('Houses').ownerOf(0), who)
  assert.equal(await at('Houses').designOf(0), 2n)`],
    ...['Houses','Farms'].map(key=>[
      key+":abi(['function ownerOf(uint256) view returns(address)','function tokensOf(address) view returns(uint256[])'])",
      key+":abi(['function ownerOf(uint256) view returns(address)','function tokensOf(address) view returns(uint256[])',"+
        "'function designOf(uint256) view returns(uint32)','function serialOf(uint256) view returns(uint32)'])"
    ]),
    ["new RegExp('RC7.*'+name+'.'+missing.name)","new RegExp('005.*'+name+'.'+missing.name)"],
    ["'function buyAnimalAtPrice(uint8,uint256)'])}),/RC7/","'function buyAnimalAtPrice(uint8,uint256)'])}),/005.*Wildlife/"]
  ])
  edit('build',[["  'onboarding.mjs',","  'onboarding.mjs',\n  'property-ids.mjs',"]])
  edit('draw',[
    ['the low 32-bit design','the registered design ID'],
    ['export const propertyToken = (id,serial) => String(BigInt(id) | (BigInt(serial)<<32n))\n','']
  ])
  edit('onboarding',[
    ["const pools = ['Character'", "import {readPropertyDesigns} from './property-ids.mjs'\nconst pools = ['Character'"],
    [`      entry.tokens=Array.from(tokens)
      for(const token of tokens){
        const design=Number(token&0xffffffffn)
        requireState(token>=0n&&token<=BigInt(Number.MAX_SAFE_INTEGER)&&design<count)
        ++entry.quantities[design]
      }`,`      entry.tokens=Array.from(tokens).sort((a,b)=>Number(a-b))
      entry.designs=await readPropertyDesigns(collection,minted==null?tokens:[...tokens,minted],at,count)
      for(const token of tokens)++entry.quantities[entry.designs[token]]`],
    ['entry.tokenId&=0xffffffffn','entry.tokenId=entry.designs[entry.mintedToken]'],
    ['entry.equipped===(entry.equippedToken&0xffffffffn)','entry.equipped===entry.designs[entry.equippedToken]'],
    ['requireState((id&0xffffffffn)<limit&&await c[collections[pool]].ownerOf(id)===account)',`const collection=c[collections[pool]]
      const [owner,design]=await Promise.all([collection.ownerOf(id),collection.designOf(id)])
      requireState(owner===account&&design>=0n&&design<limit)`],
    ["const label = id => ((pool===0&&j.characterNames?.[id])||row(id)?.name||name)+' #'+id",
     `const label = (id,token) => ((pool===0&&j.characterNames?.[id])||row(id)?.name||name)+
      (token!=null?' #'+token:pool===0&&held.includes(id)?' #'+id:'')`],
    ["'Minted · '+label(tokenId)", "'Minted · '+label(tokenId,e.mintedToken)"],
    ["(row(id&0xffffffffn)?.name||name)+' #'+id","label(e.designs[id],id)"],
    ['featured===undefined?name:label(featured)',`featured===undefined?name:label(featured,e.equippedToken??e.tokens?.find(id=>e.designs[id]===featured))`]
  ])
  edit('chain',[
    ['export function indexEvents(s, logs, contracts, addresses) {',
     "import {propertyHistory} from './property-ids.mjs'\nexport function indexEvents(s, logs, contracts, addresses, designs={}) {"],
    [`  // Property serials live in the upper 32 bits. Keep the full token ID for balances and listings.
  const token = (asset, id) => ids.get(tokenKey(asset,[groups[1],groups[2]].includes(asset)?BigInt(id)&0xffffffffn:id))`,`  // Only the row lookup uses a design. Ownership and listings retain the token ID.
  const token = (asset,id) => ids.get(tokenKey(asset,
    [groups[1],groups[2]].includes(asset)?designs[asset]?.[id]:id))`],
    ["const row=token('Farms',a[0])","const row=ids.get(tokenKey('Farms',a[0]))"],
    ['  indexEvents(s, logs, c, a)','  indexEvents(s, logs, c, a, await propertyHistory(gameLogs,c,a,at))']
  ])
  edit('onboarding.test',[
    ['const house=11n*2n**32n+1n,farm=4n*2n**32n','const house=11n,farm=4n'],
    ['c.Houses={tokensOf:()=>[house],balanceOf:()=>1n}',`c.Houses={tokensOf:()=>[house],balanceOf:()=>1n,
    designOf:(id,b)=>{assert.equal(b,at);assert.ok([1n,house].includes(id));return 1n}}`],
    ['c.Farms={tokensOf:()=>[farm,0n],balanceOf:()=>2n}',`c.Farms={tokensOf:()=>[farm,0n],balanceOf:()=>2n,designOf:(id,b)=>{assert.equal(b,at);return 0n}}`],
    ['  assert.equal(h.transferred,true)',`  assert.deepEqual(h.designs,{1:1n,11:1n})
  assert.deepEqual(f.designs,{0:0n,4:0n})
  assert.deepEqual(f.tokens,[0n,4n])
  assert.match(onboardingView(state(j),[]).html,/Minted · Farm #4/)
  assert.equal(h.transferred,true)`]
  ])
  edit('directory.test',[
    ['eligibleSupply,propertyToken,readDraw','eligibleSupply,readDraw'],
    ['house.inventory[propertyToken(0,1)]','house.inventory[1]']
  ])
  edit('hub.test',[['/#4294967296/','/#1 · 1/']])
  edit('world.test',[['cottage.inventory[String(10n<<32n)]','cottage.inventory[15]']])
  edit('garden.test',[['const key=1n<<32n','const key=4n']])
  edit('session.test',[
    ['const other=2n**32n+1n,user','const other=4n,user'],
    ["  ],contracts,addresses)\n  const row=s.rows.find(r=>r.key==='2-1-1')",
     "  ],contracts,addresses,{Farms:{1:1n,[other]:1n}})\n  const row=s.rows.find(r=>r.key==='2-1-1')"],
    ['const farm=(9n<<32n)|2n','const farm=0n'],
    ["  ],c,a)\n  const row=s.rows.find(r=>r.key==='2-1-2')",
     "  ],c,a,{Farms:{[farm]:2n,2:2n}})\n  const row=s.rows.find(r=>r.key==='2-1-2')"],
    ["    await write('MintController', 'mintStock', 2, 2, 3)",`    await write('MintController', 'mintStock', 2, 2, 3)
    const [farmToken]=await x.contracts.Farms.tokensOf(m.addresses.OfficialStore)
    assert.equal(await x.contracts.Farms.designOf(farmToken),3n)`],
    ['m.addresses.Farms, 3, 1, 0, 1','m.addresses.Farms, farmToken, 1, 0, 1'],
    ["m.addresses.Farms, 3, 'ipfs://example/3.png'","m.addresses.Farms, farmToken, 'ipfs://example/3.png'"],
    ["s.imageUris['Farms/3']","s.imageUris['Farms/'+farmToken]"],
    ["r.inventory[3], '1'","r.inventory[farmToken], '1'"],
    ["r.listed[3], '1'","r.listed[farmToken], '1'"],
    ['m.addresses.Farms,guest.address,3','m.addresses.Farms,guest.address,farmToken'],
    ["moved.inventory[3]","moved.inventory[farmToken]"],
    ["moved.listed[3]","moved.listed[farmToken]"],
    ['x.contracts.Farms.ownerOf(3)','x.contracts.Farms.ownerOf(farmToken)']
  ])
}
