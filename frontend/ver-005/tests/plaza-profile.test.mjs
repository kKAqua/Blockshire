import test from 'node:test'
import assert from 'node:assert/strict'
import {equippedCards,readPlazaProfile} from '../game/plaza-profile.mjs'

const wallet='0x'+'a1'.repeat(20)
const loadout={hasCharacter:true,character:0n,hasHouse:true,house:2n,hasFarm:true,farm:1n}

function reader({reorg=false,repaired=true,gear=loadout}={}){
  const provider={getBlock:async n=>({number:90,hash:n==='latest'||!reorg?'A':'B'})}
  const view=fn=>(...args)=>{
    assert.deepEqual(args.pop(),{blockTag:90})
    return fn(...args)
  }
  const owner=fn=>view((who,...args)=>{assert.equal(who,wallet);return fn(...args)})
  const c={
    Homestead:{
      canPlay:owner(()=>true),equipped:owner(()=>gear),gameTick:view(()=>400n),
      worldAt:view((farm,tick)=>{
        assert.equal(farm,1n)
        assert.equal(tick,400n)
        return [{night:true},1n]
      }),
      inspect:owner(index=>{
        assert.equal(index,0)
        return [{clock:{duration:100n,progress:500000n},crop:0n,watered:true,dead:false,weatherDead:false},false]
      })
    },
    Workshop:{
      unlockedPlots:owner(()=>1n),unlockedPens:owner(()=>1n),
      trough:owner(()=>[30n,16n]),penCare:owner(()=>[0n,0n,100n,0n])
    },
    Habitat:{
      repaired:owner(region=>{assert.equal(region,2);return repaired}),
      equipped:owner(()=>[0n,101n].map(id=>({id,generation:1n,design:7n}))),
      individual:view(id=>({serial:id+1n,appearance:256n,talentValue:480n}))
    },
    Wildlife:{
      pets:view(()=>({species:7n,born:5n})),
      animalAt:owner((slot,j)=>[1n,j===2,0n]),
      animalOutcome:owner(()=>({dead:false,hungry:true,resolved:false}))
    }
  }
  return {c,provider}
}

test('Plaza profiles resolve zero IDs, duplicates, terrain repair, plots and livestock at one block',async()=>{
  const profile=await readPlazaProfile(reader(),wallet)
  assert.deepEqual([profile.hero,profile.house,profile.farm,profile.blockTag],[0,2,1,90])
  assert.deepEqual(profile.pets,[6,6])
  assert.equal(profile.petDetails[0].traits.shimmer,true)
  assert.equal(profile.petDetails[1].traits.talentValue,480)
  assert.deepEqual(profile.petDetails.map(p=>p.id),[0n,101n])
  assert.equal(profile.repaired,true)
  assert.equal((await readPlazaProfile(reader({repaired:false}),wallet)).repaired,false)
  assert.equal(profile.weather,'rain')
  assert.equal(profile.night,true)
  assert.equal(profile.plots[0].percent,50)
  assert.equal(profile.plots.filter(p=>p.locked).length,8)
  assert.equal(profile.livePens.filter(p=>p.locked).length,2)
  assert.equal(profile.livePens[0].animals[2].hungry,true)
  assert.equal(profile.livePens[0].species,'cow')
  const rows=['GenesisCharacters','Houses','Farms','Wildlife'].map((collection,i)=>({collection,id:[0,2,1,7][i]}))
  const cards=equippedCards(rows,profile)
  assert.deepEqual(cards.map(card=>card.label),['Character','House','Farm','Pet 1','Pet 2'])
  assert.deepEqual(cards.slice(3).map(card=>card.pet.id),[0n,101n])
  assert.equal(equippedCards(rows,{...profile,pets:[]}).length,3)
})

test('public property numbers are read and verified at the same block as the profile',async()=>{
  const ctx=reader()
  const verify=(value,...keys)=>(...args)=>{
    assert.deepEqual(args,[...keys,{blockTag:90}])
    return value
  }
  ctx.c.Homestead.farmKey=verify(0n,wallet)
  ctx.c.FarmRoster={houseOf:verify(23n,wallet,0n)}
  ctx.c.Houses={designOf:verify(2n,23n)}
  ctx.c.Farms={designOf:verify(1n,0n)}
  const profile=await readPlazaProfile(ctx,wallet)
  assert.deepEqual([profile.houseId,profile.farmId],[23n,0n])
  ctx.c.Farms.designOf=verify(2n,0n)
  await assert.rejects(readPlazaProfile(ctx,wallet),/unavailable/)
})

test('Plaza rejects invalid addresses, incomplete equipment and mixed block snapshots',async()=>{
  await assert.rejects(readPlazaProfile(reader(),'unknown'),/unavailable/)
  await assert.rejects(readPlazaProfile(reader({gear:{...loadout,hasFarm:false}}),wallet),/unavailable/)
  await assert.rejects(readPlazaProfile(reader({reorg:true}),wallet),/unavailable/)
})

test('wallet profiles use the real equipped token for clothing and its native race for rendering',async()=>{
  for(const [token,generation] of [[0n,1n],[123n,2n]]){
    const ctx=reader({gear:{...loadout,character:token}})
    const read=value=>(id,at)=>{
      assert.equal(id,token)
      assert.deepEqual(at,{blockTag:90})
      return value
    }
    ctx.c.GenesisCharacters={identity:read([generation,3n]),designOf:read([generation,18n]),ownerOf:read(wallet)}
    const saved=read([4n,0n,7n,0x03725fn,6n,true,false])
    let calls=0
    ctx.c.Apparel={look(...args){calls++;return saved(...args)}}
    const profile=await readPlazaProfile(ctx,wallet)
    assert.equal(profile.hero,3)
    assert.equal(profile.characterId,String(token))
    assert.equal(profile.characterProfile.design,generation===1n?0:18)
    assert.deepEqual(profile.look,{outfit:4,headwear:0,hair:7,dye:0x03725f,iris:6,bindOutfit:true,bindHeadwear:false})
    ctx.c.GenesisCharacters.ownerOf=read('0x'+'ff'.repeat(20))
    await assert.rejects(readPlazaProfile(ctx,wallet),/unavailable/)
    assert.equal(calls,1)
  }
})

test('later-generation characters keep their NFT number and on-chain name while using the matching race for movement',async()=>{
  const ctx=reader({gear:{...loadout,character:123n}})
  ctx.c.GenesisCharacters={identity:()=>[2n,3n],designOf:()=>[2n,18n]}
  ctx.c.PaidDraw={characterName:(id,at)=>{assert.equal(id,123n);assert.deepEqual(at,{blockTag:90});return 'Moon01'}}
  const profile=await readPlazaProfile(ctx,wallet)
  assert.equal(profile.hero,3)
  assert.equal(profile.characterId,'123')
  const card=equippedCards([{collection:'GenesisCharacters',id:3,name:'Luna'}],profile)[0]
  assert.equal(card.row.name,'Moon01')
  assert.equal(card.character.id,'123')
  assert.equal(card.character.design,18)
  ctx.c.PaidDraw.characterName=()=>'<not valid>'
  await assert.rejects(readPlazaProfile(ctx,wallet))
})
