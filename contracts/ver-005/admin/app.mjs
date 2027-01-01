import {sourceLabel} from '../../../frontend/ver-005/game/production-rules.mjs'
import {publishUnlocks} from './unlock-preview.mjs'
import {unlockAbi} from './unlock-catalog.mjs'
import {verifyUnlock} from './unlock-admin.mjs'
import {unlockPanel} from './unlock-panel.mjs'
import {worldRules} from './world.mjs?v=usdc1'
import {openCatalog} from './catalog-ui.mjs'
import {draftKey,designPaths,editionKinds,kinds as designKinds,readDrafts,shareConfirmed,shopId,withGoods} from './catalog-codec.mjs'
import {confirmed,requiredEdition} from './catalog-read.mjs'
import {mailPanel,mailAction,mailError} from './mail.mjs'
import {dishRole,dishEffect,beerLabels,beerSummary,formGroups,displayRule,parseVitality,ruleName,vitalitySummary,nutrition,foodIds,mealItems} from '../../../tools/ver-005/toolbox/vitality-rules.mjs'
import {demandArgs,demandForecast,beerArgs,vitalityArgs,poolPrices,poolDepth,policyArgs,paymentArgs,shares,kitchenArgs,villageAbi,mealNames,mealBreakdown,recipeNames,buffNames,budgetNames,seasonNames,mealArgs,seasonArgs,weightsArgs,coverage} from './fiscal.mjs'
import { checkFile, readCatalog, connectAccount } from './wallet-check.mjs?v=usdc1'
import {renameCost,renameValue,drawAbi,drawRows,drawStock,supplyLimit,weightsFor,batchArgs,previewBatch,eligibleSupply} from './draw.mjs'
import {farmUnlockPanel} from './farm-unlock-panel.mjs'
import {readFarmUnlocks,grantChoices,verifyFarmUnlock} from './farm-unlocks.mjs'
import { rosterAbi, farmLimits, farmName, farmSite, mapCatalog,regrowthArgs } from './farm-roster.mjs'
import { world as atlasImage, farmPoint, atlasPlan, atlasHit } from '../../../frontend/ver-005/game/atlas.mjs'
import { searchable, search, renderRows } from './directory.mjs?v=usdc1'
import { decorate, keyFor, outstanding, studioPanel, syncPlan, versionOf, workspaceStatus,
  operatingVersion, previewTicket, syncOperating, operatingSnapshot, ninePlotPreview, operatingDiff, checkOperating, publishOperating, restoreOperating } from './workspace.mjs?v=usdc1'
import { spawnLabels, spawnText, spawnFacts, spawnWarnings, spawnChange, validateSpawnRule } from './spawn.mjs?v=pet5'
import { packPalette, entries, worldPage, worldEdit, worldFor, initialAnimalCare, elapsedText, longestCycle } from './world.mjs?v=usdc1'
import {chooseRound, publishRound, watchStudio, applyFinal, sharedDraft} from './round-link.mjs?v=usdc1'
import { describe, hints, tagText, sections, mechanics, presetRows, provenance, careFacts, disposalFacts } from './presets.mjs?v=usdc1'
import { Interface, parseUnits, formatUnits, ZeroAddress } from 'ethers'
import {mountTokens,closeTokens} from './token-metadata.mjs'
import {repositoryPNG} from './token-sync.mjs'
const publicSource = null
let tokenFocus = null
import { imageChange, imageIds } from './image-uri.mjs'
import {gameSessionAbi, defaultPolicy, permissions, inspectSession, policyRows,
  policyArgs as sessionPolicyArgs, policyChange, policyReadback} from './game-session-admin.mjs'
import {relayURL} from './game-session-config.mjs'
import { icon } from './icons.mjs'
import { openRound,wishingAbi,isBoutique,boutiqueFor } from './chain.mjs?v=collections2'
import { petPrimary,talentNames,bonusFields, allFields, effectIds, supports, specialFields } from '../scripts/talents.mjs?v=tv1'
import { genesisInput, releaseTag } from '../scripts/deploy-core.mjs?v=usdc1'
import {
  key as designHash,
  groups,
  requireReleaseCatalog,
  captions,
  kinds,
  kindNames,
  npcActions,
  pauseModules,
  validateNpc,
  effects,
  races,
  managed,
  vaultLabel, holders,holderLabel,custody,custodyUnits,withdrawalArgs,
  collections,
  uid,
  identity,
  unique,
  zeros,
  decimal,
  gameSeed, animalTermsArgs, animalStages,
  checkQuestBudgets, questPreset, questRoom,
  reserveTransfer,
  units,
  addr,
  ll,
  readable,
  fields,
  masks,
  emptyRules,
  design,
  current,
  cap,
  draftPreview,
  validateTerms,
  validatePlan,
  fixedWaterDays,
  petChange, itemValues, itemChange, itemEffects, waterTools,
  farmRule, validateFarmRule, farmChange, farmStats, farmFacts,
  applyDemo,
  isProduce,
  burnPlan,
  metadata,
  pathOf,
} from './model.mjs?v=usdc1'

const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q))
const app = $('#app'),
  dialog = $('#dialog'),
  toast = $('#toast')
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  )
const short = (s) => (s ? s.slice(0, 6) + '…' + s.slice(-4) : '—')
const num = (v) => BigInt(v).toLocaleString('en-US')
const fmt = (v) => {
  const [whole, part] = units(v).split('.')
  return num(whole) + (part ? '.' + part : '')
}
const pct = (n) => Number(n) / 100 + '%'
const gen = (g) => (Number(g) === 1 ? 'Genesis' : String(g))
const amount = (s) => decimal(s)
const flag = (x) => (x ? '开启' : '关闭')
const sum = (list, k) => list.reduce((v, r) => v + BigInt(r[k] || 0), 0n)
const find = (k) => s.rows.find((r) => r.key === k)
const head = (title, other = '') => '<div class="row head"><h2>' + title + '</h2>' + other + '</div>'
const title = (name, note, actions = '') =>
  '<div class="title"><div><h1>' +
  name +
  '</h1><p>' +
  note +
  '</p></div><div class="tools">' +
  actions +
  '</div></div>'
const label = (t, content) => '<label>' + t + content + '</label>'
const notice = (t, warn = false) => '<div class="notice ' + (warn ? 'warn' : '') + '">' + t + '</div>'
const tag = (text, cl = '') => '<span class="tag ' + cl + '">' + text + '</span>'
const btn = (act, text, cl = '', val = '', extra = '') =>
  '<button type="button" data-act="' +
  act +
  '" class="' +
  cl +
  '" data-v="' +
  esc(val) +
  '" ' +
  extra +
  '>' +
  text +
  '</button>'
const input = (name, value = '', extra = '') =>
  '<input name="' + name + '" value="' + esc(value) + '" ' + extra + '>'
const field = (name, t, v = '', extra = '') => label(t, input(name, v, extra))
const check = (name, t, on, extra = '') =>
  '<label class="check"><input type="checkbox" name="' +
  name +
  '" ' +
  (on ? 'checked ' : '') +
  extra +
  '>' +
  t +
  '</label>'
const options = (arr, v) =>
  arr
    .map((x) => {
      const [val, name] = Array.isArray(x) ? x : [x, x]
      return (
        '<option value="' +
        esc(val) +
        '" ' +
        (String(v) === String(val) ? 'selected' : '') +
        '>' +
        esc(name) +
        '</option>'
      )
    })
    .join('')
const sel = (name, arr, v, extra = '') =>
  '<select name="' + name + '" ' + extra + '>' + options(arr, v) + '</select>'
const table = (headers, body, cl = '') =>
  '<div class="scroll"><table class="' +
  cl +
  '"><thead><tr>' +
  headers.map((t) => '<th>' + t + '</th>').join('') +
  '</tr></thead><tbody>' +
  body +
  '</tbody></table></div>'
const tr = (cols) => '<tr>' + cols.map((x) => '<td>' + x + '</td>').join('') + '</tr>'
const grid = (html) => '<div class="grid">' + html + '</div>'
const dl = (pairs) =>
  '<dl>' + pairs.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>'
const metric = (ico, cl, t, value, u = '', note = '') =>
  '<div class="metric"><div class="row">' +
  t +
  '<span class="ico ' +
  cl +
  '">' +
  icon(ico, 20) +
  '</span></div><b>' +
  esc(value) +
  '<small>' +
  u +
  '</small></b>' +
  (note ? '<small>' + note + '</small>' : '') +
  '</div>'
const thumb = (r, large = false) =>
  r.image
    ? '<img class="thumb ' +
      (r.c >= 3 ? 'item ' : '') +
      (large ? 'big' : '') +
      '" alt="" src="' +
      esc(r.image) +
      '">'
    : '<span class="ico">' + icon('cube') + '</span>'
const asset = (r, b = false) =>
  '<div class="flex">' +
  thumb(r, b) +
  '<div><b>' +
  esc(r.zh) +
  '</b><small>' +
  esc(r.zh === r.name ? (r.c === 0 ? raceLabel(r.variant) : r.category || kindNames[r.c]) : r.name) +
  (unique(r.c) ? '' : ' · #' + r.id) +
  '</small></div></div>'
const full = (r) => r.collection + ' · ' + gen(r.g) + (unique(r.c) ? ' · ' : ' · #' + r.id + ' ') + r.zh
const nameOf = (c) => captions[groups.indexOf(c)]
const tip = (r) =>
  r.c === 0
    ? '角色抽取'
    : r.c === 1 || r.c === 2
      ? '限量抽取'
      : r.c === 3
        ? '驯服'
        : ['购买种子', '收获', '购买或出栏', '领取畜产品', '合成', '自定义', '合成', ...Array(5).fill('首次领取或购买')][
            r.c - 4
          ]
const visible = (r, c) => r.c === c || (c === 9 && r.collection === 'Items')
const F = (k) => dialog.querySelector('[name="' + k + '"]')
const value = (k) => F(k).value.trim()
const checked = (k) => F(k).checked
const pages = {
  overview: ['home', '运营总览'],
  presets: ['book', '机制预设'],
  farm: ['settings','农牧与道具对照'],
  world: ['settings', '游戏参数'],
  system: ['shield', '系统管理'],
  nfts: ['cube', 'NFT 管理'],
  wardrobe: ['user', '服饰与家具 NFT'],
  talents: ['star', '天赋管理'],
  store: ['shop', '官方商城'],
  npcs: ['user', 'NPC 与任务'],
  policy: ['shield', '轮次控制'],
  sessions: ['wallet', '游戏会话'],
  treasury: ['bank', '资金金库'],
  metadata: ['photo', '元数据'],
  genesis: ['sprout', 'Genesis 配置'],
  history: ['time', '操作记录'],
}
let data,
  s,
  live = null,
  filter = '',
  query = '',
  tier = '',
  historyTab = '',
  page = 'overview',
  draft,
  tokenWallet,
  toastTimer,
  pending = false,
  nonce = 0,
  projectVersion = 0,
  writingPlan = false,
  refreshQueued = false
const mode = () => (live ? '链上操作' : '本地沙盒')
const addresses = () =>
  live?.custodyAddresses ?? live?.manifest.addresses ??
  Object.fromEntries(
    [...groups, 'Seed', 'USDC', ...holders(s),'Animals'].map((n, i) => [n, '0x' + String(i + 1).padStart(40, '0')]),
  )
function notify(text) {
  toast.textContent = text
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.hidden = true), 5400)
}
function explain(e) {
  if (e?.code === 4001 || e?.code === 'ACTION_REJECTED') return '已取消钱包请求'
  const bytes = e.data?.data || e.data || e.info?.error?.data
  if (typeof bytes === 'string')
    for (const abi of Object.values(data?.abi || {})) {
      try {
        const parsed = new Interface(abi).parseError(bytes)
        if (parsed) return '合约拒绝了操作 · ' + parsed.name + '。请刷新后检查权限、版本和限额。'
      } catch {}
    }
  return String(e?.shortMessage || e?.message || e).slice(0, 270)
}
function error(e) {
  const el = dialog.open && dialog.querySelector('.err')
  if (el) el.textContent = explain(e)
  else notify(explain(e))
}
async function run(fn) {
  try {
    await fn()
  } catch (e) {
    error(e)
  }
}
function show(t, html, action, actionText = '预览更改', alt = '', cl = 'primary') {
  dialog.innerHTML =
    '<div class="head row"><h2 id="title">' +
    esc(t) +
    '</h2>' +
    btn('close', icon('close'), 'square', '', 'aria-label="关闭"') +
    '</div><div class="pad">' +
    html +
    '</div><div class="actions"><div role="alert" class="err"></div>' +
    alt +
    (action ? btn(action, actionText, cl) : btn('close', '完成', 'primary')) +
    '</div>'
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
const primary = {overview:['home','总览'],world:['settings','参数'],nfts:['cube','资产'],system:['shield','系统']}
function owner(p) {
  if(p==='npcs')return 'world'
  if(['farm','wardrobe','talents','store','metadata','presets'].includes(p))return 'nfts'
  return Object.hasOwn(primary,p)?p:'system'
}
const navlink = ([id,[glyph,name]]) => '<a href="#'+id+'"'+(owner(page)===id?' aria-current="page"':'')+'>'+icon(glyph,17)+name+'</a>'
function render() {
  closeTokens()
  const round = live?.manifest
  if(window.BS && s.rows.some(r=>r.g===1&&!r.studioRev))decorate(s.rows,window.BS)
  document.title = pages[page][1] + ' · BlockShire Admin'
  app.innerHTML =
    '<header class="mast"><div class="mast-inner"><a class="brand" href="../toolbox/" title="返回工具箱"><img alt="" src="'+
    esc(data.logo)+'"><span>BlockShire<small>VER. 005 DEV</small></span></a>'+
    '<nav class="primary-nav" aria-label="管理导航">'+Object.entries(primary).map(navlink).join('')+'</nav>'+
    '<div class="tools">'+btn('search',icon('search',18)+'<span>搜索参数</span><kbd>/</kbd>','find-control','','aria-label="搜索参数"')+
    (live ? tag(esc(round.tag) + ' · ' + round.chainId) : tag(icon('box', 16) + '沙盒演示', 'amber')) +
    btn(
      'refresh',
      icon('refresh', 18),
      'square',
      '',
      'title="' + (live ? '刷新链上数据' : '沙盒选项') + '" aria-label="刷新"',
    ) +
    btn('connect', icon('wallet', 18) + (live ? esc(short(s.account)) : '连接钱包'), 'primary') +
    '</div></div></header>' +
    '<main><div class="wrap">' +
    (live
      ? '<div class="row" style="margin-bottom:15px">' +
        tag('区块 #' + num(s.block), 'grey') +
        tag(Object.values(s.owners).includes(s.account) ? '管理钱包' : '只读钱包', 'dark') +
        '</div>'
      : '') +
    operatingBar() +
    (inHub(page) ? hubNav() : !primary[page]?backLink(owner(page)):'') +
    {
      overview,
      system: systemPage,
      world: () => worldPage(worldScope()),
      presets: presetsPage,
      farm: farmPage,
      nfts: hubPage,
      wardrobe: wardrobePage,
      talents: catalogPage,
      store: catalogPage,
      npcs: npcPage,
      policy: policyPage,
      sessions: sessionPage,
      metadata: metaPage,
      treasury,
      history: historyPage,
      genesis: planPage,
    }[page]() +
    '</div></main>'
  if (page === 'genesis') updateDigest()
  if (page === 'nfts') scrollHub()
  if (page === 'wardrobe') run(paintWardrobe)
  if (page === 'metadata') {
    const focus = tokenFocus
    tokenFocus = null
    mountTokens($('#token-browser'), {live,state:s,data,releaseTag,save,notify,refresh,focus,openPublic:publicSource,
      onEdit:(kind,row)=>kind==='base'?uri(row.collection):imageUri(row.source,row.id)}).catch(e=>notify(e.message))
  }
}
function backLink(id) {
  return '<a class="backlink" href="#'+id+'">← '+pages[id][1]+'</a>'
}
function operatingBar() {
  const bs=window.BS
  if (!bs?.saveOperating || !s.animalTerms || s.lifespanRevision==null ||
      !['overview','nfts','world','store','farm','system'].includes(page)) return ''
  const version=operatingVersion(bs)
  let status=version?'本机快照 v'+version:'尚未同步'
  if (version) {
    try {
      const prior=checkOperating(bs.read('operating',releaseTag))
      if(prior.production)status+=' · '+sourceLabel(prior.production)
      const changes=operatingDiff(prior,operatingSnapshot(s)).length
      status+=changes?' · 与当前设置有 '+changes+' 项差异':' · 已一致'
    } catch {status+=' · 请核对快照格式与金额范围'}
  }
  return '<section class="panel pad row" style="margin-bottom:14px"><div><b>农牧参数与活体收购</b>'+
    '<small>'+esc(status)+' · Editor 与 Studio 只读</small></div><div class="tools">'+
    (page==='world'&&!live?btn('ninePlots','九地低价对照','mini'):'')+
    (version&&!live?btn('restoreOperating','载入沙盒','mini'):'')+
    (bs.writable?btn('publishOperating','同步到工具箱','mini primary'):tag('本机存储只读','grey'))+
    '</div></section>'
}
function reviewNinePlots(){
  if(live)throw Error('请先切换到沙盒')
  const current=s,ticket=nonce,prior=operatingSnapshot(s),draft=ninePlotPreview(s)
  const diff=operatingDiff(prior,draft)
  if(!diff.length)return show('九地低价对照',notice('当前沙盒已采用低价对照组。'))
  const text=notice('低价对照组仅用于比较。只调整沙盒的开地、锄头和免费播种参数。第 1 块免费，八档开地费合计 1,045 SEED。初始免费锄头用完后，另购一把约需 60 SEED。不会发交易或改写部署配置。')+
    table(['参数','当前','试算'],diff.map(row=>tr(row.map(esc))).join(''),'diff')+
    notice('确认后可点击「同步到工具箱」供 Editor 和 Studio 读取。季节、酒馆配方和消费假设不随此操作修改。')
  return editor('九地低价对照',text,()=>{
    if(live||current!==s||ticket!==nonce||operatingDiff(prior,operatingSnapshot(s)).length)
      throw Error('当前设置已变化，请重新核对')
    s=restoreOperating(s,draft)
    dialog.close()
    render()
    notify('已载入低价对照组，仅当前沙盒生效')
  },'仅载入沙盒')
}
function reviewOperating(restore) {
  const bs=window.BS,session=live,current=s,ticket=nonce
  if(!bs?.saveOperating||!s.animalTerms)throw Error('当前版本不支持同步农牧快照')
  if(restore&&live)throw Error('请先断开钱包，快照只能载入沙盒')
  const expected=operatingVersion(bs)
  const stored=bs.read('operating',releaseTag)
  if(stored!=null)checkOperating(stored)
  if(restore&&!stored)throw Error('未找到本机农牧快照')
  const snapshot=operatingSnapshot(s)
  const diff=restore?operatingDiff(snapshot,stored):operatingDiff(stored,snapshot)
  const title=restore?'从工具箱载入沙盒':'同步到工具箱'
  if(!restore&&stored?.production&&JSON.stringify(stored.production)!==JSON.stringify(snapshot.production))
    diff.push(['快照来源和版本',sourceLabel(stored.production),sourceLabel(snapshot.production)])
  if(!diff.length)return show(title,notice('当前农牧参数与工具箱快照一致。'))
  const body=notice((restore?'仅更新当前沙盒中的下列参数。库存、今日用量和领养券回购开关保持不变。':
    '将'+(session?'区块 #'+num(s.block):'当前沙盒')+'的农牧参数写入本机工具箱，供同一浏览器的 Editor 和 Studio 读取。')+
    '不会修改部署草稿、素材定稿和链上参数，不会请求钱包签名。')+
    dl([['已有快照',stored?'v'+expected+' · '+new Date(stored.savedAt).toLocaleString():'无'],
      ['范围','改名费用、开地费用与耐久、锄头、免费播种次数、16 款种子的定价、产量、生长、用水、照料与再生规则、当前日和下一日的天气产量及缺水减产、11 个动物品种、喂食槽价格和动物分类预算']])+
    '<p class="hint">作物照料按最短补水间隔、减产、枯死和标签排列。前三项按生长周期的基点表示。动物照料按饥饿、停产、濒死、饿死和每栏储粮上限排列。收购按健康、饥饿、停产、濒死排列。</p>'+
    table(['参数 · '+diff.length+' 项',restore?'沙盒当前值':'本机快照',restore?'载入后':'同步后'],
      diff.map(row=>tr(row.map(esc))).join(''),'diff')
  editor(title,body,async()=>{
    if(live!==session||s!==current||ticket!==nonce||bs!==window.BS)throw Error('当前会话已改变，请重新核对')
    if(expected!==operatingVersion(bs))throw Error('其他页面已更新农牧快照，请重新预览')
    if(operatingDiff(snapshot,operatingSnapshot(s)).length)throw Error('当前配置已变化，请重新预览')
    if(writingPlan)return
    writingPlan=true
    try{
      if(restore) {
        if(live)throw Error('快照只能载入沙盒')
        s=restoreOperating(s,stored)
      } else await publishOperating(bs,s,snapshot,expected)
      if(session!==live||ticket!==nonce)return
      dialog.close()
      render()
      notify(restore?'农牧快照已载入沙盒':'农牧参数已同步到本机工具箱')
    }finally{writingPlan=false}
  },restore?'确认载入沙盒':'确认同步')
}
function systemPage(){
  const options=[
    ['policy','轮次控制','暂停或恢复各项业务，检查游戏时钟与随机数余额'],
    ['sessions','游戏会话','核对授权范围、时限和每次会话额度，查询撤销版本与已用额度'],
    ['treasury','资金金库','核对收入和资产，试算 SEED 发行、动态定价、交易税和财政预算'],
    ['history','操作记录','按业务筛选变更、交易和资金流水'],
    ['genesis','部署草稿','设置新轮次初始参数，同步到 Studio、Editor 与部署页'],
  ]
  return title('系统管理','资金操作与部署配置分开管理。')+
    '<section class="panel system-list">'+options.map(([id,name,note])=>
      '<a href="#'+id+'"><span class="setting-icon">'+icon(pages[id][0])+'</span><div><b>'+name+'</b><small>'+note+'</small></div><span>→</span></a>').join('')+
    '</section><div class="external tools">'+
    [['./deploy/','部署准备'],['./player.html','玩家入口'],['../toolbox/','工具箱'],['../toolbox/admin/legacy.html','旧版资料'],
     ['https://github.com/kKAqua/Blockshire/blob/ver-005/docs/MECHANICS.zh-CN.md#v005-frontend','游戏白皮书']].map(([url,label])=>
      '<a href="'+url+'" target="_blank" rel="noopener">'+label+' ↗</a>').join('')+'</div>'
}
function openSearch(){
  const scope=worldScope(), items=searchable(scope,entries(scope))
  show('搜索参数与资产','<input id="lookup" type="search" autocomplete="off" aria-label="参数关键词" placeholder="如 喂食槽、修桥、鸡蛋、Token ID、setFee">'+
    '<p class="hint" id="results-total" aria-live="polite"></p><div id="results"></div>')
  const input=$('#lookup'), out=$('#results')
  function update(){
    const found=search(items,input.value)
    $('#results-total').textContent=found.length?'共 '+found.length+' 项 · 可按名称、编号或合约方法查询':'没有匹配项，请换一个关键词'
    out.innerHTML=renderRows(scope,found)
    out.scrollTop=0
  }
  input.addEventListener('input',update)
  input.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Enter'||e.key==='ArrowDown'){
      e.preventDefault()
      const first=out.querySelector('button')
      if(e.key==='Enter')first?.click()
      else first?.focus()
    }
  })
  update()
  input.focus()
}
function goto(p, group = '') {
  page = Object.hasOwn(pages, p) ? p : 'overview'
  if (page === 'nfts' && group) {
    hub.collection = group
    hub.query = hub.tier = ''
  }
  filter = group
  query = ''
  tier = ''
  historyTab = ''
  nonce++
  if (location.hash !== '#' + page) history.pushState(null, '', '#' + page)
  if (dialog.open) dialog.close()
  render()
  scrollTo(0, 0)
}
let presetTab = 0
function sourceTag(r) {
  const label = provenance(data, s, r, live)
  return tag(label, label === '建议' ? 'amber' : label === '原定' ? '' : 'grey')
}
function presetSummary() {
  const rows = s.rows.filter((r) => r.g === 1)
  const count = (t) => rows.filter((r) => provenance(data, s, r, live) === t).length
  if (live) return '当前链上配置 · ' + rows.length + ' 款'
  const changed = count('已调整')
  return (
    count('原定') +
    ' 款沿用原值 · ' +
    count('建议') +
    ' 款使用建议值' +
    (changed ? ' · ' + changed + ' 款已调整' : '')
  )
}
function presetBar() {
  const items = presetRows(s, 0)
  return (
    '<section class="preset-bar panel"><div class="flex"><div class="minis">' +
    items.map((r) => thumb(r)).join('') +
    '</div><div><b>Genesis 机制预设</b><small>' +
    presetSummary() +
    '</small></div></div><div class="tools">' +
    (!live ? btn('pickTab', '查看 6 款建议', 'flat', '7') : '') +
    btn('pickTab', '查看全部预设', '', 0) +
    '</div></section>'
  )
}
function presetFacts(r) {
  const m = mechanics(s, r)
  return '<div class="fact-value">' + esc(m.value) + '</div>' + dl(m.facts)
}
function presetsPage() {
  const rows = presetRows(s, presetTab)
  const noticeText = [
    '每位已装配玩家使用一口井，换房不重置。五种工具各可免费领取一次。水井恢复速度可在游戏参数中调整。',
    '原始示例包含 13 位角色的天赋。下方显示当前单件效果，作物标签和地区独立判定。',
    '每座农场单独绑定一栋房屋，同一栋房屋不能同时绑定其他农场。首次浇水、施肥和宠物增幅均为相对加成。',
    '默认 1 格农田，从第 2 格起逐格开拓至 9 格。牧场起始 0 栏，最多 3 栏，每栏 3 个槽位。',
    '同种可重复捕捉，持有不限。Camp 默认装配 3 只，可在参数中调整。宠物生长加成合计最高 75%，再计算角色和房屋增幅。驯服率为单次投喂的基础概率。',
    '周期按游戏刻计算。实际收获量会受天气和照料情况影响。收获或清理作物均消耗镰刀耐久。死亡作物没有产出。产出物可交易、投喂或合成。',
    '每栏最多养 3 只同品种动物，共用水槽，雨天和雷雨天自动补水。按栏解锁自动喂食槽。同栏共享储粮，各自计时，先到进食时间的先吃。同一刻余粮不足时轮流优先。本轮产物收取前，动物在饥饿时自动进食。空闲时到濒死门槛才进食。启动生产和收取产物仍需手动操作。死亡动物需支付 SEED 清理。',
    '下方为 3 款房屋和 3 款农场的建议加成，按单件计算。',
  ][presetTab]
  const cards = rows
    .map(
      (r) =>
        '<article class="panel preset-card"><div class="row">' +
        asset(r, true) +
        sourceTag(r) +
        '</div>' +
        presetFacts(r) +
        '<div class="card-actions">' +
        btn('linkedAsset', '管理此款', 'mini', r.key) +
        (r.c === 3 ? btn('spawnRule','侦察条件','flat',r.key)+btn('petRule','来访规则','flat',r.key) : '') +
        ([4, 6].includes(r.c) ? btn('farmEdit', farmAccess() ? '调整参数' : '查看参数', 'flat', r.key) : '') +
        (r.c < 4
          ? btn('talent', '调整天赋', 'flat', r.key)
          : btn('metadataOne', '核对 JSON', 'flat', r.key)) +
        '</div></article>',
    )
    .join('')
  return (
    title(
      'Genesis 机制预设',
      presetSummary() + '。' + (live ? '数据来自当前轮次。' : '当前为沙盒，调整仅在本页生效。'),
      btn('editPlan', '编辑部署草稿') + (!live ? btn('savePreset', '导出建议配置', 'primary') : ''),
    ) +
    scopePicker('presetTab',sections.map(([t],i)=>[i,(live&&i===7?'原空白款式':t)+' · '+presetRows(s,i).length]),presetTab,'预设分类')+
    '<div class="preset-tip">' +
    icon('book', 17) +
    '<span>' +
    '本轮 ' + s.speed + '×，每游戏日 900 刻，约 ' + Math.round(1800/s.speed) + ' 秒。' + noticeText +
    '</span></div><div class="preset-grid">' +
    cards +
    '</div>'
  )
}

