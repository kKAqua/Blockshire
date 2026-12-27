import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

export function patchCatalogGoods(root){
  function patch(name,imports,replacements){
    const file=join(root,'frontend/ver-004/game',name+'.mjs')
    let s=readFileSync(file,'utf8')
    for(const [a,b] of replacements){
      if(s.split(a).length!==2)throw Error('Review Farm catalog patch in '+name+' near '+a)
      s=s.replace(a,()=>b)
    }
    writeFileSync(file,imports+s)
  }
  const lookup="import {getDesign as styleOf} from './catalog-definitions.mjs'\n"
  patch('actions',lookup,[
    ["Farm:'setApprovalForAll safeTransferFrom'","Farm:'setApprovalForAll safeTransferFrom exchangeDesign'"],
    ["  if(method==='safeTransferFrom'){",`  if(method==='exchangeDesign')return target==='Farm'&&!!a.Farm&&farmKey===undefined&&
    args.length===3&&positive(args[0])&&!!(styleOf(10,args[0])||styleOf(12,args[0]))&&
    args[1]===1n&&typeof args[2]==='boolean'
  if(method==='safeTransferFrom'){`],
    ['||id<5000||id>5010||','||((id<5000||id>5010)&&!styleOf(12,id))||'],
    ["s.method==='sellAnimalAt'||s.target==='FarmRoster'","s.method==='exchangeDesign'||s.method==='sellAnimalAt'||s.target==='FarmRoster'"]
  ])
  patch('session',"import {readStyleStock} from './catalog-goods.mjs'\n",[
    ['const [[calendar,weather],ranch,items,goods,','const [styleStock,[calendar,weather],ranch,items,goods,'],
    ['    c.Homestead.worldAt(farm,tick,pinned),','    readStyleStock(c,account,pinned),c.Homestead.worldAt(farm,tick,pinned),'],
    ['return Object.assign(state,{calendar,weather:Number(weather),ranch,items,goods,','return Object.assign(state,{styleStock,calendar,weather:Number(weather),ranch,items,goods,']
  ])
  patch('game',"import {styleRows} from './catalog-goods.mjs'\n",[
    ['rows:propertyRows(baseDesign.rows)','rows:styleRows(propertyRows(baseDesign.rows))']
  ])
  patch('panels',"import {styleBag} from './catalog-goods.mjs'\n",[
    ["  stock('Items',s.items.slice(0,2),7000)","  stock('Items',s.items.slice(0,2),7000)\n  styleBag(supplies,ctx,tile,button)"]
  ])
  patch('board-refresh','',[
    ["      case 'Farm.safeTransferFrom':","      case 'Farm.safeTransferFrom':\n        if(Number(z)>=8000)return null"]
  ])
  patch('livestock',lookup+"import {registered as styleList} from './catalog-definitions.mjs'\n",[
    ["(dataFor(ctx,item.breed)?.name||'Animal')","(styleOf(12,item.voucher)?.name||dataFor(ctx,item.breed)?.name||'Animal')"],
    ['function voucherStep(ctx,slot,position,breed){','function voucherStep(ctx,slot,position,breed,id=5000+breed){'],
    ['const id=5000+breed,life=await c.RoundPolicy.maxLifespan(id)',
     'check(id===5000+breed||styleOf(12,id)?.base===5000+breed)\n  const life=await c.RoundPolicy.maxLifespan(5000+breed)'],
    ['  return {id,owner,farmKey,breed:Number(breed)',`  const voucher=styleList(12).length&&c.RoundPolicy.animalVoucher?Number(await c.RoundPolicy.animalVoucher(id,at)):0
  return {id,owner,farmKey,...(voucher>=8000?{voucher}:{}),breed:Number(breed)`]
  ])
  patch('ranch',lookup,[
    ['function planPen(ctx,slot,position,kind,breed) {','function planPen(ctx,slot,position,kind,breed,voucherId=5000+breed) {'],
    ['const validate=()=>planPen(ctx,slot,position,kind,breed)','const validate=()=>planPen(ctx,slot,position,kind,breed,voucherId)'],
    ['const spec = r.breeds[breed], name = title(rows,5000+breed)\n',`check(voucherId===5000+breed||(kind==='stable'&&styleOf(12,voucherId)?.base===5000+breed))
    const spec = r.breeds[breed], name = styleOf(12,voucherId)?.name??title(rows,5000+breed)\n`],
    ['c.Farm.balanceOf(account,5000+breed)','c.Farm.balanceOf(account,voucherId)'],
    ['await voucherStep(ctx,slot,position,breed)','await voucherStep(ctx,slot,position,breed,voucherId)'],
    ['          if(vouchers&&ctx.open)button(box,',`          if(vouchers&&state.styleStock)for(const row of rows){
            if(row.kind===12&&row.base===5000+breed&&state.styleStock['Farm:'+row.id]>0n)
              button(box,'Redeem '+row.name,()=>submit(()=>planPen(ctx,s,pos,'stable',breed,Number(row.id))),false)
          }
          if(vouchers&&ctx.open)button(box,`]
  ])
  patch('market','',[
    ["asset=item(ctx,'Farm',BigInt(5000+x.breed))","asset=item(ctx,'Farm',BigInt(x.voucher??5000+x.breed))"]
  ])
}
