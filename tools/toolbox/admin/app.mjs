import {assetKey, decorate, projectAsset, sharedPlan, traitMap} from './shared.mjs?v=house-01'
import {initial} from './model.mjs'
import { describe, hints, tagText, sections, mechanics, presetRows, provenance } from './presets.mjs'
import { Interface, parseUnits, formatUnits, ZeroAddress } from './ethers.min.js'
import { icon } from './icons.mjs'
import { openRound } from './chain.mjs'
import { bonusFields, allFields, effectIds, supports, specialFields } from './talents.mjs'
import { genesisInput } from './deploy-core.mjs'
import {
  groups,
  captions,
  kinds,
  kindNames,
  effects,
  races,
  managed,
  vaults,
  collections,
  uid,
  identity,
  unique,
  zeros,
  decimal,
  seed,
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
  applyDemo,
  metadata,
  pathOf,
} from './model.mjs'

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
  esc(r.zh === r.name ? (r.c === 0 ? races[r.variant] : r.category || kindNames[r.c]) : r.name) +
  ' · #' +
  r.id +
  '</small></div></div>'
const full = (r) => r.collection + ' · ' + gen(r.g) + ' · #' + r.id + ' ' + r.zh
const nameOf = (c) => captions[groups.indexOf(c)]
const tip = (r) =>
  r.c === 0
    ? '角色抽取'
    : r.c === 1 || r.c === 2
      ? '限量抽取'
      : r.c === 3
        ? '驯服'
        : ['购买种子', '收获', '购买或出栏', '领取畜产品', '合成', '自定义', '合成', '免费领用', '免费领用'][
            r.c - 4
          ]
