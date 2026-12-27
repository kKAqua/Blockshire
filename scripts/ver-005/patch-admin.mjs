// Apply only inside the generated Ver. 005 staging tree. All source matches
// must be unique so an upstream change cannot silently disable a version check.
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchAdmin(root) {
  const pending=new Map()
  function edit(file,entries){
    const path=join(root,file)
    let text=readFileSync(path,'utf8')
    for(const [before,after] of entries){
      const at=text.indexOf(before)
      if(at<0||at!==text.lastIndexOf(before))throw Error('Unexpected source in '+file+' near '+before.slice(0,55))
      text=text.slice(0,at)+after+text.slice(at+before.length)
    }
    pending.set(path,text)
  }
  const admin='contracts/ver-004/admin/'
  // Keep the existing 42-value ABI, but guard both the pinned read and the
  // pre-sign recheck against a Village that still uses passive recovery.
  edit(admin+'fiscal.mjs',[
    ["  'function vitalityRules() view", "  'function staminaVersion() pure returns(uint8)',\n  'function vitalityRules() view"],
    ['if(!v.vitalityRules)return null\n  let result\n  try{ result=await v.vitalityRules(at) }',
     'if(!v.staminaVersion||!v.vitalityRules)return null\n  try{ if(await v.staminaVersion(at)!==5n)return null }'],
    ['const [values,revision]=vitalityArgs(result[0],result[1])',
     'const result=await v.vitalityRules(at)\n  const [values,revision]=vitalityArgs(result[0],result[1])'],
  ])
  edit(admin+'chain.mjs',[
    ['              vitalityArgs(...op.args)',
     "              check(await v.staminaVersion(at)===5n,'请连接 Ver. 005 人物状态合约。')\n              vitalityArgs(...op.args)"],
  ])
  // Use the connected deployment only. RC7 public addresses stay out of the 005 build.
  edit(admin+'build.mjs',[
    ["  'image-uri.mjs',",
     "  'image-uri.mjs',\n  'token-metadata.mjs',\n  'token-metadata.css',\n  'token-session.mjs',\n  'token-challenge.mjs',\n  'token-editor.mjs',\n  'token-endpoints.mjs',\n  'token-publish.mjs',\n  'token-sync.mjs',\n  'token-transport.mjs',"],
    ["  write(f.split('/').pop(), pinned)",
     "  const output = f==='index.html' ? pinned.replace(\"connect-src 'self'\",\"connect-src 'self' https://kkaqua.github.io\") : pinned\n  write(f.split('/').pop(), output)"],
  ])
  edit(admin+'app.mjs',[
    ["import { imageChange, imageIds }",
     "import {mountTokens,closeTokens} from './token-metadata.mjs'\nimport {repositoryPNG} from './token-sync.mjs'\nconst publicSource = null\nlet tokenFocus = null\nimport { imageChange, imageIds }"],
    ["function render() {\n  const round",
     "function render() {\n  closeTokens()\n  const round"],
    ["  if (page === 'wardrobe') run(paintWardrobe)",
     "  if (page === 'wardrobe') run(paintWardrobe)\n  if (page === 'metadata') {\n    const focus = tokenFocus\n    tokenFocus = null\n    mountTokens($('#token-browser'), {live,state:s,data,releaseTag,save,notify,refresh,focus,openPublic:publicSource,\n      onEdit:(kind,row)=>kind==='base'?uri(row.collection):imageUri(row.source,row.id)}).catch(e=>notify(e.message))\n  }"],
    ["metadata:'元数据与导出'",
     "metadata:'逐件元数据与导出'"],
    ["sel('viewMode',Object.entries(hubViews),page,'aria-label=\"资产视图\"')+'</div>'",
     "sel('viewMode',Object.entries(hubViews),page,'aria-label=\"资产视图\"')+\n    (page==='nfts'?'<a class=\"btn\" href=\"#metadata\">按 Token ID 查看</a>':'')+'</div>'"],
    ["btn('metadataOne','核对与导出 JSON','mini',r.key)",
     "btn('tokenData','逐件元数据','mini',r.key)+btn('metadataOne','查看款式模板','mini',r.key)"],
    ["case 'imageUri':\n        return imageUri(r)",
     "case 'tokenData':\n        tokenFocus = {collection:r.collection,design:String(r.id)}\n        return goto('metadata')\n      case 'imageUri':\n        return imageUri(r)"],
    ["  const token = r.c === 0 && r.g > 1 ? r.tokens?.[0] : r.id\n  const path = token ? pathOf(r, token) : ''\n", "  const path = pathOf(r)\n"],
    ["可选择从当前 BaseURI 下载的 JSON 进行核对。", "可选择从合集目录下载的模板 JSON 进行核对。"],
    ["      (r.c === 0 && r.g > 1 && token ? label('Token ID', sel('metaToken', r.tokens, token)) : '') +\n      '<p class=\"hint\">' +\n      esc(path || '尚未铸造，暂无 Token ID') +\n", "      '<p class=\"hint\">' + esc(path) +\n"],
    ["pathOf(r, F('metaToken') ? value('metaToken') : token)", "path"],
    ["按系列生成包含相对路径与 JSON 的文件包。未铸造的后代角色尚无 Token ID，将自动跳过。新款需要补充美术资料。", "按合集和款式编号导出模板，保留完整的素材库相对路径。不同个体的链上 JSON 单独导出。"],
    ["        for (const id of r.c === 0 && r.g > 1 ? r.tokens || [] : [r.id]) files[pathOf(r, id)] = doc", "        const path=pathOf(r)\n        if(Object.hasOwn(files,path))throw Error('模板路径重复 '+path)\n        files[path]=doc"],
    ["function metaPage() {\n  return (\n    title(\n      '元数据',\n      '独立管理六个系列的 BaseURI。外部 JSON 仅用于展示。',\n      btn('batch', '批量导出', 'primary'),\n    ) +\n",
     "function metaPage() {\n  const templates = live ? '款式模板与集合设置' : '沙盒款式模板 · 不影响线上资产'\n  return (\n    title('NFT 元数据','按集合和完整 Token ID 核对合约返回值、JSON 与图片。ERC-1155 按类型列出。',\n      '<a class=\"btn\" target=\"_blank\" rel=\"noopener\" href=\"https://github.com/kKAqua/Blockshire/blob/ver-005/docs/MECHANICS.zh-CN.md#v005-nft-sync\">白皮书 ↗</a>') +\n    '<div id=\"token-browser\"></div><details class=\"tm-legacy\"><summary>'+templates+'</summary>' +\n    notice('以下导出为 nft/合集/metadata/ 下的款式模板。链上个体原文请在上方按完整 Token ID 下载。') +\n    btn('batch','导出款式模板','mini') +\n"],
    ["'</div></section></div>'\n  )\n}\nfunction imageUri(r,selected)",
     "'</div></section></div></details>'\n  )\n}\nfunction imageUri(r,selected)"],
    ["  const impact = s.uris[r.collection]\n    ? '当前系列优先使用外部 BaseURI。仅在恢复合约内置 JSON 后才会显示此图片。'\n    : '仅影响这个编号的合约内置 JSON。清空地址可恢复默认图，Studio 原稿和游戏参数保持不变。'",
     "  const impact = '仅更新所选编号的链上图片。清空可恢复默认图。'"],
    ["目录须以 https:// 或 ipfs:// 开头，以 / 结尾。清空后恢复合约内置展示。",
     "目录须以 https:// 或 ipfs:// 开头，以 / 结尾。仅设置 external_url，清空可移除外链。JSON 始终由合约生成。"],
    ["该系列的全部世代都将改用这个目录。",
     "仅更新该集合的 external_url。JSON 仍由合约生成。"],
    ["btn('imageUri','单件图片','mini',r.key)+btn('uri','系列目录','mini',r.collection)",
     "(r.collection==='GenesisCharacters'?'':btn('imageUri','单件图片','mini',r.key))+btn('uri','系列外链','mini',r.collection)"],
    ["  const ids = imageIds(r)", "  if (r.collection==='GenesisCharacters') throw Error('角色图片由链上穿戴生成')\n  const ids = imageIds(r)"],
    ["图片地址 · HTTPS / IPFS","BlockShire GitHub Pages 下的 PNG"],
    ["placeholder=\"ipfs://…\"", "placeholder=\"https://kkaqua.github.io/Blockshire/nft/Houses/images/0.png\""],
    ["    const next=imageChange(r,id,prior,value('imageUrl'))",
     "    const next=imageChange(r,id,prior,value('imageUrl'))\n    if(next.uri && !repositoryPNG(next.uri)) throw Error('请选择 BlockShire GitHub Pages 下的 PNG')"],
    ["全系列共用目录","系列 external_url 前缀"],
    ["'系列', '当前展示目录', '操作'", "'系列', 'external_url 前缀', '操作'"],
    ["btn('uri', '设置目录', 'mini', g)","btn('uri', '设置外链', 'mini', g)"],
    ["VER. 004 RC7",
     "VER. 005 DEV"],
    ['当前体力恢复与饱腹自然消耗按原速率结算至下次行动。','清醒消耗、睡眠恢复和饱腹自然消耗从调参交易所在区块的时间起按新规则计算。此前按旧规则结算，离线玩家无需操作。'],
    ['调整体力、饱腹自然消耗、睡眠、劳动与进食。','调整清醒消耗、睡眠恢复、饱腹自然消耗、劳动与进食。'],
  ])
  edit(admin+'directory.mjs',[
    ['工具减损 餐点 小屋 自然消耗下限 离线 每小时 衰减 stamina satiety sleep',
     '工具减损 餐点 小屋 自然消耗下限 离线 每小时 衰减 耐力 清醒消耗 熬夜 空腹 睡眠恢复 stamina awake drain satiety sleep'],
  ])
  edit('tools/toolbox/economy-ui.mjs',[
    ['fullMinutes, satietyPreview}', 'fullMinutes, satietyPreview, staminaPreview}'],
    ["+text+' · '+satietyPreview(v,en)","+text+' · '+staminaPreview(v,en)+' · '+satietyPreview(v,en)"],
  ])
  // Other design work remains visible. Separate economy records prevent the
  // old and new Dashboard from ever overwriting one another's drafts.
  edit('tools/toolbox/bridge.js',[
    ["const rowKey = (topic,key) => topic + (key ? ':'+key : '')",
     "const rowKey = (topic,key) => (topic==='economy'?'economy:ver-005':topic) + (key ? ':'+key : '')"],
    ['if(!r || r.seq <= (rows.get(r.id)?.seq||0))continue',
     "if(!r || (r.topic==='economy'&&r.id!==rowKey('economy')) || r.seq <= (rows.get(r.id)?.seq||0))continue"],
    ['i===11?positive(n,0,5000):i<21||i===40?', 'i===11?positive(n,0,5000):i===13||i===14?positive(n,10000,50000):i<21||i===40?'],
    ['v[14]<=v[13]&&v[41]<=v[1]', 'v[13]<=v[14]&&v[41]<=v[1]'],
    [`      // Adapt old drafts on read only. Don't change their saved revision or
      // overwrite a newer tab's work. New writes always require all 42 slots.
      const stored=getRow(topic)?.value,v=stored?.vitality
      const value=list(v,40)&&positive(v[1],10,1000)?
        {...stored,vitality:[...v,50,Math.min(20,v[1])]}:stored`, '      const value=getRow(topic)?.value'],
  ])
  edit(admin+'fiscal.test.mjs',[
    ["fullMinutes,nutrition,satietyPreview,vitalitySummary", "fullMinutes,nutrition,satietyPreview,vitalitySummary,awakeAfter,staminaPreview"],
    ["vitalityDefaults as practiceDefaults,validVitality as practiceCheck,foodIds as practiceFoods",
     "vitalityDefaults as practiceDefaults,validVitality as practiceCheck,foodIds as practiceFoods,newVitals,projected"],
    ["fullMinutes(defaultVitality,i)),[100,80,67]", "fullMinutes(defaultVitality,i)),[20,16,14]"],
    ["'饱腹 +100 · 体力 +100'", "'饱腹 +100 · 体力 +20'"],
    ["test('vitality snapshots use a pinned block and skip only absent interfaces'", `test('awake previews agree with the Editor through hunger and empty satiety',()=>{
  assert.match(vitalitySummary(defaultVitality),/清醒 30 分钟.*体力剩 80 点/)
  assert.match(staminaPreview(defaultVitality,true),/−1 stamina every 90 real seconds/)
  const fast=defaultVitality.with(1,30).with(40,10000).with(41,0)
  for(const rules of [defaultVitality,fast,fast.with(2,315).with(13,25201).with(14,50000)]){
    const v={...newVitals(rules,0),fresh:false}
    assert.deepEqual(checkedVitality(rules),rules)
    for(const t of [0,1,2,90,1079,1080,1081,1800,86400])
      assert.equal(awakeAfter(rules,t),projected(v,t).stamina/100)
  }
  assert.throws(()=>checkedVitality(defaultVitality.with(13,9999)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,12000)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,50001)))
})
test('vitality snapshots require a Ver. 005 Village at the pinned block'`],
    ["const v={vitalityRules:pin=>", "const v={staminaVersion:pin=>{assert.equal(pin,at);return 5n},vitalityRules:pin=>"],
    ["assert.equal(await readVitality({},at),null)", `assert.equal(await readVitality({},at),null)
  assert.equal(await readVitality({...v,staminaVersion:undefined},at),null)
  assert.equal(await readVitality({...v,staminaVersion:()=>4n},at),null)
  await assert.rejects(readVitality({...v,staminaVersion:()=>{throw Error('offline')}},at),/offline/)`],
    ["const old={vitalityRules(){throw Object.assign(Error('legacy'),e)}}",
     "const old={...v,staminaVersion(){throw Object.assign(Error('legacy'),e)}}"],
    ["readVitality({vitalityRules:()=>{throw Error('offline')}", "readVitality({...v,vitalityRules:()=>{throw Error('offline')}"],
    ["readVitality({vitalityRules:()=>[Array(42)", "readVitality({...v,vitalityRules:()=>[Array(42)"],
    ["readVitality({vitalityRules:()=>[defaultVitality.slice", "readVitality({...v,vitalityRules:()=>[defaultVitality.slice"],
  ])
  for(const [path,text] of pending)writeFileSync(path,text)
}