function overview() {
  const t = s.totals
  const minute = s.clock?.minute
  const hhmm = live
    ? [Math.floor(minute / 60), minute % 60].map((x) => String(x).padStart(2, '0')).join(':')
    : ''
  const cards =
    metric('user', '', '激活钱包', num(t.wallets), '个') +
    metric('layers', 'purple', '已登记款式', s.rows.length, '款') +
    metric('sprout', 'gold', t.supplyCap?'SEED 当前供应':t.fixedSupply ? '固定发行量' : 'SEED 发行量', fmt(t.seed), 'SEED') +
    metric('coins', 'blue', t.supplyCap?'可用公共预算':t.fixedSupply ? '可用储备' : '回购资金池', fmt(t.availableReserve ?? t.reserve), 'SEED')
  const listing = groups
    .map((group, i) => {
      const list = s.rows.filter((r) => r.collection === group),
        r = i === 4 ? list[16] : i === 5 ? list[2] : list[0]
      const n = sum(list, 'supply'),
        count = sum(list, 'issued')
      return (
        '<tr data-act="collection" data-v="' +
        group +
        '"><td><div class="flex">' +
        thumb(r) +
        '<div><b>' +
        captions[i] +
        '</b><small>' +
        group +
        '</small></div></div></td><td>' +
        tag(unique(i) ? 'ERC-721' : 'ERC-1155', 'grey') +
        '</td><td>' +
        list.length +
        '</td><td>' +
        num(count) +
        '</td><td>' +
        num(n) +
        '</td><td>' +
        btn('collection', '管理', 'flat', group) +
        '</td></tr>'
      )
    })
    .join('')
  const prog = [0, 1, 2]
    .map((i) => {
      const n = Number(
        sum(
          s.rows.filter((r) => r.c === i && r.g === 1),
          'issued',
        ),
      )
      const total=supplyLimit(i),left=Number(s.free?.[i]??total-n)
      return (
        '<div class="progress"><div class="row"><span>' +
        captions[i] +
        '</span><strong>' +
        n +
        ' <span class="hint">/ '+total+'</span></strong></div><div class="bar"><i class="v' +
        i +
        '" style="width:' +
        Math.min(100, (n / total) * 100) +
        '%"></i></div>' +
        ('<small>可用 '+left+' 份'+(s.starterLeft?' · 首抽余量 '+s.starterLeft[i]+' 份':'')+'</small>') +
        '</div>'
      )
    })
    .join('')
  return (
    '<section class="hero"><img alt="" src="' +
    esc(data.scene) +
    '"><div class="eyebrow">BLOCKSHIRE &nbsp; / &nbsp; Ver. 005</div><h1>运营总览</h1><p>' +
    (live
      ? '世界第 ' + (s.day + 1) + ' 天 · ' + hhmm + (s.clock.night ? ' 夜间' : ' 白天') + ' · 区块 ' + s.block
      : '沙盒使用示例数据，修改只在当前页面生效。') +
    ' · 游戏速度 ' + s.speed + '×</p></section><div class="metrics">' +
    cards +
    '</div>' +
    workspaceStatus(window.BS,esc) +
    '<div class="split"><section class="panel">' +
    head('NFT 系列', tag('6 个系列', 'grey')) +
    table(['系列', '标准', '款式', '累计铸造', '存量', ''], listing, 'mainlist') +
    '</section>' +
    '<div class="stack"><section class="panel pad"><div class="row"><h2>Genesis 铸造进度</h2>' +
    icon('sprout', 22) +
    '</div>' +
    prog +
    '<hr><small>首抽最多 13 套。付费抽卡与官方投放共用剩余供应。</small>'+
    (s.starterWeights?btn('drawSettings','首抽与付费批次','primary'):'')+'</section>' +
    '<section class="panel pad"><h2>快捷操作</h2><div class="shortcuts">' +
    [
      ['world', '游戏参数'],
      ['talents', '调整天赋'],
      ['store', '商城定价'],
      ['npcs', 'NPC 与任务'],
      ['history', '操作记录'],
      ['metadata', '管理 URI'],
    ]
      .map(([p, t]) => '<a href="#' + p + '">' + icon(pages[p][0], 17) + t + '</a>')
      .join('') +
    '</div></section></div></div>'
  )
}
// The catalog, operation forms and comparisons all point at the same design key.
// Only keep the key between renders. Never retain a stale row across wallet changes.
const worldScope = () => ({s, live, editor, show, formOp, btn, title, head, label, field, sel, table, tr, tag, notice, esc, value, dl, icon, effects})
const hubViews = {nfts:'按款式管理',wardrobe:'Apparel 服饰与 Furniture 家具',farm:'农牧与道具对照',talents:'天赋对照',store:'商城与回购',metadata:'逐件元数据与导出',presets:'机制预设'}
const inHub = p => Object.hasOwn(hubViews,p)
const hub = { selected:'', collection:'', tier:'', query:'' }
function hubNav() {
  return '<div class="hub-nav">'+(page==='nfts'?'<small>资产视图</small>':backLink(owner(page)))+
    sel('viewMode',Object.entries(hubViews),page,'aria-label="资产视图"')+
    (page==='nfts'?'<a class="btn" href="#metadata">按 Token ID 查看</a>':'')+'</div>'
}
function scopePicker(name,items,selected,label){
  return '<div class="picker">'+label+' '+sel(name,items,selected,'aria-label="'+label+'"')+'</div>'
}
function rememberAsset(r){
  if(!location.href||!history.replaceState)return
  const url=new URL(location.href)
  if(r.g===1) url.searchParams.set('asset',keyFor(r))
  else url.searchParams.delete('asset')
  if(url.href!==location.href)history.replaceState(null,'',url)
}
function selectHub(r) {
  if (!r) return
  hub.selected = r.key
  hub.collection = hub.tier = hub.query = ''
}
function hubRows() {
  const words = ll(hub.query.trim()).split(/\s+/)
  return s.rows.filter(r => {
    if (hub.collection && r.collection !== hub.collection) return false
    if (hub.tier && String(r.g) !== hub.tier) return false
    const search = ll([full(r),r.name,nameOf(r.collection),kindNames[r.c],r.category,r.c===6 && s.lifespanRevision!=null?'领养券':'',
      r.c === 0 ? raceLabel(r.variant) : '',r.studioName].join(' '))
    return words.every(word => {
      if (!/^#?\d+$/.test(word)) return search.includes(word) || word===r.key
      const id = word.replace(/^#?0*(?=\d)/,'')
      return unique(r.c) ? r.tokens?.includes(id) : id===String(r.id)
    })
  })
}
function hubList(list) {
  return list.map(r => {
    const chosen = r.key === hub.selected
    const sub = [r.c===6 && s.lifespanRevision!=null?'动物领养券':kindNames[r.c], ...(unique(r.c)?[]:['#'+r.id]), gen(r.g)].join(' · ')
    return btn('selectAsset',thumb(r).replace('<img ','<img loading="lazy" decoding="async" ') +
      '<span><b>'+esc(r.zh)+'</b><small>'+esc(sub)+'</small></span>', 'hub-entry', r.key, 'aria-pressed="'+chosen+'"')
  }).join('')
}
function hubData(list) {
  const r = list.find(x => x.key === hub.selected) || list[0]
  if (r) { hub.selected = r.key; rememberAsset(r) }
  return {
    count: list.length + ' / ' + s.rows.length + ' 款',
    list: hubList(list),
    detail: r ? hubDetail(r) : '<section class="panel loading">没有符合条件的款式<br><br>' +
      btn('clearHub','清空筛选') + '</section>',
  }
}
function hubPage() {
  const view = hubData(hubRows())
  const generations = [...new Set(s.rows.map(r => r.g))].sort((a,b)=>a-b)
  return title('NFT 管理','选择款式，查看当前规则并调整参数。'+(live?'':'沙盒中的修改只在当前页面生效。'),
    btn('route',icon('user')+'服装与家具店','','wardrobe')+btn('edition',icon('layers')+'世代与容量')+btn('catalog','设计目录')+btn('register',icon('plus')+'新增款式','primary')) +
    '<div class="hub">' +
    '<section class="panel hub-picker" aria-label="款式目录"><div class="hub-filters">' +
    '<div class="hub-search">'+icon('search',17)+input('query',hub.query,'type="search" autocomplete="off" placeholder="名称、种族或编号" aria-label="搜索 NFT"')+'</div>' +
    '<div class="hub-selects">'+sel('collection',[['','全部系列'],...groups.map((g,i)=>[g,captions[i]]),...shopOptions()],hub.collection,'aria-label="系列"') +
    sel('tier',[['','全部世代'],...generations.map(g=>[g,gen(g)])],hub.tier,'aria-label="世代"')+'</div>' +
    '<div class="row"><small id="hub-count" aria-live="polite">'+view.count+'</small>'+btn('clearHub','清空筛选','flat mini')+'</div></div>' +
    '<div class="hub-list" id="hub-list">'+view.list+'</div></section>' +
    '<div id="hub-detail" class="stack">'+view.detail+'</div></div>'
}
const shopOptions=()=>data.wardrobe?.goods?.length?[['Apparel','Apparel · 服饰'],['Furniture','Furniture · 家具']]:[]
async function sealedMailbox(feedbackInbox=false){
  const session=live,ticket=nonce
  if(!session||pending||s.owners?.Genesis!==session.account)throw Error('请先连接本轮管理员钱包')
  const [{renderSealed},{createWalletSealed},{getAddress}]=await Promise.all([
    import('./play/sealed-ui.mjs'),import('./play/sealed-wallet.mjs'),import('./ethers.min.js')])
  if(session!==live||ticket!==nonce||pending)return
  show(feedbackInbox?'玩家反馈 · 加密收件箱':'加密信','<div id="sealed-admin"></div>')
  const host=document.getElementById('sealed-admin')
  const valid=()=>session===live&&ticket===nonce&&host.isConnected&&dialog.open
  return renderSealed(host,{feedbackInbox,account:session.account,getAddress,social:session.social,
    sealed:session.sealedFor(createWalletSealed,valid)})
}
function adminMail(action,v){
  const session=live,ticket=nonce
  const current=()=>!!session&&live===session&&ticket===nonce
  const execute=async fn=>{
    if(pending||!current())return
    pending=true
    try{await fn()}
    catch(e){if(current())error(mailError(e))}
    finally{
      pending=false
      if(current())render()
    }
  }
  return execute(()=>mailAction({...worldScope(),F,notify,current,execute},action,v))
}
function openBoutique(collection,id){
  const url=new URL(location.href)
  url.searchParams.delete('asset')
  url.searchParams.set('goods',String(id??(collection==='Furniture'?1001:1)))
  url.hash='wardrobe'
  history.pushState(null,'',url)
  goto('wardrobe')
}
function verifiedShops(){
  return !!(live?.contracts.Apparel&&live.contracts.Furniture&&s.boutiqueIssued)
}
function canMintBoutique(){
  return verifiedShops()&&s.account===s.owners.Genesis
}
function catalogRows(){
  if(live)return s.designCatalog??[]
  try{return readDrafts()}catch{return []}
}
function raceChoices(){
  return [...races.map((name,i)=>[i,name]),...catalogRows().filter(r=>r.kind===13).map(r=>[Number(r.id),r.name])]
}
function raceLabel(id){
  return races[id]??catalogRows().find(r=>r.kind===13&&Number(r.id)===Number(id))?.name??'Race #'+id
}
function allCatalogGoods(){
  return withGoods(data.wardrobe?.goods??[],catalogRows())
}
function catalogNext(kind){
  if([1,2,5].includes(kind))return ' · 请在服装店或家具店设置售价、上限与销售状态。'
  if([6,7,8,9,11].includes(kind))return ' · 请在 NFT 管理中新增相应世代和款式，随后配置发行。'
  if([10,12].includes(kind))return ' · 可使用对应模板资产一比一转换。'
  if(kind===13)return ' · 可在新增角色时选择该种族。'
  return ' · 可在衣柜选择此款式。'
}
function launchCatalog(){
  const current=stillInspecting()
  function suggest(kind){
    const c=managed.find(c=>editionKinds[c]===kind)
    if(c==null)return
    const generation=Math.max(2,s.latest[c])
    const ids=s.rows.filter(r=>r.c===c&&(![0,3].includes(c)||r.g===generation)).map(r=>Number(r.id))
    return {generation,design:ids.reduce((a,b)=>Math.max(a,b),designKinds[kind].min-1)+1}
  }
  function register(record){
    if(!current()||!live?.contracts.DesignCatalog||!canMintBoutique())throw Error('请刷新本轮合约和钱包')
    const {kind,id,base,name,pixels}=record
    const impact='登记永久生效，同一编号不能覆盖。此交易只登记设计，不铸造或开启销售。'+catalogNext(kind)
    const changes=[
      ['类型','—',designKinds[kind].label],['目录 ID','—',id],['模板','—',base],
      ['名称','—',name],['像素数据','—',(pixels.length-2)/2+' 字节']
    ]
    if(shopId(record))changes.push(['ERC-1155 商品编号','—',shopId(record)])
    const paths=designPaths(record)
    if(paths)changes.push(['素材库封面','—',paths.image],['款式模板','—',paths.metadata])
    editor('登记设计 · '+name,notice(esc(impact),true)+dl(changes.map(([a,,b])=>[a,esc(b)])),()=>{
      if(!current())throw Error('会话已变化，请重新核对设计')
      return formOp('DesignCatalog','register',[kind,id,base,name,pixels],'登记设计 · '+name,changes,{impact,warning:true})
    })
  }
  return openCatalog({root:new URL('./',import.meta.url),data,published:live?s.designCatalog??[]:[],
    live:!!live,register:canMintBoutique()&&live.contracts.DesignCatalog?register:null,suggest,
    changed(){if(!live&&current())render()}})
}
window.addEventListener('storage',event=>{
  if(event.key===draftKey&&!live&&!dialog.open&&['nfts','wardrobe'].includes(page))render()
})

function wardrobePage(){
  const available=verifiedShops()
  const intro=title('服装店与家具店','Apparel 和 Furniture 使用独立的 ERC-1155 合约。每笔购买铸造一件，SEED 全额进入游戏金库。')
  const goods=allCatalogGoods()
  if(!goods?.length)return intro+notice('当前版本未提供商品目录，请刷新后重试。',true)
  const section=(collection,title)=>{
    const rows=goods.filter(x=>x.collection===collection)
    const counts=s.boutiqueIssued?.[collection]
    const total=counts?Object.values(counts).reduce((n,v)=>n+BigInt(v),0n):0n
    const overview=available?dl([['合约地址',addresses()[collection]],['累计发行',String(total)+' 件']]):''
    return hubSection(collection+' · '+title+' · '+rows.length+' 款',overview+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,172px),1fr));gap:12px">'+
      rows.map(({id,name,price})=>'<article class="panel" data-collection="'+collection+'" style="padding:14px">'+
        '<div class="row">'+(id>1000?'<img class="thumb big" data-prop="'+id+'" alt="" style="object-fit:contain;image-rendering:pixelated">':
          '<canvas class="thumb big" width="32" height="32" data-garment="'+id+'" aria-hidden="true"></canvas>')+
        tag((id>1000?'家具':id>100?'头饰':'衣物')+' #'+id,'grey')+'</div><p><b>'+esc(name)+'</b></p>'+
        '<small>建议价 '+num(price)+' SEED</small>'+
        (available?'<small>累计发行 '+num(counts[id]??0)+' 件</small>':'')+
        '<p data-shop="'+id+'"></p><div class="tools">'+
        '<a class="mini" href="../toolbox/studio/?studio=shops&amp;item='+id+'" target="_blank" rel="noopener">Studio ↗</a>'+
        (canMintBoutique()?btn('issueGarment','铸造到钱包','mini',id):'')+
        (!live||canMintBoutique()?btn('offerGoods',live?'管理上架':'模拟上架','mini',id):'')+'</div></article>').join('')+'</div>')
  }
  const status=!live?'模拟上架会同步到本浏览器的 Editor 和 NFT Studio。正式商店默认关闭。':
    !available?'尚未验证本轮两份合约，请在许愿池绑定后刷新。':
    '累计发行包含配发和赠送。销售上限仅统计付费购买。'+(canMintBoutique()?'可上架、调价、下架或铸造到指定钱包。':'仅 Genesis 管理员可以更改。')
  return intro+'<div class="stack">'+
    btn('catalog','设计目录 · 新增或导入','primary')+hubSection('发放与转让',dl([
      ['Apparel · 服饰','衣物与头饰共用一个集合。所有穿戴物均随角色转手。试穿仅在本地预览，保存时一次提交。脱下并保存才能单独转让。随售锁生效期间不能保存造型。'],
      ['Furniture · 家具','每栋创世房屋首次配发对应床和布帘衣柜，默认摆放。所有已保存摆放的家具都随房屋转移，保留房间、位置和朝向。'],
      ['家具占用','摆放后保存即自动绑定。要单独转让家具，先收纳并保存布局。移动、旋转或收纳只修改草稿，保存成功后才生效，游戏内原房屋挂单随之失效。随售锁生效期间不能保存布局。']
    ])+notice(status),tag(available?'两份合约已核验':live?'只读目录':'沙盒',available?'':'grey'))+
    section('Apparel','服装店 · 衣物与头饰')+section('Furniture','家具店')+'</div>'
}
function asOffer([price,cap,sold,active]){
  return {price:Number(price),cap:Number(cap),sold:Number(sold),active}
}
async function readOffer(id){
  if(!live)return window.BS?.read('boutique',String(id))
  const shop=live.contracts[boutiqueFor(id)]
  if(!shop)return null
  return asOffer(await shop.listings(id,{blockTag:s.block}))
}
async function paintWardrobe(){
  const current=stillInspecting()
  const [{paintItem,stock,installDesigns,prepareFurniture}]=await Promise.all([import('./play/wardrobe-art.mjs'),window.BS?.ready])
  const rows=await prepareFurniture(catalogRows())
  if(current())installDesigns(rows)
  if(!current())return
  for(const tile of $$('canvas[data-garment]')){
    const id=Number(tile.dataset.garment)
    paintItem(tile,id>100?'headwear':'outfit',id>100?id-100:id)
  }
  for(const img of $$('img[data-prop]')){
    const item=stock(Number(img.dataset.prop)-1000)
    if(item)img.src=item.art
  }
  const selected=Number(new URLSearchParams(location.search).get('goods'))
  const offers=$$('[data-shop]')
  for(const tile of offers)if(Number(tile.dataset.shop)===selected){
    const card=tile.closest('article')
    card.style.outline='2px solid currentColor'
    card.scrollIntoView({block:'center'})
  }
  for(let i=0;i<offers.length;i+=8){
    if(!current()||!offers[i].isConnected)return
    await Promise.all(offers.slice(i,i+8).map(async tile=>{
      try{
        const v=await readOffer(Number(tile.dataset.shop))
        if(!current())return
        tile.textContent=!v?.cap?(live?'未上架':'未设置 · 示例价'):(v.active?(v.cap>v.sold?'在售':'售罄'):'已下架')+
          ' · '+num(v.price)+' SEED · '+num(v.sold)+' / '+num(v.cap)
      }catch{tile.textContent='读取失败，请刷新'}
    }))
  }
}
async function offerGoods(id){
  const current=stillInspecting(),item=allCatalogGoods().find(x=>x.id===id),bs=window.BS
  if(!item||live&&!canMintBoutique())throw Error('请核对款式和管理员钱包。')
  await bs?.ready
  if(!current())return
  const offerRevision=bs?.version('boutique',String(id)),prior=await readOffer(id)
  if(!current())return
  const sold=prior?.sold??0,name=(id>1000?'家具店':'服装店')+' · #'+id+' '+item.name
  const impact='每次支付后新铸造一件。重新上架和调整上限都会保留累计销量，当前已售 '+sold+' 件。下架不会影响已有 NFT。'
  editor(name,notice(impact)+
    field('offerPrice','每件售价 · 整数 SEED',prior?.price||item.price,'inputmode="numeric"')+
    field('offerCap','累计付费销售上限 · 件',prior?.cap||'','inputmode="numeric"')+
    label('销售状态',sel('offerActive',[[0,'下架'],[1,'开放铸造']],prior?.active?1:0)),()=>{
      if(!current())throw Error('当前会话已变化，请重新核对商品。')
      const price=Number(decimal(value('offerPrice'),32)),cap=Number(decimal(value('offerCap'),32))
      const active=value('offerActive')==='1'
      if(!price||price>240000||!cap||cap<sold)throw Error('售价为 1 至 240000 SEED，上限为正整数且不能低于已售数量。')
      return formOp(item.collection,'configure',[id,price,cap,active],name,[
        ['售价 · SEED',prior?.price||'—',price],['销售上限',prior?.cap||'—',cap],
        ['销售状态',prior?.active?'开放':'关闭',active?'开放':'关闭']
      ],{impact,offerRevision,warning:true})
    })
}
function issueGarment(id){
  const item=allCatalogGoods().find(x=>x.id===id)
  if(!canMintBoutique()||!item)throw Error('请核对本轮商品合约、款式与管理员钱包。')
  const title='铸造商品 · #'+id+' '+item.name
  const impact='新铸造的商品直接发给收件钱包，不计入付费销售上限。请仔细核对地址和数量，交易确认后无法撤回。'
  editor(title,notice(impact,true)+field('recipient','收件钱包','','placeholder="0x…" autocomplete="off"')+
    field('quantity','铸造数量 · 件','1','inputmode="numeric"'),()=>{
      const to=addr(value('recipient')),quantity=decimal(value('quantity'))
      if(quantity==='0')throw Error('请填写大于零的整数')
      return formOp(item.collection,'mint',[to,id,quantity],title,[
        ['收件地址','—',to],['新增商品','—',num(quantity)+' 件'],['款式','—',item.name+' · #'+id],
      ],{impact,warning:true})
    },'预览铸造')
}
function scrollHub() {
  const list = $('#hub-list'), el = $('#hub-list [aria-pressed="true"]')
  if (!el || !list) return
  if (el.offsetTop < list.scrollTop || el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight)
    list.scrollTop = Math.max(0,el.offsetTop - (list.clientHeight-el.offsetHeight)/2)
}
function updateHub() {
  const list = $('#hub-list'), view = hubData(hubRows())
  list.innerHTML = view.list
  list.scrollTop = 0
  $('#hub-count').textContent = view.count
  $('#hub-detail').innerHTML = view.detail
  scrollHub()
}
function inspectAsset(r) {
  // Keep the filtered list, keyboard focus and loaded thumbnails intact.
  hub.selected = r.key
  rememberAsset(r)
  for (const el of $$('#hub-list .hub-entry'))
    el.setAttribute('aria-pressed', String(el.dataset.v===r.key))
  const pane = $('#hub-detail')
  pane.innerHTML = hubDetail(r)
  const y = pane.getBoundingClientRect?.().top
  if (y < 0 || y > window.innerHeight * .7) pane.scrollIntoView({block:'start'})
}
function hubSection(name,content,actions='') {
  return '<section class="panel hub-section"><div class="row"><h3>'+name+'</h3><div class="tools">'+actions+
    '</div></div>'+content+'</section>'
}
function hubStats(pairs) {
  return '<div class="hub-stats">'+pairs.map(([label,v])=>'<div><small>'+esc(label)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'
}
const linkedAsset = r => btn('linkedAsset',esc(r.zh)+' ↗','flat mini',r.key)
function hubRules(r) {
  const c = r.c, id = Number(r.id), actions = []
  const block = (name,html) => hubSection(name,html,actions.join(''))
  if (c < 4) {
    const values = current(s,r)
    const talents = allFields.flatMap((k,i)=>supports(c,i) && Number(values[k]) ? [tag(esc(describe(k, values[k])))] : [])
    actions.push(btn('talent','款式天赋','mini',r.key))
    if(r.g===1)actions.push(btn('draftAsset','部署初值','mini',r.key))
    if (c === 0) actions.push(btn('race','种族天赋','mini',r.variant))
    if (data.wardrobe&&c === 0) actions.push(btn('openShop','Apparel · 服饰','mini',1))
    if (data.wardrobe&&c === 1) actions.push(btn('openShop','Furniture · 家具','mini',[1001,1017,1033][id]??1001))
    if (c <= 1 && canViewVitality()) actions.push(btn('vitality',c===0?'人物状态':'睡眠与恢复','mini'))
    let content = '<div class="tools">'+(talents.join('') || '<small>当前没有额外加成</small>')+'</div>'
    if(s.farmLimits&&c===0)content+=notice('农场装配上限按钱包计算，持有多个角色不会叠加名额。')
    if(s.farmLimits&&c===1)content+=notice('每栋房屋独占一座已装配的农场。房型固定，换大房需获取另一栋房屋。')
    if(c===1&&r.g===1&&id<3)content+=notice('创世房屋首次配发 Furniture 床 #'+[1001,1017,1033][id]+' 与布帘衣柜 #1002，各一件。两件家具默认摆好。已摆放的家具全部随房交割，收纳后保存才会解除占用。')
    if(c===2&&s.farmLimits){
      const [limit,perType]=s.farmLimits
      actions.push(btn('farmLimits','装配上限','mini'),btn('farmMap','地图配置','mini',id))
      content+=hubStats([['每位玩家',limit+' 个'],['同款上限',perType+' 个'],['气候',masks.climates[r.climate]]])
      if(r.g>1){
        actions.push(btn('nameFarm','地图名称','mini',r.key))
        content+=dl([['地图名称',r.mapName||'尚未设置']])
      }
    }
    if (s.starterWeights&&r.g===1&&[1,2].includes(c))actions.push(btn('drawSettings','抽卡发行','mini',c))
    if (c === 3) {
      const i=Number(r.variant), v=s.petRules[i]
      actions.push(btn('individuals','个体属性','mini',r.key),btn('palette','颜色 · '+s.palettes[i].length+' 种','mini',r.key))
      actions.push(btn('worldEdit','装配上限 '+s.world.equipLimit[0]+' 只','mini','equipLimit|'+r.key))
      content+=notice('同种可重复捕捉。仅已装配宠物生效。个体所有加成按基础值 × (1 + Talent Value) 计算。')
      const food = farmFood(v.crop)+' × '+v.units+(v.extraUnits?' + '+farmFood(v.extra)+' × '+v.extraUnits:'')
      actions.push(btn('spawnRule','侦察条件','mini',r.key),btn('petRule','来访与驯服','mini',r.key))
      actions.push(btn('petLab','遭遇试算','mini',i),btn('sendTrial','同步到 Editor','mini',i))
      content += hubStats([...spawnFacts(s.spawnRules[i],farmFood),['驯服食材',food],['基础驯服率',pct(v.chance)],['来访期限',visitLength(v)]])
      content += spawnWarnings(s,i,s.spawnRules[i]).map(t=>notice(esc(t),true)).join('')
    }
    return block(c === 3 ? '天赋、侦察与驯服' : '生效天赋',content)
  }
  if (r.g !== 1) return ''
  if ([4,5,6,7].includes(c)) {
    const crop = c < 6, i = id % 1000
    const producer = find(uid(crop ? 4 : 6,1,(crop ? 3000 : 5000)+i))
    const product = find(uid(crop ? 5 : 7,1,(crop ? 4000 : 6000)+i))
    const x = farmRule(s,crop,i)
    const cost = s.materialCost[product.id]
    const output = crop ? '饲料':'肥料'
    actions.push(btn('farmEdit',crop?'种植参数':'养殖参数','mini',producer.key),itemButton('setMaterialCost',product,output+'配方'))
    const facts = [[crop?'种子价 · SEED':'购入价 · SEED',num(crop?x.seedCost:x.cost)],
      ['基础周期',num(crop?x.baseBlocks:x.blocks)+' 刻'],['基础产量',x.units+' 份'],
      crop ? ['手浇用水',x.water+' 份 / 格']:['每只每刻耗水',num(x.thirst)]]
    if(crop&&s.regrowth){
      const [limit,bps]=s.regrowth[i]
      actions.push(btn('regrowth','采收与再生','mini',producer.key))
      facts.push(['每次播种',limit+' 次采收'],['再生周期',limit===1?'不再生':pct(bps)])
    }
    if (!crop) facts.push(['每次投喂',farmFood(x.food)+' × '+x.amount])
    facts.push([output+'原料',cost?num(cost)+' 份':'配方关闭'])
    return block(crop?'生产与合成':'养殖与合成',hubStats(facts) +
      '<div class="row hub-related"><span>关联款式 '+linkedAsset(c===producer.c ? product : producer)+'</span>'+
      '<small>参数按同一品种联动，商城定价各自独立</small></div>')
  }
  const facts = []
  if (itemEffects[id]) {
    const name = ['施肥进度','生产加速','首浇进度'][id-7000]
    facts.push([name,pct(s.plan[itemEffects[id]])])
    actions.push(itemButton('setEffectBps',r,'使用效果'))
  }
  if (waterTools[id]) {
    const tool = s.plan[waterTools[id]]
    facts.push(['容量',tool.uses+(id===7002?' 份':' 次')],['满装耗水',pct(tool.costBps)])
    actions.push(itemButton('setFill',r,'取水规则'))
  }
  if (s.durability[id]) {
    facts.push(['耐久上限',num(s.durability[id])+' 点'])
    actions.push(itemButton('setDurability',r,'调整耐久'))
  }
  if (c === 8 || c === 10) {
    const recipes = s.rows.filter(x=>x.g===1 && x.c===(c===8?7:5))
    facts.push(['开放配方',recipes.filter(x=>s.materialCost[x.id]).length+' / '+recipes.length])
    actions.push(btn('recipeList','管理配方','mini',r.key))
  }
  return block('道具参数',hubStats(facts))
}
function recipeList(r) {
  if (r.g !== 1 || ![8,10].includes(r.c)) return
  const rows = s.rows.filter(x=>x.g===1 && x.c===(r.c===8?7:5))
  show('合成配方 · '+r.zh,notice('每条配方可独立合成 1 份'+esc(r.zh)+'。设为 0 可关闭。') +
    table(['原料','用量','管理'],rows.map(x=>tr([asset(x),s.materialCost[x.id] || '关闭',
      itemButton('setMaterialCost',x,'调整配方')])).join('')))
}
function hubDetail(r) {
  const p = r.price
  const total = obj => num(Object.values(obj).reduce((n,x)=>n+BigInt(x),0n))
  const subtitle = [r.c===6 && s.lifespanRevision!=null?'动物领养券':kindNames[r.c],gen(r.g),...(unique(r.c)?[]:['#'+r.id]),unique(r.c)?'ERC-721':'ERC-1155']
  if (r.c === 0) subtitle.push(raceLabel(r.variant))
  if (r.c === 2) subtitle.push(masks.climates[r.climate])
  const safety = live && !farmAccess() ? tag('运营参数只读','grey') : ''
  const summary = '<section class="panel hub-summary"><div class="row"><div class="flex">'+thumb(r,true)+
    '<div><small>'+esc(subtitle.join(' · '))+'</small><h2>'+esc(r.zh)+'</h2>'+(r.zh===r.name?'':'<small>'+esc(r.name)+'</small>')+
    '</div></div><div class="tools">'+safety+btn('info','完整属性','mini',r.key)+'</div></div>'+studioPanel(window.BS,r,esc)+'</section>'
  const issuance = hubSection('发行与库存',hubStats([
    ['累计 / 上限',num(r.issued)+' / '+(cap(r)==='0'?'不限':num(cap(r)))],['现存数量',num(r.supply)],
    ['库存 / 在售',total(r.inventory)+' / '+total(r.listed)],
    ['获取方式',r.g===1?tip(r):'公开铸造'+flag(r.terms.enabled)],
  ]),btn('issue',r.g===1?'发行规则':'配置铸造','mini',r.key)+btn('stock','库存管理','mini',r.key))
  const animal=breedTerms(r)
  const buyAnimals=animal?hubSection('活体动物收购',hubStats([
    ['健康 / 饥饿 / 停产 / 濒死',animal.rates.map(pct).join(' / ')],
    ['今日已收 / 限量 · 只',num(animal.used)+' / '+num(animal.units)],
    ['今日已用 / 日预算 · SEED',num(animal.spent)+' / '+num(animal.budget)],
    ['共享分类已用 / 日预算 · SEED',fmt(s.animalCategorySpent)+' / '+fmt(s.budgets[6])],
  ]),btn('animalTerms',farmAccess()?'调整活体收购':'查看活体收购','mini',r.key)+btn('budget','分类预算','mini',6)):''
  const pool=poolPrices(s,r)
  const pricing = pool?hubSection('官方商品池 · 浮动报价',hubStats([
    ['买一份 · 含税 SEED',pool.buy],['卖一份 · 税后 SEED',pool.sell],
    ['池内实物',num(pool.stock)],['配对余额 · SEED',pool.reserve.toLocaleString('zh-CN')],
  ]),btn('price','商品池详情','mini',r.key)):hubSection(animal?'官方商城 · 领养券':'官方商城',hubStats([
    ['售价 · SEED',fmt(p.sale)],['回购 · SEED',p.enabled ? fmt(p.buyback):'关闭'],
    ['单款日限量',num(p.dailyUnits)],['单款日预算 · SEED',fmt(p.dailyBudget)],
  ]),btn('price','定价与回购','mini',r.key)+btn('budget','分类预算','mini',r.c))
  const metadata = hubSection('元数据', '<small>'+esc(r.collection)+' · 系列 external_url 前缀</small><code>'+
    esc(s.uris[r.collection] || '合约内置 JSON')+'</code>',
    btn('tokenData','逐件元数据','mini',r.key)+btn('metadataOne','查看款式模板','mini',r.key)+(r.collection==='GenesisCharacters'?'':btn('imageUri','单件图片','mini',r.key))+btn('uri','系列外链','mini',r.collection))
  const history = hubSection('操作记录','<small>查看该款式、相关生产规则和系列目录的变更。</small>',
    btn('assetLog','查看记录','mini',r.key))
  return summary+hubRules(r)+(r.g===1 ? worldFor(worldScope(),r) : '')+buyAnimals+pricing+issuance+metadata+history
}
function assetLog(r) {
  const hash = designHash(r), collection = ll(addresses()[r.collection])
  const related = new Set([r.key])
  if (r.g===1 && r.c>=4 && r.c<=7) {
    const offset = r.c%2 ? -1 : 1
    related.add(uid(r.c+offset,1,Number(r.id)+1000*offset))
  }
  const list = s.history.filter(x => {
    if (x.key) {
      if (x.key===r.key) return true
      if (r.c===3 && x.contract==='Habitat') return Number(find(x.key)?.variant)===Number(r.variant)
      if (x.contract==='TalentLogic' && (r.c===8||r.c===10))
        return x.key.startsWith(r.c===8 ? '7-1-' : '5-1-')
      return ['TalentLogic','FarmBalance'].includes(x.contract) && related.has(x.key)
    }
    if (x.race != null) return r.c===0 && x.race===r.variant
    if (x.collection) return x.collection === r.collection
    if (x.category!=null) return Number(x.category) === r.c
    if (!x.tx) return false
    let d
    try { d = JSON.parse(x.detail) } catch { return false }
    if (d.key) return d.key === hash
    if (x.event === 'BaseURIChanged') return ll(d.collection) === collection
    if (x.event === 'Budget') return Number(d.category)===r.c
    if (['EditionOpened','DesignCapacity'].includes(x.event)) return Number(d.category)===r.c && Number(d.generation)===r.g
    if (x.event === 'Registered') return uid(d.category,d.generation,d.typeId) === r.key
    if (x.event === 'ProduceBurned' && x.contract === 'OfficialStore')
      return isProduce(r) && String(d.id) === r.id
    if (x.event === 'Listed' && x.contract === 'OfficialStore') return ll(d.asset) === collection &&
      (unique(r.c) ? r.tokens?.includes(String(d.id)) : String(d.id)===r.id)
    if (x.contract==='Habitat' && ['ScoutCooldownChanged','EquipLimitChanged','RepairPriceChanged'].includes(x.event)) return r.c===3
    if (x.contract==='Habitat' && ['PetRuleChanged','SpawnRuleChanged'].includes(x.event))
      return r.c===3 && Number(d.species)===Number(r.variant)
    if (r.g!==1) return false
    if (x.event==='MaxLifespanChanged') return [4,6].includes(r.c) && String(d.tokenId)===String(r.id)
    if (x.event==='QuestTermsChanged') return Number(d.item)===0 ? r.c===11 : r.c>=4 && String(d.item)===r.id
    if (x.contract==='FarmBalance' && d.id != null) {
      const family = ['CropRuleChanged','CropCareSet'].includes(x.event) ? [4,5] : ['BreedRuleChanged','AnimalCareSet'].includes(x.event) ? [6,7] : []
      return family.includes(r.c) && Number(d.id)===Number(r.id)%1000
    }
    if (x.contract==='FarmBalance') {
      if (x.event==='ActionWearSet') return r.collection==='Items' && String(d.tool)===r.id
      if (x.event==='ExpansionSet') return r.c===(d.pen?14:13)
      if (x.event==='WeightsChanged') return r.c===2 && Number(d.climate)===r.climate
      if (x.event==='ProductionRatesChanged') return [4,5,6,7].includes(r.c)
      if (x.event==='WellRecoverySet') return r.c===11 || r.c===12
      if (x.event==='TroughRuleSet') return [6,7,12].includes(r.c)
      if (['DisposalRuleSet','FeederPriceSet'].includes(x.event)) return r.c===6 || r.c===7
      if (x.event==='EncounterRateSet') return r.c===3
    }
    if (x.contract==='TalentLogic') {
      const material = Number(d.input)
      if (x.event==='MaterialSet') return related.has(uid(material<6000?5:7,1,material)) ||
        (r.c===8 && material>=6000) || (r.c===10 && material<6000)
      return r.collection==='Items' && String(d.id)===r.id
    }
    return false
  })
  show('操作记录 · '+r.zh, (list.length ? historyRows(list) : '<p class="sub">暂无匹配记录</p>') +
    '<hr><a href="#history">查看全部操作记录 ↗</a>')
}

const rowFilters = () =>
  '<div class="controls">' +
  sel(
    'collection',
    [
      ['', '全部系列'],
      ...groups
        .map((x, i) => [x, captions[i] + ' · ' + x])
        .filter(([x]) => page !== 'talents' || groups.indexOf(x) < 4),
    ],
    filter,
    'aria-label="系列"',
  ) +
  sel(
    'tier',
    [
      ['', '所有世代'],
      ...Array.from(new Set(s.rows.map((r) => r.g)))
        .sort((a, b) => a - b)
        .map((g) => [g, gen(g)]),
    ],
    tier,
    'aria-label="世代"',
  ) +
  input('query', escQuery(), 'type="search" placeholder="搜索名称、种族或 ID" aria-label="搜索"') +
  '</div>'
function escQuery() {
  return query
}
function catalogPage() {
  const notes = {
    talents: '宠物可组合 15 项天赋，其他款式可组合 13 项。按种族或指定世代的款式设置，已铸造资产同步生效。',
    store: '农作物和畜产品回购后自动入库并上架。'+(s.world.wishLimits?'补充许愿池时，选择对应款式的「库存」。已入库的 NFT 无需上架即可参与后续许愿。':''),
  }
  const actions =
    page === 'talents'
        ? btn('race', icon('star') + '种族天赋', 'primary')
        : btn('budget', icon('coins') + '分类回购预算', 'primary')
  return (
    title(pages[page][1], notes[page], actions) +
    (page === 'talents' ? presetBar() : '') +
    '<section class="panel">' +
    rowFilters() +
    '<div id="rows">' +
    rowsHTML() +
    '</div></section>'
  )
}
function rowsHTML() {
  const list = s.rows.filter(
    (r) =>
      (!filter || r.collection === filter) &&
      (!tier || String(r.g) === tier) &&
      (page !== 'talents' || r.c < 4) &&
      ll(full(r) + r.name + (r.c === 0 ? raceLabel(r.variant) : '')).includes(ll(query.trim())),
  )
  const titles = {
    talents: ['款式', '世代', '种族或类别', '当前天赋', '来源', '操作'],
    store: ['款式', '世代', '售价 · SEED', '回购 · SEED', '库存 / 在售', '操作'],
    metadata: ['款式', '系列', '世代', '当前预览', '操作'],
  }
  if (!list.length) return '<div class="loading">没有符合条件的款式</div>'
  return table(
    titles[page],
    list
      .map((r) => {
        const item = btn('linkedAsset',asset(r),'flat hub-row',r.key),
          g = tag(gen(r.g), r.g === 1 ? '' : 'dark'),
          category = kindNames[r.c],
          p = r.price
        const active = Object.entries(current(s, r))
          .filter(([, v]) => Number(v))
          .map(([field, v]) => describe(field, v))
        const button = (method, text) => btn(method, text, 'mini', r.key)
        const stock = (obj) => num(Object.values(obj).reduce((a, v) => a + BigInt(v), 0n))
        if (page === 'talents')
          return tr([
            item,
            g,
            r.c === 0 ? raceLabel(r.variant) : category,
            active.join('<br>') || '无加成',
            sourceTag(r),
            button('talent', '调整') + ' ' + button('info', '详情'),
          ])
        const pool=poolPrices(s,r)
        if(page==='store'&&pool)
          return tr([item,g,pool.buy,pool.sell,num(pool.stock)+' 份 · 浮动报价',button('price','商品池详情')+' '+button('stock','库存')])
        if (page === 'store')
          return tr([
            item,
            g,
            fmt(p.sale),
            fmt(p.buyback) + ' ' + tag(flag(p.enabled), p.enabled ? '' : 'grey'),
            stock(r.inventory) + ' / ' + stock(r.listed),
            button('price', breedTerms(r)?'券定价':'定价') + ' ' + button('stock', '库存') +
              (breedTerms(r)?' '+button('animalTerms','活体收购'):''),
          ])
        return tr([
          item,
          nameOf(r.collection),
          g,
          active.join('<br>') || category,
          button('metadataOne', '核对 JSON'),
        ])
      })
      .join(''),
  )
}
const hexColor=rgb=>'#'+rgb.toString(16).padStart(6,'0').toUpperCase()
const paletteText=rows=>rows.map(([c,w])=>(c?hexColor(c):'原色')+' '+pct(w)).join(' · ')
function paletteEditor(r){
  const id=Number(r.variant), before=s.palettes[id], rev=s.balanceRevision
  const rows=structuredClone(before)
  const allowed=!live||s.owners.Homestead===s.account
  const content=notice('仅影响此物种之后发起的侦察。保留原色，可再配置 7 种颜色。设为 0% 可暂停出现。金色闪光独立抽取。')+
    '<div id="coatRows"></div><p id="coatTotal" aria-live="polite"></p>'+
    '<button type="button" id="moreCoats" class="mini">＋ 新增颜色</button>'
  const read=()=>rows.map((row,i)=>{
    const n=value('chance'+i)
    if(!/^\d+(?:\.\d{1,2})?$/.test(n))throw Error('请输入百分数，最多保留两位小数')
    return [i?parseInt(value('shade'+i).slice(1),16):0,Math.round(Number(n)*100)]
  })
  const preview=()=>{
    const el=$('#coatTotal')
    try{
      const list=read()
      list.forEach(([rgb],i)=>{if(i)$('#rgb'+i).textContent=hexColor(rgb)})
      packPalette(list)
      el.textContent='合计 100% · '+list.filter(x=>x[1]).length+' 种可出现'
    }catch(e){el.textContent=e.message}
  }
  const paint=()=>{
    $('#coatRows').innerHTML=rows.map(([rgb,w],i)=>'<div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center;margin:10px 0">'+
      (i?'<label><span id="rgb'+i+'">'+hexColor(rgb)+'</span>'+input('shade'+i,hexColor(rgb),'type="color" style="padding:2px;height:38px;width:100%"')+'</label>':'<b>原色</b>')+
      field('chance'+i,'概率 %',w/100,'inputmode="decimal"')+
      (i&&allowed?'<button type="button" class="mini" data-drop="'+i+'">移除</button>':'')+'</div>').join('')
    $('#moreCoats').hidden=!allowed||rows.length>=8
    for(const el of $('#coatRows').querySelectorAll('input')){el.disabled=!allowed;el.oninput=preview}
    for(const el of $('#coatRows').querySelectorAll('[data-drop]'))el.onclick=()=>{rows.splice(0,rows.length,...read());rows.splice(+el.dataset.drop,1);paint()}
    preview()
  }
  const title=r.zh+' · 物种颜色'
  if(allowed)editor(title,content,()=>{
    const next=read(), args=packPalette(next)
    if(rev!==s.balanceRevision)throw Error('参数已更新，请重新载入')
    if(paletteText(before)===paletteText(next))throw Error('数值没有变化')
    return formOp('FarmBalance','setPalette',[id,...args,rev],title,[['颜色分布',paletteText(before),paletteText(next)]],{key:r.key,impact:'已有个体与进行中的侦察保留原配色。'})
  })
  else show(title,content)
  $('#moreCoats').onclick=()=>{
    if(rows.length>=8)return
    try{rows.splice(0,rows.length,...read());rows.push([[0x8943ee,0xfb5fb3,0x99e4fa,0xff6d31].find(c=>!rows.some(([x])=>x===c))||0x555555,0]);paint()}catch{preview()}
  }
  paint()
}
function syncPetPreview(){
  const entries={}
  for(const r of s.rows.filter(r=>r.c===3&&r.g===1)){
    const values=current(s,r)
    entries[r.id]={palette:s.palettes[r.id],talents:allFields.flatMap((k,i)=>values[k]?[{name:talentNames[i],bps:Number(values[k])}]:[])}
  }
  localStorage.setItem('blockshire:pet-design:2',JSON.stringify(entries))
  localStorage.setItem('blockshire:pet-tuning:2',JSON.stringify(s.world.petTuning))
}
async function petDetails(r,token) {
  if(r?.c!==3)return
  const session=live, snapshot=s, at={blockTag:s.block}
  const tune=s.world.petTuning, values=current(s,r)
  const active=allFields.filter(k=>values[k])
  const bands=[0,tune[13],tune[14],1000], number=x=>(x/1000).toFixed(3)
  const actual=(k,x)=>pct(Math.min(65535,Math.floor(values[k]*(1000+x)/1000)))
  const guide=table(['潜力','概率','Talent Value','实际加成范围'],['B','A','S'].map((g,i)=>
    tr([g,pct(tune[i]),number(bands[i])+'–'+number(bands[i+1]-1),active.map(k=>effects[allFields.indexOf(k)]+' '+actual(k,bands[i])+'–'+actual(k,bands[i+1]-1)).join(' · ')||'无'])).join(''))
  const ids=(r.tokens||[]).map(String)
  if(!session||!ids.length)return show('个体属性 · '+r.zh,guide+
    notice('每项加成 = 该项基础值 × (1 + Talent Value)，结算向下取整至基点。各档内高值更稀有。金色闪光 '+pct(tune[12])+'。')+
    notice(paletteText(s.palettes[r.variant]))+
    notice(session?'暂无存续个体。':'连接已部署轮次后可按 Token ID 核对驯服者、物种序号、出生刻、个体属性和装配状态。'))
  const id=token||ids[0]
  if(!ids.includes(id))return
  const {Wildlife,Habitat}=session.contracts
  const [owner,pet,profile,{individual}]=await Promise.all([Wildlife.ownerOf(id,at),Wildlife.pets(id,at),
    Habitat.individual(id,at),import('./play/pet-profile.mjs?v=tv1')])
  const team=await Habitat.equipped(owner,at)
  if(live!==session||s!==snapshot||page!=='nfts')return
  const x=individual(profile.appearance,profile.talentValue)
  show('个体属性 · '+r.zh,label('Token ID',sel('petId',ids.map(k=>[k,'#'+k]),id))+
    dl([['持有人',esc(owner)],['状态',team.some(p=>String(p.id)===id)?'已装配':'未装配'],
      ['物种内序号',String(profile.serial)],['原始驯服者',profile.caught?esc(pet.tamer):'直接发行'],
      ['出生游戏刻',String(pet.born)],['性别 · 性格 · 体型',[x.gender,x.personality,x.size].join(' · ')],
      ['色彩',x.color+(x.shimmer?' · Shimmer':'')],['潜力',x.potential],['Talent Value',number(Number(profile.talentValue))],...active.map(k=>[effects[allFields.indexOf(k)],actual(k,Number(profile.talentValue))])])+guide)
  F('petId').onchange=()=>petDetails(r,value('petId')).catch(e=>notify(e.message))
}
function info(r) {
  const b = current(s, r)
  show(
    full(r),
    asset(r, true) +
      '<hr>' +
      dl([
        ['标准', unique(r.c) ? 'ERC-721' : 'ERC-1155'],
        ...(unique(r.c) ? [] : [['类型 ID', r.id]]),
        ['世代', gen(r.g)],
        ['类别', kindNames[r.c]],
        ...(r.c === 0 ? [['种族', raceLabel(r.variant)]] : []),
        ...(r.c === 2 ? [['气候', masks.climates[r.climate]]] : []),
        ['累计铸造', r.issued],
        ['当前存量', r.supply],
        ...(unique(r.c) ? [['Token ID', (r.tokens || []).join(', ') || '暂无']] : []),
        ...(r.c===0&&r.tokens?.length&&s.equippedCharacters?
          [['装配历史',r.tokens.map(id=>'#'+id+(s.equippedCharacters[id]?' 曾装配':' 从未装配')).join(' · ')],
           ['命名状态',r.tokens.map(id=>'#'+id+' '+(s.characterNames[id]?'Named · '+s.characterNames[id]+' · Renamed Yes':'Unnamed · Renamed No')).join(' · ')]]:[]),
      ]) +
      '<hr>' +
      (r.g === 1 ? presetFacts(r) + '<hr>' : r.c===3 ? dl(spawnFacts(s.spawnRules[r.variant],farmFood)) : '') +
      (r.c < 4
        ? table(
            ['天赋', '来源', '生效值'],
            allFields
              .map((k, i) =>
                !supports(r.c, i)
                  ? ''
                  : tr([
                      effects[i],
                      Object.hasOwn(r.over, k)
                        ? '款式设置'
                        : r.c === 0 && Object.hasOwn(s.race[r.variant] || {}, k)
                          ? '种族设置'
                          : '登记初值',
                      pct(b[k]),
                    ]),
              )
              .join(''),
          )
        : notice('发行来源 · ' + (r.g === 1 ? tip(r) : 'MintController 自定义配方'))) +
      '<div class="tools" style="margin-top:16px">' +
      (page === 'nfts' ? '' : btn('linkedAsset','管理此款','primary',r.key)) +
      (r.c < 4 ? btn('talent', '调整天赋', '', r.key) : '') +
      (r.c === 3 ? btn('spawnRule','侦察条件','',r.key) : '') +
      btn('price', '商城定价', '', r.key) +
      btn('stock', '库存管理', '', r.key) +
      btn('metadataOne', '核对 JSON', '', r.key) +
      '</div>',
  )
}
function formOp(target, method, args, title, diff, more = {}) {
  return { target, method, args, title, diff, block: s.block, ...more }
}
let op, approved, back, operatingTicket
async function review(next, restore) {
  const active = live,
    ticket = nonce
  if (pending) return
  pending = true
  try {
    // Public practice catalogs can predate new RoundPolicy setters. Validate the same
    // widths in sandbox previews, without adding a method to a wallet's ABI.
    const abi = new Interface(next.target==='DesignCatalog'?data.designCatalog.abi:isBoutique(next.target)?data[next.target.toLowerCase()].abi:next.target==='UnlockCatalog'?unlockAbi:next.target==='GameSessions'?gameSessionAbi:next.target==='VillageEconomy'?villageAbi:next.target==='FarmRoster'?rosterAbi:next.target==='PaidDraw'?drawAbi:next.target==='WishingPool'?wishingAbi:data.abi[next.target])
    const preview = !live && next.target==='OfficialStore' && next.method==='setAnimalTerms' && !abi.hasFunction(next.method)
      ? new Interface(['function setAnimalTerms(uint8,uint16[4],uint16,uint32,uint64)'])
      : !live && next.target === 'RoundPolicy' && ['setWishLimits','setMaxLifespan'].includes(next.method) &&
      !abi.hasFunction(next.method) ? new Interface(['function setWishLimits(uint32,uint32,uint64)','function setMaxLifespan(uint256,uint32,uint64)']) : abi
    preview.encodeFunctionData(next.method, next.args)
    if (live) dialog.querySelector('.err').textContent = '正在核对权限并模拟交易…'
    const tx = live ? await live.prepare(next) : null
    if (active !== live || ticket !== nonce || !dialog.open) return
    dialog.querySelector('.err').textContent = ''
    op = next
    operatingTicket=previewTicket(window.BS,s)
    approved = tx
    back = restore
    const rows = op.diff.map(([k, a, b]) => tr([esc(k), esc(a), esc(b)])).join('')
    const more = tx
      ? dl([
          ['网络', live.manifest.chainId],
          ['签名钱包', s.account],
          ['目标合约', tx.to],
          ['方法选择器', tx.data.slice(0, 10)],
          ['随交易发送的 ETH', '0（另付网络费）'],
          ['预估 Gas', tx.gas],
        ]) +
        '<details><summary>交易数据</summary><pre>' +
        esc(tx.data) +
        '</pre></details>'
      : ''
    show(
      '变更预览',
      notice(
        live
          ? '已通过链上模拟。请核对目标、影响范围和钱包中的交易内容。'
          : '仅在当前沙盒模拟。不会请求签名或写入区块链。',
        true,
      ) +
        '<h2>' +
        esc(op.title) +
        '</h2><p class="sub">' +
        esc(op.target + '.' + op.method) +
        '</p><hr>' +
        table(['变更项', '当前', '提交后'], rows, 'diff') +
        (operatingTicket&&updatesOperating(op)?notice('确认后将把农牧参数同步至本机 Editor 和 Studio 预览。其他页面有更新时保留原快照。'): '') +
        (op.impact ? notice(esc(op.impact), op.warning || op.method === 'burnProduce') : '') +
        more +
        '<details><summary>完整参数</summary><pre>' +
        esc(readable(op.args)) +
        '</pre></details>',
      'confirm',
      op.method === 'burnProduce'
        ? (live ? '前往钱包确认销毁' : '在沙盒销毁')
        : (live ? '前往钱包确认' : '应用到沙盒'),
      btn('back', '返回修改'),
      op.method === 'burnProduce' ? 'danger' : 'primary',
    )
  } finally {
    pending = false
  }
}
function updatesOperating(action){
  return ['setRegrowth','setCropRule','setCropCare','setAnimalTerms','setAnimalCare','setFeederPrice','setBreedRule','setMaxLifespan',
    'setProductionRates','setRenameFee','setStarterCounts','setExpansion','setDurability'].includes(action.method)||
    (['setBudgetChecked','setPriceChecked'].includes(action.method)&&[6,13].includes(Number(action.args[0])))
}
async function confirm() {
  if (!op || pending) return
  const session = live,
    action = op
  let hash = ''
  pending = true
  const buttons = $$('#dialog button')
  buttons.forEach((b) => (b.disabled = true))
  try {
    if (session) {
      hash = await session.send(action, approved, (h) => {
        hash = h
        if (live === session && dialog.open) dialog.querySelector('.err').textContent = '等待确认 · ' + h
      })
      if (session !== live) return
      const next = await session.reload()
      if (session !== live) return
      if(action.target==='DesignCatalog')confirmed(action.args,next.designCatalog)
      if(isBoutique(action.target)&&action.method==='configure'){
        const [id,price,cap,active]=action.args
        const v=asOffer(await session.contracts[action.target].listings(id,{blockTag:next.block}))
        if(session!==live)return
        if(v.price!==price||v.cap!==cap||v.active!==active)throw Error('未读回一致的商品上架信息，请核对交易。')
        action.confirmedOffer=v
      }else if(isBoutique(action.target)){
        const [recipient,item,quantity]=action.args
        if(!next.history.some(e=>e.tx===hash&&e.contract===action.target&&e.event==='TransferSingle'&&
          e.operator===session.account&&e.recipient===recipient&&e.item===item&&e.quantity===quantity))
          throw Error('未读回与本次商品铸造一致的发行记录，请核对交易收据')
      }
      if(['withdraw','withdraw721','withdraw1155'].includes(action.method)&&
        !next.history.some(e=>e.tx===hash&&e.contract===action.target&&['Withdrawn','AssetWithdrawn'].includes(e.event)))
        throw Error('未读回对应资产提取事件，请核对交易收据')
      if(action.target==='MonetaryPolicy'&&action.method!=='settle'&&!next.history.some(e=>e.tx===hash&&e.contract==='MonetaryPolicy'))
        throw Error('未读回财政操作事件，请核对交易收据')
      if(action.target==='GameSessions'){
        policyReadback(action.args,next.gameSessionPolicy)
        if(!next.history.some(e=>e.contract==='GameSessions'&&e.event==='PolicyChanged'&&e.tx===hash))
          throw Error('未读回会话规则变更事件，请核对交易收据')
      }
      if(action.target==='VillageEconomy'){
        const v=next.fiscal?.village,[id]=action.args
        const event={setDemandRules:'DemandRulesChanged',setBeerRules:'BeerRulesChanged',setVitalityRules:'VitalityChanged',setMeal:'MealChanged',setSeasonRule:'SeasonChanged',setWeights:'WeightsChanged'}[action.method]
        const actual=action.method==='setDemandRules'?v?.demandRules?.values:action.method==='setBeerRules'?v?.beer?.values:action.method==='setVitalityRules'?v?.vitality?.values:action.method==='setWeights'?v?.weights:action.method==='setMeal'?v?.menu[id]?.values:next.fiscal?.pools[id]?.cycle?.values
        const expected=action.method==='setDemandRules'?action.args.slice(0,2):action.method==='setBeerRules'?action.args.slice(0,4):['setVitalityRules','setWeights'].includes(action.method)?id:action.args.slice(1,-1).flat()
        if(String(actual)!==String(expected)||!next.history.some(e=>e.tx===hash&&e.contract===action.target&&e.event===event))
          throw Error('村庄设置与本次变更不符，请核对交易收据')
      }
      if(action.method==='setKitchen'&&String(next.fiscal?.kitchen)!==String(action.args))
        throw Error('酒馆配方已变化，请核对交易收据')
      if(action.method==='setRegrowth'&&String(next.regrowth[action.args[0]])!==String(action.args.slice(1)))
        throw Error('采收规则已变化，请核对交易收据')
      if(action.target==='PaidDraw'){
        const [id,,price,supply,weights]=action.args
        if(action.method==='setRenameFee'&&next.renameFee!==renameValue(id))throw Error('请核对改名费用与本次交易收据')
        if(action.method==='openBatch'&&(next.batch?.id!==action.priorBatch+1||next.batch.category!==id||
          next.batch.currency!==action.currency||String(next.batch.weights)!==String(weights)||
          next.batch.supply!==supply||parseUnits(next.batch.price,action.currency==='SEED'?18:6)!==BigInt(price)))
          throw Error('抽卡批次已变化，请核对交易收据')
        if(action.method==='setWeights'&&String(next.starterWeights[id-1])!==String(action.args[1]))
          throw Error('首抽权重已变化，请核对交易收据')
        if(action.method==='closeBatch'&&next.batch?.id===id&&next.batch.open)
          throw Error('批次仍在开放，请核对交易收据')
      }
      if(action.target==='UnlockCatalog'){
        action.unlockResult=await verifyUnlock(session.contracts,next,hash,action)
        if(session!==live)return
      }
      if(action.method==='grantUnlock'){
        action.grantResult=await verifyFarmUnlock(session.contracts,next,hash,action.args)
        if(session!==live)return
      }
      if(action.method==='setLimits'&&String(next.farmLimits)!==String(action.args))
        throw Error('读回的装配上限与提交内容不符，请核对交易记录')
      if(action.method==='nameFarm'&&next.rows.find(r=>r.key===action.key)?.mapName!==action.args[1])
        throw Error('读回的地图名称与提交内容不符，请核对交易记录')
      if (action.method==='setAnimalTerms') {
        const [i,rates,units,budget,version]=action.args
        const terms=next.animalTerms?.[i]
        if (!terms || BigInt(terms.version)<=BigInt(version)) throw Error('未读回动物收购新版本，请核对交易收据')
        if (BigInt(terms.version)===BigInt(version)+1n &&
          (terms.units!==units || terms.budget!==budget || terms.rates.some((v,j)=>v!==rates[j])))
          throw Error('读回的动物收购参数与交易不符，请核对交易收据')
      }
      if (action.method === 'burnProduce') {
        const row = next.rows.find(x => x.key === action.key)
        await verifyStock(session, next.block, row, action.args[0])
        if (session !== live) return
      }
      if (action.method === 'setImageURI') {
        const [collection,id,url]=action.args
        const saved=await session.contracts.Genesis.imageURI(collection,id,{blockTag:next.block})
        if (session !== live) return
        if (saved!==url || next.imageUris[action.collection+'/'+id]!==url)
          throw Error('单件图片事件或地址与预览不一致，请核对收据')
      }
      s = next
    } else {
      if(isBoutique(action.target)&&action.method==='configure'){
        const [id,price,cap,active]=action.args,bs=window.BS
        if(!bs?.writable||!bs.saveBoutique)throw Error('请先开启本地工具箱存储。')
        const sold=bs.read('boutique',String(id))?.sold??0
        await bs.saveBoutique(String(id),{price,cap,sold,active},action.offerRevision)
        s.history.unshift({contract:action.target,event:action.title,detail:readable(action.diff),time:new Date().toLocaleTimeString()})
      }else if(action.target==='GameSessions'){
        const current=s.gameSessionPolicy??defaultPolicy
        policyChange(current,action.args)
        s.gameSessionPolicy=action.args.with(5,current[5]+1n)
        s.history.unshift({contract:action.target,event:action.title,detail:readable(action.diff),time:new Date().toLocaleTimeString()})
      }else applyDemo(s, action)
      const record = s.history[0]
      record.method = action.method
      if (action.row) record.key = action.row.key
      if (action.method==='editRaceChecked') record.race = action.args[0]
      if (action.method==='setBaseURI') record.collection = action.collection
      if (action.method==='setBudgetChecked') record.category = action.args[0]
      if (action.method==='setQuestTerms') record.key = s.rows.find(x=>x.c>=4 && x.id===String(action.args[0] || 7002))?.key
    }
    if (page === 'nfts' && action.row && find(action.row.key)) selectHub(action.row)
    op = null
    dialog.close()
    render()
    let synced=action.target==='DesignCatalog'?catalogNext(action.args[0]):''
    if(session&&action.target==='DesignCatalog'){
      const [kind,id,base,name,pixels]=action.args
      try{await shareConfirmed({kind,id,base,name,pixels})}catch{synced+=' · 本机预览未覆盖，请核对草稿。'}
    }
    if(isBoutique(action.target)&&action.method==='configure'){
      synced=' · 商品已同步到本浏览器的 Editor 与 NFT Studio'
      if(session)try{
        await window.BS.saveBoutique(String(action.args[0]),action.confirmedOffer,action.offerRevision)
      }catch{synced=' · 本机预览未同步，请核对工具箱中的较新版本'}
    }
    if(action.target==='UnlockCatalog'){
      synced=' · '+action.unlockResult
      if(action.method!=='grant'){
        try{
          await publishUnlocks(session.contracts.UnlockCatalog,{blockTag:s.block},()=>session===live)
          synced+=' · 已同步至本机 Editor 和 NFT Studio'
        }catch{synced+=' · 链上已确认，请在解锁管理中重新同步工具箱'}
        if(session!==live)return
      }
    }
    if(action.method==='grantUnlock')synced=' · '+action.grantResult
    if(action.target==='PaidDraw'&&action.method!=='setRenameFee'&&s.batch&&window.BS?.writable&&window.BS.saveDraw){
      try{
        await window.BS.saveDraw(previewBatch(s),action.drawRevision)
        synced=' · 已同步到本浏览器的 Editor 和 Studio'
      } catch {synced=' · 抽卡预览未同步，请回到发行管理重新同步'}
    }
    if(action.target==='FarmRoster'&&action.method!=='setRegrowth'||action.row?.c===2&&action.method==='registerPropertyWithBonuses'){
      const bs=window.BS
      if(bs?.writable&&bs.saveFarms){
        try{
          await bs.saveFarms(mapCatalog(s,bs.read('farms'),farmPoint),action.farmRevision)
          synced=' · 已同步到本浏览器的 Editor 和 Studio'
        }catch{synced=' · 请在「地图配置」中核对并同步工具箱'}
      }
    }
    if(['setPetTuning','setPalette','setEquipLimit'].includes(action.method)||(action.method==='editDesignChecked'&&Number(action.args[0])===3)){
      try{
        const {resizeParty}=await import('../toolbox/pet-rules.mjs?v=estate4')
        syncPetPreview()
        resizeParty(s.world.equipLimit[0])
        synced=' · 已同步本浏览器预览'
      }catch{synced=' · 预览未同步，请使用参数页同步按钮'}
    }
    if(updatesOperating(action)&&window.BS?.saveOperating&&window.BS?.writable){
      try{
        const updated=await syncOperating(window.BS,s,operatingTicket)
        if(session!==live)return
        if(updated)refreshQueued=true
        synced+=updated?' · 已同步至本机 Editor 和 Studio':' · 请核对「同步到工具箱」中的差异'
      }catch{synced+=' · 预览未覆盖，请通过「同步到工具箱」核对'}
    }
    notify((hash ? '已确认 · ' + hash : '已更新沙盒')+synced)
  } catch (e) {
    if (session !== live) {
      if (hash) notify('请核对交易状态 · ' + hash)
      return
    }
    if (hash) {
      op = null
      show(
        '已发送交易',
        notice('请先核对交易状态，避免重复提交。交易哈希 ' + esc(hash), true) + esc(explain(e)),
      )
      return
    }
    throw e
  } finally {
    pending = false
    buttons.forEach((b) => (b.disabled = false))
    flushWorkspace()
  }
}
let submit
function editor(title, html, build, cta = '预览更改') {
  show(title, html, 'submit', cta)
  submit = async () => {
    const next = await build()
    if (!next) return
    const nodes = Array.from(dialog.childNodes),
      pos = dialog.scrollTop
    await review(next, () => {
      dialog.replaceChildren(...nodes)
      dialog.scrollTop = pos
    })
  }
}
const categorySelect = (selected, arr = managed) =>
  sel(
    'category',
    arr.map((c) => [c, kindNames[c]]),
    selected,
  )
function edition(register = false, c = managed.find((x) => collections(x) === (page === 'nfts' ? find(hub.selected)?.collection : filter)) ?? 0) {
  const g = s.latest[c],
    e = s.editions[c + '-' + g],
    n = String(e.registered)
  let html =
    (find(hub.selected)?.collection==='Farm' ? notice('生产物资按创世名册登记。可在下方选择其他系列，管理世代或新增款式。') : '') +
    label('系列', categorySelect(c)) +
    '<hr>' +
    dl([
      ['当前世代', gen(g)],
      ['已登记 / 款式容量', n + ' / ' + e.quantity],
    ]) +
    '<hr>'
  if (register) {
    if (g === 1 || BigInt(n) >= BigInt(e.quantity)) {
      show(
        '新增款式',
        html + notice('请先开启后续世代并设置可登记的款式数。创世名册由初始配置确定。'),
        'edition',
        '设置世代与容量',
        '',
        'primary',
      )
      F('category').onchange = () => edition(true, +value('category'))
      return
    }
    const ids = s.rows
      .filter((r) => visible(r, c) && (![0, 3].includes(c) || r.g === g))
      .map((r) => BigInt(r.id))
    const suggested = String(
      ids.reduce((m, v) => (m > v ? m : v), [1, 2].includes(c) ? 2n : c === 9 ? 7006n : c === 3 ? 0n : -1n) +
        1n,
    )
    html += notice('先在设计目录登记相应编号和模板，再在此配置加成。后续发行沿用本系列铸造设置。')
    html += grid(
      field('id', c === 0 ? '款式 ID' : '预计分配 ID', suggested, c === 0 ? '' : 'disabled') +
        (c === 0
          ? label(
              '种族',
              sel(
                'variant',
                raceChoices(),
                0,
              ),
            )
          : c === 2
            ? label(
                '气候',
                sel(
                  'variant',
                  [
                    [1, '平原'],
                    [2, '海岸'],
                    [3, '高地'],
                  ],
                  1,
                ),
              )
            : c === 3
              ? label(
                  '物种',
                  sel(
                    'variant',
                    s.rows.filter((r) => r.c === 3 && r.g === 1).map((r) => [r.id, r.zh]),
                    1,
                  ),
                )
              : ''),
    )
    if (c !== 9)
      html +=
        '<h3>初始加成 · 基点</h3>' +
        grid(
          effects
            .slice(0, c === 3 ? 1 : 6)
            .map((t, i) => field('effect' + i, t, 0))
            .join(''),
        )
    editor(
      '新增款式',
      html +
        '<p class="sub">登记后默认关闭公开铸造。可在对应款式内追加天赋并配置铸造条件。'+
        (s.world.wishLimits?'新款默认售价为 1,000 SEED，回购关闭。投放前请核对官方定价。':'')+'</p>',
      () => {
        const id = amount(value('id')),
          variant = F('variant') ? +value('variant') : 0,
          b = zeros()
        if (find(uid(c, g, id))) throw Error('该款式已登记')
        bonusFields.forEach((k, i) => {
          if (F('effect' + i)) b[k] = Number(decimal(value('effect' + i), 16))
        })
        const definition=requiredEdition(catalogRows(),c,g,id,variant)
        const row = design(c, g, id, b, c === 2 ? 0 : variant, { climate: c === 2 ? variant : 0, name:definition.name, zh:definition.name, raceLabel:c===0?raceLabel(variant):undefined })
        const [target, method, args] =
          c === 0
            ? ['AttributeRegistry', 'registerCharacter', [g, id, variant, b]]
            : c === 3
              ? ['AttributeRegistry', 'registerPet', [g, variant, b.growth]]
              : c === 9
                ? ['AttributeRegistry', 'registerItem', [g]]
                : ['Homestead', 'registerPropertyWithBonuses', [c, g, variant, b]]
        return formOp(
          target,
          method,
          args,
          '登记 ' + full(row),
          [
            ['已登记款式', n, String(BigInt(n) + 1n)],
            ['初值', '—', readable(b)],
            [
              '种族 / 气候 / 物种',
              '—',
              c === 0 ? raceLabel(variant) : c === 2 ? masks.climates[variant] : variant || '—',
            ],
          ],
          { row, farmRevision:window.BS?.version?.('farms') },
        )
      },
    )
  } else {
    editor(
      '世代与容量',
      html +
        grid(
          label(
            '管理操作',
            sel('kind', [[0, '开启新一代'], ...(g > 1 ? [[1, '调整当前世代容量']] : [])], 0),
          ) + field('quantity', '新世代编号', g + 1),
        ) +
        '<hr>' +
        notice('世代只能向前推进。新代容量从 0 开始，需再设置款式数。原有已启用配方继续生效。', true),
      () => {
        const change = +value('kind'),
          v = decimal(value('quantity'), change ? 64 : 32)
        if (change ? BigInt(v) < BigInt(n) : Number(v) <= g)
          throw Error('新代须大于当前代，容量不可低于登记数')
        return formOp(
          'AttributeRegistry',
          change ? 'setDesignCapacity' : 'setGeneration',
          [c, v],
          kindNames[c] + ' · ' + (change ? '调整容量' : '开启新代'),
          [[change ? '款式容量' : '世代', change ? e.quantity : gen(g), v]],
          { impact: change ? '本次调整只影响剩余可登记名额。' : '不可回退。旧代将不能再登记新款。' },
        )
      },
    )
    F('kind').onchange = () => {
      const el = F('quantity')
      el.parentNode.firstChild.textContent = +value('kind') ? '本代款式容量' : '新世代编号'
      el.value = +value('kind') ? e.quantity : g + 1
    }
  }
  F('category').onchange = () => edition(register, +value('category'))
}
function talent(r = null, race = 0, i = 0) {
  const all = !r,
    k = allFields[i],
    o = all ? s.race[race] || {} : r.over
  const list = all ? s.rows.filter((t) => t.c === 0 && t.variant === race) : [r]
  const targets = list.filter((t) => !all || !Object.hasOwn(t.over, k))
  const total = sum(targets, 'supply')
  const fallback = all ? undefined : ((r.c === 0 ? s.race[r.variant]?.[k] : null) ?? r.base[k])
  const origin = Object.hasOwn(o, k) ? pct(o[k]) : all ? '沿用各款初值' : pct(fallback) + ' · 继承'
  const body =
    (all
      ? label(
          '种族 · 包含未来世代',
          sel(
            'race',
            raceChoices(),
            race,
          ),
        )
      : asset(r, true)) +
    '<hr>' +
    label(
      '天赋类型',
      sel(
        'effect',
        effects.flatMap((t, n) => (supports(r?.c, n) ? [[n, t]] : [])),
        i,
      ),
    ) +
    '<hr>' +
    dl([
      ['结算规则', hints[i]],
      ['当前设置', origin],
      ['受影响款式', targets.length + ' / ' + list.length],
      ['涉及世代', [...new Set(targets.map((t) => gen(t.g)))].join('、') || '无'],
      ['涉及现有 NFT', num(total) + ' 份'],
      ['天赋版本', s.rev],
    ]) +
    '<hr>' +
    grid(
      label(
        '操作',
        sel('mode', [
          ['set', '设置或追加'],
          ['off', '停用 · 显式为零'],
          ['clear', '清除设置并恢复继承'],
        ]),
      ) + field('bps', r?.c===3?'本物种基础值 · 100 基点 = 1%':'加成基点 · 100 = 1%', o[k] ?? fallback ?? 0),
    ) +
    '<p id="effectHint" class="hint"></p><hr>' +
    notice(r?.c===3?'每种加成独立设置基础值。更换类型时先停用旧项，再设置新项。追加会保留其他加成。':all ? '单款已覆盖同项的角色保留原设置。' : '仅调整这一项。同款已铸造的所有副本同步生效。') +
    '<h3>影响预览</h3><div id="affected"></div>'
  const calc = () => {
    const mode = value('mode'),
      bps = mode === 'set' ? Number(decimal(value('bps'), 16)) : 0
    if ((i === 7 || i === 11) && bps > 10000) throw Error('不能超过 10000 基点')
    const diff = list.map((t) => [
      full(t),
      pct(current(s, t)[k]),
      all && Object.hasOwn(t.over, k)
        ? '保留单款覆盖'
        : pct(mode === 'clear' ? (all ? t.base[k] : fallback) : bps),
    ])
    return { mode, bps, diff }
  }
  editor(all ? '种族天赋' : '调整款式天赋', body, () => {
    const { mode, bps, diff } = calc()
    const args = [...(all ? [race] : identity(r)), effectIds[i], bps, mode !== 'clear', s.rev]
    return formOp(
      'TalentBook',
      all ? 'editRaceChecked' : 'editDesignChecked',
      args,
      (all ? raceLabel(race) : full(r)) + ' · ' + effects[i],
      [['设置', origin, mode === 'clear' ? '恢复继承' : pct(bps)], ...diff],
      {
        key: r?.key,
        impact:
          '涉及 ' +
          targets.length +
          ' 款、' +
          num(total) +
          ' 份现有资产。' +
          (all ? '单款覆盖优先，未来同族也继承此项。' : '其他款式保持不变。') +
          '已播种地块沿用播种版本计算被动生长。',
      },
    )
  })
  const update = () => {
    F('bps').disabled = value('mode') !== 'set'
    try {
      const { mode, bps, diff } = calc()
      $('#effectHint').textContent = mode === 'clear' ? '恢复上一层设置' : '新加成 ' + pct(bps)
      $('#affected').innerHTML = table(
        ['款式', '当前', '调整后'],
        diff.map((a) => tr(a.map(esc))).join(''),
        'diff',
      )
    } catch {
      $('#effectHint').textContent =
        i === 7 || i === 11 ? '请输入 0 到 10000 的整数' : '请输入 0 到 65535 的整数'
      $('#affected').innerHTML = ''
    }
  }
  if (all) F('race').onchange = () => talent(null, +value('race'), i)
  F('effect').onchange = () => talent(r, race, +value('effect'))
  F('bps').oninput = update
  F('mode').onchange = update
  update()
}
const ingredientAsset = (a) => ['Seed', ...groups].find((k) => ll(addresses()[k]) === ll(a))
function addIngredient(part) {
  if ($$('.part').length >= 16) throw Error('最多 16 项')
  const name = part ? ingredientAsset(part.asset) : 'Seed'
  const div = document.createElement('div')
  div.className = 'part grid'
  div.innerHTML =
    label(
      '支付资产',
      sel(
        'pay',
        ['Seed', ...groups].map((x) => [x, x === 'Seed' ? 'SEED' : nameOf(x) + ' · ' + x]),
        name,
      ),
    ) +
    field('payid', 'Token ID', part?.id ?? 0) +
    field('amount', '每份数量', part ? (name === 'Seed' ? units(part.amount) : part.amount) : 1) +
    btn('remove', '删除材料', 'flat') +
    '<hr class="wide">'
  $('#parts').append(div)
  const sync = () => {
    const n = div.querySelector('select').value,
      id = div.querySelector('[name=payid]'),
      v = div.querySelector('[name=amount]')
    id.disabled = n === 'Seed'
    if (id.disabled) id.value = 0
    v.disabled = ['GenesisCharacters','Houses','Farms','Wildlife'].includes(n)
    if (v.disabled) v.value = 1
  }
  div.querySelector('select').onchange = sync
  sync()
}
// Ignore slow detail reads if the dashboard has moved to a different wallet,
// catalog, design or screen while the request was in flight.
function stillInspecting() {
  const session = live, state = s, ticket = nonce, screen = page, key = hub.selected
  return () => session === live && state === s && ticket === nonce && screen === page &&
    (screen !== 'nfts' || key === hub.selected)
}
async function loadRow(r) {
  if (live) {
    const valid = stillInspecting()
    await live.detail(r, s)
    if (!valid()) throw Error('当前款式或会话已切换，请重新选择')
  }
}
async function issue(r) {
  if (r.g === 1) {
    const msg =
      r.c < 3
        ? '首抽最多 13 套。剩余房屋和农场可分批开放付费抽卡，已受理的抽取优先，官方库存占用同一限额。'
        : r.c === 3
          ? '玩家通过侦察、投喂和驯服获得。官方可铸入库存。'
          : '玩家可通过下列方式获取，管理员也可铸入官方库存并单独上架。'
    show(
      'Genesis 发行规则',
      asset(r, true) +
        '<hr>' +
        dl([
          ['玩家获取方式', tip(r)],
          ['累计发行', r.issued],
          ['累计上限', cap(r) === '0' ? '不限' : cap(r)],
        ]) +
        '<hr>' +
        notice(msg) +
        '<hr>' +
        btn('stock', '查看官方库存', '', r.key)+(s.starterWeights&&r.c<3?btn('drawSettings','抽卡发行','mini',r.c):''),
    )
    return
  }
  await loadRow(r)
  const t = r.terms,
    q = r.rules
  const maskDefs = {
    ...masks,
    plantedCrops: ['在种作物', ...s.rows.filter((x) => x.c === 5).map((x) => x.zh)],
    animals: ['牧场动物', ...s.rows.filter((x) => x.c === 6).map((x) => x.zh)],
  }
  const maskControls = Object.entries(maskDefs)
    .map(
      ([k, [name, ...choices]]) =>
        '<h3>' +
        name +
        '</h3><div class="multi">' +
        choices.map((v, i) => check(k + '-' + i, esc(v), Number(q[k]) & (1 << i))).join('') +
        '</div>',
    )
    .join('')
  editor(
    '配置铸造 · ' + full(r),
    notice('版本 ' + r.version + ' · 累计 ' + r.issued + ' 份。'+([1,2].includes(r.c)?'上限填 0 表示不另设限，单款最多 2,097,152 枚。':'数量上限填 0 表示不限。')) +
      grid(
        field('cap', '累计铸造上限', t.maxSupply, t.frozen ? 'disabled' : '') +
          field('wallet', '单钱包上限', t.perWallet) +
          check('enabled', '开放公开铸造', t.enabled) +
          check('freeze', '永久冻结总量', t.frozen, t.frozen ? 'disabled' : ''),
      ) +
      '<hr><details><summary>触发条件 · 逐项满足</summary><p class="hint">数值 0 或未勾选表示不限。同一组可多选，命中任一选项即可。装配代数按当前装备判断。</p><br>' +
      grid(
        Object.entries(fields)
          .map(([k, t]) => field(k, t, k === 'minSeed' ? units(q[k]) : q[k]))
          .join('') +
          label(
            '库存系列',
            sel(
              'inventory',
              [
                ['Farm', 'Farm 生产物资'],
                ['Items', 'Items 道具'],
              ],
              ingredientAsset(q.inventory),
            ),
          ) +
          check('afterRain', '雨后放晴', q.afterRain),
      ) +
      maskControls +
      '</details>' +
      '<details open><summary>单份铸造配方 · 最多 16 项</summary><p class="hint">空配方免费。ERC-721 使用实际 Token ID，每份只能扣 1 枚。</p><div id="parts"></div>' +
      btn('add', icon('plus') + '添加材料', 'flat') +
      check('toPool', 'SEED 直接进入回购池', t.sendSeedToPool) +
      '</details>',
    () => {
      const next = {
        maxSupply: decimal(value('cap'), 128),
        perWallet: decimal(value('wallet'), 128),
        enabled: checked('enabled'),
        frozen: checked('freeze'),
        sendSeedToPool: checked('toPool'),
      }
      const rules = emptyRules(),
        diff = []
      for (const k of Object.keys(fields)) rules[k] = k === 'minSeed' ? gameSeed(s, value(k)) : amount(value(k))
      rules.afterRain = checked('afterRain')
      rules.inventory = BigInt(rules.minUnits) ? addresses()[value('inventory')] : ZeroAddress
      for (const [k, [, ...choices]] of Object.entries(maskDefs))
        rules[k] = String(choices.reduce((v, _, i) => v + (checked(k + '-' + i) ? 1 << i : 0), 0))
      const payment = $$('.part').map((div) => {
        const name = div.querySelector('select').value,
          id = amount(div.querySelector('[name=payid]').value),
          v = div.querySelector('[name=amount]').value
        if (
          name !== 'Seed' &&
          !s.rows.some((o) => o.collection === name && (unique(o.c) ? o.tokens?.includes(id) : o.id === id))
        )
          throw Error('缺少该系列的有效 Token ID · ' + name + ' #' + id)
        return { asset: addresses()[name], id, amount: name === 'Seed' ? gameSeed(s, v, 256) : amount(v) }
      })
      if (
        BigInt(rules.minUnits) &&
        !s.rows.some((x) => x.collection === value('inventory') && x.id === rules.item)
      )
        throw Error('库存条件中的物品 ID 与系列不匹配')
      validateTerms(r, next, rules, payment)
      const describe = (k, v) =>
        maskDefs[k]
          ? maskDefs[k]
              .slice(1)
              .filter((_, i) => Number(v) & (1 << i))
              .join('、') || '不限'
          : k === 'minSeed'
            ? units(v)
            : typeof v === 'boolean'
              ? flag(v)
              : v
      const labels = {
        maxSupply: '累计铸造上限',
        perWallet: '单钱包上限',
        enabled: '公开铸造',
        frozen: '永久冻结',
        sendSeedToPool: 'SEED 进回购池',
        afterRain: '雨后放晴',
        inventory: '库存系列',
        ...fields,
      }
      for (const [prev, after] of [
        [t, next],
        [q, rules],
      ])
        for (const k of Object.keys(after))
          if (String(after[k]) !== String(prev[k]))
            diff.push([labels[k] || maskDefs[k]?.[0] || k, describe(k, prev[k]), describe(k, after[k])])
      const recipe = (arr) =>
        arr
          .map((v) =>
            ingredientAsset(v.asset) === 'Seed'
              ? units(v.amount) + ' SEED'
              : v.amount + ' × ' + ingredientAsset(v.asset) + ' #' + v.id,
          )
          .join(' + ') || '免费'
      diff.push(['每份配方', recipe(r.recipe), recipe(payment)])
      return formOp(
        'MintController',
        'configureChecked',
        [...identity(r), next, rules, payment, r.version],
        full(r),
        diff,
        { key: r.key, impact: (next.frozen ? '冻结总量不可撤销。' : '') + '旧版本的玩家铸造请求将失效。' },
      )
    },
  )
  r.recipe.forEach(addIngredient)
}
function breedTerms(r) {
  return r?.c===6&&r.g===1?s.animalTerms?.[Number(r.id)-5000]:null
}
async function editAnimalTerms(r) {
  const before=breedTerms(r)
  if (!before) throw Error('该品种或轮次不支持活体动物收购')
  await loadRow(r)
  const breed=Number(r.id)-5000,allowed=farmAccess()
  const attrs=allowed?'inputmode="numeric"':'disabled'
  const title='活体动物收购 · '+r.zh+' #'+r.id
  const body=notice('仅调整该品种已领养的活体动物。不会更改领养券定价或开启领养券回购。')+
    dl([
      ['使用版本',before.version],
      ['今日已收 / 限量',num(before.used)+' / '+num(before.units)+' 只'],
      ['品种已用 / 日预算',num(before.spent)+' / '+num(before.budget)+' SEED'],
      ['共享分类已用 / 日预算',fmt(s.animalCategorySpent)+' / '+fmt(s.budgets[6])+' SEED'],
      ['当前牧场券价 / 商城券价',num(s.plan.breeds[breed].cost)+' / '+fmt(r.price.sale)+' SEED'],
      ['金库可用储备',fmt(s.totals.availableReserve??s.totals.reserve)+' SEED'],
    ])+
    '<hr>'+head('四档收购比例 · 基点')+
    '<p class="sub">100 基点等于 1%。四档须严格递减，健康档最高 10,000，濒死档可设为 0。</p>'+
    grid(animalStages.map((name,i)=>field('animalRate'+i,name+' · 当前 '+pct(before.rates[i]),before.rates[i],attrs)).join(''))+
    grid(field('animalUnits','每日限量 · 只',before.units,attrs)+field('animalBudget','品种日预算 · 整 SEED',before.budget,attrs))+
    '<p class="sub">数量或预算为 0 即暂停本品种收购。额度按 UTC 零点重置，调参保留当日用量。</p>'+
    notice('基价取当前牧场券价、领养时牧场券价和官方商城券价中的最低值。基价乘以档位比例和剩余寿命占比，最后向下取整。不足 1 SEED 不收购。补喂不会立即恢复估价，每次健康收取产物最多恢复一档。')+
    btn('budget','查看共享分类预算','flat',6)
  if (!allowed) return show(title,notice('仅家园所有者可调整。')+body)
  editor(title,body,()=>{
    const args=animalTermsArgs(breed,animalStages.map((_,i)=>value('animalRate'+i)),value('animalUnits'),value('animalBudget'),before.version)
    const [,rates,units,budget]=args
    const diff=[
      ...animalStages.map((name,i)=>[name,pct(before.rates[i]),pct(rates[i])]),
      ['每日限量 · 只',before.units,units],['品种日预算 · SEED',before.budget,budget],
    ].filter(([,a,b])=>a!==b)
    if(!diff.length) throw Error('数值没有变化')
    diff.push(['版本',before.version,String(BigInt(before.version)+1n)])
    const stopped=!units||!budget
    const full=BigInt(before.used)>=BigInt(units)||BigInt(before.spent)>=BigInt(budget)||
      BigInt(s.animalCategorySpent)>=BigInt(s.budgets[6])
    return formOp('OfficialStore','setAnimalTerms',args,title,diff,{
      key:r.key,impact:(stopped?'暂停该品种的活体收购。':full?'当前品种或分类额度已用尽。':'仅影响后续活体收购。')+
        '领养券回购开关与报价保持不变。',
    })
  })
}
async function price(r) {
  const pool=poolPrices(s,r)
  if(pool)return poolDetail(r,pool)
  await loadRow(r)
  const p = r.price,
    daily = s.budgets[r.c] || 0
  editor(
    '官方定价 · ' + full(r),
    (breedTerms(r)?notice('这里仅管理未兑换的领养券。活体动物使用独立的收购规则，两者共用牧场动物分类预算。',true):'') +
    notice(
      '价格适用于同代同款所有副本。回购需同时具备单款额度、分类预算和资金池余额。' +
      ((s.totals.supplyCap??s.totals.fixedSupply) ? '售价和回购价须为正整数 SEED。' : '') +
      (s.world.wishLimits?'官方售价用于金库估值和许愿权重。种子和动物的初始售价取自创世购入价，后续独立调整。':'') +
      '仅农作物和畜产品回购后自动入库并按官方售价上架，其他类别沿用原有规则。' +
      (r.c >= 11 && r.c <= 15 ? '此售价也用于加工铺购买新工具，无需上架库存。' : ''),
    ) +
      grid(
        field('sale', '官方售价 · SEED', units(p.sale)) +
          field('buyback', '官方回购价 · SEED', units(p.buyback)) +
          field('dailyUnits', '每日回购份数', p.dailyUnits) +
          field('dailyBudget', '单款日预算 · SEED', units(p.dailyBudget)),
      ) +
      check('enabled', breedTerms(r)?'开启未兑换领养券回购':'开启官方回购', p.enabled) +
      '<hr>' +
      dl([
        ['分类日预算', units(daily) + ' SEED'],
        ['今日已回购', r.usage?.units || 0],
        ['单款今日已用', units(r.usage?.spent) + ' SEED'],
        ['分类今日已用', units(r.usage?.category) + ' SEED'],
        [s.totals.fixedSupply ? '回购可用储备' : '回购池余额', fmt(s.totals.availableReserve ?? s.totals.reserve) + ' SEED'],
      ]) +
      '<hr>' +
      btn('budget', '管理分类预算', 'flat', r.c),
    () => {
      const sale = gameSeed(s, value('sale')),
        buyback = gameSeed(s, value('buyback')),
        enabled = checked('enabled'),
        n = decimal(value('dailyUnits'), 64),
        b = gameSeed(s, value('dailyBudget'))
      if (!BigInt(buyback) || BigInt(buyback) > BigInt(sale)) throw Error('回购价须大于零且不高于售价')
      if (enabled && (!BigInt(n) || BigInt(b) < BigInt(buyback)))
        throw Error('开启回购需要至少一份的数量和预算')
      return formOp(
        'OfficialStore',
        'setPriceChecked',
        [...identity(r), sale, buyback, enabled, n, b, p.version],
        full(r),
        [
          ['售价', units(p.sale), units(sale)],
          ['回购价', units(p.buyback), units(buyback)],
          ['回购', flag(p.enabled), flag(enabled)],
          ['每日份数', p.dailyUnits, n],
          ['单款日预算', units(p.dailyBudget), units(b)],
        ],
        {
          key: r.key,
          impact:
            enabled && (BigInt(daily) < BigInt(buyback) || BigInt(s.totals.availableReserve ?? s.totals.reserve) < BigInt(buyback))
              ? '目前分类预算或回购池不足，开启后仍无法回购。'
              : '每日限额按 UTC 零点重置。',
        },
      )
    },
  )
}
function budget(c = 0) {
  if(s.fiscal&&[5,7].includes(c))throw Error('商品池按实际库存结算')
  const prior = s.budgets[c] || '0'
  editor(
    '分类回购预算',
    grid(
      label(
        '资产类别',
        categorySelect(
          c,
          kindNames.map((_, i) => i).filter(i=>!s.fiscal||![5,7].includes(i)),
        ),
      ) + field('daily', '每日 SEED 预算', units(prior)),
    ) +
      '<hr>' +
      notice(c===6&&s.animalTerms
        ? '活体动物和未兑换领养券共用此预算，今日已用 '+fmt(s.animalCategorySpent)+' SEED。设为 0 会暂停两类收购。'
        : '同一类别的全部款式共用预算。设为 0 会阻止该类别的回购。'),
    () => {
      const n = gameSeed(s, value('daily'), 256)
      return formOp('OfficialStore', 'setBudgetChecked', [c, n, prior], kindNames[c] + ' · 分类回购预算', [
        ['SEED / 日', units(prior), units(n)],
      ])
    },
  )
  F('category').onchange = () => budget(+value('category'))
}
async function stock(r) {
  const pool=poolPrices(s,r)
  await loadRow(r)
  const tokens = Object.keys(r.inventory).filter((k) => BigInt(r.inventory[k]) > 0n)
  const rest = cap(r) === '0' ? null : BigInt(cap(r)) - BigInt(r.issued)
  const reserved=r.g===1&&[1,2].includes(r.c)&&s.starterLeft&&(
    (s.batch?.open&&s.batch.category===r.c)||s.drawPending?.[r.c]||Number(s.free?.[r.c])<=s.starterLeft[r.c])
  const can = rest === null || rest > 0n
  const items = tokens
    .map((id) =>
      tr([
        '#' + id,
        r.inventory[id],
        r.listed[id] || 0,
        (pool?'':btn('listing', '调整上架量', 'mini', r.key + '|' + id)) +
          (isProduce(r) && farmAccess() ? ' ' + btn('burnProduce', '销毁库存', 'mini danger', r.key + '|' + id) : ''),
      ]),
    )
    .join('')
  show(
    '库存管理 · ' + full(r),
    asset(r, true) +
      '<hr>' +
      dl([
        ['累计铸造', r.issued],
        ['铸造上限', cap(r) === '0' ? '不限' : cap(r)],
        ['单价', pool?'商品池浮动报价':units(r.price.sale) + ' SEED'],
      ]) +
      '<hr>' +
      (pool?notice('此处仅管理官方库存，与商品池实物分开核算。销毁库存不会销毁 SEED。'):isProduce(r)
        ? notice('官方回购的农作物和畜产品自动入库并上架。仅增加本次回购的在售数量，原来下架的库存保持下架。手动铸入的库存仍需单独上架。')
        : '') +
      (s.world.wishLimits ? notice('许愿池启用后，上架和未上架的金库库存都可抽取。可直接转入已有 NFT，或在发行额度内铸入库存。许愿时不会增发。') : '') +
      (items ? table(['Token ID', '库存', '在售', '操作'], items) : notice('官方库存暂无此款。')) +
      '<hr>' +
      (!farmAccess()
        ? notice('仅 Homestead 管理员可铸入库存。')
        : s.paused[2]
        ? notice('本轮已暂停铸造。可在「轮次控制」中查看。', true)
        : reserved ? notice('待结算抽取和首抽权益优先保留，同类批次开放期间暂停铸入。')
        : can
          ? notice('每次铸造 1 份至官方商城，仍占用发行上限。创世抽取的在途名额受合约保护。', true) +
            btn('mint', icon('plus') + '铸入一份库存', 'primary', r.key)
          : notice('已达累计上限。')),
  )
}
function burnStock(r, id) {
  if (!farmAccess()) throw Error('只有家园合约（Homestead）的所有者可以销毁官方库存')
  if (!isProduce(r) || id !== r.id) throw Error('仅可销毁官方库存中的农作物和畜产品')
  const held = r.inventory[id], listed = r.listed[id] || '0'
  editor(
    '销毁库存 · ' + full(r),
    notice('销毁后无法恢复。优先扣减未上架库存，不足时会同时减少在售数量。如只需停止销售，请返回调整上架量。', true) +
      dl([
        ['Token ID', id],
        ['官方库存', held],
        ['在售数量', listed],
        ['未上架', String(BigInt(held) - BigInt(listed))],
      ]) +
      field('burnUnits', '销毁数量 · 1 至 ' + held + ' 份', '', 'inputmode="numeric" autocomplete="off"'),
    () => {
      const next = burnPlan(r, id, value('burnUnits'), held, listed)
      return formOp(
        'OfficialStore',
        'burnProduce',
        next.args,
        '永久销毁 ' + next.args[1] + ' 份 · ' + full(r) + ' · Token #' + id,
        [
          ['官方库存', held, next.held],
          ['在售数量', listed, next.listed],
          ['未上架', String(BigInt(held) - BigInt(listed)), String(BigInt(next.held) - BigInt(next.listed))],
        ],
        { key: r.key, impact: '销毁不可撤销。仅扣减官方库存，不影响玩家持仓，不返还 SEED，不恢复发行额度或回购预算。' },
      )
    },
    '预览销毁',
  )
}
async function verifyStock(session, blockTag, r, id) {
  const [held, listed] = await session.contracts.OfficialStore.stock(
    session.manifest.addresses[r.collection], id, { blockTag },
  )
  if (String(held) !== (r.inventory[id] || '0') || String(listed) !== (r.listed[id] || '0'))
    throw Error('库存记录与链上状态不一致，请刷新')
}
async function listing(r, id, restock) {
  const prior = r.listed[id] || '0',
    held = r.inventory[id]
  if (live) await verifyStock(live, s.block, r, id)
  editor(
    restock?'补充在售库存':'调整上架数量',
    (restock?notice('按最近销量补到 14 天，最多补 '+num(restock.next-restock.listed)+' 份。仅上架官方已持有的库存，确认后需钱包签名。'):'')+
    notice(full(r) + ' · Token #' + id + ' · 单价 ' + units(r.price.sale) + ' SEED') +
      field('on',restock?'补货后在售总量':'在售总量 · 0 为下架，最多 ' + held,restock?String(restock.next):prior),
    () => {
      const n = amount(value('on'))
      if(restock&&(BigInt(n)<=restock.listed||BigInt(n)>restock.next))throw Error('补货后的在售总量必须高于现值且不超过建议总量')
      if (BigInt(n) > BigInt(held)||unique(r.c)&&BigInt(n)>1n) throw Error('上架数量超过库存')
      return formOp(
        'OfficialStore',
        'listChecked',
        [addresses()[r.collection], id, n, prior, r.price.version],
        full(r) + ' · Token #' + id,
        [
          ['在售数量', prior, n],
          ['单价', units(r.price.sale), units(r.price.sale)],
        ],
        { key: r.key,...(restock?{restock:true,limit:String(restock.next)}:{}) },
      )
    },
  )
}
const maskText = (labels, bits) => labels.filter((_, i) => bits & (1 << i)).join('、') || '无'
const maskInputs = (labels, prefix, bits) =>
  '<div class="grid tri">' +
  labels.map((t, i) => check(prefix + i, t, bits & (1 << i))).join('') +
  '</div>'
const readMask = (labels, prefix) =>
  labels.reduce((mask, _, i) => checked(prefix + i) ? mask | (1 << i) : mask, 0)
const budgetDate = (b) => new Date(Number(b.utcDay) * 86400000).toISOString().slice(0, 10) + ' UTC'
function budgetRows(b, wallet, room) {
  return ['global', 'wallet'].map((scope, i) => {
    const limit = BigInt(b[scope + 'Limit']),
      spent = BigInt(b[scope + 'Spent']),
      reserved = BigInt(b[scope + 'Reserved'] ?? 0)
    return tr([
      i ? '单钱包' + (wallet ? '<small>' + esc(short(wallet)) + '</small>' : '') : '全服',
      fmt(limit),
      fmt(spent),
      fmt(reserved),
      fmt(room[scope]),
    ])
  }).join('')
}
function budgetTable(b, wallet) {
  const room=questRoom(b,!live && s.fiscal?.npc!=null ? parseUnits(String(s.fiscal.npc),18) : null)
  return table(['范围', '日上限 · SEED', '今日已发', '进行中已预留', '可接新单'], budgetRows(b, wallet, room)) +
    '<p class="sub pad">'+(live?'该钱包':'沙盒示例')+' · 当前额度最多支持 <b>'+fmt(room.available)+
    ' SEED</b> 的新单。全服和单钱包取较小值，全服可用额还受委托资金限制。</p>'
}
function npcPage() {
  const rows = s.npcs.map((n) => tr([
    '#' + n.id,
    '<b>' + esc(n.name) + '</b><small>' + esc(n.art || '未设置素材') + '</small>',
    tag(n.enabled ? '已启用' : '已停用', n.enabled ? '' : 'grey'),
    maskText(kindNames, n.categories),
    maskText(npcActions, n.actions),
    btn('npc', '编辑', 'mini', n.id) + ' ' + btn('removeNpc', '移除', 'mini', n.id),
  ])).join('')
  return (
    title(
      'NPC 与任务',
      'Homestead 所有者可管理 NPC 服务和任务奖励。每个启用的 NPC 每游戏日发布一个任务。',
      btn('npc', icon('plus') + '新增 NPC', 'primary'),
    ) +
    '<div class="stack">' +
    mailPanel(worldScope()) +
    (s.paused[5] ? notice('本轮已暂停新任务。', true) : '') +
    '<section class="panel">' +
    head('服务目录', tag(s.npcs.filter((n) => n.enabled).length + ' / ' + s.npcs.length + ' 已启用')) +
    (rows ? table(['ID', '名称与素材', '状态', '服务类别', '服务内容', '操作'], rows, 'npcs') :
      '<p class="loading">暂无 NPC</p>') +
    '</section><section class="panel">' +
    head('任务奖励预算', '<div class="tools">' + tag(budgetDate(s.questBudget), 'grey') +
      (live ? btn('checkWallet', '查询钱包', 'mini') : '') +
      btn('questBudget', '调整预算', 'primary mini') +
      (units(s.questBudget.globalLimit)===String(questPreset.global) && units(s.questBudget.walletLimit)===String(questPreset.wallet)
        ? '' : btn('questBudget', '预填 '+questPreset.global+' / '+questPreset.wallet, 'mini', 'preset')) + '</div>') +
    budgetTable(s.questBudget, s.account) +
    '<p class="sub pad">所有 NPC 共用额度。接单预留整笔报酬，交付转为已发，到期未交释放。每天 00:00 UTC 仅重置已发，未到期预留跨日保留。' +
    (live ? '上表对应当前连接钱包。' : '沙盒数值不代表链上状态。') +
    (s.fiscal?'委托与活体回收、活动分账。':s.totals.fixedSupply
      ? '任务和回购共用储备，任务按接单金额预留。当前可用 '+fmt(s.totals.availableReserve)+' SEED。'
      : '商城回购另计预算。') +
    '</p></section></div>'
  )
}
function editNpc(id) {
  const n = s.npcs.find((x) => x.id === id)
  if (id && !n) throw Error('此 NPC 已移除，请刷新')
  const name = n ? '编辑 NPC #' + id : '新增 NPC'
  editor(
    name,
    grid(field('name', '名称 · 最多 96 字节', n?.name) +
      field('art', '素材标识 · 可选，最多 512 字节', n?.art)) +
    (n ? check('enabled', '启用此 NPC', n.enabled) : '') +
    '<h3>服务内容</h3>' + maskInputs(npcActions, 'action', n?.actions) +
    '<h3>服务类别</h3>' + maskInputs(kindNames, 'category', n?.categories) +
    '<hr>' + notice('服务内容和类别须同时匹配。留空可只发布任务。合成仅适用于已有配方。停用不会取消已接任务。'),
    () => {
      const title = value('name'), art = value('art'),
        categories = readMask(kindNames, 'category'), actions = readMask(npcActions, 'action'),
        enabled = n ? checked('enabled') : true
      validateNpc(title, art, categories, actions)
      const args = [title, art, categories, actions]
      return formOp('NpcBoard', n ? 'editNpc' : 'addNpc', n ? [id, ...args, enabled] : args, name, [
        ['名称', n?.name || '—', title],
        ['素材标识', n?.art || '—', art || '—'],
        ['服务类别', maskText(kindNames, n?.categories), maskText(kindNames, categories)],
        ['服务内容', maskText(npcActions, n?.actions), maskText(npcActions, actions)],
        ['状态', n ? flag(n.enabled) : '—', flag(enabled)],
      ], { impact: id && id <= 3 ? '修改默认 NPC 会影响使用默认入口的玩家。' : '' })
    },
  )
}
function removeNpc(id) {
  const n = s.npcs.find((x) => x.id === id)
  if (!n) throw Error('此 NPC 已移除，请刷新')
  const title = '永久移除 NPC #' + id
  editor(
    title,
    notice('移除后此 ID 不可恢复。已接任务仍按原条件结算。临时下线请在编辑中取消启用。' +
      (id <= 3 ? '移除默认 NPC 会使对应默认入口停止服务。' : ''), true) +
    '<hr>' + dl([['名称', n.name], ['素材标识', n.art || '—']]),
    () => formOp('NpcBoard', 'removeNpc', [id], title, [
      ['NPC #' + id, n.name, '永久移除'],
      ['服务内容', maskText(npcActions, n.actions), '无'],
    ]),
  )
}
function editQuestBudget(preset=false) {
  const b = s.questBudget
  editor(
    '任务奖励日预算',
    ((s.totals.supplyCap??s.totals.fixedSupply) ? notice('请输入整数 SEED。全服每天最多 5,000，每个钱包每天最多 100。') : '') +
    dl([['当前全服 / 单钱包', units(b.globalLimit)+' / '+units(b.walletLimit)+' SEED']]) +
    (preset?notice('已预填建议值。仅修改每日上限，不增加委托资金。'):'') +
    grid(field('global', '全服 · SEED', preset?questPreset.global:units(b.globalLimit)) +
      field('wallet', '每个钱包 · SEED', preset?questPreset.wallet:units(b.walletLimit))) +
    '<hr>' + notice('任一上限设为 0 将暂停新接单。已接委托仍可按原金额交付，已发奖励不会清零。', true),
    () => {
      const global = gameSeed(s, value('global'), 256), wallet = gameSeed(s, value('wallet'), 256)
      checkQuestBudgets(s, global, wallet)
      if(BigInt(global)===BigInt(b.globalLimit)&&BigInt(wallet)===BigInt(b.walletLimit))
        throw Error('两项上限均未变化，无需提交。')
      return formOp('NpcBoard', 'setBudgets', [global, wallet], '任务奖励日预算', [
        ['全服 SEED / 日', units(b.globalLimit), units(global)],
        ['单钱包 SEED / 日', units(b.walletLimit), units(wallet)],
      ], {impact:'仅调整新接委托的上限，保留今日已发和进行中预留。不会增发 SEED 或向委托账户划款。'})
    },
  )
}
function checkWallet() {
  const session = live, state = s, ticket = nonce
  editor(
    '查询任务奖励',
    field('player', '玩家钱包地址', s.account) + '<div id="walletBudget"></div>',
    async () => {
      const player = addr(value('player')), target = $('#walletBudget')
      target.replaceChildren()
      const b = await session.questBudget(player, state.block)
      if (live !== session || s !== state || nonce !== ticket || !target.isConnected) return
      dialog.querySelector('.err').textContent = ''
      target.innerHTML = '<hr>' + dl([['查询地址', player], ['日期', budgetDate(b)]]) + '<hr>' + budgetTable(b, player)
    },
    '查询',
  )
}
function sessionPage(){
  const header=title('游戏会话','仅限制临时密钥。转账、上架、授权和管理操作仍需主钱包签名。')
  if(live&&!s.gameSessionPolicy)return header+notice(s.gameSessionIssue||
    '本轮尚未配置会话合约。玩家可继续使用主钱包逐笔签名。',true)
  const policy=s.gameSessionPolicy??defaultPolicy
  const canEdit=!live||s.owners.GameSessions===s.account
  const status=policy[4]?'允许授权':'已暂停'
  return header+'<div class="stack"><section class="panel">'+
    head('每次授权的上限','<div class="tools">'+tag(status,policy[4]?'':'amber')+
      (canEdit?btn('sessionPolicy',live?'修改规则':'沙盒试算','primary mini'):tag('只读','grey'))+'</div>')+
    '<div class="pad">'+dl(policyRows(policy))+'<hr>'+
    notice('玩家自行选择权限。默认时长为 '+(policy[0]>=7200n?'2 小时':'30 分钟')+
      '，自动消费为 0 SEED。修改任何规则都会使全服旧会话失效。',true)+
    '</div></section>'+
    (live?'<section class="panel">'+head('授权核对',btn('sessionUsage','查询钱包或授权','mini'))+
      '<div class="pad">'+dl([['会话合约',live.contracts.GameSessions.target],
        ['规则管理员',s.owners.GameSessions],['代付服务',relayURL?'已配置 · 服务额度另计':'未配置']])+
      '<hr>'+notice('玩家在 Wallet 撤销本人授权。管理员只能调整全服规则。')+'</div></section>':
      notice('本地试算只保留至重置或离开沙盒。连接已核验的 Ver. 005 轮次后可查询真实额度。'))+'</div>'
}
function editSessionPolicy(){
  const current=s.gameSessionPolicy??defaultPolicy
  if(live&&(!s.gameSessionPolicy||s.owners.GameSessions!==s.account))throw Error('需要本轮会话规则管理员钱包')
  const rows=policyRows(current)
  const fields=rows.slice(0,4).map(([key,val],i)=>field('session'+i,key,val,
    'inputmode="'+(i===1?'decimal':'numeric')+'"')).join('')
  const toggles=permissions.map(([bit,name])=>check('allow'+bit,name,Number(current[4])&bit)).join('')
  editor('修改游戏会话规则',grid(fields)+
    '<p class="hint">时限 1,800–86,400 秒，消费 0–1,000 SEED，材料 1–10,000 份，操作 1–2,000 次。</p>'+
    '<h3>允许玩家授权的范围</h3>'+grid(toggles)+
    notice('全部取消可暂停游戏会话。允许许愿时须同时允许 SEED 消费。玩家仍须自行开启相应权限。')+
    notice('任何改动都会使全服现有会话失效。',true),()=>{
    const mask=permissions.reduce((m,[bit])=>checked('allow'+bit)?m|bit:m,0)
    const args=sessionPolicyArgs([0,1,2,3].map(i=>value('session'+i)),mask,current[5])
    return {...policyChange(current,args),block:s.block}
  })
}
function sessionUsage(){
  const session=live,state=s,ticket=nonce
  if(!session||!state.gameSessionPolicy)return
  let seq=0
  editor('查询会话记录',notice('只填一项。公开查询会把地址或授权摘要发送至当前 RPC。请勿输入私钥或签名。')+
    field('player','钱包地址 · 查看撤销版本','','autocomplete="off"')+
    field('grantId','授权摘要 · 查看累计消耗','','autocomplete="off"')+
    '<div id="sessionResult" aria-live="polite"></div>',async()=>{
      const target=$('#sessionResult'),request=++seq
      target.replaceChildren()
      const info=await inspectSession(session.contracts.GameSessions,{blockTag:state.block},value('player'),value('grantId'))
      if(request!==seq||live!==session||state!==s||nonce!==ticket||!dialog.open||!target.isConnected)return
      dialog.querySelector('.err').textContent=''
      target.innerHTML='<hr>'+dl([['查询区块',state.block],...(info.player?
        [['玩家钱包',info.player],['撤销版本',info.epoch]]:
        [['授权摘要',info.id],['成功批次',info.nonce],['已占用 SEED 额度',info.spent],['已用材料额度',info.items],['操作次数',info.actions]])])+
        notice(info.player?'撤销版本低于当前值的授权均已失效。':'零用量可能表示尚未执行或摘要不存在。累计用量无法证明授权仍有效。')
    },'查询')
}
function policyPage() {
  const rows = pauseModules.map(([id, name]) => tr([
    name,
    tag(s.paused[id] ? '已暂停' : '开放中', s.paused[id] ? 'amber' : ''),
    btn('pause', s.paused[id] ? '恢复' : '暂停', 'mini', id),
  ])).join('')
  return (
    title('轮次控制', 'Genesis 所有者可单独暂停或恢复各项业务，并在游戏参数中调整游戏速度。') +
    '<div class="stack"><section class="panel pad"><div class="row"><h2>游戏时钟</h2>' +
    tag('速度 ' + s.speed + '×') + '</div><hr>' +
    dl([
      ['游戏刻', num(s.tick)],
      ['当前游戏日', '第 ' + (s.day + 1) + ' 天'],
      ['每游戏日', '900 刻 · 约 ' + Math.round(1800 / s.speed) + ' 秒'],
    ]) + '<hr>' +
    notice('游戏速度影响日历与生产，不改变 UTC 日预算或链上区块高度。<a href="#world">调整游戏参数 ↗</a>') +
    '</section><section class="panel">' +
    (s.vrf ? head('随机数余额与投递', tag(BigInt(s.vrf.atCap) === 0n ? '余额不足一次上限' : '按单次费用上限估算',
      BigInt(s.vrf.atCap) === 0n ? 'amber' : 'grey')) +
      '<div class="pad">' + dl([
        ['剩余测试 ETH', fmt(s.vrf.balance)],
        ['可覆盖请求数', num(s.vrf.atCap)],
        ['尚未投递', num(s.vrf.outstanding)],
      ]) + '</div></section><section class="panel">' : '') +
    head('模块状态') + table(['业务', '状态', '操作'], rows) + '</section></div>'
  )
}
function setPaused(id) {
  const [, name] = pauseModules.find(([k]) => k === id)
  const next = !s.paused[id], title = (next ? '暂停' : '恢复') + name
  editor(
    title,
    notice(next ? '暂停会阻止该模块的新业务。游戏时钟继续运行，提款和已有资产的领取不受影响。' :
      '恢复后，玩家仍需满足各项业务的原有条件。', next),
    () => formOp('RoundPolicy', 'setPaused', [id, next], title, [
      [name, next ? '开放' : '暂停', next ? '暂停' : '开放'],
    ]),
  )
}
const kitchenFields=['每日上限 · 餐','每餐小麦','每餐鸡蛋','每餐牛奶 · 0 可选']
function kitchenReport(f,action){
  if(!live||!f.kitchen)return ''
  const last=s.lastUse
  const stamp=last?new Date(f.lastMealDay*86400000).toISOString().slice(0,10)+' UTC · '+num(f.lastMeals)+' 餐':'暂无已结算日期'
  const use=(cells,key)=>num(cells[key]??0)
  const rows=last?[['酒馆',last.kitchen],['村庄',last.village]].map(([label,cells])=>tr([label,
    ...[4000,6000,6001].map(id=>use(cells,id)),num(Object.values(cells).reduce((a,b)=>a+BigInt(b),0n))])).join(''):''
  return head('酒馆与村庄消耗',action('setKitchen','公共厨房配方'))+
    '<div class="pad">'+dl(kitchenFields.map((k,i)=>[k,i===3&&!f.kitchen[i]?'有余量时每餐最多 1 份':num(f.kitchen[i])]))+'</div>'+
    '<p class="sub pad">'+stamp+' · 酒馆按当日活跃农场数和每日上限出餐，先用超出开池量的库存。村庄从剩余库存扣减。</p>'+
    (last?table(['上次日结','小麦','鸡蛋','牛奶','全部商品 · 份'],rows):'')
}
function inventoryRows(){
  const {sold,days}=s.fiscal.sales
  return coverage(s.rows,sold,days)
}
function inventoryReport(){
  if(!live||!s.fiscal.sales)return ''
  const items=inventoryRows(),low=items.filter(x=>x.low).length
  return '<details class="pad"><summary>生产资料库存 · '+low+' 项缺货或在售不足 7 天</summary>'+
    '<p class="sub">按最近 '+s.fiscal.sales.days+' 天官方销量估算，缺少销量时不推算补货量。补货只使用未上架库存，逐项预览并签名。</p>'+
    table(['品种','售出','在售','可补库存','覆盖天数','补至 14 天'],items.map(({r,held,units,listed,days,low,next})=>
      tr([esc(r.zh)+(low?' · '+(listed?'偏低':'售罄'):''),num(units),num(listed),num(held-listed),days,next>listed?
        btn('restock','补 '+num(next-listed)+' 份','mini',r.key,s.account===s.owners.Homestead?'':'disabled'):'—'])).join(''))+'</details>'
}
const canViewVitality=()=>live?!!s.fiscal?.village?.vitality:!!window.BS?.saveEconomy
async function editVitality(){
  if(!canViewVitality())throw Error('此轮暂未开放人物状态管理。')
  if(!live){
    if(page!=='treasury')goto('treasury')
    const view=document.querySelector('bs-economy')
    await customElements.whenDefined('bs-economy')
    await window.BS.ready
    if(view?.isConnected&&!live)view.showVitality()
    return
  }
  const {values,revision}=s.fiscal.village.vitality
  const title='人物状态 · Vitality'
  const controls=formGroups(
    (i,name,opts)=>field('vitality'+i,esc(name),displayRule(values[i],i),opts),
    (name,hint,body)=>'<h3>'+name+'</h3><p class="sub">'+hint+'</p>'+grid(body))
  const body=notice(vitalitySummary(values)+' 同一钱包的所有角色和农场共用这两项状态。')+controls
  if(s.account!==s.fiscal.owner)return show(title,notice('当前钱包仅可查看。')+body.replaceAll('<input ','<input readonly '))
  return editor(title,body,()=>{
    const next=parseVitality(i=>value('vitality'+i))
    const diffs=next.flatMap((n,i)=>n===values[i]?[]:[[ruleName(i),displayRule(values[i],i),displayRule(n,i)]])
    if(!diffs.length)throw Error('人物状态参数未变化。')
    return formOp('VillageEconomy','setVitalityRules',vitalityArgs(next,revision),title,diffs,
      {impact:'适用于本轮所有钱包。作息周期、清醒消耗、睡眠恢复和饱腹自然消耗从调参交易所在区块的时间起按新规则计算。此前按旧规则结算，离线玩家无需操作。调整餐点即时恢复量会使该餐点的旧报价失效。'+vitalitySummary(next)})
  })
}
function vitalityStats(){
  const v=s.fiscal?.village?.vitality
  if(!live||!v)return ''
  const stats=s.activityStats
  return '<details class="pad"><summary>本轮累计 · 劳动、睡眠与个人进食</summary>'+
    (stats?table(['播种','浇水格数','收割和清理','手动喂养','水槽补水','开地和开栏','入睡次数'],
      tr([...stats.work,stats.sleeps].map(num))):'')+
    table(['食物','每份即时恢复','个人累计食用量'],foodIds.map((id,i)=>
      tr([mealItems[i]+' #'+id,nutrition(v.values,i),num(v.consumed[i])+' 份'])).join(''))+
    '<p class="sub">仅统计直接进食。酒馆用料和村庄日用另计。储存的体力与饱腹度归钱包，不写入人物 NFT。</p></details>'
}
async function editBeer(){
  if(live)return fiscalAction('beer')
  if(page!=='treasury')goto('treasury')
  await customElements.whenDefined('bs-economy')
  await window.BS.ready
  if(!live)document.querySelector('bs-economy')?.showBeer()
}
function villagePanel(f,action){
  const v=f.village
  if(!v)return ''
  const reserve=BigInt(s.totals.reservedRewards)
  const season=seasonNames[v.season]
  const totals=mealBreakdown(s.dishSales,v)
  const statement=totals?table(['餐点','已售','营业额','原料成本','毛利'],totals.map((row,i)=>
    tr([mealNames[i],num(row.count),fmt(row.sales),fmt(row.cost),fmt(row.profit)])).join('')):
    '<p class="sub">销量记录与链上总计尚未对齐，暂不显示分菜品数据。</p>'
  const menu=v.menu.map(({values,quote},id)=>tr([mealNames[id]+'<small>'+dishRole(values.slice(4,8))+'</small>'+(v.vitality?'<small>'+nutrition(v.vitality.values,id+4)+'</small>':''),
    recipeNames.map((n,i)=>values[i]?n+' × '+values[i]:'').filter(Boolean).join('、'),
    dishEffect(values.slice(4,8),values[8]),pct(values[9]),quote?quote.map(fmt).join(' / '):'暂不可售',action('meal/'+id,'调整')])).join('')
  const rows=Object.entries(f.pools).map(([id,p])=>{
    const r=s.rows.find(x=>x.collection==='Farm'&&x.g===1&&String(x.id)===id)
    return tr([esc(r?.zh??id),...p.cycle.values.map(pct),num(p.cycle.decay),action('cycle/'+id,'调整')])
  }).join('')
  return head('公共预算',action('weights','调整补入比例')+action('fundEvent','活动拨款'))+
    table(['用途','余额 · SEED','已预留','可用','补入比例'],budgetNames.map((n,i)=>tr([n,fmt(v.balances[i]),
      i?'—':fmt(reserve),fmt(BigInt(v.balances[i])-(i?0n:reserve)),pct(v.weights[i])])).join(''))+
    '<div class="pad">'+dl([['物价观测 · 开服 100',v.cpi?(Number(v.cpi.index)/100).toFixed(2):'样本不足'],
      ['连续七日有效品种',num(v.samples)+' / 7'],['假设发行额度',v.cpi?num(v.cpi.shadow)+' SEED':'—'],['自动调控','关闭']])+'</div>'+
    head('酒馆营业 · 累计')+table(['售餐数','营业额 · SEED','原料成本','毛利'],tr([num(v.count),fmt(v.sales),fmt(v.cost),fmt(v.profit)]))+
    '<details class="pad" id="liveMenu"><summary>付费菜单 · 营业明细与配方</summary>'+statement+
    '<p class="sub">上表以成交当时的 SEED 金额累计。下表使用当前商品池报价。</p>'+
    (v.vitality?btn('vitality','调整即时恢复量','mini'):'')+
    table(['餐点','配方','效果与时长','加价','成本 / 售价','操作'],menu)+
    '<p class="sub">当前报价随商品池变化。毛利按每笔成交时的收入与原料成本计算，公共厨房用量另计。</p></details>'+
    (v.beer?head('小麦啤酒 · #6100',action('beer','调整酿造与饮用'))+
      '<p class="sub pad">'+beerSummary(v.beer.values)+' 背包小麦在酒馆酿造，可在玩家市场交易。自酿不计入付费餐收入。</p>'+
      table(['累计酿造 · 杯','消耗小麦 · 份','累计饮用 · 杯','现存 · 杯','规则版本'],tr([num(v.beer.brewed),num(s.activityStats.brewWheat),num(v.beer.drunk),num(s.beerStock.supply),num(v.beer.revision)])):'')+
    '<details class="pad"><summary>'+season+'季 · 商品需求与腐损</summary>'+
    table(['商品',...seasonNames,'日腐损','上期损耗','操作'],rows)+'</details>'
}
const demandHelp='库存缓冲 0–5,000 基点。达到开池量加缓冲后，暂停该品种新交货委托。已接单、浇水、饲料和肥料委托不变。最低成交量 0–1,000 基点。日结时买卖合计达到此开池占比且较少一侧超过 30%，暂停补池。0 表示不设对应门槛。修改不会解除暂停。'
function villageEditor(method,v){
  const [type,index]=method.split('/'),id=Number(index)
  const configure=(title,help,labels,values,kind,args)=>editor(title,notice(help)+
    grid(labels.map((label,i)=>field('village'+i,label,values[i],'inputmode="numeric"')).join('')),()=>{
      const next=labels.map((_,i)=>value('village'+i))
      return formOp('VillageEconomy',kind,args(next),title,labels.map((n,i)=>[n,values[i],next[i]]))
    })
  if(type==='demand'&&v.demandRules)return configure('村庄委托与补池',demandHelp,
    ['库存缓冲 · 基点','最低成交量 · 基点'],v.demandRules.values,'setDemandRules',a=>demandArgs(a,v.demandRules.revision))
  if(type==='beer'&&v.beer)return configure('酒馆酿造 · 小麦啤酒',
    '每杯耗用背包小麦 1–100 份，恢复饱腹与体力各 0–1,000 点，至少一项大于零。饮用间隔 0–86,400 秒，填 0 关闭冷却。新规则适用于后续酿造和饮用，已有冷却按原定时刻结束。',
    beerLabels,v.beer.values,'setBeerRules',a=>beerArgs(a,v.beer.revision))
  if(type==='weights')return configure('公共预算补入比例','合计 10,000 基点。仅影响后续分配。',budgetNames,v.weights,'setWeights',a=>weightsArgs(a,v.revision))
  if(type==='meal'){
    const m=v.menu[id]
    return configure('酒馆菜单 · '+mealNames[id],'每种原料 0–20 份，用料和效果各至少一项非零。效果上限依次为 5,000、5,000、1,000、3,000 基点。持续 60–86,400 秒。加价上限 5,000 基点。',
      [...recipeNames,...buffNames.map(n=>n+' · 基点'),'持续秒数','加价 · 基点'],m.values,'setMeal',a=>mealArgs(id,a,m.revision))
  }
  const c=s.fiscal.pools[id].cycle
  return configure('季节需求与腐损 · #'+id,'季节倍率 8,000–13,000 基点，日腐损 0–500 基点。仅扣除村庄日用后的超额库存。',
    [...seasonNames.map(n=>n+'季需求 · 基点'),'日腐损 · 基点'],c.values,'setSeasonRule',a=>seasonArgs(id,a,c.revision))
}
function demandPanel(f,action){
  const v=f.village?.demandRules
  if(!v)return ''
  const [buffer,volume]=v.values
  return head('村庄委托与补池',action('demand','调整门槛'))+
    '<div class="pad">'+dl([['库存缓冲',buffer?pct(buffer):'关闭'],['最低成交量',volume?pct(volume):'不限']])+
    '<p class="sub">点击下方商品名核对门槛。按开池库存计算，100 基点为 1%。已暂停的商品须经人工复核。</p></div>'
}
function poolReport(f){
  const pools=Object.entries(f.pools).map(([id,p])=>({
    id,p,d:poolDepth(p),guard:f.village?.demandRules?demandForecast(id,p,f.village.demandRules.values):null,row:s.rows.find(r=>r.collection==='Farm'&&r.g===1&&String(r.id)===id),
  }))
  const count=pools.filter(({p})=>p.paused).length
  const priority=({p,d,guard})=>p.paused?0:d.shallow?1:guard?.alert?2:guard?.hold?3:d.deficit?4:5
  const rows=pools.sort((a,b)=>priority(a)-priority(b)).map(({id,p,d,row,guard})=>{
    const name=esc(row?.zh??id)
    const review=p.paused||d.shallow
    const warning=guard?.hold?'<small>暂停新单</small>':''
    return tr([row?btn('price',name,'mini',row.key,'aria-label="查看'+name+'商品池"')+warning:name+warning,
      d.stock,d.reserve,tag(d.status,review?'amber':'grey')+(guard?.alert&&!p.paused?'<small>日结预警</small>':'')])
  }).join('')
  return '<details class="pad" id="poolReview"><summary>商品池 · 库存与资金　'+tag('暂停补池 '+count+' / '+pools.length,count?'amber':'grey')+'</summary>'+
    '<p class="sub">两列分别以该商品开池时的实物和 SEED 为 100%。库存高于 100% 表示有余量，储备低于 100% 表示有资金缺口。任一侧低于 10% 时无法补池。点击商品名复核。</p>'+
    table(['商品','实物','SEED','补池'],rows,'pool-depth')+'</details>'
}
function fiscalPanel(){
  const f=s.fiscal,t=s.totals
  const access=live&&s.account===f.owner
  const disabled=access?'':'disabled'
  const action=(id,title,off=disabled)=>btn('policy',title,'mini',id,off)
  const controls=live?'<div class="tools">'+action('settle','结算本期',f.timestamp>=f.nextSlot?'':'disabled')+action('configure','调整发行与分配')+
    action('withdrawOperations','提取运营资金')+(f.pending?
      action('releaseReserve','执行划拨',f.timestamp>=f.pending.unlockAt?'':'disabled')+action('cancelReserve','取消申请'):
      action('queueReserve','申请战略储备'))+'</div>':''
  const profile=[
    ['商品交易税',pct(f.taxBps)],['日发行率',pct(f.rateBps)],['每日上限',num(f.dayLimit)+' SEED'],
    ['目标活跃农场',num(f.target)],['近七日活跃系数',pct(f.activityBps??0)],
    ['发行空间',fmt(BigInt(t.supplyCap)-BigInt(t.seed))+' SEED'],
  ]
  if(live)profile.push(['当期已发 / 预算',num(f.issued)+' / '+num(f.budget)+' SEED'],
    ['下次结算',f.timestamp>=f.nextSlot?'可结算':new Date(f.nextSlot*1000).toISOString()])
  if(f.pending)profile.push(['待划拨',fmt(f.pending.amount)+' SEED'],['用途',f.pending.purpose],['解锁时间',new Date(f.pending.unlockAt*1000).toISOString()])
  return '<section class="panel">'+head(live?'SEED 发行与财政':'SEED 开服参数 · 示例账目',controls)+
    table(['当前供应','存量上限','商品池本金','待补池资金','战略储备','运营余额'],
      tr([t.seed,t.supplyCap,f.liquidity,f.market,f.strategy,f.ops].map(v=>fmt(v))))+
    table(['公共预算余额','委托预留','可用公共预算','待结算收入'],
      tr([fmt(t.reserve),fmt(t.reservedRewards),fmt(t.availableReserve),fmt(BigInt(t.receipts)+BigInt(t.treasury)+BigInt(f.unallocated??0))]))+
    '<div class="pad">'+dl(profile)+'</div>'+
    table(shares,tr(f.shares.map(v=>pct(v))))+demandPanel(f,action)+poolReport(f)+villagePanel(f,action)+kitchenReport(f,action)+inventoryReport()+
    '<p class="sub pad">SEED 按实际补池需求发行，优先使用财政回流。商品池本金与委托预留不可提取。战略储备申请需等待 72 小时。</p></section>'
}
function fiscalAction(method){
  const f=s.fiscal
  if(!live||!f)throw Error('请连接本轮货币合约')
  const op=(args,title,diff)=>formOp('MonetaryPolicy',method,args,title,diff)
  if(f.village?.demandRules&&method==='demand')return villageEditor(method,f.village)
  if(f.village?.beer&&method==='beer')return villageEditor(method,f.village)
  if(f.village&&/^(weights|meal\/\d+|cycle\/\d+)$/.test(method))return villageEditor(method,f.village)
  if(method==='fundEvent'&&f.village){
    const balance=f.village.balances[2]
    return editor('活动拨款',notice('活动余额 '+fmt(balance)+' SEED。拨款直接支付给指定钱包，公开记录用途。请核实收款地址。',true)+
      field('recipient','收款地址')+field('qty','活动支出 · SEED，最多两位小数')+field('purpose','用途 · 最多 31 字节'),()=>{
        const args=paymentArgs(value('recipient'),value('qty'),value('purpose'),balance)
        return op(args,'活动拨款',[['收款地址','—',args[0]],['支出 · SEED','—',fmt(args[1])],['用途','—',value('purpose')]])
      })
  }
  if(method==='setKitchen'&&f.kitchen){
    return editor('酒馆配方',notice('上限 0 为停供，最高 1,000 餐。小麦、鸡蛋每餐各需 1–100 份。牛奶填 1–100 为必需，填 0 为可选，有富余时每餐最多加一份。仅消耗超出开池量的库存，不动用玩家背包，不支付 SEED。')+
      grid(kitchenFields.map((k,i)=>field('meal'+i,k,f.kitchen[i],'inputmode="numeric"')).join('')),()=>{
        const args=kitchenArgs(kitchenFields.map((_,i)=>value('meal'+i)))
        return op(args,'酒馆配方',kitchenFields.map((label,i)=>[label,f.kitchen[i],args[i]]))
      })
  }
  if(method==='configure'){
    const fields=[['taxBps','商品交易税 · 基点'],['rateBps','日发行率 · 基点'],['dayLimit','日新增上限 · SEED'],['target','目标活跃农场数'],
      ...shares.map((label,i)=>['share'+i,label+' · 基点'])]
    const prev=[f.taxBps,f.rateBps,f.dayLimit,f.target,...f.shares]
    return editor('发行与财政分配',notice('100 基点等于 1%。五项分配合计须为 10,000 基点。')+
      grid(fields.map(([k,title],i)=>field(k,title,prev[i])).join('')),()=>{
        const args=policyArgs(Object.fromEntries(fields.map(([k])=>[k,value(k)])))
        return op(args,'发行与财政分配',fields.map(([,label],i)=>[label,prev[i],args.flat()[i]]))
      })
  }
  if(method==='settle')return editor('结算本期',notice('按链上 UTC 周期结算收入、消耗与补池。发行额度随活跃度变化，结算不会给当前钱包发放奖励。'),
    ()=>op([],'结算本期',[['当前供应 · SEED',fmt(s.totals.seed),'按需增发和销毁']]))
  if(method==='cancelReserve'&&f.pending)return editor('取消战略储备申请',notice('取消后储备仍留在原账户。'),()=>op([],'取消战略储备申请',[['申请 · SEED',fmt(f.pending.amount),'取消']]))
  if(method==='releaseReserve'&&f.pending)return editor('执行战略储备划拨',notice('请核对已到期的申请。')+
    dl([['用途记录',f.pending.purpose]]),()=>op([],'执行战略储备划拨',[['已申请 · SEED',fmt(f.pending.amount),'执行划拨']]))
  const take=method==='withdrawOperations'
  if(!take&&method!=='queueReserve')throw Error('请刷新后重试')
  const title=take?'提取运营资金':'申请战略储备',balance=take?f.ops:String((BigInt(f.strategy)/5n/10n**16n)*10n**16n)
  return editor(title,notice('可用 '+fmt(balance)+' SEED。'+(take?'到账后不可撤销。':'仅能补充商品池。单次上限 20%，滚动七日累计上限 30%。等待 72 小时后需单独执行。'),true)+
    (take?field('recipient','收款地址','','placeholder="0x…"'):'')+
    field('qty','数量 · SEED，最多两位小数','','inputmode="decimal"')+
    field('purpose','公开用途 · 最多 31 字节'),()=>{
      const purpose=value('purpose').trim(),to=take?value('recipient'):null
      const args=paymentArgs(to,value('qty'),purpose,balance)
      return op(args,title,[['数量 · SEED',fmt(balance),fmt(args.at(-2))],['用途','—',purpose],...(take?[['收款地址','—',args[0]]]:[])])
    })
}
function demandDetail(id,p){
  const rules=s.fiscal?.village?.demandRules
  if(!rules)return []
  const g=demandForecast(id,p,rules.values)
  const status=g.alert?'日结将暂停补池，请核对双方成交':g.twoWay?'双向占比已达，成交量未达':'未触发双向预警'
  return [
    ...(g.eligible?[['新交货委托',g.trigger===null?'库存门槛关闭':(g.hold?'暂停新单':'未触发')+' · 库存达到 '+num(g.trigger)+' 份时暂停']]:[]),
    ['本期买入 / 卖出',num(p.buys)+' / '+num(p.sells)+' 份'],
    ['日结预警条件','较少一侧超过 30%'+(g.minimum?'，合计至少 '+num(g.minimum)+' 份':'，合计数量不限')],
    ['按当前成交量预测',status+'。'+(p.paused?'已有暂停须复核。':'以日结时数据为准。')],
  ]
}
function poolDetail(r,p){
  const d=poolDepth(p)
  const logs=live?s.history.filter(x=>x.poolId===String(r.id)).slice(0,12):[]
  const details=dl([['池内实物',num(p.stock)+' 份'],['池内余额',p.reserve.toLocaleString('zh-CN')+' SEED'],
    ['实物 / 开池库存',d.stock+(d.surplus?' · 有余量':'')],['SEED / 开池储备',d.reserve+(d.deficit?' · 有缺口':'')],
    ['补池状态',d.status],...demandDetail(r.id,p),
    ['买一份 · 含税',p.buy+' SEED'],['卖一份 · 税后',p.sell+' SEED'],['村庄每人每日基础需求',(p.demand/100)+' 份'],
    ...(p.cycle?[['本季需求倍率',pct(p.cycle.values[s.fiscal.village.season])],['日腐损',pct(p.cycle.values[4])],['上次腐损',num(p.cycle.decay)+' 份']]:[]),
    ...(live&&s.fiscal?.village?.vitality&&foodIds.includes(Number(r.id))?[
      ['当期直接进食效果',nutrition(s.fiscal.village.vitality.values,foodIds.indexOf(Number(r.id)))],
      ['个人累计食用量',num(s.fiscal.village.vitality.consumed[foodIds.indexOf(Number(r.id))])+' 份']]:[]),
    ...(live&&s.lastUse?[['酒馆上次消耗',num(s.lastUse.kitchen[r.id]??0)+' 份'],['村庄上次消耗',num(s.lastUse.village[r.id]??0)+' 份']]:[])])+
    notice('成交价由实物和 SEED 两侧余额及成交数量共同决定。报价按当前快照计算。')+
    (p.paused?notice('补池已暂停。请核对暂停记录及日结前的双向成交。管理员确认无异常后，可取消勾选「暂停补池」并提交复核结果。恢复后仍需等待结算。',true):'')+
    (d.shallow?notice('实物或 SEED 低于开池值的 10%，即使解除暂停也无法补池。',true):'')+
    (logs.length?'<details><summary>近期成交与补池记录 · '+logs.length+' 条</summary>'+historyRows(logs)+'</details>':'')
  const title=r.zh+' · 商品池'
  if(!live||s.account!==s.fiscal.owner)return show(title,details)
  return editor(title,details+field('demand','村庄日人均需求 · 百分之一份，0–65535',p.demand)+check('paused','暂停补池',p.paused),()=>{
    const demand=Number(decimal(value('demand'),16)),paused=F('paused').checked
    return formOp('MonetaryPolicy','setConsumption',[Number(r.id),demand,paused],title,
      [['公共消耗参数',p.demand,demand],['暂停补池',flag(p.paused),flag(paused)]],{key:r.key})
  })
}
function treasury() {
  const t = s.totals
  const rows=holders(s).map(h=>{
    const entries=custody(s,h), [seed,usdc,...items]=entries
    const owner=h==='Treasury'?s.owners?.Treasury:s.owners?.Homestead
    const disabled=(live&&owner!==s.account)||!entries.some(x=>BigInt(x.available)>0n)
    return tr([
      holderLabel(s,h),fmt(seed.held)+(BigInt(seed.held)!==BigInt(seed.available)?'<small>可用 '+fmt(seed.available)+'</small>':''),
      custodyUnits('USDC',usdc.held),items.length,
      '<div class="tools">'+(s.vaultRoles.includes(h)?btn('vault','内部划转','mini',h):'')+
        btn('takeAsset','提取资产','mini',h,disabled?'disabled':'')+'</div>',
    ])
  }).join('')
  return (
    title('资金金库', '激活和抽卡收入进入主金库。配方材料、官方库存和回购资金分别核算。', btn('cash', '资金流水')) +
    (!live && window.BS?.saveEconomy ? '<bs-economy mode="admin"></bs-economy>' : '') +
    '<div class="metrics">' +
    metric('coins', 'blue', '主金库 USDC', t.USDC, 'USDC') +
    metric('coins', '', '激活单价', activationPrice(), 'USDC') +
    metric('sprout', 'gold', '主金库 SEED', fmt(t.treasury), 'SEED') +
    metric('bank', 'purple', t.supplyCap?'公共预算余额':t.fixedSupply ? '储备总余额' : '回购资金池', fmt(t.reserve), 'SEED') +
    '</div>' +
    '<div class="stack">' +
    (s.fiscal?fiscalPanel():t.fixedSupply
      ? '<section class="panel">' + head('SEED 固定发行', tag('仅创世发行')) +
        table(['发行总量', '储备总余额', '已预留任务奖励', '可用储备'],
          tr([fmt(t.seed), fmt(t.reserve), fmt(t.reservedRewards), fmt(t.availableReserve)])) +
        '<p class="sub pad">每轮固定发行 ' + fmt(t.fixedSupply) + ' SEED。任务和回购从同一储备支付。可用储备已扣除未到期的任务奖励。储备不足时暂停接受无法支付的新任务。提取储备将减少任务和回购的可用额度。</p></section>'
      : '') +
    '<section class="panel">' +
    (canViewVitality()?head('人物状态 · Vitality',btn('vitality',live?'查看与调整':'编辑试算','mini')+
      (live?'':btn('menuPreview','付费菜单','mini')))+
      '<p class="sub pad">'+(live?vitalitySummary(s.fiscal.village.vitality.values):'调整进食与休息周期、清醒与睡眠消耗、劳动与进食。保存后同步到本机 Editor 和 NFT Studio。')+'</p>':'')+
    vitalityStats()+
    (s.equippedCharacters&&s.world.starterCounts?head('人物与起步播种',btn('worldEdit','调整次数','mini','starterCounts'))+
      table(['首装人物数','累计免费播种次数','平原 / 海岸 / 高地 · 次'],
        tr([Object.keys(s.equippedCharacters).length,s.starterUses,s.world.starterCounts.join(' / ')]))+
      '<p class="sub pad">首次装配登记资格。首次免费播种锁定当前农场和次数。仅原钱包装配该人物并在该农场经营时可继续使用。命名权单独记录。</p>':'')+
    (s.renameFee!=null&&s.renameStats?
      head('公告牌 · 人物改名',btn('renameFee',s.renameFee?s.renameFee+' SEED':'付费改名已关闭','mini'))+
      table(['已命名人物数','付费改名次数','主金库总收入 · SEED'],
        tr([s.renameStats.named,s.renameStats.paid,fmt(s.renameStats.income)])):'')+
    head('激活与主金库', '<div class="tools">' +
      (t.fixedSupply ? btn('reserve', 'SEED 划入储备', 'mini', '', BigInt(t.treasury) < 10n**18n || (live && s.owners.Treasury !== s.account) ? 'disabled' : '') : '') +
      btn('withdraw', icon('bank') + '提取 USDC', 'primary', '', live && s.owners.Treasury !== s.account ? 'disabled' : '') + '</div>') +
    table(
      ['支付币种', '激活单价', '当前状态', '操作'],
      tr([
        'USDC<small>'+activationSource()+'</small>',
        activationPrice()+' USDC',
        tag(flag(+s.quotes.USDC),+s.quotes.USDC?'':'grey'),
        btn('quote','调整单价','mini','USDC',live&&s.owners.Genesis!==s.account?'disabled':''),
      ]),
    ) +
    '</section><section class="panel">' +
    head('资产提取') +
    table(['来源','SEED 余额','USDC 余额','NFT 条目','操作'],rows) +
    '</section>' +
    (s.wishingPool?notice('许愿池待结算与退款预留 '+fmt(s.wishEscrow)+' SEED。已分配的奖品不可提取。'):
      notice('本轮尚未绑定许愿池。绑定后刷新即可查看。'))+
    notice('主金库由 Treasury 所有者管理，其他账户由 Homestead 所有者管理。任务预留和待结算许愿占用的库存受到保护，提取官方库存时同步减少超出的在售数量。') +
    '</div>'
  )
}
function takeAsset(h){
  const entries=custody(s,h).filter(x=>BigInt(x.available)>0n)
  if(!entries.length)throw Error('没有可提取的资产')
  const title=holderLabel(s,h)+' · 提取资产'
  const impact='请核对网络、资产编号和收款地址。已预留奖励及待结算许愿占用的库存无法提取。转出后无法撤回。'+
    (h==='BuybackTreasury'?'提取储备会影响后续任务和回购。':'')+
    (h==='OfficialStore'?'库存不足时同步减少在售数量。':'')
  const options=entries.map((x,i)=>[i,x.label+' · '+custodyUnits(x.token,x.available)])
  editor(title,
    notice(impact,true)+
    dl([['转出账户',addresses()[h]]])+
    label('资产 · 可用数量（最终以合约校验为准）',sel('asset',options,0))+
    field('qty','数量 · SEED 与 NFT 限整数，USDC 最多 6 位小数','','inputmode="decimal"')+
    field('recipient','收款地址','','placeholder="0x…"'),()=>{
      const item=entries[Number(value('asset'))]
      const {args,amount}=withdrawalArgs(s,addresses(),h,item,value('recipient'),value('qty'))
      const diff=[
        ['转出金库',holderLabel(s,h),addresses()[h]],['收款地址','—',args[1]],
        ['资产',item.label,args[0]],['转出数量','—',custodyUnits(item.token,amount)],
        ['转出后库存',custodyUnits(item.token,item.held),custodyUnits(item.token,BigInt(item.held)-BigInt(amount))],
      ]
      return formOp(h,item.method,args,title,diff,{token:item.token,outgoing:true,impact})
    })
  const asset=dialog.querySelector('[name="asset"]'),qty=dialog.querySelector('[name="qty"]')
  asset.onchange=()=>{
    qty.readOnly=entries[Number(asset.value)].method==='withdraw721'
    qty.value=qty.readOnly?'1':''
  }
  asset.onchange()
}
function moveToReserve() {
  const t = s.totals
  editor('主金库 SEED 划入储备',
    notice('转至本轮回购储备，任务预留部分不可提取。', true) +
    dl([['主金库余额', fmt(t.treasury) + ' SEED'], ['储备地址', addresses().BuybackTreasury]]) +
    field('qty', '划入数量 · 整 SEED', '', 'inputmode="numeric"'), () => {
      const args = reserveTransfer(s, addresses(), value('qty'))
      const qty = BigInt(args[2])
      return formOp('Treasury', 'withdraw', args, '主金库 SEED 划入储备', [
        ['储备地址', '—', args[1]],
        ['划入 SEED', '—', fmt(qty)],
        ['主金库余额', fmt(t.treasury), fmt(BigInt(t.treasury) - qty)],
        ['可用储备', fmt(t.availableReserve), fmt(BigInt(t.availableReserve) + qty)],
      ], { token: 'Seed' })
    })
}
function activationSource() {
  if(!live)return '本地沙盒'
  return (live.manifest.chainId===84532?'Base Sepolia · Circle 测试 USDC':'本地链测试 USDC')+
    ' · '+esc(addresses().USDC)
}
const activationPrice=()=>formatUnits(s.quotes.USDC,6).replace(/\.0$/,'')
function withdraw() {
  const balance=parseUnits(s.totals.USDC,6)
  editor(
    '提取 USDC',
    notice('仅限 Treasury 所有者。请核对收款地址，转出后无法撤回。',true)+
    dl([['支付币种','USDC · '+activationSource()],['可提余额',s.totals.USDC+' USDC']])+
    field('qty','数量 · USDC','','inputmode="decimal"')+
    field('recipient','收款地址','','placeholder="0x…"'),
    ()=>{
      const recipient=addr(value('recipient')),input=value('qty')
      if(recipient===addresses().Treasury)throw Error('请换用不同于转出金库的收款地址')
      if(!/^\d+(?:\.\d{1,6})?$/.test(input))throw Error('USDC 数量最多保留 6 位小数')
      const n=parseUnits(input,6)
      if(n<=0n||n>balance)throw Error('数量须为正且不超过余额')
      return formOp('Treasury','withdraw',[addresses().USDC,recipient,String(n)],'提取 USDC',[
        ['收款地址','—',recipient],
        ['USDC 余额',formatUnits(balance,6),formatUnits(balance-n,6)],
        ['转出数量','—',formatUnits(n,6)+' USDC'],
      ],{token:'USDC',impact:'请确认网络与收款人。转出后无法撤回。'})
    },
  )
}
function vault(v) {
  const items = s.rows.flatMap((r) =>
    Object.entries(r.vaults?.[v] || {})
      .filter(([, n]) => BigInt(n))
      .map(([id, n]) => ({ r, id, n })),
  )
  const entries = [{ n: s.vaultBalances[v] || '0', id: '0' }, ...items]
  editor(
    vaultLabel(s, v),
    notice('SEED 转至 BuybackTreasury，NFT 转至 OfficialStore。目标固定。') +
      label(
        '资产和余额',
        sel(
          'entry',
          entries.map(({ r, id, n }, i) => [
            i,
            r ? full(r) + ' · Token #' + id + ' × ' + n : 'SEED · ' + units(n),
          ]),
        ),
      ) +
      '<br>' +
      field('qty', '划转数量', '1'),
    () => {
      const { r, id, n } = entries[+value('entry')],
        token = r?.collection || 'Seed',
        qty = r ? amount(value('qty')) : gameSeed(s, value('qty'), 256)
      if (!BigInt(qty) || BigInt(qty) > BigInt(n)) throw Error('请核对资产和余额')
      return formOp(
        v,
        'forward',
        [addresses()[token], id, qty],
        '配方金库划转',
        [
          ['资产', vaultLabel(s, v), r ? '官方库存' : '回购池'],
          [token + ' #' + id, '划转数量', r ? qty : units(qty)],
        ],
        { token, key: r?.key },
      )
    },
  )
}
function historyRows(list) {
  return (list.length
      ? list
          .map(
            (x) =>
              '<details><summary>' +
              esc(x.time || '#' + x.block) +
              ' &nbsp; ' +
              esc(x.label || x.event) +
              ' · ' +
              esc(x.contract) +
              ' ' +
              (x.field
                ? esc(
                    (x.key || raceLabel(x.race)) +
                      ' / ' +
                      x.field +
                      ' ' +
                      (x.bps === null ? '恢复继承' : pct(x.bps)),
                  )
                : '') +
              '</summary>' +
              (x.tx ? '<code>' + esc(x.tx) + '</code>' : '') +
              '<pre>' +
              esc(x.detail) +
              '</pre></details>',
          )
          .join('')
      : '<p class="loading">暂无操作记录</p>')
}
function historyPage() {
  const list = s.history.filter(
    (x) =>
      !historyTab ||
      (historyTab === 'cash'
        ? x.cash
        : historyTab === 'farm'
          ? x.event==='UnlockGranted' || ['UnlockCatalog','FarmRoster','FarmBalance','TalentLogic','Habitat','RoundPolicy','Marketplace'].includes(x.contract) || x.event==='VitalityChanged' || ['QuestScaleChanged','QuestTermsChanged','QuoteChanged','AnimalTermsChanged','AnimalRepurchased'].includes(x.event) || x.method==='setAnimalTerms' || x.method==='setPrice' || x.method?.startsWith('setQuest')
        : historyTab === 'talent'
          ? x.event === 'TalentChanged' || x.event.includes('天赋') || x.contract === 'TalentBook'
          : !x.cash),
  )
  return (
    title(
      '操作记录',
      live ? '按区块倒序排列。展开查看交易哈希和事件参数。' : '展示本次沙盒中已应用的变更。',
    ) +
    scopePicker('historyTab',[['','全部'],['admin','配置与发行'],['talent','天赋调整'],['farm','游戏参数'],['cash','资金流水']],historyTab,'记录类型')+
    '<section class="panel pad">'+
    historyRows(list) +
    '</section>'
  )
}
function metaPage() {
  const templates = live ? '款式模板与集合设置' : '沙盒款式模板 · 不影响线上资产'
  return (
    title('NFT 元数据','按集合和完整 Token ID 核对合约返回值、JSON 与图片。ERC-1155 按类型列出。',
      '<a class="btn" target="_blank" rel="noopener" href="https://github.com/kKAqua/Blockshire/blob/ver-005/docs/MECHANICS.zh-CN.md#v005-nft-sync">白皮书 ↗</a>') +
    '<div id="token-browser"></div><details class="tm-legacy"><summary>'+templates+'</summary>' +
    notice('以下导出为 nft/合集/metadata/ 下的款式模板。链上个体原文请在上方按完整 Token ID 下载。') +
    btn('batch','导出款式模板','mini') +
    '<div class="stack"><section class="panel">' +
    table(
      ['系列', 'external_url 前缀', '操作'],
      groups
        .map((g, i) =>
          tr([
            captions[i] + ' · ' + g,
            esc(
              s.uris[g]
                ? s.uris[g].length > 58
                  ? s.uris[g].slice(0, 55) + '…'
                  : s.uris[g]
                : '合约内置 JSON',
            ),
            btn('uri', '设置外链', 'mini', g),
          ]),
        )
        .join(''),
    ) +
    '</section><section class="panel">' +
    rowFilters() +
    '<div id="rows">' +
    rowsHTML() +
    '</div></section></div></details>'
  )
}
function imageUri(r,selected) {
  if (r.collection==='GenesisCharacters') throw Error('角色图片由链上穿戴生成')
  const ids = imageIds(r)
  if (!ids.length) return show('单件图片',asset(r,true)+notice('这款 ERC-721 尚无存续的 Token。铸造后可按实际 Token ID 指定图片。'))
  const id = selected ?? ids[0]
  if (!ids.includes(id)) throw Error('请选择当前款式的 Token ID')
  const prior = s.imageUris[r.collection+'/'+id] || ''
  const allowed = !live || s.owners.Genesis === s.account
  const impact = '仅更新所选编号的链上图片。清空可恢复默认图。'
  const html=asset(r,true)+'<hr>'+notice(impact,!!s.uris[r.collection])+
    label('实际 Token ID',sel('tokenId',ids,id,ids.length===1?'disabled':''))+
    field('imageUrl','BlockShire GitHub Pages 下的 PNG',prior,allowed?'placeholder="https://kkaqua.github.io/Blockshire/nft/Houses/images/0.png"':'readonly')+
    '<p class="hint">Genesis 管理员 · 最长 512 字节</p>'
  if (!allowed) show('单件图片 · 只读',html)
  else editor('单件图片 · '+r.zh,html,()=>{
    const next=imageChange(r,id,prior,value('imageUrl'))
    if(next.uri && !repositoryPNG(next.uri)) throw Error('请选择 BlockShire GitHub Pages 下的 PNG')
    return formOp('Genesis','setImageURI',[addresses()[r.collection],id,next.uri],
      '单件图片 · '+r.collection+' #'+id,next.diff,{key:r.key,collection:r.collection,impact})
  })
  F('tokenId').onchange=()=>imageUri(r,value('tokenId'))
}
function uri(collection) {
  const prev = s.uris[collection] || ''
  editor(
    '设置 BaseURI · ' + collection,
    notice('目录须以 https:// 或 ipfs:// 开头，以 / 结尾。仅设置 external_url，清空可移除外链。JSON 始终由合约生成。') +
      field('url', '展示目录', prev, 'placeholder="ipfs://…/"'),
    () => {
      const url = value('url')
      if (url && (!/^(https|ipfs):\/\/.+\/$/.test(url) || url.length > 512 || /[^!-~]|["\\]/.test(url)))
        throw Error('请核对目录格式')
      return formOp(
        'Genesis',
        'setBaseURI',
        [addresses()[collection], url],
        '设置 ' + collection + ' BaseURI',
        [['展示目录', prev || '合约内置', url || '合约内置']],
        { collection, impact: '仅更新该集合的 external_url。JSON 仍由合约生成。' },
      )
    },
  )
}
function save(name, content) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof content === 'string' ? content : readable(content)], { type: 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
const display = (r, doc) => metadata(s, r, doc)
async function metadataOne(r, imported) {
  const valid = stillInspecting()
  const { doc, diff } = await display(r, imported)
  if (!valid()) return
  const path = pathOf(r)
  show(
    '元数据核对 · ' + r.zh,
    asset(r, true) +
      '<hr>' +
      notice(
        (imported ? '所选文件' : '素材库快照') +
          ' 与 ' +
          mode() +
          ' 生效值对比。可选择从合集目录下载的模板 JSON 进行核对。',
      ) +
      label('选择 JSON 文件', input('json', '', 'type="file" accept=".json"')) +
      '<hr>' +
      (diff.length
        ? table(['字段', '文件', '生效'], diff.map((a) => tr(a.map(esc))).join(''), 'diff')
        : tag('所核对字段一致')) +
      '<p class="hint">' + esc(path) +
      '</p><details><summary>更新后的 JSON</summary><pre>' +
      esc(readable(doc)) +
      '</pre></details>',
    path ? 'submit' : null,
    '导出 JSON',
  )
  F('json').onchange = () =>
    run(async () => {
      const file = F('json').files[0]
      if (file) await metadataOne(r, JSON.parse(await file.text()))
    })
  submit = () =>
    save(
      path
        .split('/')
        .pop(),
      doc,
    )
}
function batch() {
  editor(
    '批量导出元数据',
    notice(
      '按合集和款式编号导出模板，保留完整的素材库相对路径。不同个体的链上 JSON 单独导出。',
    ) + label('导出范围', sel('exportGroup', [['', '全部系列'], ...groups])),
    async () => {
      const scope = value('exportGroup'),
        before = s,
        revision = [s.rev, s.itemRevision, s.balanceRevision, s.petRevision].join(),
        files = {}
      for (const r of before.rows.filter((x) => !scope || scope === x.collection)) {
        const { doc } = await display(r)
        if (s !== before || revision !== [s.rev, s.itemRevision, s.balanceRevision, s.petRevision].join()) throw Error('数据已更改，请重试')
        const path=pathOf(r)
        if(Object.hasOwn(files,path))throw Error('模板路径重复 '+path)
        files[path]=doc
      }
      save('blockshire-' + (scope || 'all') + '.json', { revision, block: s.block, files })
      dialog.close()
      notify('已生成 ' + Object.keys(files).length + ' 份 JSON')
    },
    '导出文件包',
  )
}

let farmTab = 4
const farmNames = {
  baseBlocks: '基础周期 · 刻', blocks: '基础周期 · 刻', seedCost: '种子价格 · SEED',
  cost: '购买价格 · SEED', buyback: '作物回购 · SEED', units: '基础产量 · 份',
  water: '每格用水 · 份', thirst: '每只每刻耗水', food: '投喂作物', amount: '每次投喂 · 份',
  plains: '平原系数', coast: '海岸系数', highlands: '高地系数',
}
const regions = ['plains', 'coast', 'highlands']
const farmAccess = () => !live || s.account === s.owners.Homestead
function nameFarm(r){
  if(!s.farmLimits||r?.c!==2||r.g<2)throw Error('请先登记后续世代的农场款式')
  const bs=window.BS,revision=bs?.version?.('farms')
  const current=r.mapName||''
  if(!farmAccess())return show('农场地图名称',dl([['款式',full(r)],['名称',current||'尚未命名']]))
  const preview=bs?.read?.('farms')?.types.find(t=>t.id===Number(r.id))
  editor('农场地图名称 · '+r.zh,field('farmName','地图名称',current||preview?.name||'','maxlength="64"')+
    notice('最多 64 个 UTF-8 字节。只改变地图上的名称，NFT 标识、气候和发行量保持不变。'),()=>{
    const name=farmName(r.id,value('farmName'))
    if(name===current)throw Error('名称未变化')
    return formOp('FarmRoster','nameFarm',[r.id,name],'农场地图名称 · '+r.zh,
      [['名称',current||'未命名',name]],{key:r.key,farmRevision:revision})
  })
}
function editFarmLimits(){
  if(!s.farmLimits)throw Error('本轮仅支持单农场')
  const [limit,perType]=s.farmLimits, revision=window.BS?.version?.('farms')
  const title='农场装配上限',names=['同时装配 · 每位玩家','其中同款 · 每位玩家']
  const impact='总上限按钱包计算，多个角色不叠加。每座农场单独绑定一栋房屋，与附属牧场共用一个名额。调低上限只限制新增装配，已装配农场、持有量和发行量不受影响。'
  if(!farmAccess())return show(title,dl([[names[0],limit],[names[1],perType]])+notice(impact))
  const attrs='type="number" min="1" max="8" step="1" inputmode="numeric"'
  editor(title,grid(field('totalFarms',names[0],limit,attrs)+field('sameType',names[1],perType,attrs))+
    notice(impact)+'<p class="hint">每项可设 1 至 8 个。同款按登记的农场类型计算，同一气候可有不同款式。</p>',()=>{
    const args=farmLimits(value('totalFarms'),value('sameType'))
    const diff=names.flatMap((name,i)=>s.farmLimits[i]===args[i]?[]:[[name,s.farmLimits[i],args[i]]])
    if(!diff.length)throw Error('装配上限未变化')
    return formOp('FarmRoster','setLimits',args,title,diff,{impact,farmRevision:revision})
  })
}
function farmMap(){
  const bs=window.BS,revision=bs?.version?.('farms')
  const snapshot=mapCatalog(s,bs?.read?.('farms'),farmPoint)
  const {limit,types}=snapshot
  const canSave=bs?.saveFarms&&bs.writable&&farmAccess()
  const body=types.map(({id,name,region,x,y})=>{
    const registered=s.rows.find(r=>r.c===2&&Number(r.id)===id)
    const ids=[id,...types.map(t=>t.id).filter(n=>n!==id)].slice(0,64)
    const url='../editor/?view=play&version=005&map=1&farms='+ids.slice(0,limit).join(',')+'&owned='+ids.join(',')
    return tr(['#'+id+' · '+esc(name),registered?'已登记':'仅预览',masks.climates[region+1],
      x+' × '+y,(id>2&&canSave?btn('mapPin','定位','mini',id)+' ':'')+
      (id>2&&registered&&farmAccess()?btn('nameFarm','命名','mini',registered.key)+' ':'')+
      '<a href="'+esc(url)+'" target="_blank" rel="noopener">试玩 ↗</a>'])
  }).join('')
  show('农场地图',notice('本浏览器的 Editor 和 Studio 共用地图设置。新地标可先试玩，正式发行需登记后续世代的农场款式。')+
    table(['地标','款式','气候','坐标',''],body)+
    '<div class="tools">'+(canSave?btn('mapPin','新增预览地标'):'')+
    (farmAccess()?btn('farmRegister','登记农场款式'):'')+'</div>',
    canSave?'submit':null,'同步到工具箱')
  if(canSave)submit=()=>saveFarmMap(snapshot,revision)
}
async function saveFarmMap(snapshot,revision){
  if(!farmAccess())throw Error('请使用家园管理员钱包')
  await window.BS.saveFarms(snapshot,revision)
  dialog.close()
  notify('农场清单和装配上限已同步至本机 Editor 与 Studio')
}
function mapPin(raw){
  const bs=window.BS
  if(!farmAccess()||!bs?.writable||!bs.saveFarms)throw Error('地图配置只读')
  const revision=bs.version('farms'),snapshot=mapCatalog(s,bs.read('farms'),farmPoint)
  const {types}=snapshot
  let id=raw?Number(raw):3
  if(!raw)while(types.some(t=>t.id===id))id++
  const before=types.find(t=>t.id===id)
  if(id<3||raw&&!before)throw Error('请核对地标 ID')
  const registered=s.rows.find(r=>r.c===2&&Number(r.id)===id)
  const others=types.filter(t=>t.id!==id)
  const {places}=atlasPlan({state:{farmRoster:{types:others}}})
  const [x,y]=before?[before.x,before.y]:farmPoint(id)
  const regions=masks.climates.slice(1).map((n,i)=>[i,n])
  const pins=others.map(t=>'<span title="'+esc(t.name)+'" style="position:absolute;left:'+t.x/15.36+'%;top:'+t.y/10.24+'%;color:white;pointer-events:none;transform:translate(-50%,-50%);text-shadow:0 0 4px #000">◆</span>').join('')
  editor('地图地标 · #'+id,grid(field('mapName','预览名称',before?.name??'',registered?.mapName?'disabled':'maxlength="64"')+
    label('气候与试玩场景',sel('mapRegion',regions,before?.region??0,registered?'disabled':'')))+
    '<p class="hint">点选地图空白处或输入坐标。新款沿用所选气候的农场与牧场场景。</p>'+
    '<div id="mapBoard" style="position:relative;cursor:crosshair"><img src="'+esc(atlasImage)+'" alt="世界地图" style="display:block;width:100%">'+pins+
    '<span id="farmSpot" style="position:absolute;transform:translate(-50%,-50%);border:3px solid white;border-radius:50%;background:#d17209;width:17px;height:17px;pointer-events:none"></span></div>'+
    grid(field('mapX','X',x,'inputmode="numeric"')+field('mapY','Y',y,'inputmode="numeric"'))+
    (before&&!registered?check('omitSite','移除此预览地标',false):'')+
    notice('仅保存到本机工具箱。不会登记、铸造或修改链上资产。'),async()=>{
      if(before&&!registered&&F('omitSite').checked)snapshot.types=others
      else {
        const site=farmSite(id,registered?.mapName||value('mapName'),registered?before.region:value('mapRegion'),value('mapX'),value('mapY'))
        if(atlasHit(site.x,site.y,80,places))throw Error('这里距离已有地标太近，请重新选点')
        snapshot.types=[...others,site].sort((a,b)=>a.id-b.id)
      }
      await saveFarmMap(snapshot,revision)
      farmMap()
    },'保存并同步')
  const mark=()=>{
    const pin=$('#farmSpot')
    pin.style.left=Math.min(100,Math.max(0,Number(value('mapX'))/15.36))+'%'
    pin.style.top=Math.min(100,Math.max(0,Number(value('mapY'))/10.24))+'%'
  }
  F('mapX').oninput=F('mapY').oninput=mark
  mark()
  $('#mapBoard').onclick=e=>{
    const rect=e.currentTarget.getBoundingClientRect()
    F('mapX').value=Math.round((e.clientX-rect.left)*1536/rect.width)
    F('mapY').value=Math.round((e.clientY-rect.top)*1024/rect.height)
    mark()
  }
}
const farmFood = i => s.rows.find(r => r.c === 5 && Number(r.id) === 4000 + i)?.zh ?? '#' + (4000 + i)
const farmImpact = crop => crop
  ? '确认后新购种子按新价格结算。新播种使用新参数，地里已有的作物保留原规则。回购价由官方商城单独管理。'
  : '确认后购买和死亡清理按新价格结算。空栏首次入栏时锁定本栏规则，已有动物及同栏补入的动物沿用原规则，直至清空。'

const itemNotes = {
  setEffectBps:'从下一次操作开始按新加成计算。已获得的进度和已开始的生产不重算。100 基点等于 1%。',
  setFill:'满壶或满桶消耗水井容量的指定比例。取水只补差额。已装的水保留，余量低于新容量时方可再取。',
  setDurability:'新上限也用于已持有的工具。若已有磨损达到新上限，至少保留最后 1 点。不会重置免费领取资格。',
  setMaterialCost:'每次合成产出一份。设为 0 会关闭这条配方，已合成的道具不受影响。',
}
const itemFields = (method, id) => ({
  setEffectBps:[['施肥进度','缩短生产周期','首次浇水进度'][id-7000] + ' · 基点'],
  setFill:['满装取水比例 · 基点',id === 7002 ? '水壶容量 · 份' : '水桶容量 · 次'],
  setDurability:['满耐久 · 点'],
  setMaterialCost:['每份' + (id < 6000 ? '饲料' : '肥料') + '的原料数量'],
})[method]
const itemButton = (method, r, text) =>
  btn('itemEdit', text, 'mini', method + '|' + r.key, farmAccess() ? '' : 'disabled')
function itemPage() {
  const recipes = farmTab === 5
  const rows = s.rows.filter(r => r.g === 1 && (recipes ? [5,7].includes(r.c) : r.collection === 'Items'))
    .map(r => {
      const id = Number(r.id)
      if (recipes) return tr([
        btn('linkedAsset',asset(r),'flat hub-row',r.key), id < 6000 ? '饲料' : '肥料',
        s.materialCost[id] ? num(s.materialCost[id]) + ' 份' : tag('未开放', 'grey'),
        itemButton('setMaterialCost', r, s.materialCost[id] ? '调整配方' : '开放配方'),
      ])
      const effect = itemEffects[id], tool = s.plan[waterTools[id]]
      const controls = []
      if (effect) controls.push(itemButton('setEffectBps', r, '效果'))
      if (tool) controls.push(itemButton('setFill', r, '取水'))
      if (s.durability[id]) controls.push(itemButton('setDurability', r, '耐久'))
      return tr([
        btn('linkedAsset',asset(r),'flat hub-row',r.key),
        effect ? ['施肥进度 +','周期 −','首次浇水 +'][id-7000] + pct(s.plan[effect]) : '—',
        tool ? pct(tool.costBps) + ' / ' + tool.uses + (id === 7002 ? ' 份' : ' 次') : '—',
        s.durability[id] ? num(s.durability[id]) + ' 点' : '—',
        '<div class="flex">' + controls.join('') + '</div>',
      ])
    }).join('')
  return '<section class="panel"><div class="pad">' + head(recipes ? '加工铺配方' : '道具效果与耐久') +
    '<p class="sub">' + (recipes
      ? '下表列出合成一份道具的原料用量。每条配方独立生效，玩家可任选一条开放的配方。'
      : '满装取水比例按整口水井计算。工具补购价格与官方回购价在「官方商城」管理。') +
    '</p></div>' +
    table(recipes ? ['原料','产出','每份用量','操作'] : ['道具','效果','取水比例 / 容量','满耐久','调整'], rows) +
    '</section><br>' + notice(recipes ? itemNotes.setMaterialCost : itemNotes.setDurability)
}
function editItem(method, r) {
  if (!farmAccess()) throw Error('需要 Homestead 管理员权限')
  const id = Number(r.id), before = itemValues(s, method, id), labels = itemFields(method, id)
  const heading = '道具参数 · ' + r.zh + ' #' + id
  const body = notice(itemNotes[method]) + grid(labels.map((k,i) =>
    field('item'+i, k, before[i], 'inputmode="numeric"')).join('')) +
    (method === 'setFill' ? '<p class="hint">水井容量为 10,800。满装取水量必须能整除容量。水壶容量可设 3 至 30，水桶可设 1 至 10。</p>' : '') +
    '<div id="item-estimate" aria-live="polite"></div>'
  const values = () => labels.map((_, i) => {
    const n = value('item'+i)
    if (!/^\d+$/.test(n)) throw Error('请输入非负整数')
    return Number(n)
  })
  const facts = list => {
    const [n, uses] = list
    if (method === 'setEffectBps') return [['效果', pct(n)]]
    if (method === 'setFill') return [['满装井水', n * 10800 / 10000], ['每份井水', n * 10800 / (10000 * uses)]]
    if (method === 'setMaterialCost') return [['状态', n ? '开放' : '关闭']]
    return []
  }
  editor(heading, body, () => {
    const next = values()
    const {args} = itemChange(s, method, id, next)
    const diff = labels.map((name,i) => [name,before[i],next[i]])
    const prior = facts(before)
    facts(next).forEach(([k,v],i) => diff.push([k,prior[i][1],v]))
    diff.push(['道具版本',s.itemRevision,String(BigInt(s.itemRevision)+1n)])
    return formOp('TalentLogic', method, args, heading, diff, {key:r.key, impact:itemNotes[method]})
  })
  const refresh = () => {
    const target = $('#item-estimate')
    try {
      const next = values()
      if (next.some((n,i) => n !== before[i])) itemChange(s, method, id, next)
      target.innerHTML = '<br>' + dl(facts(next))
    } catch(e) {
      target.textContent = explain(e)
    }
  }
  dialog.querySelector('.grid').addEventListener('input', refresh)
  refresh()
}

const scoutImpact = '调整按物种作用于所有世代。已发送的侦察保留原判定，变更从下一次侦察起生效。'
const scoutNotice = '资格按玩家在本农场的累计收获次数和田中同时存活的作物种类计算。成熟特产需留在田里，可计入种类数。权重只在该地区当前满足条件的物种间分配。'
const visitLength = x => num(x.window)+' 刻 · '+elapsedText(x.window,s.speed)
const scoutFields = ['seasons','weather','phases','clearPhases']
const scoutOptions = k => {
  if(k==='seasons'||k==='weather') return masks[k].slice(1)
  const times=masks.phases.slice(1)
  return times.map((t,n)=>t+'–'+times[(n+1)%12])
}
function editSpawnRule(r) {
  const i=Number(r.variant), before=s.spawnRules[i], version=s.petRevision
  const heading='侦察条件 · M'+String(i).padStart(3,'0')+' · '+r.zh
  const editable=farmAccess()
  const attrs=editable?'':'disabled'
  const number=(k,range)=>field(k,spawnLabels[k]+' · '+range,before[k],attrs+' inputmode="numeric"')
  const foods=[[255,'不限'],...Array.from({length:16},(_,n)=>[n,farmFood(n)+' · #'+(4000+n)])]
  const region=masks.climates[1+Math.floor((i-1)/5)]
  const body=notice(region+'秘境 · '+scoutImpact)+
    grid(label('开放状态',sel('spawnEnabled',[[1,'开放'],[0,'暂停此物种']],Number(before.enabled),attrs))+
      label(spawnLabels.matureCrop,sel('matureCrop',foods,before.matureCrop,attrs))+
      number('harvests','0–1,000,000')+number('kinds','0–9')+
      number('weight','1–10,000')+number('maxFeeds','1–5'))+
    '<p class="hint">'+scoutNotice+'</p><hr>'+
    '<p class="hint">按游戏时钟选择。每格两小时，起点包含、结束不含。仅勾选雨后时段可设置为雨后专属。前一日下雨或雷雨且今日转晴时，两个时段合并生效，天气需勾选晴。</p>'+
    scoutFields.map(k=>'<h3>'+spawnLabels[k]+'</h3><div class="grid tri">'+
      scoutOptions(k).map((name,n)=>check('scout-'+k+n,name,before[k]&(1<<n),attrs)).join('')+'</div>').join('')+
    '<div id="spawn-summary" aria-live="polite"></div>'
  const values=()=>({
    enabled:value('spawnEnabled')==='1',
    ...Object.fromEntries(['harvests','kinds','matureCrop','weight','maxFeeds'].map(k=>[k,Number(decimal(value(k)))])),
    ...Object.fromEntries(scoutFields.map(k=>[k,readMask(scoutOptions(k),'scout-'+k)])),
  })
  function summary() {
    const target=dialog.querySelector('#spawn-summary')
    try {
      const x=editable?values():before
      validateSpawnRule(x)
      const warnings=spawnWarnings(s,i,x)
      target.innerHTML=dl(spawnFacts(x,farmFood))+warnings.map(t=>notice(esc(t),true)).join('')
    } catch(e) { target.innerHTML=notice(esc(explain(e)),true) }
  }
  if (!editable) show(heading,body)
  else {
    editor(heading,body,()=>{
      if(s.petRevision!==version) throw Error('宠物参数版本已更新，请重新打开')
      const next=values()
      const {args,method,fields}=spawnChange(s,i,next)
      const previous=spawnText(before,farmFood), current=spawnText(next,farmFood)
      const diff=fields.map(k=>[spawnLabels[k],previous[k],current[k]])
      diff.push(['宠物版本',version,String(BigInt(version)+1n)])
      const warnings=spawnWarnings(s,i,next)
      return formOp('Habitat',method,args,heading,diff,{key:r.key,
        impact:[...warnings,scoutImpact].join(' '),warning:warnings.length>0})
    })
    // Listen on the form elements, not the long-lived modal, which also hosts unrelated editors.
    for (const el of $$('#dialog input, #dialog select')) el.addEventListener('input',summary)
  }
  summary()
}

const petImpact = '同一物种各世代共用来访规则。新来访的宠物按新配方、基础驯服概率和期限计算。已有来访保留原条件。旧版回收价只作用于旧入口，本轮正式回购价在「官方商城」设置。'
function petRulesPage() {
  const rows = s.rows.filter(r=>r.c===3 && r.g===1).map(r => {
    const i=Number(r.variant), x=s.petRules[i], rule=s.spawnRules[i], v=spawnText(rule,farmFood)
    const warnings=spawnWarnings(s,i,rule)
    const food=esc(farmFood(x.crop))+' × '+x.units+(x.extraUnits?' + '+esc(farmFood(x.extra))+' × '+x.extraUnits:'')
    return tr([
      btn('linkedAsset',asset(r),'flat hub-row',r.key)+
        '<small>'+masks.climates[1+Math.floor((i-1)/5)]+' · '+v.enabled+' · 权重 '+v.weight+'</small>',
      '收获 ≥ '+v.harvests+' · 活作物 ≥ '+v.kinds+
        '<small>在田成熟作物 · '+esc(v.matureCrop)+'</small>'+warnings.map(t=>'<small>'+esc(t)+'</small>').join(''),
      esc(v.phases)+(rule.clearPhases?'<small>雨后另开 '+esc(v.clearPhases)+'</small>':'')+
        '<small>季节 '+v.seasons+' · 天气 '+v.weather+'</small>',
      visitLength(x)+'<small>'+food+' · '+pct(x.chance)+' / 次，最多 '+rule.maxFeeds+' 次</small>',
      '<div class="tools">'+btn('spawnRule','侦察条件','mini',r.key)+btn('petRule','来访与驯服','mini',r.key)+
        btn('talent','天赋','flat',r.key)+'</div>',
    ])
  }).join('')
  return '<div class="tools">'+btn('worldEdit','基础遭遇率 '+pct(s.world.encounterRate[0]),'mini','encounterRate')+
    btn('worldEdit','结果冷却 '+elapsedText(s.world.scoutCooldown[0],s.speed),'mini','scoutCooldown')+
    (live?.contracts?.UnlockCatalog?btn('unlockManager','秘境路线 · 解锁管理','mini'):btn('worldEdit','秘境路线修复费 '+num(s.world.repairPrice[0])+' SEED','mini','repairPrice'))+'</div>'+
    notice('当前 '+s.speed+' 倍速。'+scoutNotice)+
    '<section class="panel">'+table(['宠物','最低条件','开放时段 · 游戏时间','来访及单次投喂','参数'],rows)+
    '</section><br>'+notice(scoutImpact+petImpact)
}
function editPetRule(r) {
  const i=Number(r.variant), before=s.petRules[i], heading='来访与驯服 · ' + r.zh
  const names = {crop:'主食材',units:'主食数量 · 1–255',extra:'附加食材',extraUnits:'附加数量 · 0–255',
    window:'期限 · 1–65,535 刻',chance:'概率 · 0–10,000 基点',price:'旧版回收价 · 整 SEED'}
  const foods = Array.from({length:16}, (_,n) => [n, farmFood(n) + ' · #' + (4000 + n)])
  const attrs = farmAccess() ? 'inputmode="numeric"' : 'disabled'
  const body=notice(petImpact) +
    grid(Object.keys(names).map(k=>k==='crop'||k==='extra' ? label(names[k],sel(k,foods,before[k],attrs))
      : field(k,names[k],before[k],attrs)).join('')) +
    '<p class="hint">附加数量 0 表示无需第二种食材。100 基点等于 1%。旧版回收价需为 1 至 1,000,000 整 SEED。</p>'
  if (!farmAccess()) return show(heading,body)
  editor(heading,body,()=>{
    const next = Object.fromEntries(Object.keys(names).map(k=>[k,Number(decimal(value(k)))]))
    const {args,method,fields}=petChange(s,i,next)
    const showValue=(k,x)=>k==='crop'||k==='extra'?farmFood(x[k]):k==='chance'?pct(x[k]):num(x[k])
    const diff=fields.map(k=>[names[k],showValue(k,before),showValue(k,next)])
    diff.push(['宠物版本',s.petRevision,String(BigInt(s.petRevision)+1n)])
    return formOp('Habitat',method,args,heading,diff,{key:r.key,impact:petImpact})
  })
}

function farmPage() {
  const crop = farmTab === 4, items = farmTab === 5 || farmTab === 8
  const header = title('农牧与道具对照',
    items || farmTab === 3 ? '单项调整经确认后生效。每次修改都需核对当前参数版本。'
      : '每个游戏日 900 刻，约 '+Number((1800/s.speed).toFixed(1))+' 秒。表中时间为现实分秒，不计天气、天赋及道具加成。',
    tag(farmTab === 3 ? '宠物版本 ' + s.petRevision : items ? '道具版本 ' + s.itemRevision : '农牧版本 ' + s.balanceRevision) +
    tag(live ? farmAccess() ? 'Homestead 管理员' : '只读钱包' : '本地试算', 'grey')) +
    scopePicker('farmTab',[[4,'作物 · 16'],[6,'动物 · 11'],[8,'道具 · 7'],[5,'合成配方 · 27'],[3,'宠物 · 15']],farmTab,'对照分类')
  if (items) return header + itemPage()
  if (farmTab === 3) return header + petRulesPage()
  const rows = s.rows.filter(r => r.c === farmTab && r.g === 1).map(r => {
    const x = farmRule(s, crop, Number(r.id) % 1000)
    const times = farmStats(crop, x, s, Number(r.id)%1000)
    const info = crop
      ? x.water + ' 份 / 格'
      : num(900 * x.thirst) + ' / 只'
    return tr([
      btn('linkedAsset',asset(r),'flat hub-row',r.key), btn('farmEdit', farmAccess() ? '调整' : '查看', 'mini', r.key),
      num(crop ? x.seedCost : x.cost), x.units,
      crop ? tag(info, ['', '', 'grey', 'amber'][x.water]) : info,
      ...times.map(v => v ? v.care + '<small>周期 ' + v.duration + '</small>' : '—'),
    ])
  }).join('')
  return header + '<section class="panel">' +
    '<div class="pad">' + head(crop ? '最短补水间隔' : '普通喂食最低水位') +
    '<p class="sub">' + (crop
      ? '每壶装 ' + s.plan.can.uses + ' 份水。浇一格基础消耗 '+s.world['actionWear-7002'][0]+' 点耐久。雨天与雷雨天自动浇水，不消耗水壶耐久。首次手动浇水后，从最近一次补水开始计时。水分足够维持到成熟时无需再浇。'
      : '最低水位按满栏 3 只覆盖整个生产周期计算，向上取到 0.1%。实际耗水按存活动物数计算，雨天与雷雨天自动补满。') +
    '</p></div>' +
    table([crop ? '种子' : '动物', '参数', '价格 · SEED', '产量', crop ? '单次用水' : '每日耗水', '平原', '海岸', '高地'], rows) +
    '</section><br>' + notice(farmImpact(crop) + ' 修改部署草稿不会改变这些参数。')
}

function editFarm(r) {
  const crop = r.c === 4, i = Number(r.id) % 1000, before = farmRule(s, crop, i)
  const keys = [
    ...(crop ? ['seedCost','baseBlocks','units','water'] : ['cost','blocks','units','thirst','food','amount']),
    ...regions,
  ]
  const fields = keys.map(k => {
    const attrs = farmAccess() ? 'inputmode="numeric"' : 'disabled'
    const options = k === 'food' ? Array.from({length:16}, (_, n) => [n, farmFood(n) + ' · #' + (4000 + n)])
      : k === 'water' ? [[1,'低 · 1 份'], [2,'中 · 2 份'], [3,'高 · 3 份']] : null
    return options ? label(farmNames[k],sel(k, options, before[k], attrs)) : field(k, farmNames[k], before[k], attrs)
  }).join('')
  const view = () => {
    const next = { ...before }
    for (const k of keys) {
      if (!/^\d+$/.test(value(k))) throw Error(farmNames[k] + '须为非负整数')
      next[k] = Number(value(k))
    }
    validateFarmRule(crop, before, next, s.plan.can.uses, s.world.troughRule[0],s.world['animalCare-'+i]?.[0],s.world['maxLifespan-'+((crop?3000:5000)+i)]?.[0])
    return next
  }
  const lifespan=s.world['maxLifespan-'+r.id]?.[0]
  const body = notice(farmImpact(crop)+(lifespan==null?'':' 各适生地基础周期须短于极限寿命 '+lifespan.toLocaleString('en-US')+' 刻。')) +
    '<div class="grid tri" id="farm-form">' + fields + '</div>' +
    '<p class="hint">地区系数 10 代表原时长，0 禁用该地区。须保留至少一个适用地区，周期至少为 900 刻。' +
    (crop ? '当地生长周期不超过 324,000 刻（360 游戏日）。最早可在上次补水后经过本茬周期的 '+pct(s.world['cropCare-'+i][0])+' 再次浇水。' : '每只每刻至少耗水 8，满栏单轮用水不超过 80%。各适生地周期须短于开始饥饿的时间（'+num(s.world['animalCare-'+i][0])+' 刻）。') +
    '</p><div id="farm-estimate" aria-live="polite"></div>'
  const heading = '农牧参数 · ' + r.zh + ' #' + r.id
  if (!farmAccess()) show(heading, body)
  else editor(heading, body, () => {
    const next = view()
    const change = farmChange(s, crop, i, next)
    const display = (k, x) => k === 'food' ? farmFood(x[k]) : x[k]
    const diff = change.fields.map(k => [farmNames[k], display(k,before), display(k,next)])
    const prior = farmFacts(crop, before, s, i)
    farmFacts(crop, next, s, i).forEach(([k, v], j) => {
      if (prior[j][1] !== v) diff.push([k, prior[j][1], v])
    })
    diff.push(['参数版本', s.balanceRevision, String(BigInt(s.balanceRevision) + 1n)])
    return formOp('FarmBalance', change.method, change.args, heading, diff, { key:r.key, impact:farmImpact(crop) })
  })
  const refresh = () => {
    const target = $('#farm-estimate')
    try {
      target.innerHTML = '<h3>调整后 · 现实分秒</h3>' + dl(farmFacts(crop, view(), s, i))
    } catch (e) {
      target.textContent = explain(e)
    }
  }
  $('#farm-form').addEventListener('input', refresh)
  refresh()
}

let planSection = 0
function digest(p = draft) {
  validatePlan(p, data.plan)
  return genesisInput(data.abi.GenesisPlan, p, releaseTag).genesisDigest
}
function planPage() {
  const titles = ['角色', '房屋', '农场', '宠物', '种子', '牧场动物', '道具']
  const section = planSection,
    c = [0, 1, 2, 3, 4, 6, 8][section]
  const edit = (name, key) =>
    field(
      key,
      name,
      key.split('.').reduce((x, k) => x[k], draft),
      'inputmode="numeric" data-path="' + key + '"',
    )
  const names = { ...farmNames, food:'基础食物索引 · 0 至 15' }
  const items = s.rows
    .filter((r) => r.g === 1 && r.c === c)
    .map((r) => {
      const i = c === 3 ? Number(r.id) - 1 : Number(r.id) % 1000
      let html = ''
      if (c === 0)
        html = label(
          '种族',
          sel(
            'race' + i,
            races.map((x, n) => [n, x]),
            draft.races[i],
            'data-path="races.' + i + '"',
          ),
        )
      if (c === 2)
        html = label(
          '气候',
          sel(
            'climate' + i,
            [
              [1, '平原'],
              [2, '海岸'],
              [3, '高地'],
            ],
            draft.climates[i],
            'data-path="climates.' + i + '"',
          ),
        )
      if (c < 3)
        html += bonusFields
          .map((k, n) => edit(effects[n], ['characters', 'houses', 'farms'][c] + '.' + i + '.' + k))
          .join('')
      if (c === 3) html = edit(effects[allFields.indexOf(petPrimary[i])]+'基础值', 'petGrowth.' + i)
      if (c < 4)
        html += specialFields
          .map((_, j) => edit(effects[j + 6], 'special.' + ([0, 13, 16, 19][c] + i) + '.' + j))
          .join('')
      if (c === 4 || c === 6) {
        const arr = c === 4 ? 'crops' : 'breeds'
        html = Object.keys(data.plan[arr][i]).filter(k => k !== 'feedHours')
          .map((k) => edit(names[k], arr + '.' + i + '.' + k))
          .join('')
        if (c === 4)
          html += label(
            '作物标签',
            sel(
              'tags' + i,
              Array.from({ length: 8 }, (_, n) => [n, tagText(n)]),
              draft.cropTags[i],
              'data-path="cropTags.' + i + '"',
            ),
          )
        if (c === 6) html += edit('每游戏刻耗水', 'thirst.' + i) + '<small>各适生地周期须短于 '+num(initialAnimalCare[0])+' 刻。部署后在 NFT 管理中按品种设置饥饿、停产、濒死、饿死时间和每栏共享储粮上限。</small>'
      }
      if (c === 8)
        html =
          edit('施肥增加进度', 'fertilizerBps') +
          edit('饲料缩短周期', 'feedBps') +
          edit('首次浇水增加进度', 'wateringBps') +
          edit('水壶取水比例', 'can.costBps') +
          edit('水壶容量 · 份', 'can.uses') +
          edit('水桶取水比例', 'bucket.costBps') +
          edit('水桶每次取水可用次数', 'bucket.uses')
      return (
        '<section class="panel pad" id="draft-'+r.key+'">' +
        (c === 8 ? '<h2>肥料、饲料与水具</h2>' : asset(r, true)) +
        '<hr><div class="grid tri">' +
        html +
        '</div>' +
        ([4, 6].includes(c) ? '<div id="care-' + i + '"></div>' : '') +
        '</section>'
      )
    })
    .join('')
  const msg = '本页编辑新部署的初始配置。运行中的游戏请前往 <a href="#nfts">NFT 管理</a> 或 <a href="#world">游戏参数</a>。'
  return (
    title(
      'Genesis 配置',
      msg,
      (live ? btn('resetPlan', '复制链上初值') : btn('originalPlan', '载入原始示例')) +
        btn('suggestedPlan', '载入建议值') +
        btn('workspacePlan', '载入本机草稿') +
        btn('saveWorkspacePlan', '保存并同步','primary') +
        btn('importPlan', '导入 JSON') +
        btn('exportPlan', '导出配置'),
    ) +
    '<div class="panel pad"><div class="row"><h2>部署草稿</h2>' +
    (!live ? btn('tryPlan', '在沙盒试用', 'mini') : tag('用于新轮次')) +
    '</div><p class="sub" id="digest"></p><p class="hint">加成和取水比例用基点表示，100 基点为 1%。气候系数 10 为原时长，0 表示不适用。可保存到同一浏览器的部署页或导出 JSON。</p></div><br>' +
    scopePicker('planSection',titles.map((t,i)=>[i,t]),section,'部署分类')+
    '<div class="stack">'+
    items +
    '</div>'
  )
}
function updateDigest() {
  const el = $('#digest')
  if (!el) return
  try {
    const hash = digest()
    if (planSection === 4) draft.crops.forEach((crop, i) => {
      $('#care-' + i).innerHTML = dl(careFacts(crop))
    })
    if (planSection === 5) draft.breeds.forEach((breed, i) => {
      $('#care-' + i).innerHTML = dl(disposalFacts(breed))
    })
    el.textContent =
      (hash === digest(data.plan) ? '建议配置' : hash === digest(data.original) ? '原始示例' : '自定义配置') +
      ' · 摘要 ' +
      hash
  } catch (e) {
    if (planSection === 4 || planSection === 5) for (const card of $$('[id^="care-"]')) card.textContent = ''
    el.textContent = explain(e)
  }
}
function resetPlan(p = live ? live.manifest.genesis : data.plan, source = live ? '当前链上定稿' : '建议配置',version = projectVersion) {
  editor(
    '重置部署草稿',
    notice('将用' + source + '替换本地修改。', true),
    () => {
      draft = structuredClone(p)
      projectVersion=version
      dialog.close()
      render()
    },
    '重置草稿',
  )
}
function importPlan() {
  editor(
    '导入 Genesis 配置',
    notice('选择完整的 genesis.json。通过格式和数值检查后将替换本地草稿。') +
      label('配置文件', input('planFile', '', 'type="file" accept=".json"')),
    async () => {
      const file = F('planFile').files[0]
      if (!file || file.size > 1000000) throw Error('请选择小于 1 MB 的 JSON 文件')
      const p = JSON.parse(await file.text())
      digest(p)
      draft = p
      dialog.close()
      render()
    },
    '检查并导入',
  )
}
function tryPlan() {
  digest()
  editor(
    '试用 Genesis 配置',
    notice('将重置当前沙盒的所有模拟操作，载入本地草稿。', true),
    () => {
      s = draftPreview({ ...data, plan: structuredClone(draft) })
      goto('nfts')
      notify('沙盒已切换到草稿配置')
    },
    '载入沙盒',
  )
}

const wallets = new Map()
window.addEventListener('eip6963:announceProvider', (e) => {
  const { provider, info } = e.detail || {}
  if (typeof provider?.request === 'function' && typeof info?.name === 'string')
    wallets.set(provider, info.name)
})
window.dispatchEvent(new Event('eip6963:requestProvider'))
const sessionEvents = ['accountsChanged', 'chainChanged', 'disconnect']
function disconnect() {
  nonce++
  op = null
  approved = null
  back = null
  for (const k of sessionEvents) tokenWallet?.removeListener?.(k, disconnect)
  tokenWallet = null
  live?.close()
  live = null
  s = draftPreview(data)
  goto('overview')
  notify('已结束连接，回到沙盒')
}
function connect() {
  if (live) {
    show(
      '当前连接',
      dl([
        ['钱包', s.account],
        ['网络', live.manifest.chainId],
        ['轮次', live.manifest.tag],
        ['区块', s.block],
        ['创世摘要', live.manifest.genesisDigest],
        ...Object.entries(s.owners).map(([k, v]) => [k + ' 管理员', v]),
      ]) +
        '<hr>' +
        notice('断开连接后会恢复沙盒数据。部署草稿保持不变。'),
      'disconnect',
      '断开连接',
    )
    return
  }
  if (!wallets.size && window.ethereum)
    for (const w of window.ethereum.providers || [window.ethereum])
      wallets.set(w, '浏览器钱包 ' + (wallets.size + 1))
  const choices = Array.from(wallets)
  const msg = notice(
    '选择与此运营台版本匹配的 Ver. 005 轮次，或导入可信的部署清单。请独立核对轮次与合约地址。无需输入私钥或助记词。连接会替换沙盒数据，保留部署草稿。',
    true,
  )
  if (!choices.length) {
    show(
      '连接钱包',
      msg +
        '<h3>未检测到浏览器钱包</h3><p>请在安装 MetaMask 等钱包扩展的浏览器中打开管理后台，切换到 Base Sepolia 或本地 Anvil，再选择已发布轮次或导入 manifest.json。</p>' +
        notice('无需钱包也可以使用当前沙盒，预览配置并导出 JSON。'),
    )
    return
  }
  editor(
    '连接钱包',
    msg +
      label(
        '浏览器钱包',
        sel(
          'provider',
          choices.map(([, n], i) => [i, n]),
        ),
      ) +
      '<hr>' +
      label('选择 manifest.json', input('manifest', '', 'type="file" accept=".json"')) +
      '<div id="deployment"></div><p class="sub">支持 Base Sepolia · 84532 和本地 Anvil · 31337。连接后按合约权限显示身份。</p>',
    async () => {
      const wallet = choices[+value('provider')][0]
      const ticket = ++nonce
      const m = await getManifest()
      if (!m?.addresses?.Genesis || !m.receipts?.length) throw Error('请导入已完成部署的 manifest.json')
      if (fixedWaterDays(m.genesis.crops[0]) !== fixedWaterDays(data.plan.crops[0]))
        throw Error('该部署使用不同的作物照料规则，请使用与合约版本匹配的运营台。')
      if (!dialog.open || ticket !== nonce) return
      pending = true
      const progress = dialog.querySelector('.err')
      try {
        progress.textContent = '请在钱包中连接账户…'
        const account = await connectAccount(wallet, m.chainId)
        progress.textContent = '正在核对合约地址、部署收据和链上事件…'
        const session = await openRound(wallet, data, m, account)
        if (ticket !== nonce || !dialog.open) {
          session.close()
          return
        }
        tokenWallet = wallet
        live = session
        publishRound(session.manifest)
        s = live.state
        for (const k of sessionEvents) wallet.on?.(k, disconnect)
        goto('overview')
        notify('已载入链上数据')
      } finally {
        pending = false
        progress.textContent = ''
      }
    },
    '连接并校验',
  )
  const getManifest = chooseRound(F('manifest'), $('#deployment'), 'zh', text => checkFile(text, '__WALLET_ROUND__'))
  F('manifest').onchange = () =>
    run(async () => {
      const dest = $('#deployment')
      dest.textContent = ''
      const m = await getManifest()
      if (!m?.addresses?.Genesis || !m.receipts?.length) throw Error('请导入已完成部署的 manifest.json')
      dest.innerHTML =
        '<hr>' +
        dl([
          ['待核对轮次', m.tag],
          ['链 ID', m.chainId],
          ['Genesis', m.addresses.Genesis],
          ['Homestead', m.addresses.Homestead],
          ['初始配置摘要', m.genesisDigest],
        ])
    })
}
async function refresh() {
  if (!live) {
    editor(
      '重置沙盒',
      notice('清空本页的模拟操作，恢复示例数据。部署草稿和工具箱定稿会保留。', true),
      () => {
        s = draftPreview(data)
        goto(page)
        notify('已重置沙盒')
      },
      '恢复示例',
    )
    return
  }
  const session = live
  pending = true
  notify('正在同步区块和事件…')
  try {
    const next = await session.reload()
    if (session === live) {
      s = next
      render()
      notify('已同步至区块 #' + s.block)
    }
  } finally {
    pending = false
  }
}
function quote(v) {
  if (v!=='USDC') throw Error('激活币种无效')
  const prior = s.quotes[v]
  const showQuote = n => BigInt(n) ? formatUnits(n,6).replace(/\.0$/,'')+' '+v : '关闭'
  if (live && s.owners.Genesis !== s.account) return show('激活单价 · '+v,dl([['当前报价',showQuote(prior)],['可修改角色','Genesis 管理员']]))
  editor(
    '激活单价 · ' + v,
    notice(activationSource()+'。仅影响新激活的钱包。激活和人物首装均不发放 SEED。') +
      field('quotePrice','激活费用 · '+v,formatUnits(prior,6).replace(/\.0$/,''),'inputmode="decimal"') +
      '<p class="hint">最多 6 位小数，最高 1,000。填 0 将暂停所有新激活。</p>',
    () => {
      const input = value('quotePrice')
      if (!/^\d{1,4}(?:\.\d{1,6})?$/.test(input)) throw Error('请输入非负金额，最多保留 6 位小数')
      const n = parseUnits(input,6).toString()
      if (BigInt(n) > 1000000000n) throw Error('激活单价不能超过 1,000')
      if (n===prior) throw Error('单价未变化')
      return formOp('Genesis','setPrice',[addresses()[v],n],'激活单价 · '+v,[[v,showQuote(prior),showQuote(n)]],
        {token:v,impact:'旧报价将失效。使用旧报价的玩家需要刷新后重新提交。'})
    },
  )
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'),
    el = e.target.closest('[data-act]')
  if (a) e.preventDefault()
  if (pending || !s) return
  if (a) {
    if (a.getAttribute('href') === '#presets') presetTab = 0
    goto(a.getAttribute('href').slice(1))
    return
  }
  if (!el) return
  if(el.closest('#results') && dialog.open) dialog.close()
  const v = el.dataset.v,
    r = find(v)
  run(async () => {
    const routes=live?.contracts?.UnlockCatalog&&el.dataset.act==='worldEdit'&&v.split('|')[0]==='repairPrice'
    switch (routes?'unlockManager':el.dataset.act) {
      case 'route':
        return goto(v)
      case 'search':
        return openSearch()
      case 'demandPreview':{
        if(page!=='treasury')goto('treasury')
        if(!live&&window.BS?.saveEconomy){
          await customElements.whenDefined('bs-economy')
          await window.BS.ready
          document.querySelector('bs-economy')?.showDemand()
        }else document.getElementById('poolReview')?.scrollIntoView({block:'center'})
        return
      }
      case 'menuPreview':{
        if(page!=='treasury')goto('treasury')
        if(!live&&window.BS?.saveEconomy){
          await customElements.whenDefined('bs-economy')
          await window.BS.ready
          document.querySelector('bs-economy')?.showMenu()
        }else{
          const menu=document.getElementById('liveMenu')
          if(menu){menu.open=true;menu.scrollIntoView({block:'center'})}
        }
        return
      }
      case 'beer':
        return await editBeer()
      case 'vitality':
        return editVitality()
      case 'sessionPolicy':
        return editSessionPolicy()
      case 'sessionUsage':
        return sessionUsage()
      case 'draftAsset':
        planSection=r.c
        goto('genesis')
        return document.getElementById?.('draft-'+r.key)?.scrollIntoView?.({block:'start'})
      case 'stale': {
        const bs=window.BS,old=bs.read('admin',releaseTag).assets
        return show('待复核的定稿',notice('这些款式在上次保存部署草稿后有新定稿。请检查定稿属性，在部署草稿中核对后再保存。')+
          table(['款式','草稿引用','最新定稿'],outstanding(bs,s.rows).map(r=>
            tr([linkedAsset(r),'v'+old[keyFor(r)].revision,'v'+r.studioRev])).join(''))+
          '<hr><a class="btn" href="#genesis">核对部署草稿 →</a>')
      }
      case 'studioInfo': {
        const item=window.BS.get(keyFor(r))
        return show('Studio 定稿 · v'+item.revision,asset(r,true)+
          '<p class="sub">'+esc(item.name)+' · '+esc(item.nameZh)+'</p><hr>'+
          dl(item.metadata.attributes.filter(t=>!window.BS.isTalent(t.trait_type)).map(t=>[t.trait_type,t.value]))+
          notice('展示属性来自 Studio 定稿。天赋与游戏规则由管理台单独设置。'))
      }
      case 'petLab':
        return window.open('../toolbox/admin/pet-rules.html?asset='+encodeURIComponent('Wildlife/1/'+v),'_blank','noopener')
      case 'sendLimit': {
        const {resizeParty,equipLimit}=await import('../toolbox/pet-rules.mjs?v=estate4')
        const n=s.world.equipLimit[0]
        return editor('同步到工具箱 · 队伍与个体规则',notice('同步装配、跟随、加成上限和新个体分布。仅影响当前浏览器的预览，不重抽练习收藏。')+
          dl([['当前',equipLimit()+' 只'],['同步后',n+' 只']]),()=>{
            syncPetPreview()
            resizeParty(n)
            dialog.close()
            notify('已同步队伍和个体规则')
          },'同步试算')
      }
      case 'sendWish': {
        const store='blockshire:wish-limits:1', before=localStorage.getItem(store)
        const [personal,global]=s.world.wishLimits
        return editor('同步到 Editor · 许愿池每月限额',
          notice('仅影响本浏览器的 Editor 练习，重新打开许愿池即可生效。保留本月已用次数，公开游戏与合约不受影响。')+
          dl([['每个钱包',num(personal)+' 次'],['全服发奖',global?num(global)+' 件':'不限']]),()=>{
            if(localStorage.getItem(store)!==before)throw Error('试算限额已变化，请重新核对')
            localStorage.setItem(store,JSON.stringify([personal,global]))
            dialog.close()
            notify('已同步许愿池试算限额')
          },'同步试算')
      }
      case 'sendTrial':
        return sendTrial(+v)
      case 'renameFee':
        return editRenameFee()
      case 'drawSettings':
        return drawSettings(Number(v))
      case 'starterWeights':
        return editStarter(Number(v))
      case 'openBatch':
        return openDraw(Number(v))
      case 'closeBatch':
        return closeDraw()
      case 'syncDraw':
        return syncDraw()
      case 'regrowth':
        return editRegrowth(r)
      case 'unlockManager': {
        const session=live,state=s,ticket=nonce
        return unlockPanel({live,show,dialog,btn,esc,formOp,review,getAddress:addr,worldRules,world:s.world,paused:s.paused,
          canGrant:!!session&&farmAccess(),current:()=>live===session&&state===s&&ticket===nonce})
      }
      case 'farmUnlock': {
        const session=live,state=s,ticket=nonce
        return farmUnlockPanel({live,show,dialog,btn,esc,formOp,review,getAddress:addr,readFarmUnlocks,grantChoices,kind:Number(v)||0,
          canGrant:!!session&&farmAccess()&&!state.paused[Number(v)===4?6:4],current:()=>live===session&&state===s&&ticket===nonce})
      }
      case 'farmLimits':
        return editFarmLimits()
      case 'nameFarm':
        return nameFarm(r)
      case 'farmMap':
        return farmMap()
      case 'mapPin':
        return mapPin(v)
      case 'farmRegister':
        return edition(true,2)
      case 'worldEdit':
        return worldEdit(worldScope(),v)
      case 'selectAsset':
        if (r) inspectAsset(r)
        return
      case 'linkedAsset':
        if (!r) return
        selectHub(r)
        if (page !== 'nfts') return goto('nfts')
        if (dialog.open) dialog.close()
        render()
        return $('#hub-detail')?.scrollIntoView?.({block:'nearest'})
      case 'assetLog':
        return assetLog(r)
      case 'recipeList':
        return recipeList(r)
      case 'clearHub':
        hub.collection = hub.tier = hub.query = ''
        return render()
      case 'spawnRule':
        return editSpawnRule(r)
      case 'petRule':
        return editPetRule(r)
      case 'itemEdit': {
        const [method, key] = v.split('|')
        return editItem(method, find(key))
      }
      case 'farmEdit':
        return editFarm(r)
      case 'pickTab':
        presetTab = Number(v)
        return goto('presets')
      case 'editPlan':
        planSection = [6, 0, 1, 2, 3, 4, 5, 0][presetTab]
        return goto('genesis')
      case 'originalPlan':
        return resetPlan(data.original, '原始示例')
      case 'suggestedPlan':
        return resetPlan(data.plan, '建议配置')
      case 'savePreset':
        digest(data.plan)
        save('genesis.dashboard.json', data.plan)
        return notify('已导出完整建议配置，不含临时调整')
      case 'close':
        nonce++
        dialog.close()
        break
      case 'connect':
        return connect()
      case 'disconnect':
        return disconnect()
      case 'refresh':
        return refresh()
      case 'submit':
        return submit()
      case 'back':
        return back()
      case 'confirm':
        return confirm()
      case 'openShop':
        return openBoutique(boutiqueFor(Number(v)),Number(v))
      case 'collection':
        return goto('nfts', v)
      case 'palette':return paletteEditor(r)
      case 'individuals':
        return await petDetails(r)
      case 'info':
        return info(r)
      case 'issue':
        return issue(r)
      case 'edition':
        return edition(false, dialog.open && F('category') ? +value('category') : undefined)
      case 'catalog':
        return launchCatalog()
      case 'register':
        return edition(true)
      case 'race':
        return talent(null, Number(v) || 0)
      case 'talent':
        return talent(r,0,r?.c===3?Math.max(0,allFields.findIndex(k=>current(s,r)[k]>0)):0)
      case 'add':
        return addIngredient()
      case 'remove':
        return el.closest('.part').remove()
      case 'animalTerms':
        return editAnimalTerms(r)
      case 'price':
        return price(r)
      case 'budget':
        return budget(+v || 0)
      case 'npc':
        return editNpc(+v)
      case 'removeNpc':
        return removeNpc(+v)
      case 'questBudget':
        return editQuestBudget(v==='preset')
      case 'mailFeedback':return sealedMailbox(true)
      case 'mailSealed':return sealedMailbox()
      case 'mailConnect':
      case 'mailDisconnect':
      case 'mailRefresh':
      case 'mailInbox':
      case 'mailSent':
      case 'mailReadAll':
      case 'mailReply':
      case 'mailCompose':
      case 'mailInterval':
        return adminMail(el.dataset.act,v)
      case 'checkWallet':
        return checkWallet()
      case 'pause':
        return setPaused(+v)
      case 'stock':
        return stock(r)
      case 'offerGoods':
        return offerGoods(Number(v))
      case 'issueGarment':
        return issueGarment(Number(v))
      case 'burnProduce': {
        const [k, id] = v.split('|')
        return burnStock(find(k), id)
      }
      case 'restock': {
        const item=inventoryRows().find(x=>x.r.key===v)
        if(!item||item.next<=item.listed)throw Error('暂无可用补货数量，请刷新')
        return listing(item.r,item.r.id,item)
      }
      case 'listing': {
        const [k, id] = v.split('|')
        return listing(find(k), id)
      }
      case 'mint':
        return review(
          formOp(
            'MintController',
            'mintStock',
            identity(r),
            '铸入官方库存 · ' + full(r),
            [['累计铸造', r.issued, String(BigInt(r.issued) + 1n)]],
            { key: r.key, impact: '占用铸造额度。如要在商城出售，入库后仍需单独上架。'+(s.world.wishLimits?'许愿池启用后，入库即可参与后续抽取。':'') },
          ),
          () => stock(r),
        )
      case 'policy':
        return fiscalAction(v)
      case 'reserve':
        return moveToReserve()
      case 'takeAsset':
        return takeAsset(v)
      case 'withdraw':
        return withdraw()
      case 'quote':
        return quote(v)
      case 'vault':
        return vault(v)
      case 'cash':
        goto('history')
        historyTab = 'cash'
        return render()
      case 'tokenData':
        tokenFocus = {collection:r.collection,design:String(r.id)}
        return goto('metadata')
      case 'imageUri':
        return imageUri(r)
      case 'uri':
        return uri(v)
      case 'batch':
        return batch()
      case 'metadataOne':
        return metadataOne(r)
      case 'resetPlan':
        return resetPlan()
      case 'ninePlots':
        return reviewNinePlots()
      case 'publishOperating':
        return reviewOperating(false)
      case 'restoreOperating':
        return reviewOperating(true)
      case 'saveWorkspacePlan': {
        const hash=digest(), stale=outstanding(window.BS,s.rows)
        const revisions=s.rows.filter(r=>r.g===1).map(r=>r.studioRev).join('/')
        return editor('保存 Ver. 005 部署草稿', notice('用当前初始配置更新本浏览器的部署草稿和工具箱属性。不会保存临时沙盒操作，也不会发起交易。')+
          (stale.length?notice('本次将确认 '+stale.length+' 款新定稿的引用版本。'+stale.map(r=>esc(r.zh)+' v'+r.studioRev).join('、'),true):'')+
          '<p class="mono">'+esc(hash)+'</p>',async()=>{
            if(revisions!==s.rows.filter(r=>r.g===1).map(r=>r.studioRev).join('/'))throw Error('Studio 定稿已更新，请重新核对。')
            if(writingPlan)return
            if(hash!==digest())throw Error('草稿已改变，请重新预览')
            writingPlan=true
            try{
              await syncPlan(data,draft,window.BS,digest,projectVersion)
              projectVersion=versionOf(window.BS)
              dialog.close()
              render()
              notify(window.BS?.savePlan?'已同步部署草稿与工具箱 · '+hash.slice(0,12):'已保存部署草稿 · '+hash.slice(0,12))
            }finally{writingPlan=false}
          },'保存并同步')
      }
      case 'workspacePlan': {
        const stored=window.BS?.read?.('admin',releaseTag)
        if(stored&&(stored.schema!==1||digest(stored.plan)!==stored.digest))throw Error('版本草稿校验失败')
        const saved = stored?.plan ?? await sharedDraft(digest)
        return resetPlan(saved,'Ver. 005 工具箱草稿（摘要 '+digest(saved)+'）',versionOf(window.BS))
      }
      case 'importPlan':
        return importPlan()
      case 'exportPlan':
        digest()
        return save('genesis.json', draft)
      case 'tryPlan':
        return tryPlan()
    }
  })
})
document.addEventListener('change',e=>{
  const {name,value}=e.target
  if(pending||dialog.open||!s)return
  switch(name){
    case 'viewMode':return goto(value)
    case 'farmTab':farmTab=Number(value);break
    case 'presetTab':presetTab=Number(value);break
    case 'historyTab':historyTab=value;break
    case 'planSection':planSection=Number(value);break
    default:return
  }
  render()
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (dialog.open) return
  if (page === 'nfts' && el.closest('.hub-filters') && ['collection','tier','query'].includes(el.name)) {
    nonce++
    if(el.name==='collection'&&isBoutique(el.value))return openBoutique(el.value)
    hub[el.name] = el.value
    updateHub()
  } else if (el.closest('.controls')) {
    if (el.name === 'collection') filter = el.value
    if (el.name === 'tier') tier = el.value
    if (el.name === 'query') query = el.value
    $('#rows').innerHTML = rowsHTML()
  } else if (el.dataset.path) {
    const path = el.dataset.path.split('.'),
      k = path.pop()
    path.reduce((x, n) => x[n], draft)[k] = /^\d+$/.test(el.value) ? Number(el.value) : el.value
    updateDigest()
  }
})
dialog.addEventListener('cancel', (e) => {
  if (pending) e.preventDefault()
  else nonce++
})
document.addEventListener('keydown', (e) => {
  if(!s||pending||dialog.open||e.isComposing||e.target?.matches?.('input,select,textarea,[contenteditable]'))return
  if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')){e.preventDefault();openSearch()}
})
function assetInUrl(){
  const key=new URLSearchParams(location.search).get('asset')
  return key&&s.rows.find(r=>keyFor(r)===key)
}
async function sendTrial(id){
  const selected=s, ticket=nonce
  const rules=await import('../toolbox/pet-rules.mjs?v=estate4')
  if(selected!==s||ticket!==nonce)return
  const rule=rules.validateRule({...s.spawnRules[id],...s.petRules[id]})
  const record=rules.draft(), rate=s.world.encounterRate[0], cooldown=s.world.scoutCooldown[0]
  const prior=rules.rulesFor(id,record)
  const changes=Object.entries(rule).filter(([k,v])=>v!==prior[k])
  const fields={...spawnLabels,window:'来访期限',chance:'驯服率 · 基点',crop:'主食材编号',units:'主食数量',extra:'附加食材编号',extraUnits:'附加食材数量'}
  const rows=[['全局遭遇率',pct(record.rate),pct(rate)],['全局冷却 · 刻',record.cooldown,cooldown],
    ...changes.map(([k,v])=>[fields[k]||k,prior[k],v])]
  editor('同步到 Editor · M'+String(id).padStart(3,'0'),
    notice('将此物种的侦察与驯服参数、全局遭遇率和冷却复制到当前浏览器的遭遇试算。其余物种、部署草稿与链上规则保持不变。')+
    table(['参数','试算原值','同步后'],rows.map(row=>tr(row.map(esc))).join(''),'diff'),async()=>{
      if(selected!==s)throw Error('会话已切换，请重新核对')
      await rules.saveCandidate(id,rule,rate,record.version,cooldown)
      dialog.close()
      notify('已同步到 Editor 遭遇试算和图鉴')
    },'同步试算')
}
function flushWorkspace(){
  if(refreshQueued&&!dialog.open&&!pending&&s&&!document.activeElement?.matches?.('input,select,textarea')){
    refreshQueued=false
    render()
  }
}
dialog.addEventListener('close',flushWorkspace)
document.addEventListener('focusout',()=>queueMicrotask(flushWorkspace))
window.addEventListener('popstate', () => {
  if (s && !pending) {
    const r=assetInUrl()
    if(r)selectHub(r)
    goto(location.hash.slice(1))
  }
})
try {
  data = await readCatalog('__WALLET_CATALOG__')
  requireReleaseCatalog(data)
  const bs=window.BS
  if(bs?.stats){
    await bs.ready
    decorate(data.rows,bs)
    projectVersion=versionOf(bs)
    bs.on(event=>{
      if(event.topic==='economy')return // Managed by the simulator, including stale edits.
      if(event.topic==='farms'&&event.remote&&!live){
        const rules=bs.read('farms')
        if(rules)s.farmLimits=farmLimits(rules.limit,rules.perType)
      }
      if(event.topic==='final'){
        decorate(data.rows,bs)
        decorate(s.rows,bs)
      }
      if(event.topic==='operating' && event.remote && event.key===releaseTag)
        notify('工具箱有新的农牧快照。当前设置已保留，可在沙盒核对差异。')
      if(event.topic==='admin' && event.remote && event.key===releaseTag && projectVersion!==versionOf(bs))
        notify('另一页更新了部署草稿。请先导出未保存的修改，再载入新草稿。')
      if(pending||dialog.open||document.activeElement?.matches?.('input,select,textarea,bs-economy')){
        refreshQueued=true
      } else render()
    })
  } else watchStudio(data.rows, changed => {
    for (const record of changed) applyFinal(s.rows, record)
    if (!pending && !dialog.open && !document.activeElement?.matches?.('input,select,textarea')) render()
  })
  s = draftPreview(data)
  draft = structuredClone(data.plan)
  const map=bs?.read?.('farms')
  if(map)s.farmLimits=farmLimits(map.limit,map.perType)
  const saved=bs?.read?.('admin',releaseTag)
  if(saved){
    try{
      if(saved.schema!==1||digest(saved.plan)!==saved.digest)throw Error()
      draft=structuredClone(saved.plan)
    }catch{notify('已保存的部署草稿未通过校验，当前显示建议配置。')}
  }
  const selected=assetInUrl()
  if(selected)selectHub(selected)
  goto(location.hash.slice(1)||(selected?'nfts':'overview'))
} catch (e) {
  app.textContent = '无法加载后台 · ' + explain(e)
}

// The existing Genesis panel and settings directory share one issuance editor.
const drawAccess=()=>!live||s.account===s.owners.Genesis
function editRenameFee(){
  const text='首次给未命名人物取名免费。后续改名需由持有人装配该人物后前往广场公告牌，费用直接进入主金库。填 0 仅关闭付费改名。'
  const label=n=>n?n+' SEED':'付费改名已关闭'
  if(!drawAccess())return show('人物改名费用',notice(text)+dl([['当前费用',label(s.renameFee)],['管理权限','Genesis 所有者']]))
  editor('人物改名费用',notice(text)+field('renamePrice','整 SEED · 0 至 10,000',s.renameFee,'inputmode="numeric"'),()=>{
    const wei=renameCost(value('renamePrice')),fee=renameValue(wei)
    if(s.renameFee===fee)throw Error('改名费用没有变化')
    return formOp('PaidDraw','setRenameFee',[wei],'人物改名费用',[['每次改名',label(s.renameFee),label(fee)]],
      {impact:'费用变化后，旧的付费报价将失效。首次免费命名不受影响。'})
  })
}
const drawVersion=()=>window.BS?.version?.('draw')??0
const drawStatus=b=>!b?'未开放':b.open?'开放中':b.pending?'等待结算':b.sold===b.supply?'已售罄':'已关闭'
const drawImpact='本批付款进入主金库。开放后，已装配的小屋收到通知。所有已激活钱包均可从广场许愿池参加，无需人物。关闭仅取消未售名额，已付款的请求继续结算。'
function drawSettings(preferred){
  if(!s.starterWeights)throw Error('该轮次尚未配置付费抽卡')
  const b=s.batch
  const current=b?dl([
    ['当前批次','#'+b.id+' · '+captions[b.category]+' · '+drawStatus(b)],
    ['每抽',b.price+' '+b.currency],
    ['已售 / 本批发行',b.sold+' / '+b.supply+' 份'],
    ['其中等待开奖',b.pending+' 份'],
    ['仍可购买',b.open?b.supply-b.sold:0],
    ['本批已收款',formatUnits(parseUnits(b.price,b.currency==='SEED'?18:6)*BigInt(b.sold),b.currency==='SEED'?18:6).replace(/\.0$/,'')+' '+b.currency],
    ['款式权重',drawRows(s,b.category).map((r,i)=>r.zh+' '+b.weights[i]).join(' · ')],
  ]):notice('付费批次暂未开放。')
  const controls=(b?.open&&drawAccess()?btn('closeBatch','关闭本批','danger'):'')+
    (b&&window.BS?.saveDraw?btn('syncDraw','同步预览','mini'):'')+
    '<a href="../editor/?view=play&version=005&plaza=1" target="_blank" rel="noopener">Editor · 许愿池 ↗</a>'
  const cards=(preferred===2?[2,1]:[1,2]).map(c=>{
    const stock=drawStock(s,c),left=s.starterLeft[c]
    const locked=b?.open||b?.pending||s.assigned!==13||s.drawPending?.[c]||!eligibleSupply(s,c,[1,1,1])
    return '<hr><div class="row"><h3>'+captions[c]+'</h3><div class="tools">'+
      (drawAccess()?btn('starterWeights','首抽权重','mini',c,s.drawPending?.[c]?'disabled':'')+
        btn('openBatch','开放'+captions[c]+'抽卡','primary',c,locked?'disabled':''):'')+'</div></div>'+
      table(['款式','累计铸造 / 上限','剩余','首抽权重'],drawRows(s,c).map((r,i)=>tr([
        esc(r.zh),r.issued+' / '+cap(r),stock[i],s.starterWeights[c-1][i]
      ])).join(''))+
      '<small>首抽保留 '+left+' 份 · 待开奖 '+(s.drawPending?.[c]||0)+' 份 · 最多可安排 '+eligibleSupply(s,c,[1,1,1])+' 份</small>'
  }).join('')
  show('Genesis · 抽卡发行',current+'<div class="tools">'+controls+'</div><hr>'+
    notice(drawImpact)+cards+
    notice('首抽最多 13 套。角色已分配 '+s.assigned+' / 13，分配完才能开放付费批次。同一时间只开一批，上一批须先售罄或关闭，且没有未开奖的请求。首抽、付费批次和库存共用发行上限。')+
    (drawAccess()?'':notice('当前为只读。开放、关闭和调整首抽权重需要 Genesis 所有者。')))
}
function drawFields(c,w,starter) {
  const free=drawStock(s,c)
  return '<div class="grid tri">'+drawRows(s,c).map((r,i)=>
    field('weight'+i,esc(r.zh)+' · 余 '+free[i],!starter&&!free[i]?0:w[i],
      !starter&&!free[i]?'disabled':'inputmode="numeric" maxlength="20"')).join('')+'</div>'
}
const readWeights=(c,starter)=>weightsFor(c,[0,1,2].map(i=>value('weight'+i)),starter)
function editStarter(c){
  if(!drawAccess()||![1,2].includes(c))throw Error('无首抽权重管理权限')
  const prior=s.starterWeights[c-1],revision=drawVersion()
  editor('首抽权重 · '+captions[c],drawFields(c,prior,true)+
    notice('填正整数。抽取概率按尚有供应的款式权重归一化。新权重只影响之后的首抽，不修改付费批次。'),()=>{
      const weights=readWeights(c,true)
      if(String(prior)===String(weights))throw Error('权重没有变化')
      return formOp('PaidDraw','setWeights',[c,weights],captions[c]+' · 首抽权重',
        drawRows(s,c).map((r,i)=>[r.zh,prior[i],weights[i]]),{drawRevision:revision})
    })
}
function openDraw(c){
  if(!drawAccess()||![1,2].includes(c))throw Error('无抽卡发行权限')
  const revision=drawVersion(),priorBatch=s.batch?.id??0
  const title='开放第 '+(priorBatch+1)+' 批 · '+captions[c]
  editor(title,notice('每抽铸造 1 枚。填写权重，0 表示不参与本批。达到发行上限的款式自动退出。')+
    drawFields(c,s.starterWeights[c-1],false)+
    '<div class="grid tri">'+label('每抽支付币种',sel('currency',['SEED','USDC'],'SEED'))+
    field('drawPrice','单价','','inputmode="decimal" autocomplete="off"')+
    field('drawSupply','本批供应量','','inputmode="numeric"')+'</div><p class="hint" id="draw-odds"></p>'+
    notice('请按币种独立定价。SEED 为整数，USDC 最多 6 位小数。批次开放后不能改价。',true),()=>{
      const currency=value('currency'),weights=readWeights(c,false)
      const args=batchArgs(s,addresses(),c,currency,value('drawPrice'),value('drawSupply'),weights)
      return formOp('PaidDraw','openBatch',args,title,[
        ['单价','—',value('drawPrice')+' '+currency],['开放数量','—',args[3]+' 份'],
        ...drawRows(s,c).map((r,i)=>[r.zh+' · 本批权重','—',weights[i]]),
      ],{currency,priorBatch,drawRevision:revision,impact:drawImpact,warning:true})
    })
  const update=()=>{
    try{
      const w=readWeights(c,false),sum=w.reduce((a,b)=>a+BigInt(b),0n)
      $('#draw-odds').textContent='最多开放 '+eligibleSupply(s,c,w)+' 份。本批第一抽概率约 '+
        drawRows(s,c).map((r,i)=>r.zh+' '+Number(BigInt(w[i])*10000n/sum)/100+'%').join(' · ')
    }catch(e){$('#draw-odds').textContent=e.message}
  }
  for(let i=0;i<3;i++)F('weight'+i).oninput=update
  F('currency').onchange=()=>{F('drawPrice').value=''}
  update()
}
function closeDraw(){
  const b=s.batch,revision=drawVersion()
  if(!drawAccess()||!b?.open)throw Error('没有可关闭的批次')
  editor('关闭第 '+b.id+' 批',notice(drawImpact,true)+dl([
    ['当前供应',captions[b.category]+' × '+b.supply],['已售',b.sold],['待开奖',b.pending]]),
    ()=>formOp('PaidDraw','closeBatch',[b.id],'关闭第 '+b.id+' 批',[
      ['剩余可购',b.supply-b.sold,0],['仍待开奖',b.pending,b.pending],
    ],{drawRevision:revision,impact:drawImpact,warning:true}))
}
function syncDraw(){
  const bs=window.BS,revision=drawVersion(),record=previewBatch(s)
  if(!bs?.writable||!bs.saveDraw||!record)throw Error('抽卡预览不可用')
  editor('同步抽卡预览',notice('只同步当前浏览器的试玩数据。不会转账或修改链上发行。')+
    dl([['批次','#'+record.id+' · '+drawStatus(record)],['单价',record.price+' '+record.currency]]),async()=>{
      if(JSON.stringify(previewBatch(s))!==JSON.stringify(record))throw Error('参数已变化，请重新核对')
      await bs.saveDraw(record,revision)
      dialog.close()
      notify('已同步至 Editor 和 Studio')
    },'同步预览')
}
function editRegrowth(r){
  if(!s.regrowth||r?.g!==1||![4,5].includes(r.c))throw Error('请选择有效作物或种子')
  const i=Number(r.id)%1000,[limit,bps]=s.regrowth[i]
  const name='采收与再生 · '+r.zh,labels=['单次播种最多收获次数','再生周期 · 基点']
  const text='次数包含首茬，1 表示采收一次即清空。再生周期按首茬基础周期计算，10,000 基点为 100%。极限寿命从第一次播种起算，再生不会重置。'
  if(!farmAccess())return show(name,dl([[labels[0],limit],[labels[1],bps]])+notice(text))
  editor(name,grid(field('harvestLimit',labels[0],limit,'type="number" min="1" max="8"')+
    field('durationBps',labels[1],bps,'type="number" min="5000" max="20000"'))+notice(text),()=>{
    const args=regrowthArgs(i,value('harvestLimit'),value('durationBps'))
    const diff=labels.flatMap((label,k)=>s.regrowth[i][k]===args[k+1]?[]:[[label,s.regrowth[i][k],args[k+1]]])
    if(!diff.length)throw Error('采收规则未变化')
    const first=longestCycle(s.plan.crops[i]), life=s.world['maxLifespan-'+(3000+i)]?.[0]
    const span=first+(args[1]-1)*Math.ceil(first*args[2]/10000)
    const warning=life!=null&&span>=life
    const impact=text+' 仅影响之后播种的地块。按最慢适生区、无加成且及时采收估计，收完需 '+
      num(span)+' 刻（约 '+elapsedText(span,s.speed)+'）。'+
      (warning?'预计超过或达到当前极限寿命，部分地块可能无法完成最后一茬。':'')
    return formOp('FarmRoster','setRegrowth',args,name,diff,{key:r.key,impact,warning})
  })
}
