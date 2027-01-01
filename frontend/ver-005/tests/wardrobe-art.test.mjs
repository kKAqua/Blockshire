import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'

const root=['../game/','../ver-004/play/'].map(path=>new URL(path,import.meta.url))
  .find(path=>existsSync(new URL('wardrobe-art.mjs',path)))
const {outfits,headwear,hairStyles,hairColors,eyeColors,raceNames,
  initialLook,paintLook,paintItem,applyLook}=await import(new URL('wardrobe-art.mjs',root))
const {publishedDesign}=await import(new URL('design.mjs',root))
const {default:published}=await import(new URL('design/published.mjs',root))
const studio=new URL(existsSync(new URL('wardrobe-studio/human.mjs',root))?
  'wardrobe-studio/':'../../../tools/toolbox/studio/',root)
const {pixels,paint}=await import(new URL('human.mjs',studio))
const {fixedPixels}=await import(new URL('fixed-races.mjs',studio))

// Keep a pixel buffer in Node to check the masks, frame boundaries and sheets
// without a browser or a graphics library.
function canvas(){
  const pixels=[]
  const ctx={fillRect(x,y,w,h){
    assert.ok(x>=0&&y>=0&&x+w<=surface.width&&y+h<=surface.height)
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)pixels[j*surface.width+i]=this.fillStyle
  }}
  const surface={pixels,getContext:()=>ctx}
  return surface
}
function pose(...args){
  const c=canvas()
  paintLook(c,...args)
  assert.deepEqual([c.width,c.height],[32,42])
  assert.ok(c.pixels.filter(Boolean).length>250)
  return c.pixels
}

test('Genesis recipes agree with the on-chain slot IDs and start with equipped copies bound',()=>{
  const defaults=[
    [3,0,3,0x8d4d36,1],[4,0,7,0xf2c05b,4],[6,0,1,0x817895,5],[1,3,6,0xac79c6,7],
    [7,4,7,0xed8cbd,6],[8,0,3,0x713c64,6],[2,0,9,0xe5e4e0,2],[9,0,10,0xd96771,4],
    [2,0,3,0xe5e4e0,1],[10,5,6,0x57ae86,4],[0,0,0,0,0],[11,2,6,0xd4f6ff,3],[5,0,8,0x372944,7]
  ]
  defaults.forEach(([outfit,hat,hair,dye,iris],id)=>{
    assert.deepEqual(initialLook(BigInt(id)),{outfit,headwear:hat,hair,dye,iris,
      bindOutfit:!!outfit,bindHeadwear:!!hat})
  })
  assert.deepEqual(raceNames,published.cast.map(actor=>actor.race))
  assert.deepEqual([outfits.length,headwear.length,hairStyles.length,hairColors.length,eyeColors.length],[11,5,11,11,8])
  assert.throws(()=>initialLook(13),RangeError)
})

test('every Studio garment, headpiece and hairstyle has a distinct thumbnail',()=>{
  for(const [slot,items] of Object.entries({outfit:outfits,headwear,hair:hairStyles})){
    const icons=items.map(({id})=>{
      const tile=canvas()
      paintItem(tile,slot,id,0x452e91)
      assert.deepEqual([tile.width,tile.height],[32,32])
      assert.ok(tile.pixels.filter(Boolean).length>30)
      return tile.pixels.join(',')
    })
    assert.equal(new Set(icons).size,items.length)
  }
})

test('appearance cannot replace race, body or fixed facial features in any direction',()=>{
  const look={outfit:4,headwear:5,hair:3,dye:0x4fad38,iris:3}
  const spoof={...look,race:6,gender:1,skin:5,eyes:2,mouth:3,components:{race:{code:'RACE-06'}}}
  for(const dir of ['front','right','back','left']){
    const identities=new Set()
    raceNames.forEach((_,id)=>{
      const pixels=pose(id,look,dir,5,true)
      assert.deepEqual(pixels,pose(id,spoof,dir,5,true))
      identities.add(pixels.join(','))
    })
    assert.equal(identities.size,raceNames.length)
  }
  assert.notDeepEqual(pose(0,look),pose(0,{...look,dye:0}))
  assert.notDeepEqual(pose(0,look),pose(0,{...look,iris:8}))
  const plain=pose(0,{...look,outfit:0})
  assert.notDeepEqual(plain,pose(0,{...look,outfit:3}))
})

