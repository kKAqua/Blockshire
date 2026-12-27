// Ver. 005 keeps the existing seven-field on-chain tuple, with both booleans
// derived from the final slots. Only edit staged copies of shared sources.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchWorn(root){
  const game='frontend/ver-004/game/'
  function edit(file,pairs){
    const path=join(root,file)
    let text=readFileSync(path,'utf8')
    for(const [before,after] of pairs){
      const count=typeof before==='string'?text.split(before).length-1:[...text.matchAll(before)].length
      if(count!==1)throw Error('Unexpected wardrobe source in '+file+' near '+before)
      text=text.replace(before,()=>after)
    }
    writeFileSync(path,text)
  }
  edit(game+'wardrobe.mjs',[
    ["'outfit','headwear','bindOutfit','bindHeadwear','hair'","'outfit','headwear','hair'"],
    ["draft[field]=field.startsWith('bind')?!!value:Number(value)","draft[field]=Number(value)"],
    ["if(!draft.outfit)draft.bindOutfit=false","draft.bindOutfit=!!draft.outfit"],
    ["if(!draft.headwear)draft.bindHeadwear=false","draft.bindHeadwear=!!draft.headwear"],
    ['copies worn by every character, even when bound','copies worn by every character'],
    [`    if(typeof look[bind]!=='boolean')return false
    if(look[slot]===0){if(look[bind])return false}
    else if(!wardrobeStock`,`    if(look[bind]!==!!look[slot])return false
    if(look[slot]&&!wardrobeStock`],
    [`      if(!character||!canWear(inventory,all,character,look))throw new Error('Unavailable demo look.')
      const draft=wardrobeDraft({...look,hero:id})`,
     `      const draft=wardrobeDraft({...look,hero:id})
      if(!character||!canWear(inventory,all,character,draft))throw new Error('Unavailable demo look.')`],
    [/^    const \{box,head\}=section\(slot,label,items\)\n    const link=button\(head,'wd-link'[\s\S]*?^    \}\)\n/gm,
     '    const {box}=section(slot,label,items)\n'],
    ['draft[bind]=id!==0&&id===original[slot]&&original[bind]','draft[bind]=!!id'],
    [/^      const bound=draft\[bind\]\n[\s\S]*?^        bound\?'Bound .*\n/gm,
     `      hint.textContent=draft[slot]?'Transfers with the character once saved.':
        original[slot]?'Save to return this item to your bag.':
        count?'Nothing equipped.':'No '+label.toLowerCase()+' NFTs owned.'
`],
    ["'Unsaved changes · '+(character.name||'#'+character.id)","'Preview · Save to apply all changes'"]
  ])
  edit(game+'wardrobe.css',[
    ['#panel .wd-link,#body .wd-custom','#body .wd-custom'],
    ['#panel .wd-link[data-bound=true]{color:#b8ebd8}\n','']
  ])
  edit(game+'wardrobe-wallet.mjs',[
    ['  return {outfit:Number(outfit)',`  assert(bindOutfit===!!outfit&&bindHeadwear===!!headwear,'Inconsistent equipment. Refresh your wardrobe.')
  return {outfit:Number(outfit)`],
    ['It starts bound.','All worn items transfer with the character.'],
    [/^  const \{outfit,headwear,hair,dye,iris,bindOutfit,bindHeadwear\}=draft\n[\s\S]*?^    steps:.*method:'save'.*\n/gm,
     `  const {outfit,headwear,hair,dye,iris}=draft
  const slot=id=>id?'#'+id:'None'
  return {title:'Save character #'+id,summary:'Outfit '+slot(outfit)+' · Headwear '+slot(headwear&&headwear+100)+
    '. Worn items transfer with this character. Removed items return to your bag. Saving invalidates the in-game listing. No SEED fee.',
    steps:[{target:'Apparel',method:'save',args:[BigInt(id),[outfit,headwear,hair,dye,iris,!!outfit,!!headwear],revision]}]}
`]
  ])
  edit(game+'actions.mjs',[
    ["typeof bindHeadwear==='boolean'&&(!bindOutfit||!!outfit)&&(!bindHeadwear||!!hat)",
     "bindOutfit===!!outfit&&bindHeadwear===!!hat"]
  ])
  edit(game+'market.mjs',[
    ["import {bundleSummary}","import {characterTransfer} from './sale-lock.mjs'\nimport {bundleSummary}"],
    [`    const [used,name]=await Promise.all([c.PaidDraw.everEquipped(id,at),c.PaidDraw.characterName(id,at)])`,
     `    const [used,name,wear]=await Promise.all([c.PaidDraw.everEquipped(id,at),c.PaidDraw.characterName(id,at),
      c.Apparel?characterTransfer(c.Apparel,id,at):''])`],
    ["return note+(used?' Starter plantings","return note+wear+(used?' Starter plantings"],
    ['Checking character history…','Checking equipment and character history…']
  ])
  edit(game+'training.mjs',[
    ['Demo inventory · 16 styles plus starter gear. Changes reset when you leave practice.',
     'Practice only · Save to equip all selected items. Changes reset when you leave practice.']
  ])
  edit(game+'boutiques.mjs',[
    ["    const enough=balance>=offer.price",
     "    if(!home)add(about,'small','Save in the Dressing Room to wear it. Worn items transfer with the character.')\n    const enough=balance>=offer.price"]
  ])
  edit('tools/toolbox/assets/assets.mjs',[
    ['衣物和头饰属于同一个集合。已绑定服饰随角色转移，未绑定的服饰留在原钱包。',
     '服装和头饰属于同一个集合。穿上并保存后就随角色转让。脱下并保存后才能留在原钱包。']
  ])
  edit('tools/toolbox/studio/index.html',[
    ['Bound items transfer with the character. Unbound items stay in your wallet.',
     'All worn items transfer with the character. Remove an item and save to keep it.']
  ])
  edit('tools/toolbox/studio/shops.mjs',[
    ['Outfits and headwear share one collection. Bind a worn item to transfer it with the character.',
     'Every saved outfit and headpiece transfers with the character. Remove an item and save to keep it.']
  ])
  edit('contracts/ver-004/admin/app.mjs',[
    ['衣物与头饰共用一个集合。原配服饰随角色首次发放并绑定。解除绑定的服饰在角色转手后留在原钱包。',
     '衣物与头饰共用一个集合。所有穿戴物均随角色转手。试穿仅在本地预览，保存时一次提交。脱下并保存才能单独转让。随售锁生效期间不能保存造型。']
  ])
}
