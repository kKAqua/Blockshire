// Only edit the staged client. The 004 wallet and editor retain per-copy bonds.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPlacements(root) {
  function edit(file,pairs) {
    const path=join(root,file)
    let code=readFileSync(path,'utf8')
    for(const [before,after] of pairs) {
      const matches=typeof before==='string'?code.split(before).length-1:[...code.matchAll(before)].length
      if(matches!==1)throw Error('Unexpected placement source in '+file+' near '+before)
      code=code.replace(before,()=>after)
    }
    writeFileSync(path,code)
  }
  const area='frontend/ver-004/'
  const game=area+'game/'

  // New placements always carry bit 31. Old drafts are normalized on save.
  // Keep unpack/isBound literal so a read-only buyer preview can never count
  // an unbound bit as proof of transfer.
  edit(game+'furniture.mjs',[
    ['pack({id,x,y,room,flip,bound,turn})','pack({id,x,y,room,flip,turn})'],
    ['(+!!bound<<31)','0x80000000'],
    ['export const toggleBond=word=>(Number(word)^0x80000000)>>>0',
     `export function placementWord(word){
  if((typeof word!=='number'&&typeof word!=='bigint')||!Number.isInteger(Number(word))||word<0||word>0xffffffff)
    throw RangeError('Invalid furniture placement.')
  return (Number(word)|0x80000000)>>>0
}`],
    ["pieces.length+' bound · '","pieces.length+' placed · '"]
  ])
  edit(game+'interior.mjs',[
    ['supports,isBound,bundleSummary','supports,isBound,placementWord,bundleSummary'],
    ["Both start placed and bound to this house.","Both start placed and transfer with this house."],
    ['Claiming cancels any house listing.','Claiming cancels any in-game house listing.'],
    ['This cancels any house listing.','This cancels any in-game house listing.'],
    ['export function arrangePlan({token,version},words){',
     'export function arrangePlan({token,version},draft){\n  const words=draft.map(placementWord)'],
    ['Unbound pieces stay with you on transfer. Store pieces to free them.',
     'All placed furniture transfers with the house. Store a piece and save to release it.'],
    ['Only the bound subset travels on a','All saved furniture travels on a'],
    ['saves.set(key,[...words])','saves.set(key,words.map(placementWord))'],
    ['const bundle=(saves.get(key)??[]).filter(isBound)','const bundle=saves.get(key)??[]']
  ])

  // Wallet, practice and Editor share the same draft and Save action.
  edit(game+'decorate.mjs',[
    ['pack,toggleBond,isBound,objects','pack,objects'],
    [/^  const bond=popup\('Bind',[\s\S]*?^  bond\.className='home-bond'\n/gm,''],
    [/^    bond\.disabled=[\s\S]*?^    bond\.setAttribute\('aria-pressed'.*\n/gm,''],
    [/^    if\(\(e\.key==='b'.*bond\.click\(\)\}\n/gm,''],
    ['Bed and wardrobe bound to the house. Other room items returned to your bag.',
     'Bed and wardrobe in draft. Save to store the other pieces.'],
    ['Placed NFTs are reserved in your wallet','Saved furniture transfers with the house'],
    ["if(affected.size>1)message('Furniture and tabletop pieces returned to inventory.')",
     "message(affected.size>1?'Save to store the furniture and its tabletop items.':'Save to release this piece.')"],
    ['room,turn:0,bound:false','room,turn:0,bound:true'],
    ['...stock(id),id,bound:false','...stock(id),id,bound:true'],
    ["b.title=p.name+(p.bound?' · Bound to house':' · Stays in wallet')",
     "b.title=p.name+' · Transfers with the house once saved'"],
    ["+(current.bound?' · Bound':' · Unbound'):words.length+' / 64 placed · '+words.filter(isBound).length+' bound'",
     ":words.length+' / 64 placed'"],
    ["'Choose furniture or drag a placed piece.'","'All placed furniture transfers with the house. Save to apply edits.'"],
    ["current.bound?'Bound · Transfers with this house.':'Unbound · Stays in your wallet when the house sells.'",
     "'Transfers with this house. Store and save to keep it.'"]
  ])
  edit(game+'decorate.css',[
    [/^\.home-pop \.home-bond[^\n]*\n\.home-pop \.home-bond[^\n]*\n/gm,'']
  ])
  edit(game+'boutiques.mjs',[
    ["    const enough=balance>=offer.price",
     "    if(home)add(about,'small','All placed furniture transfers with the house. Store and save to keep it.')\n    const enough=balance>=offer.price"]
  ])
  edit(game+'market.mjs',[
    ['Bound furniture keeps its position and direction. Unbound pieces remain with the seller.',
     'All placed furniture transfers with the house, keeping its room, position and direction.'],
    ['Reading bound furniture…','Reading placed furniture…']
  ])
  edit(game+'training.mjs',[
    ['Bound furniture keeps its room, position and direction. Other furniture, the farm and its crops stay with the seller.',
     'All placed furniture transfers with the house, keeping its room, position and direction. Stored items, the farm and its crops stay with the seller.']
  ])
  edit('tools/toolbox/studio/houses.mjs',[
    ['Two Furniture NFTs start bound. Only bound pieces transfer with the house.',
     'Two pieces start in the room. All saved placements transfer with the house.']
  ])
  edit('tools/toolbox/assets/assets.mjs',[
    ['装修时可逐件绑定。已绑定家具随房屋转移，保留房间、位置和朝向。未绑定的家具留在原钱包。',
     '装修保存后，全部摆放的家具都随房屋转移，保留房间、位置和朝向。收纳并保存才能留下家具。']
  ])
  edit('tools/toolbox/index.html',[
    ['VER. 004 <i></i> ERC-1155','VER. 005 <i></i> ERC-1155'],
    ['装修时可逐件绑定，转手时只有绑定的家具随房交割。',
     '装修或换装保存后，全部在用家具、服装和头饰随对应的房屋或角色转让。'],
    ['../ver-004/#wardrobe','../ver-005/#wardrobe']
  ])
  edit('tools/toolbox/studio/shops.mjs',[
    [' at mint, placed and bound. ',' at mint and already placed. '],
    ['Bind to keep it in place when the house changes hands. Unbound pieces stay with the seller.',
     'All placed furniture transfers with the house. Store a piece and save the layout to keep it.']
  ])
  edit('contracts/ver-004/admin/app.mjs',[
    ['默认摆放并绑定。绑定家具随房屋转移，保留房间、位置和朝向。未绑定家具返回原主人的库存。',
     '默认摆放。所有已保存摆放的家具都随房屋转移，保留房间、位置和朝向。'],
    ['所有款式均可单件绑定或解绑。收纳后才可单独转让。更改布局或绑定关系会使旧房屋挂单失效。',
     '摆放后保存即自动绑定。要单独转让家具，先收纳并保存布局。移动、旋转或收纳只修改草稿，保存成功后才生效，游戏内原房屋挂单随之失效。随售锁生效期间不能保存布局。'],
    ['两件家具默认绑定，转手时仅随房交割仍绑定的家具。',
     '两件家具默认摆好。已摆放的家具全部随房交割，收纳后保存才会解除占用。']
  ])
}