test('removing just the outfit restores the Studio body pixel for pixel in every idle and walk frame',()=>{
  for(const [id,race] of raceNames.entries()){
    const look={...initialLook(id),outfit:0,bindOutfit:false}
    const row=published.catalog.find(r=>r.collection==='GenesisCharacters'&&r.id===id)
    const recipe={...row.components,outfit:0}
    for(const [name,{stops}] of Object.entries(published.cast[0].clips)){
      const [dir,action]=name.split('-'),moving=action==='walk'
      for(const x of new Set(stops.map(([x])=>x))){
        const phase=x/32-(moving?2:0)
        const expected=canvas()
        expected.width=32
        expected.height=42
        paint(expected.getContext(),race==='Automata'?fixedPixels(id,dir,phase,moving):pixels(recipe,dir,phase,moving))
        assert.deepEqual(pose(id,look,dir,phase,moving),expected.pixels,race+' '+name+' '+phase)
      }
    }
  }
})

test('Zero keeps the mechanical visor and antenna under all five headpieces',()=>{
  for(const dir of ['front','left','back','right']){
    const plain=pose(10,initialLook(10),dir)
    for(const {id} of headwear){
      const worn={outfit:5,headwear:id}
      const current=pose(10,worn,dir)
      assert.notDeepEqual(current,plain)
      assert.deepEqual(current,pose(10,{...worn,hair:2,dye:0x4f802a,iris:7},dir))
      plain.forEach((color,i)=>{
        const y=Math.floor(i/32)
        if(y<6||y>=16&&y<=22)assert.equal(current[i],color)
      })
    }
  }
})

test('world sheets, profiles and collection cards all use the saved look without changing gameplay',t=>{
  const previous=globalThis.document,surfaces=[]
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous})
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas')
    const c=canvas(),index=surfaces.push(c)-1
    c.toDataURL=()=>String(index)
    return c
  }}
  const base=publishedDesign([{collection:'GenesisCharacters',id:'3',power:41},{collection:'Farm',id:'3'}])
  const look={...initialLook(3),outfit:0,headwear:0,dye:0x000012,hair:4,iris:2}
  const updated=applyLook(base,3n,look),row=updated.rows[0],hero=updated.cast[3]
  assert.equal(updated.project,base.project)
  assert.equal(updated.rows[1],base.rows[1])
  assert.equal(updated.cast[4],base.cast[4])
  assert.equal(row.power,41)
  assert.equal(row.components.race.name,raceNames[3])
  assert.equal(row.components.dye.hex,'#000012')
  assert.equal(row.components.hair.name,'High Ponytail')
  assert.equal(row.components.iris.name,'Olive')
  assert.equal(row.components.hat,undefined)
  assert.equal(row.components.outfit,undefined)
  assert.equal(new Map(row.visualTraits).get('Headwear'),'NULL')
  assert.equal(new Map(row.visualTraits).get('Outfit'),'NULL')
  assert.equal(base.rows[0].components.hat.name,'Crescent')
  assert.equal(updated.art['studio/GenesisCharacters/1/3/image'],row.image)
  assert.equal(updated.art['studio/GenesisCharacters/1/3/portrait'],hero.portrait)
  assert.equal(applyLook(base,3,{...look,bindHeadwear:false}),updated)
  assert.equal(applyLook(base,3,null),base)
  const sheet=surfaces[updated.art[hero.sheet]]
  assert.deepEqual([sheet.width,sheet.height],[hero.width,hero.height])
  for(const [name,{stops}] of Object.entries(hero.clips)){
    const [dir,action]=name.split('-'),moving=action==='walk'
    for(const [x,y] of stops){
      const expected=pose(3,look,dir,x/32-(moving?2:0),moving)
      for(let j=0;j<42;j++)for(let i=0;i<32;i++){
        assert.equal(sheet.pixels[(j+y)*sheet.width+x+i],expected[j*32+i])
      }
    }
  }
})