const visible = (r, c) => r.c === c || (c === 9 && r.collection === 'Items')
const F = (k) => dialog.querySelector('[name="' + k + '"]')
const value = (k) => F(k).value.trim()
const checked = (k) => F(k).checked
const pages = {
  overview: ['home', '运营总览'],
  studio: ['layers', 'Studio 定稿'],
  presets: ['book', '机制预设'],
  nfts: ['cube', 'NFT 管理'],
  talents: ['star', '天赋管理'],
  store: ['shop', '官方商城'],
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
  nonce = 0
const mode = () => (live ? '链上操作' : '本地沙盒')
const addresses = () =>
  live?.manifest.addresses ??
  Object.fromEntries(
    [...groups, 'Seed', 'MockUSDC', 'MockUSDT'].map((n, i) => [n, '0x' + String(i + 1).padStart(40, '0')]),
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
const navlink = (p) =>
  '<a href="#' +
  p +
  '" class="' +
  (page === p ? 'active' : '') +
  '">' +
  icon(pages[p][0]) +
  pages[p][1] +
  '</a>'
function render() {
  decorate(s.rows,bs)
  const round = live?.manifest
  document.title = pages[page][1] + ' · BlockShire Admin'
  app.innerHTML =
    '<aside><a class="brand" href="#overview"><img alt="" src="' +
    data.logo +
    '"><span>BlockShire<small>ADMIN CONSOLE</small></span></a>' +
    '<div class="navlabel">工作台</div>' +
    ['overview', 'studio', 'presets', 'nfts', 'talents', 'store', 'treasury'].map(navlink).join('') +
    '<a href="./pet-rules.html">'+icon('layers')+'宠物遭遇草稿</a>' +
    '<div class="navlabel">系统管理</div>' +
    ['metadata', 'genesis', 'history'].map(navlink).join('') +
    '<div class="foot"><a href="https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#admin-dashboard" target="_blank" rel="noopener">' +
    icon('book') +
    '游戏白皮书</a><div>BlockShire &nbsp; / &nbsp; QA-002</div></div></aside>' +
    '<header class="top"><div class="crumb">' +
    btn('menu', icon('menu'), 'square', '', 'id="menu" aria-label="导航"') +
    '<span>管理后台</span><i>/</i><b>' +
    pages[page][1] +
    '</b></div><div class="tools">' +
    (live ? tag(esc(round.tag) + ' · ' + round.chainId) : tag(icon('box', 16) + '沙盒演示', 'amber')) +
    btn(
      'refresh',
      icon('refresh', 18),
      'square',
      '',
      'title="' + (live ? '刷新链上数据' : '沙盒选项') + '" aria-label="刷新"',
    ) +
    btn('connect', icon('wallet', 18) + (live ? esc(short(s.account)) : '连接钱包'), 'primary') +
    '</div></header>' +
    '<main><div class="wrap">' +
    (live
      ? '<div class="row" style="margin-bottom:15px">' +
        tag('区块 #' + num(s.block), 'grey') +
        tag(Object.values(s.owners).includes(s.account) ? '管理钱包' : '只读钱包', 'dark') +
        '</div>'
      : '') +
    {
      overview,
      studio: studioPage,
      presets: presetsPage,
      nfts: catalogPage,
      talents: catalogPage,
      store: catalogPage,
      metadata: metaPage,
      treasury,
      history: historyPage,
      genesis: planPage,
    }[page]() +
    '</div></main>'
  if (page === 'genesis') { updateDigest(); updateStatus() }
}
function goto(p, group = '') {
  page = Object.hasOwn(pages, p) ? p : 'overview'
  filter = group
  query = ''
  tier = ''
  historyTab = ''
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
    '每位已装配玩家使用一口井。水井从空到满需要 43,200 个区块，约 24 小时，换房不重置。',
    '原始示例包含 13 位角色的天赋。下方显示当前单件效果，作物标签和地区独立判定。',
    '装配后生效。首次浇水、施肥和宠物增幅均为相对加成。',
    '装配后生效。原有地区生产周期与可种植范围继续适用。',
    'Ver. 003 和 Ver. 004 RC4 的宠物上限为 3 只。Editor 新方案可装配 5 只，最多 1 只跟随，基础成长加成合计最高 75%。新方案尚未部署。',
    '周期以区块为单位。实际收获量会受天气和照料情况影响。产出物可交易，部分还可用于投喂或合成。',
    '每栏最多放 3 只同品种动物，共用 1 个水槽。实际产量受天气与照料情况影响。',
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
        btn('info', '查看详情', 'mini', r.key) +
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
    '<div class="tabs preset-tabs">' +
    sections
      .map(([t], i) =>
        btn(
          'presetTab',
          (live && i === 7 ? '原空白款式' : t) + ' ' + presetRows(s, i).length,
          presetTab === i ? 'on' : '',
          i,
        ),
      )
      .join('') +
    '</div>' +
    '<div class="preset-tip">' +
    icon('book', 17) +
    '<span>' +
    noticeText +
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
    metric('sprout', 'gold', 'SEED 发行量', fmt(t.seed), 'SEED') +
    metric('coins', 'blue', '回购资金池', fmt(t.reserve), 'SEED')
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
      const left = Number(s.free?.[i] ?? 13 - n)
      return (
        '<div class="progress"><div class="row"><span>' +
        captions[i] +
        '</span><strong>' +
        n +
        ' <span class="hint">/ 13</span></strong></div><div class="bar"><i class="v' +
        i +
        '" style="width:' +
        Math.min(100, (n / 13) * 100) +
        '%"></i></div>' +
        (left !== 13 - n ? '<small>还可申请 ' + left + ' 份</small>' : '') +
        '</div>'
      )
    })
    .join('')
  return (
    '<section class="hero"><img alt="" src="' +
    esc(data.scene) +
    '"><div class="eyebrow">BLOCKSHIRE &nbsp; / &nbsp; QA-002</div><h1>运营总览</h1><p>' +
    (live
      ? '世界第 ' + (s.day + 1) + ' 天 · ' + hhmm + (s.clock.night ? ' 夜间' : ' 白天') + ' · 区块 ' + s.block
      : '沙盒使用演示余额。Genesis 部署草稿可保存到工具箱。') +
    '</p></section><div class="metrics">' +
    cards +
    '</div>' +
    summaryLink() +
    presetBar() +
    '<div class="split"><section class="panel">' +
    head('NFT 系列', tag('6 个系列', 'grey')) +
    table(['系列', '标准', '款式', '累计铸造', '存量', ''], listing, 'mainlist') +
    '</section>' +
    '<div class="stack"><section class="panel pad"><div class="row"><h2>Genesis 铸造进度</h2>' +
    icon('sprout', 22) +
    '</div>' +
    prog +
    '<hr><small>每个激活钱包每类限抽一次。官方库存与玩家抽取共用上限。</small></section>' +
    '<section class="panel pad"><h2>快捷操作</h2><div class="shortcuts">' +
    [
      ['genesis', '初始配置'],
      ['talents', '调整天赋'],
      ['store', '商城定价'],
      ['metadata', '管理 URI'],
    ]
      .map(([p, t]) => '<a href="#' + p + '">' + icon(pages[p][0], 17) + t + '</a>')
      .join('') +
    '</div></section></div></div>'
  )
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
    nfts: '查看款式与发行量，管理各系列的世代、铸造条件和配方。',
    talents: '可组合 13 项天赋。按种族或指定世代的款式设置，已铸造资产同步生效。',
    store: '售价与回购价按款式设置。上架时使用实际 Token ID。',
  }
  const actions =
    page === 'nfts'
      ? btn('edition', icon('layers') + '世代与容量') + btn('register', icon('plus') + '新增款式', 'primary')
      : page === 'talents'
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
      ll(full(r) + r.name + (r.c === 0 ? races[r.variant] : '')).includes(ll(query.trim())),
  )
  const titles = {
    nfts: ['款式', '系列', '世代', '累计 / 上限', '发行方式', '操作'],
    talents: ['款式', '世代', '种族或类别', '当前天赋', '来源', '操作'],
    store: ['款式', '世代', '售价 · SEED', '回购 · SEED', '库存 / 在售', '操作'],
    metadata: ['款式', '系列', '世代', '当前预览', '操作'],
  }
  if (!list.length) return '<div class="loading">没有符合条件的款式</div>'
  return table(
    titles[page],
    list
      .map((r) => {
        const item = asset(r),
          g = tag(gen(r.g), r.g === 1 ? '' : 'dark'),
          category = kindNames[r.c],
          p = r.price
        const active = Object.entries(current(s, r))
          .filter(([, v]) => Number(v))
          .map(([field, v]) => describe(field, v))
        const button = (method, text) => btn(method, text, 'mini', r.key)
        const stock = (obj) => num(Object.values(obj).reduce((a, v) => a + BigInt(v), 0n))
        if (page === 'nfts')
          return tr([
            item,
            nameOf(r.collection),
            g,
            num(r.issued) + ' / ' + (cap(r) === '0' ? '∞' : num(cap(r))),
            r.g === 1 ? tag(tip(r), 'grey') : tag(flag(r.terms.enabled), r.terms.enabled ? '' : 'grey'),
            button('info', '查看') + ' ' + button('issue', r.g === 1 ? '发行规则' : '配置铸造'),
          ])
        if (page === 'talents')
          return tr([
            item,
            g,
            r.c === 0 ? races[r.variant] : category,
            active.join('<br>') || '无加成',
            sourceTag(r),
            button('talent', '调整') + ' ' + button('info', '详情'),
          ])
        if (page === 'store')
          return tr([
            item,
            g,
            fmt(p.sale),
            fmt(p.buyback) + ' ' + tag(flag(p.enabled), p.enabled ? '' : 'grey'),
            stock(r.inventory) + ' / ' + stock(r.listed),
            button('price', '定价') + ' ' + button('stock', '库存'),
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
function info(r) {
  if(bs.get(assetKey(r)))bs.select(assetKey(r))
  const b = current(s, r)
  show(
    full(r),
    asset(r, true) +
      (bs.get(assetKey(r))?btn('sharedAsset','Studio 定稿 · '+usage(assetKey(r)).length+' 个场景','flat',assetKey(r)):'') +
      '<hr>' +
      dl([
        ['标准', unique(r.c) ? 'ERC-721' : 'ERC-1155'],
        ['款式 ID', r.id],
        ['世代', gen(r.g)],
        ['类别', kindNames[r.c]],
        ...(r.c === 0 ? [['种族', races[r.variant]]] : []),
        ...(r.c === 2 ? [['气候', masks.climates[r.climate]]] : []),
        ['累计铸造', r.issued],
        ['当前存量', r.supply],
        ...(unique(r.c) ? [['Token ID', (r.tokens || []).join(', ') || '暂无']] : []),
      ]) +
      '<hr>' +
      (r.g === 1 ? presetFacts(r) + '<hr>' : '') +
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
      (r.c < 4 ? btn('talent', '调整天赋', '', r.key) : '') +
      btn('price', '商城定价', '', r.key) +
      btn('stock', '库存管理', '', r.key) +
      btn('metadataOne', '核对 JSON', '', r.key) +
      '</div>',
  )
}
function formOp(target, method, args, title, diff, more = {}) {
  return { target, method, args, title, diff, block: s.block, ...more }
}
let op, approved, back
async function review(next, restore) {
  const active = live,
    ticket = nonce
  if (pending) return
  pending = true
  try {
    new Interface(data.abi[next.target]).encodeFunctionData(next.method, next.args)
    if (live) dialog.querySelector('.err').textContent = '正在核对权限并模拟交易…'
    const tx = live ? await live.prepare(next) : null
    if (active !== live || ticket !== nonce || !dialog.open) return
    dialog.querySelector('.err').textContent = ''
    op = next
    approved = tx
    back = restore
    const rows = op.diff.map(([k, a, b]) => tr([esc(k), esc(a), esc(b)])).join('')
    const more = tx
      ? dl([
          ['网络', live.manifest.chainId],
          ['签名钱包', s.account],
          ['目标合约', tx.to],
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
        (op.impact ? notice(esc(op.impact)) : '') +
        more +
        '<details><summary>完整参数</summary><pre>' +
        esc(readable(op.args)) +
        '</pre></details>',
      'confirm',
      live ? '前往钱包确认' : '应用到沙盒',
      btn('back', '返回修改'),
    )
  } finally {
    pending = false
  }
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
      s = next
    } else applyDemo(s, action)
    op = null
    dialog.close()
    render()
    notify(hash ? '已确认 · ' + hash : '已更新沙盒')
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
function edition(register = false, c = managed.find((x) => collections(x) === filter) ?? 0) {
  const g = s.latest[c],
    e = s.editions[c + '-' + g],
    n = String(e.registered)
  let html =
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
      ids.reduce((m, v) => (m > v ? m : v), [1, 2].includes(c) ? 2n : c === 9 ? 7003n : c === 3 ? 0n : -1n) +
        1n,
    )
    html += grid(
      field('id', c === 0 ? '款式 ID' : '预计分配 ID', suggested, c === 0 ? '' : 'disabled') +
        (c === 0
          ? label(
              '种族',
              sel(
                'variant',
                races.map((v, i) => [i, v]),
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
        '<p class="sub">登记后默认关闭公开铸造。可在「天赋管理」为新款追加夜间生长等条件天赋，再开放铸造。</p>',
      () => {
        const id = amount(value('id')),
          variant = F('variant') ? +value('variant') : 0,
          b = zeros()
        if (find(uid(c, g, id))) throw Error('该款式已登记')
        bonusFields.forEach((k, i) => {
          if (F('effect' + i)) b[k] = Number(decimal(value('effect' + i), 16))
        })
        const row = design(c, g, id, b, c === 2 ? 0 : variant, { climate: c === 2 ? variant : 0 })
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
              c === 0 ? races[variant] : c === 2 ? masks.climates[variant] : variant || '—',
            ],
          ],
          { row },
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
            races.map((x, n) => [n, x]),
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
      ) + field('bps', '加成基点 · 100 = 1%', o[k] ?? fallback ?? 0),
    ) +
    '<p id="effectHint" class="hint"></p><hr>' +
    notice(all ? '单款已覆盖同项的角色保留原设置。' : '仅调整这一项。同款已铸造的所有副本同步生效。') +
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
      (all ? races[race] : full(r)) + ' · ' + effects[i],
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
const ingredientAsset = (a) => Object.keys(addresses()).find((k) => ll(addresses()[k]) === ll(a))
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
    v.disabled = ['GenesisCharacters', 'Wildlife'].includes(n)
    if (v.disabled) v.value = 1
  }
  div.querySelector('select').onchange = sync
  sync()
}
async function loadRow(r) {
  if (live) {
    const x = live
    await x.detail(r, s)
    if (live !== x) throw Error('会话已更新')
  }
}
async function issue(r) {
  if (r.g === 1) {
    const msg =
      r.c < 3
        ? '每个激活钱包限抽一次。已受理的抽取优先，官方库存占用同一限额。'
        : r.c === 3
          ? '玩家通过侦察、投喂和驯服获得。官方可铸入库存。'
          : '此款仅可通过指定生产或领用路径获得，禁止管理员直接增发。'
    show(
      'Genesis 发行规则',
      asset(r, true) +
        '<hr>' +
        dl([
          ['合法来源', tip(r)],
          ['累计发行', r.issued],
          ['累计上限', cap(r) === '0' ? '不限' : cap(r)],
        ]) +
        '<hr>' +
        notice(msg) +
        '<hr>' +
        btn('stock', '查看官方库存', '', r.key),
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
    notice('版本 ' + r.version + ' · 累计 ' + r.issued + ' 份。数量上限填 0 表示不限。') +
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
      for (const k of Object.keys(fields)) rules[k] = k === 'minSeed' ? seed(value(k)) : amount(value(k))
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
        return { asset: addresses()[name], id, amount: name === 'Seed' ? seed(v, 256) : amount(v) }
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
async function price(r) {
  await loadRow(r)
  const p = r.price,
    daily = s.budgets[r.c] || 0
  editor(
    '官方定价 · ' + full(r),
    notice('价格适用于同代同款所有副本。回购需同时具备单款额度、分类预算和资金池余额。') +
      grid(
        field('sale', '官方售价 · SEED', units(p.sale)) +
          field('buyback', '官方回购价 · SEED', units(p.buyback)) +
          field('dailyUnits', '每日回购份数', p.dailyUnits) +
          field('dailyBudget', '单款日预算 · SEED', units(p.dailyBudget)),
      ) +
      check('enabled', '开启官方回购', p.enabled) +
      '<hr>' +
      dl([
        ['分类日预算', units(daily) + ' SEED'],
        ['今日已回购', r.usage?.units || 0],
        ['单款今日已用', units(r.usage?.spent) + ' SEED'],
        ['分类今日已用', units(r.usage?.category) + ' SEED'],
        ['回购池余额', fmt(s.totals.reserve) + ' SEED'],
      ]) +
      '<hr>' +
      btn('budget', '管理分类预算', 'flat', r.c),
    () => {
      const sale = seed(value('sale')),
        buyback = seed(value('buyback')),
        enabled = checked('enabled'),
        n = decimal(value('dailyUnits'), 64),
        b = seed(value('dailyBudget'))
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
            enabled && (BigInt(daily) < BigInt(buyback) || BigInt(s.totals.reserve) < BigInt(buyback))
              ? '目前分类预算或回购池不足，开启后仍无法回购。'
              : '每日限额按 UTC 零点重置。',
        },
      )
    },
  )
}
function budget(c = 0) {
  const prior = s.budgets[c] || '0'
  editor(
    '分类回购预算',
    grid(
      label(
        '资产类别',
        categorySelect(
          c,
          kindNames.map((_, i) => i),
        ),
      ) + field('daily', '每日 SEED 预算', units(prior)),
    ) +
      '<hr>' +
      notice('同一类别的全部款式共用预算。设为 0 会阻止该类别的回购。'),
    () => {
      const n = seed(value('daily'), 256)
      return formOp('OfficialStore', 'setBudgetChecked', [c, n, prior], kindNames[c] + ' · 分类回购预算', [
        ['SEED / 日', units(prior), units(n)],
      ])
    },
  )
  F('category').onchange = () => budget(+value('category'))
}
async function stock(r) {
  await loadRow(r)
  const tokens = Object.keys(r.inventory).filter((k) => BigInt(r.inventory[k]) > 0n)
  const rest = cap(r) === '0' ? null : BigInt(cap(r)) - BigInt(r.issued)
  const can = (r.c <= 3 || r.g > 1) && (rest === null || rest > 0n)
  const items = tokens
    .map((id) =>
      tr([
        '#' + id,
        r.inventory[id],
        r.listed[id] || 0,
        btn('listing', '调整上架量', 'mini', r.key + '|' + id),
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
        ['单价', units(r.price.sale) + ' SEED'],
      ]) +
      '<hr>' +
      (items ? table(['Token ID', '库存', '在售', '操作'], items) : notice('官方库存暂无此款。')) +
      '<hr>' +
      (can
        ? notice('每次铸造 1 份至官方商城，仍占用发行上限。创世抽取的在途名额受合约保护。', true) +
          btn('mint', icon('plus') + '铸入一份库存', 'primary', r.key)
        : notice(r.g === 1 && r.c > 3 ? '本款只能通过指定渠道发行。' : '已达累计上限。')),
  )
}
async function listing(r, id) {
  const prior = r.listed[id] || '0',
    held = r.inventory[id]
  if (live) {
    const [n, on] = await live.contracts.OfficialStore.stock(addresses()[r.collection], id, {
      blockTag: s.block,
    })
    if (String(n) !== held || String(on) !== prior) throw Error('库存记录与链上状态不一致，请刷新')
  }
  editor(
    '调整上架数量',
    notice(esc(full(r)) + ' · Token #' + id + ' · 单价 ' + units(r.price.sale) + ' SEED') +
      field('on', '在售总量 · 0 为下架，最多 ' + held, prior),
    () => {
      const n = amount(value('on'))
      if (BigInt(n) > BigInt(held)) throw Error('上架数量超过库存')
      return formOp(
        'OfficialStore',
        'listChecked',
        [addresses()[r.collection], id, n, prior, r.price.version],
        full(r) + ' · Token #' + id,
        [
          ['在售数量', prior, n],
          ['单价', units(r.price.sale), units(r.price.sale)],
        ],
        { key: r.key },
      )
    },
  )
}
function treasury() {
  const t = s.totals
  const rows = vaults
    .map((v, i) => {
      const items = s.rows.flatMap((r) =>
        Object.entries(r.vaults?.[v] || {})
          .filter(([, n]) => BigInt(n))
          .map(([id, n]) => [r, id, n]),
      )
      return tr([
        kindNames[managed[i]] + '金库',
        fmt(s.vaultBalances[v]),
        items.length,
        btn('vault', '查看与划转', 'mini', v),
      ])
    })
    .join('')
  return (
    title('资金金库', '激活收入、配方材料和回购资金分别核算。', btn('cash', '资金流水')) +
    '<div class="metrics">' +
    metric('coins', 'blue', '激活金库 USDC', t.USDC, 'USDC') +
    metric('coins', '', '激活金库 USDT', t.USDT, 'USDT') +
    metric('sprout', 'gold', '主金库 SEED', fmt(t.treasury), 'SEED') +
    metric('bank', 'purple', '回购资金池', fmt(t.reserve), 'SEED') +
    '</div>' +
    '<div class="stack"><section class="panel">' +
    head('激活与主金库', btn('withdraw', icon('bank') + '提取资金', 'primary')) +
    table(
      ['支付币种', '激活单价', '当前状态', '操作'],
      ['MockUSDC', 'MockUSDT']
        .map((t) =>
          tr([
            t,
            '1 ' + t,
            tag(flag(+s.quotes[t]), +s.quotes[t] ? '' : 'grey'),
            btn('quote', +s.quotes[t] ? '暂停激活' : '开启激活', 'mini', t),
          ]),
        )
        .join(''),
    ) +
    '</section><section class="panel">' +
    head('配方金库') +
    table(['金库', 'SEED 余额', 'NFT 库存条目', '操作'], rows) +
    '</section>' +
    notice('配方款项只能划入回购池，NFT 只能划入官方库存。回购池仅用于结算玩家售出，不提供管理员提款。') +
    '</div>'
  )
}
function withdraw() {
  const t = s.totals
  editor(
    '主金库提款',
    notice('仅限 Treasury 所有者。提款将实际转出金库资产，请独立核对收款地址。', true) +
      grid(label('资产', sel('coin', ['MockUSDC', 'MockUSDT', 'Seed'])) + field('qty', '数量')) +
      '<br>' +
      field('recipient', '收款地址', '', 'placeholder="0x…"'),
    () => {
      const token = value('coin'),
        recipient = addr(value('recipient')),
        dp = token === 'Seed' ? 18 : 6
      const n = parseUnits(value('qty'), dp),
        balance = dp === 18 ? BigInt(t.treasury) : parseUnits(t[token.slice(4)], 6)
      if (n <= 0n || n > balance) throw Error('数量须为正且不超过余额')
      return formOp(
        'Treasury',
        'withdraw',
        [addresses()[token], recipient, String(n)],
        '主金库提款',
        [
          ['收款地址', '—', recipient],
          [token + ' 余额', formatUnits(balance, dp), formatUnits(balance - n, dp)],
          ['转出数量', '—', formatUnits(n, dp)],
        ],
        { token, impact: '请确认网络与收款人。转出后无法撤回。' },
      )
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
    kindNames[managed[vaults.indexOf(v)]] + '配方金库',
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
        qty = r ? amount(value('qty')) : seed(value('qty'), 256)
      if (!BigInt(qty) || BigInt(qty) > BigInt(n)) throw Error('请核对资产和余额')
      return formOp(
        v,
        'forward',
        [addresses()[token], id, qty],
        '配方金库划转',
        [
          ['资产', v, r ? '官方库存' : '回购池'],
          [token + ' #' + id, '划转数量', r ? qty : units(qty)],
        ],
        { token, key: r?.key },
      )
    },
  )
}
function historyPage() {
  const list = s.history.filter(
    (x) =>
      !historyTab ||
      (historyTab === 'cash'
        ? x.cash
        : historyTab === 'talent'
          ? x.event === 'TalentChanged' || x.event.includes('天赋') || x.contract === 'TalentBook'
          : !x.cash),
  )
  return (
    title(
      '操作记录',
      live ? '按区块倒序排列。展开查看交易哈希和事件参数。' : '展示本次沙盒中已应用的变更。',
    ) +
    '<div class="tabs">' +
    [
      ['', '全部'],
      ['admin', '配置与发行'],
      ['talent', '天赋调整'],
      ['cash', '资金流水'],
    ]
      .map(([v, n]) => btn('historyTab', n, v === historyTab ? 'on' : '', v))
      .join('') +
    '</div><section class="panel pad">' +
    (list.length
      ? list
          .map(
            (x) =>
              '<details><summary>' +
              esc(x.time || '#' + x.block) +
              ' &nbsp; ' +
              esc(x.event) +
              ' · ' +
              esc(x.contract) +
              ' ' +
              (x.field
                ? esc(
                    (x.key || races[x.race]) +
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
      : '<p class="loading">暂无操作记录</p>') +
    '</section>'
  )
}
function metaPage() {
  return (
    title(
      '元数据',
      '独立管理六个系列的 BaseURI。外部 JSON 仅用于展示。',
      btn('batch', '批量导出', 'primary'),
    ) +
    '<div class="stack"><section class="panel">' +
    table(
      ['系列', '当前展示目录', '操作'],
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
            btn('uri', '设置目录', 'mini', g),
          ]),
        )
        .join(''),
    ) +
    '</section><section class="panel">' +
    rowFilters() +
    '<div id="rows">' +
    rowsHTML() +
    '</div></section></div>'
  )
}
function uri(collection) {
  const prev = s.uris[collection] || ''
  editor(
    '设置 BaseURI · ' + collection,
    notice('目录须以 https:// 或 ipfs:// 开头，以 / 结尾。清空后恢复合约内置展示。') +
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
        { collection, impact: '该系列的全部世代都将改用这个目录。' },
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
const display = (r, doc) => metadata(s, r, doc ?? structuredClone(bs.get(assetKey(r))?.metadata))
async function metadataOne(r, imported) {
  const { doc, diff } = await display(r, imported)
  const token = r.c === 0 && r.g > 1 ? r.tokens?.[0] : r.id
  const path = token ? pathOf(r, token) : ''
  show(
    '元数据核对 · ' + r.zh,
    asset(r, true) +
      '<hr>' +
      notice(
        (imported ? '所选文件' : 'Studio 定稿') +
          ' 与 ' +
          mode() +
          ' 生效值对比。可选择从当前 BaseURI 下载的 JSON 进行核对。',
      ) +
      label('选择 JSON 文件', input('json', '', 'type="file" accept=".json"')) +
      '<hr>' +
      (diff.length
        ? table(['字段', '文件', '生效'], diff.map((a) => tr(a.map(esc))).join(''), 'diff')
        : tag('所核对字段一致')) +
      (r.c === 0 && r.g > 1 && token ? label('Token ID', sel('metaToken', r.tokens, token)) : '') +
      '<p class="hint">' +
      esc(path || '尚未铸造，暂无 Token ID') +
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
      pathOf(r, F('metaToken') ? value('metaToken') : token)
        .split('/')
        .pop(),
      doc,
    )
}
function batch() {
  editor(
    '批量导出元数据',
    notice(
      '按系列生成包含相对路径与 JSON 的文件包。未铸造的后代角色尚无 Token ID，将自动跳过。新款需要补充美术资料。',
    ) + label('导出范围', sel('exportGroup', [['', '全部系列'], ...groups])),
    async () => {
      const scope = value('exportGroup'),
        before = s,
        revision = s.rev,
        files = {}
      for (const r of before.rows.filter((x) => !scope || scope === x.collection)) {
        const { doc } = await display(r)
        if (s !== before || revision !== s.rev) throw Error('数据已更改，请重试')
        for (const id of r.c === 0 && r.g > 1 ? r.tokens || [] : [r.id]) files[pathOf(r, id)] = doc
      }
      save('blockshire-' + (scope || 'all') + '.json', { revision, block: s.block, files })
      dialog.close()
      notify('已生成 ' + Object.keys(files).length + ' 份 JSON')
    },
    '导出文件包',
  )
}

let planSection = 0
function digest(p = draft) {
  validatePlan(p, data.plan)
  return genesisInput(data.abi.GenesisPlan, p).genesisDigest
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
  const names = {
    baseBlocks: '基础区块数',
    blocks: '基础区块数',
    seedCost: '种子价格 · SEED',
    buyback: '作物回购 · SEED',
    units: '基础产量',
    plains: '平原系数',
    coast: '海岸系数',
    highlands: '高地系数',
    waterDays: '供水天数',
    cost: '购买价格 · SEED',
    food: '基础食物索引 · 0 至 15',
    amount: '投喂数量',
    feedHours: '投喂间隔 · 小时',
  }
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
      if (c === 3) html = edit('生长加成', 'petGrowth.' + i)
      if (c < 4)
        html += specialFields
          .map((_, j) => edit(effects[j + 6], 'special.' + ([0, 13, 16, 19][c] + i) + '.' + j))
          .join('')
      if (c === 4 || c === 6) {
        const arr = c === 4 ? 'crops' : 'breeds'
        html = Object.keys(data.plan[arr][i])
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
        if (c === 6) html += edit('每区块耗水', 'thirst.' + i)
      }
      if (c === 8)
        html =
          edit('施肥增加进度', 'fertilizerBps') +
          edit('饲料缩短周期', 'feedBps') +
          edit('首次浇水增加进度', 'wateringBps') +
          edit('水壶取水比例', 'can.costBps') +
          edit('水壶使用次数', 'can.uses') +
          edit('水桶取水比例', 'bucket.costBps') +
          edit('水桶使用次数', 'bucket.uses')
      return (
        '<section class="panel pad">' +
        (c === 8 ? '<h2>肥料、饲料与水具</h2>' : asset(r, true)) +
        '<hr><div class="grid tri">' +
        html +
        '</div></section>'
      )
    })
    .join('')
  const msg = '部署草稿与运营期调整分开管理。导出当前草稿可用于新一轮部署。'
  return (
    title(
      'Genesis 配置',
      msg,
      (live ? btn('resetPlan', '复制链上初值') : btn('originalPlan', '载入原始示例')) +
        btn('suggestedPlan', '载入建议值') +
        btn('importPlan', '导入 JSON') +
        btn('exportPlan', '导出配置'),
    ) +
    '<div class="panel pad"><div class="row"><h2>部署草稿</h2><div class="tools">'+
    btn('reloadShared','载入共享草稿','mini')+btn('publishPlan','保存到工具箱','primary')+'</div></div>'+
    '<p id="shared-status" role="status" class="sub"></p><div class="row">' +
    (invalid.size?notice(esc(Array.from(invalid.keys()).join('、'))+' · 请在 Studio 定稿中核对',true):'')+
    (!live ? btn('tryPlan', '在沙盒试用', 'mini') : tag('用于新轮次')) +
    '</div><p class="sub" id="digest"></p><p class="hint">加成和取水比例用基点表示，100 基点为 1%。气候系数 10 为原时长，0 表示不适用。共享草稿与沙盒分开保存，载入沙盒可试用新规则。</p></div><br>' +
    '<div class="tabs">' +
    titles.map((t, i) => btn('planSection', t, i === section ? 'on' : '', i)).join('') +
    '</div><div class="stack">' +
    items +
    '</div>'
  )
}
function updateDigest() {
  const el = $('#digest')
  if (!el) return
  try {
    const hash = digest()
    el.textContent =
      (hash === digest(data.plan) ? '建议配置' : hash === digest(data.original) ? '原始示例' : '自定义配置') +
      ' · 摘要 ' +
      hash
  } catch (e) {
    el.textContent = explain(e)
  }
}
function resetPlan(p = live ? s.plan : data.plan, source = live ? '当前链上定稿' : '建议配置') {
  editor(
    '重置部署草稿',
    notice('将用' + source + '替换本地修改。', true),
    () => {
      draft = structuredClone(p)
      modified=userChanged=true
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
      modified=userChanged=true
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
      followingDraft=false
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
  followingDraft=false
  s = draftPreview({ ...data, plan:structuredClone(data.plan) })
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
        notice('断开后切回沙盒。部署草稿会保留。'),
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
    '仅导入可信的 QA-002 新版部署清单。请独立核对轮次与合约地址。无需输入私钥或助记词。连接后显示链上数据。部署草稿独立保存。',
    true,
  )
  if (!choices.length) {
    show(
      '连接钱包',
      msg +
        '<h3>未检测到浏览器钱包</h3><p>请在安装 MetaMask 等钱包扩展的浏览器中打开管理后台，切换到 Base Sepolia 或本地 Anvil，再选择部署完成后导出的 manifest.json。</p>' +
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
      const file = F('manifest').files[0],
        wallet = choices[+value('provider')][0]
      if (!file || file.size > 3000000) throw Error('请选择有效部署清单')
      const ticket = ++nonce
      const m = JSON.parse(await file.text())
      if (!m?.addresses?.Genesis || !m.receipts?.length) throw Error('请导入已完成部署的 manifest.json')
      if (!dialog.open || ticket !== nonce) return
      pending = true
      const progress = dialog.querySelector('.err')
      try {
        progress.textContent = '请在钱包中连接账户…'
        const [account] = await wallet.request({ method: 'eth_requestAccounts' })
        if (!account) throw Error('未选择账户')
        progress.textContent = '正在核对合约地址、部署收据和链上事件…'
        const session = await openRound(wallet, data, m, account)
        if (ticket !== nonce || !dialog.open) {
          session.close()
          return
        }
        tokenWallet = wallet
        live = session
        s = live.state
        // Keep the separate, unpublished deployment draft.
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
  F('manifest').onchange = () =>
    run(async () => {
      const file = F('manifest').files[0],
        dest = $('#deployment')
      dest.textContent = ''
      if (!file || file.size > 3000000) throw Error('请选择有效部署清单')
      const m = JSON.parse(await file.text())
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
      notice('清空模拟操作并恢复示例数据。部署草稿会保留。', true),
      () => {
        followingDraft=false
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
  const prior = s.quotes[v],
    n = prior === '0' ? '1000000' : '0'
  editor(
    '激活支付 · ' + v,
    notice('此交易只修改该币种的激活入口，已激活账户不受影响。') +
      dl([
        ['当前', flag(+prior)],
        ['调整后', flag(+n)],
        ['激活费', '1 ' + v],
      ]),
    () =>
      formOp('Genesis', 'setPrice', [addresses()[v], n], '激活支付 · ' + v, [[v, flag(+prior), flag(+n)]], {
        token: v,
      }),
  )
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'),
    el = e.target.closest('[data-act]')
  if (a) e.preventDefault()
  if (pending || !s) return
  const aside = $('aside.open')
  if (aside && !aside.contains(e.target)) {
    aside.classList.remove('open')
    return
  }
  if (a) {
    if (a.getAttribute('href') === '#presets') presetTab = 0
    goto(a.getAttribute('href').slice(1))
    return
  }
  if (!el) return
  const v = el.dataset.v,
    r = find(v)
  run(async () => {
    switch (el.dataset.act) {
      case 'sharedAsset':
        return openAsset(v)
      case 'publishPlan':
        return publishPlan()
      case 'reloadShared':
        return reloadPlan()
      case 'editShared':
        return editShared(v)
      case 'pullShared':
        return pullOne(v)
      case 'pickTab':
        presetTab = Number(v)
        return goto('presets')
      case 'presetTab':
        presetTab = Number(v)
        return render()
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
      case 'menu':
        $('aside').classList.toggle('open')
        break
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
      case 'collection':
        return goto('nfts', v)
      case 'info':
        return info(r)
      case 'issue':
        return issue(r)
      case 'edition':
        return edition(false, dialog.open && F('category') ? +value('category') : undefined)
      case 'register':
        return edition(true)
      case 'race':
        return talent()
      case 'talent':
        return talent(r)
      case 'add':
        return addIngredient()
      case 'remove':
        return el.closest('.part').remove()
      case 'price':
        return price(r)
      case 'budget':
        return budget(+v || 0)
      case 'stock':
        return stock(r)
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
            { key: r.key, impact: '占用铸造额度，入库后仍需单独上架。' },
          ),
          () => stock(r),
        )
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
      case 'historyTab':
        historyTab = v
        return render()
      case 'uri':
        return uri(v)
      case 'batch':
        return batch()
      case 'metadataOne':
        return metadataOne(r)
      case 'planSection':
        planSection = +v
        return render()
      case 'resetPlan':
        return resetPlan()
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
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.name==='asset-category'||el.name==='asset-search') {
    if(el.name==='asset-category')category=el.value
    else search=el.value
    $('#asset-choices').innerHTML=assetChoices()
    const first=$('.asset-select')
    if(!$('.asset-select.chosen') && first)openAsset(first.dataset.v)
    if(!first)$('#asset-detail').innerHTML='<p class="loading">没有匹配的定稿，请尝试其他名称或 ID。</p>'
    else $('#asset-detail').innerHTML=assetDetail()
  } else if (el.closest('.controls')) {
    if (el.name === 'collection') filter = el.value
    if (el.name === 'tier') tier = el.value
    if (el.name === 'query') query = el.value
    $('#rows').innerHTML = rowsHTML()
  } else if (el.dataset.path) {
    const path = el.dataset.path.split('.'),
      k = path.pop()
    path.reduce((x, n) => x[n], draft)[k] = /^\d+$/.test(el.value) ? Number(el.value) : el.value
    modified=userChanged=true
    updateDigest()
    updateStatus()
  }
})
dialog.addEventListener('cancel', (e) => {
  if (pending) e.preventDefault()
  else nonce++
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('aside.open')?.classList.remove('open')
})
window.addEventListener('popstate', () => {
  if (s && !pending){ selected=new URLSearchParams(location.search).get('asset');goto(location.hash.slice(1)) }
})
// The Studio snapshot is independent of wallet and transaction state.
const bs = window.BS
const srcByKey = new Map()
const invalid = new Map()
const shared = () => bs.read('admin')
let editorVersion=-1,sceneUsage={}
const usage = key => {
  if(editorVersion!==bs.version('editor')){
    editorVersion=bs.version('editor')
    sceneUsage=bs.read('editor')?.usage || {}
  }
  const names=sceneUsage[key]
  return Array.isArray(names)?names:[]
}
let savedVersion=0, followingDraft=true
let selected=bs.selected
let category = '', search = '', userChanged=false, modified=false, writing=false, pendingShared=false, lastSaved=0
const boundRow = key => s.rows.find(r=>assetKey(r)===key)
const catalogue = () => bs.list().slice().sort((a,b)=>b.revision-a.revision)
function openAsset(key){
  if(!bs.get(key))return
  selected=key
  bs.select(key)
  const a=new URL(location.href)
  a.searchParams.set('asset',key)
  a.hash='studio'
  history.pushState(null,'',a)
  if(dialog.open)dialog.close()
  if(page!=='studio')goto('studio')
  else {
    $('#asset-detail').innerHTML=assetDetail()
    $$('.asset-select').forEach(el=>el.classList.toggle('chosen',el.dataset.v===key))
  }
}
function targetLinks(a){
  return '<div class="asset-links"><a class="btn" href="'+esc(bs.link('studio',a.key))+'">'+icon('photo',16)+'Studio 编辑</a>'+
    '<a class="btn" href="'+esc(bs.link('editor',a.key))+'">'+icon('layers',16)+'场景预览</a>'+
    (a.collection==='Wildlife'&&a.generation===1?'<a class="btn" href="./pet-rules.html?asset='+encodeURIComponent(a.key)+'">遭遇参数</a>':'')+'</div>'
}
function assetChoices(){
  const list=catalogue().filter(a=>(!category||a.collection===category) &&
    ll([a.name,a.nameZh,a.collection,a.key,'#'+a.id].join(' ')).includes(ll(search.trim())))
  return list.map(a=>btn('sharedAsset',
    '<img loading="lazy" alt="" src="'+esc(a.image)+'"><span>'+esc(a.nameZh||a.name)+
    '<small>'+esc(captions[groups.indexOf(a.collection)]||a.collection)+' · '+esc(gen(a.generation))+' #'+esc(a.id)+'</small></span>',
    'asset-select'+(a.key===selected?' chosen':''),a.key)).join('') || '<p class="loading">找不到匹配的定稿</p>'
}
function assetDetail(){
  const a=bs.get(selected)
  if(!a)return '<p class="loading">选择一份 Studio 定稿</p>'
  const t=traitMap(a), row=boundRow(selected), scenes=usage(a.key)
  const genesis=row && row.g===1
  const showDraft=genesis && row.c<4
  let effect=''
  if(showDraft){
    try{
      const local=initial(data,draft)
      const active=current(local,local.rows.find(r=>r.key===row.key))
      effect=Object.entries(active).filter(([,n])=>Number(n)>0).map(([field,n])=>describe(field,n)).join('、') || '无加成'
    }catch{effect='请检查草稿'}
  }
  const info=Object.entries(t).filter(([k])=>!showDraft||!bs.isTalent(k)).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')
  return '<div class="asset-heading"><img src="'+esc(a.image)+'" alt=""><div><div class="asset-stamp">'+
    tag('Studio · v'+esc(a.revision))+' '+tag(esc(a.standard),'grey')+'</div><h2>'+esc(a.name)+
    '</h2><small>'+esc(a.collection)+' / '+esc(gen(a.generation))+' / #'+esc(a.id)+'</small>'+targetLinks(a)+'</div></div>'+
    '<hr><div class="row"><h2>场景引用</h2>'+tag(scenes.length+' 个场景','grey')+'</div>'+
    '<p class="sub">'+(scenes.length?scenes.map(esc).join(' · '):'尚未在已保存的场景中引用')+'</p>'+
    '<hr><div class="row"><h2>定稿属性</h2>'+(row?btn('info',live?'查看链上值':'查看沙盒值','mini',row.key):tag('尚未登记','amber'))+'</div>'+
    (invalid.has(a.key)?notice(esc(invalid.get(a.key)),true):'')+
    '<dl class="attributes">'+info+'</dl>'+
    (effect?'<p class="sub"><b>运营草稿</b>　'+esc(effect)+'</p>':'')+
    (genesis?'<div class="asset-actions">'+btn('editShared',row.c===7?'编辑关联动物配置':row.c===5?'编辑关联种子配置':'编辑运营配置','primary',a.key)+
      ([0,2,4,5,6,11,12].includes(row.c) ? btn('pullShared','按定稿预填', '',a.key):'')+'</div><p class="hint">保存部署草稿后，Studio 和 Editor 可读取运营属性。已部署轮次不受影响。</p>':
      '<p class="hint">后续世代的款式需在 NFT 管理中登记。</p>')
}
function studioPage(){
  if(!bs.get(selected))selected=catalogue()[0]?.key
  bs.select(selected)
  const choices=[...new Set(catalogue().map(a=>a.collection))]
  return title('Studio 定稿','核对素材和场景引用，预填 Genesis 部署草稿。',tag(catalogue().length+' 款定稿'))+
    '<div class="catalog-grid"><section class="panel asset-browser"><div class="asset-search">'+
    sel('asset-category',[['','全部系列'],...choices.map(x=>[x,captions[groups.indexOf(x)]||x])],category,'aria-label="定稿系列"')+
    input('asset-search',search,'type="search" aria-label="定稿搜索" placeholder="名称或 ID"')+
    '</div><div id="asset-choices">'+assetChoices()+'</div></section>'+
    '<section class="panel pad" id="asset-detail">'+assetDetail()+'</section></div>'
}
function summaryLink(){
  const list=catalogue()
  const used=list.filter(a=>usage(a.key).length>0).length
  return '<a class="toolbox-summary panel" href="#studio">'+icon('layers',22)+
    '<span><strong>NFT Studio</strong> · '+list.length+' 款定稿　'+used+' 款已用于场景</span><b>核对属性 →</b></a>'
}
function updateStatus(){
  const label=$('#shared-status')
  if(label)label.textContent=pendingShared?'有更新，保留了当前编辑':modified?'本页有未保存修改':
    lastSaved?'已保存至工具箱 · '+new Date(lastSaved).toLocaleString('zh-CN'):'当前草稿取自 Studio 与建议预设'
}
function editShared(key){
  const row=boundRow(key)
  if(!row||row.g!==1)return
  planSection=[0,1,2,3,4,4,5,5,6,6,6,6,6][row.c]
  goto('genesis')
  const id=Number(row.id)%1000
  const index=row.c===3?id-1:row.c>=8?0:id
  const el=$$('.stack > section.panel')[index]
  if(el){el.classList.add('focus-plan');el.scrollIntoView({block:'center'})}
}
function pullOne(key){
  const a=bs.get(key), row=boundRow(key)
  if(!a||!row||row.g!==1)return
  const replacement=projectAsset(structuredClone(draft),row,a)
  digest(replacement)
  editor('预填运营配置',notice('使用 '+esc(a.name)+' 的 Studio 定稿属性替换此款草稿中对应的机制字段。其他配置将保留。')+
    dl(Object.entries(traitMap(a)).filter(([k])=>['Race','Climate','Crop tags','Uses per fill','Well cost (bps)'].includes(k))),
    ()=>{
      if(bs.get(key)?.revision!==a.revision)throw Error('已经收到新定稿，请重新核对')
      draft=replacement
      srcByKey.set(key,traitMap(a))
      invalid.delete(key)
      modified=userChanged=true
      dialog.close()
      editShared(key)
    },'预填并核对')
}
function importRevisions(rows){
  for(const r of rows){
    if(r.g!==1)continue
    const key=assetKey(r),a=bs.get(key)
    if(!a)continue
    const before=srcByKey.get(key)||{}
    try{
      const next=projectAsset(structuredClone(draft),r,a,before)
      if(JSON.stringify(next)!==JSON.stringify(draft)){
        digest(next)
        draft=next
        modified=true
      }
      invalid.delete(key)
      srcByKey.set(key,traitMap(a))
    }catch(e){invalid.set(key,explain(e))}
  }
}
function readSaved(){
  const saved=shared()
  if(saved){
    if(saved.schema!==1 || digest(saved.plan)!==saved.digest)throw Error('共享草稿无效，已保留本页设置')
    draft=structuredClone(saved.plan)
  }else draft=structuredClone(data.plan)
  pendingShared=false
  modified=userChanged=false
  lastSaved=saved?.savedAt || 0
  savedVersion=bs.version('admin')
  srcByKey.clear()
  invalid.clear()
  for(const a of window.BS_CATALOG)srcByKey.set(a.key,saved?.assets?.[a.key]?.source || traitMap(a))
  importRevisions(initial(data).rows)
}
async function publishPlan(){
  if(writing)return
  if(pendingShared || bs.version('admin')!==savedVersion)throw Error('另一页已保存新草稿。请先导出当前改动，再载入共享草稿。')
  if(invalid.size)throw Error('请先在 Studio 定稿中核对 '+Array.from(invalid.keys()).join('、'))
  const plan=structuredClone(draft)
  const hash=digest(plan)
  writing=true
  try{
    const snapshot=await sharedPlan(data,plan,bs,hash)
    if(bs.version('admin')!==savedVersion)throw Error('另一页已更新草稿，请先载入')
    await bs.save('admin',snapshot,'',savedVersion)
    savedVersion++
    lastSaved=snapshot.savedAt
    modified=JSON.stringify(plan)!==JSON.stringify(draft)
    userChanged=modified
    updateSandbox()
    updateStatus()
    notify('已保存部署草稿 · Studio 和 Editor 可读取运营配置')
  }finally{writing=false}
}
function reloadPlan(){
  editor('载入共享草稿',notice('载入最近保存的配置与最新 Studio 定稿。当前未保存的部署草稿将被替换。',true),()=>{
    readSaved()
    dialog.close()
    updateSandbox()
    render()
  },'载入')
}
function updateSandbox(){
  if(!live && followingDraft && !dialog.open && !pending && !userChanged && !s.history.length){
    s=draftPreview({...data,plan:structuredClone(draft)})
  }
}
function receive({topic,key}){
  if(!s || !['editor','final','admin'].includes(topic))return
  if(topic==='editor'){
    if(page==='studio')$('#asset-detail').innerHTML=assetDetail()
    if(page==='overview')$('.toolbox-summary').outerHTML=summaryLink()
    return
  }
  if(topic==='admin'){
    if(writing||bs.version('admin')===savedVersion)return
    if(userChanged||live||dialog.open||pending){
      pendingShared=true
      updateStatus()
      notify('工具箱草稿已更新，当前编辑已保留。可在 Genesis 配置中载入。')
      return
    }
    readSaved()
  }else{
    decorate(data.rows,bs)
    decorate(s.rows,bs)
    const row=boundRow(key)
    if(!live && !dialog.open && !pending && !userChanged)importRevisions(row?[row]:s.rows)
    else if(row?.g===1){
      const a=bs.get(key)
      if(a && JSON.stringify(srcByKey.get(key))!==JSON.stringify(traitMap(a))){
        notify('已收到新定稿。当前草稿保留原值，在 Studio 定稿中可单独预填。')
      }
    }
  }
  if(!pending && !dialog.open){
    updateSandbox()
    const el=document.activeElement, name=el?.name, pos=el?.selectionStart
    if(page==='studio'){
      if(!bs.get(selected))selected=catalogue()[0]?.key
      const scroll=$('#asset-choices').scrollTop
      render()
      $('#asset-choices').scrollTop=scroll
    }else render()
    if(name && !name.includes('"')){
      const next=Array.from(document.getElementsByName(name))[0]
      if(next){next.focus({preventScroll:true});if(typeof pos==='number')next.setSelectionRange(pos,pos)}
    }
  }
}

try {
  const response = await fetch('./data.json')
  if (!response.ok) throw Error('未找到构建数据')
  data = await response.json()
  await bs.ready
  decorate(data.rows,bs)
  draft=structuredClone(data.plan)
  try {readSaved()}catch(e){error(e)}
  s=draftPreview({...data,plan:structuredClone(draft)})
  bs.on(msg=>run(()=>receive(msg)))
  goto(location.hash.slice(1)||(selected?'studio':'overview'))
} catch (e) {
  app.textContent = '无法加载后台 · ' + explain(e)
}
