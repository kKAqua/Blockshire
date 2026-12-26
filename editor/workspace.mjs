import {groups,scenes,currentVersion,designStart,designTarget} from './scenes.mjs?v=street4'
import {installDock} from './dock.mjs?v=crossings4'
import {paid,reset,cost,fee,eligible} from './trails/gate.mjs?v=estate4'
const el = id => document.getElementById(id)
const tabs = [...document.querySelectorAll('[role=tab]')]
const url = new URL(location.href)
const route=url.searchParams.get('trail')
const tick=url.searchParams.get('lightTick')
const lighting=/^[0-8]?[0-9]{1,2}$/.test(tick)?'&lightTick='+tick:''
const preview=/^[012]$/.test(route)
const candidate=currentVersion(url)
const editorGame='../ver-004/play/editor.html?v=f7e9a0fd0273'
const other = new URL(url)
other.hash=''
for(const k of ['scene','layers','previewLayout','entry','house','district'])other.searchParams.delete(k)
other.searchParams.delete('trail')
other.searchParams.delete('wardrobe')
other.searchParams.delete('interior')
const roomPreview=/^(0-0|1-[0-2]|2-[0-4])$/.test(url.searchParams.get('interior'))?'&interior='+url.searchParams.get('interior'):''
other.searchParams.delete('plaza')
other.searchParams.delete('lightTick')
other.searchParams.delete('workshop')
other.searchParams.delete('spot')
other.searchParams.delete('map')
other.searchParams.delete('draw')
other.searchParams.delete('beer')
other.searchParams.delete('menu')
other.searchParams.delete('economy')
other.searchParams.delete('character')
// Inventory overrides belong only to the wallet-free Editor.
let farmPreview=url.searchParams.get('character')==='none'?'&character=none':''
for(const key of ['farms','owned','houses']){
  other.searchParams.delete(key)
  const ids=url.searchParams.get(key)
  if(ids&&/^(?:\d{1,10},){0,63}\d{1,10}$/.test(ids)&&ids.split(',').every(id=>Number(id)<=(key==='houses'?2:0xffffffff)))
    farmPreview+='&'+key+'='+ids
}
const spot=url.searchParams.get('spot')==='board'?'news':url.searchParams.get('spot')
const plazaPreview=url.searchParams.get('map')==='1'?'&plaza=1&map=1':
  url.searchParams.get('workshop')==='1'?'&workshop=1':
  url.searchParams.get('plaza')==='1'?'&plaza=1'+(['tailor','furnisher','forge','stalls','trade','benches','news','west','camp','south','north','east','bridge','fishery','riverfront','woodpath'].includes(spot)||/^(inside|upper)-(tavern|forge|tailor|furnisher|fishery)$/.test(spot)?'&spot='+spot:''):''
other.searchParams.set('view', 'play')
other.searchParams.set('version', candidate ? '003' : '004')
el('version-switch').href = other.href
if (candidate) {
  document.title = 'BlockShire Editor · Ver. 004 RC4'
  const plaza=document.createElement('a')
  plaza.href='?view=play&version=004&plaza=1'
  plaza.textContent='广场 ↗'
  plaza.target='_blank'
  plaza.rel='noopener'
  plaza.title='Ver. 004 · 广场、许愿池和在线参观'
  const workshop=plaza.cloneNode(false)
  workshop.href='?view=play&version=004&plaza=1&spot=inside-forge'
  workshop.textContent='工坊 ↗'
  workshop.title='Ver. 004 · 锻造工坊一楼'
  const pricing=document.createElement('button')
  pricing.textContent='经济试算'
  pricing.setAttribute('aria-haspopup','dialog')
  pricing.title='用 Dashboard 的试算参数预览商品买卖'
  const sheet=el('economy-preview')
  pricing.onclick=()=>sheet.showModal()
  el('dismiss-economy').onclick=()=>sheet.close()
  el('routes').before(plaza,workshop,pricing)
  if(url.searchParams.get('economy')==='1')sheet.showModal()
  document.querySelector('[role=tablist]').setAttribute('aria-label', 'Ver. 004 制作流程')
  el('tab-play').lastChild.textContent = 'Ver. 004 试玩'
  el('version-switch').textContent = '试玩 003 ↗'
}else document.title='BlockShire Editor · Ver. 003'
if(preview){
  document.title='BlockShire Editor · Ver. 004 秘境路线'
  el('tab-play').lastChild.textContent=['004 平原试玩','004 海边试玩','004 雪地试玩'][route]
}
const views = new Map(tabs.map(tab => [tab.dataset.view, {
  tab, panel: el(tab.dataset.view), title: tab.textContent.trim()
}]))
const play = views.get('play')
const review = views.get('review')
let active, saveState = '', trip=null, pending=null
const design=views.get('design')
let sceneId=candidate?designStart(url):'layers'
const cached=new Map()
const select=el('scene-list')
if(candidate){
  design.panel.classList.add('current')
  el('scene-tools').hidden=false
  for(const [group,rows] of groups){
    const opt=document.createElement('optgroup')
    opt.label=group
    for(const [key,label] of rows)opt.append(new Option(label,key))
    select.append(opt)
  }
  for(const [id,name] of [['draft','河畔广场 · 本机布局'],['layers','原项目 · 图层编辑']]){
    const label=new Option(name,id)
    label.hidden=true
    select.append(label)
  }
  select.onchange=()=>chooseScene(select.value)
  el('place-plaza').onclick=()=>chooseScene('layout')
  el('layer-tools').onclick=()=>chooseScene('layers')
  el('test-plaza').onclick=()=>{
    if(sceneId!=='layout'||!design.ready)return
    if(design.frame.contentWindow.previewSavedLayout?.())chooseScene('draft')
  }
  showSceneTools()
}
function showSceneTools(){
  if(!candidate)return
  select.value=sceneId
  const layout=sceneId==='layout',legacy=sceneId==='layers',local=sceneId==='draft'
  el('place-plaza').hidden=layout
  el('layer-tools').hidden=legacy
  el('test-plaza').hidden=!layout
  el('scene-tag').textContent=layout?'保存到本机后可试玩':local?'本机草稿':legacy?'旧版图层 · 保留原项目':'Ver. 004 实景'
  el('scene-tag').toggleAttribute('data-local',local||legacy)
  design.title=select.selectedOptions[0]?.textContent||'场景制作'
}
// Preserve both editable surfaces, including unsaved changes and undo history.
// Live scenes are disposable game previews with no wallet, not new projects.
function chooseScene(id){
  if(!candidate||design.loading||!['layers','draft'].includes(id)&&!scenes.has(id))return
  if(id===sceneId)return
  if(design.frame){
    if(sceneId==='layout'||sceneId==='layers'){
      cached.set(sceneId,design.frame)
      design.frame.hidden=true
    }else design.frame.remove()
  }
  sceneId=id
  design.frame=cached.get(id)
  design.ready=!!design.frame
  design.error=false
  showSceneTools()
  url.hash=''
  for(const k of ['asset','project','layers'])url.searchParams.delete(k)
  if(id==='layers')url.searchParams.set('layers','1')
  else url.searchParams.set('scene',id==='draft'?'layout':id)
  history.replaceState(history.state,'',url)
  if(!design.ready)return void mount('design',design)
  design.frame.hidden=false
  render()
  design.frame.contentWindow.dispatchEvent(new Event('resize'))
  if(id==='layout')design.frame.contentWindow.resumeLayout?.()
  if(id==='layers')designGate?.sync()
}
function arrival(){
  const view=views.get('encounters')
  if(!pending||!view.ready||active!=='encounters')return
  view.frame.contentWindow.postMessage({type:'blockshire:encounter:arrive',...pending},location.origin)
  pending=null
}
let watchdog,designGate,curtain
const veil=el('veil')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:620
function lift(){
  clearTimeout(watchdog)
  veil.classList.remove('dark')
  clearTimeout(curtain)
  curtain=setTimeout(()=>{veil.hidden=true},delay)
}
async function enter(origin,region,hero,house,meal,season){
  if(active!==origin||!veil.hidden||![0,1,2].includes(region)||!Number.isInteger(hero)||hero<0||hero>12||!paid(region)||!eligible(region).eligible)return
  const next={origin,region,hero,house,meal,season,scouted:true,tripId:crypto.randomUUID()}
  veil.hidden=false
  void veil.offsetWidth
  veil.classList.add('dark')
  await wait(delay)
  if(active!==origin||!paid(region)){lift();return}
  trip=pending=next
  url.searchParams.set('asset','Wildlife/1/'+(region*5+1))
  watchdog=setTimeout(lift,8500)
  openView('encounters')
  arrival()
}
function options(){
  const list=el('trail-list')
  list.replaceChildren()
  if(candidate){
    const row=document.createElement('div'),link=document.createElement('a')
    const rules=window.BS?.read('farms')
    const ids=rules?.types.map(t=>t.id)??[0,1,2]
    const mounted=ids.slice(0,rules?.limit??3)
    link.href='?view=play&version=004&map=1&farms='+mounted.join(',')+'&owned='+ids.slice(0,64).join(',')
    link.textContent='多农场试玩 · 已装配 '+mounted.length+' 个 →'
    row.append(link);list.append(row)
    const outfits=document.createElement('div'),room=document.createElement('a')
    room.href='?view=play&version=004&wardrobe=1'
    room.textContent='换衣间 · 试穿与绑定 →'
    outfits.append(room);list.append(outfits)
    for(const [i,label] of ['小木屋','别墅','树屋'].entries()){
      const line=document.createElement('div')
      line.textContent=label+' · '
      for(const [j,name] of [['起居室'],['大厅','厨房','主卧'],['树根厅','炼金室','花房','卧室','观星室']][i].entries()){
        const a=document.createElement('a')
        a.href='?view=play&version=004&interior='+i+'-'+j
        a.textContent=name
        line.append(a,document.createTextNode('  '))
      }
      list.append(line)
    }
    const shops=document.createElement('div')
    for(const [spot,title] of [['tailor','服装店'],['furnisher','家具店']]){
      const link=document.createElement('a')
      link.href='?view=play&version=004&plaza=1&spot='+spot
      link.textContent=title+' →'
      if(shops.childNodes.length)shops.append(' · ')
      shops.append(link)
    }
    list.append(shops)
    const names=document.createElement('div'),board=document.createElement('a')
    const fee=window.BS?.read('operating','ver-004-rc4')?.renameFee??100
    board.href='?view=play&version=004&plaza=1&spot=news'
    board.textContent='公告牌 · 人物改名 · '+(fee?fee+' SEED':'已关闭')+' →'
    names.append(board);list.append(names)
    const brewery=document.createElement('div'),beer=document.createElement('a')
    beer.href='?view=play&version=004&beer=1'
    beer.textContent='酒馆 · 小麦酿造与交易 →'
    const menu=document.createElement('a')
    menu.href='?view=play&version=004&menu=1'
    menu.textContent='酒馆 · 选餐与进食 →'
    brewery.append(menu,' · ',beer);list.append(brewery)
    const batch=window.BS?.read('draw')
    for(const c of batch?[batch.category]:[1,2]){
      const release=document.createElement('div'),demo=document.createElement('a')
      demo.href='?view=play&version=004&plaza=1&draw='+(c===1?'house':'farm')
      demo.textContent='许愿池 · '+(c===1?'房屋':'农场')+'抽卡'+(batch?' #'+batch.id+(batch.open?' · 已开放':' · 已关闭'):'示例')+' →'
      const without=document.createElement('a')
      without.href=demo.href+'&character=none'
      without.textContent='无人物试玩 →'
      release.append(demo,' · ',without);list.append(release)
    }
  }
  for(const [i,label] of ['平原 · 林间石桥','海边 · 码头小船','雪地 · 林间石桥'].entries()){
    const row=document.createElement('div'),a=document.createElement('a'),status=document.createElement('span'),undo=document.createElement('button')
    a.href='?view=play&version=004&trail='+i
    a.textContent=label+' →'
    status.textContent=paid(i)?'已修复 · '+paid(i)+' SEED':'尚未修复'
    undo.textContent='重置'
    undo.disabled=!paid(i)
    undo.onclick=()=>{
      reset(i);designGate?.sync()
      if(play.ready)play.frame.contentWindow.postMessage({type:'blockshire:editor:visibility',visible:active==='play'},location.origin)
      options()
    }
    a.append(status);row.append(a,undo);list.append(row)
  }
}
el('repair-fee').oninput=e=>{if(e.target.validity.valid)fee(e.target.valueAsNumber)}
el('repair-fee').onchange=e=>{e.target.value=cost()}
addEventListener('storage',event=>{
  if(event.key!=='blockshire:editor:crossings:1:fee')return
  if(el('route-options').open)el('repair-fee').value=cost()
  designGate?.sync()
  if(active==='play')notify(!document.hidden,true)
})
el('routes').onclick=()=>{options();el('repair-fee').value=cost();el('route-options').showModal()}
el('dismiss-routes').onclick=()=>el('route-options').close()
for (const img of document.images) img.src = document.querySelector('link[rel=icon]').href

function render() {
  if(candidate){
    select.disabled=!!design.loading
    for(const id of ['layer-tools','place-plaza','test-plaza'])el(id).disabled=!!design.loading
  }
  const view = views.get(active)
  el('status').hidden = !!view.ready
  el('status').querySelector('p').textContent = view.error
    ? view.title + '载入失败，请稍后重试。'
    : '正在载入' + view.title + '…'
  el('retry').hidden = !view.error
  el('refresh').hidden = active !== 'play' || !view.ready
  const warning = /正在保存|受限|不可用|冲突|失败/.test(saveState)
  const hint = active === 'encounters' ? '遭遇预览 · 不消耗道具' : active === 'play' ? candidate?'Ver. 004 · 广场使用定稿布局':'本机试玩 · 仅加载已保存的场景' :
    active === 'review' ? '核对本机定稿 · 不会自动发布' : candidate&&sceneId!=='layers'?'当前版本 · 无需钱包':'请先保存场景，再试玩和核对'
  el('hint').toggleAttribute('data-warn', warning)
  el('hint').textContent = warning ? saveState : hint
}

function notify(visible, refresh = false) {
  const encounter = views.get('encounters')
  if (encounter.ready) encounter.frame.contentWindow.postMessage({type:'blockshire:encounter:visible', visible:active==='encounters'&&!document.hidden},location.origin)
  if(design.ready&&sceneId!=='layers'&&sceneId!=='layout'){
    design.frame.contentWindow.postMessage({type:'blockshire:editor:visibility',visible:active==='design'&&!document.hidden},location.origin)
  }
  if (!play.ready) return
  const send = message => play.frame.contentWindow.postMessage(message, location.origin)
  send({type: 'blockshire:editor:visibility', visible})
  if (visible && refresh) send({type: 'blockshire:editor:refresh'})
}

// Never trigger the editor's Save button. It may write to a linked project file.
function watchSave(state) {
  if (!state) return
  saveState = state.textContent.trim()
  new MutationObserver(() => {
    const pending = saveState.includes('正在保存')
    saveState = state.textContent.trim()
    render()
    if (pending && saveState.includes('已保存')) {
      if (active === 'play') notify(!document.hidden, true)
      if (active === 'review' && review.ready) review.frame.contentDocument.getElementById('refresh')?.click()
    }
  }).observe(state, {childList: true, characterData: true, subtree: true})
}

async function mount(name, view) {
  view.error = false
  view.loading = true
  render()
  const frame = document.createElement('iframe')
  frame.allowFullscreen = true
  frame.title = 'BlockShire Editor · ' + view.title
  let project
  const current=name==='design'&&sceneId!=='layers'
  try {
    if(current){
      frame.src=designTarget(sceneId,url,editorGame)
    }else if (name === 'design') {
      const res = await fetch('./release.json?t=' + Date.now(), {cache: 'no-store'})
      if (!res.ok) throw Error('Release unavailable')
      const release = await res.json()
      project = release.project
      if (!project || !/^[a-f0-9]{16}$/.test(release.build)) throw Error('Invalid release')
      const query = new URLSearchParams({v:candidate?'f7e9a0fd0273':release.build})
      for (const key of ['asset', 'scene', 'project']) {
        if (url.searchParams.has(key) && !(key==='asset' && url.searchParams.get(key).startsWith('Wildlife/'))) query.set(key, url.searchParams.get(key))
      }
      frame.src = (candidate?'./app-004.html':'./app.html')+'?'+query
    } else if (name === 'encounters') {
      const params = new URLSearchParams({v:'leaves1'})
      const season=url.searchParams.get('season')
      if(candidate&&/^(spring|summer|autumn|winter)$/i.test(season))params.set('season',season)
      const asset = url.searchParams.get('asset')
      if (/^Wildlife\/1\/([1-9]|1[0-5])$/.test(asset)) params.set('asset', asset)
      frame.src = './encounters/?'+params
    } else {
      frame.src = name === 'play'
        ? (candidate ? editorGame+lighting+plazaPreview+farmPreview+roomPreview+(url.searchParams.get('wardrobe')==='1'?'&wardrobe=1':'')+(url.searchParams.get('menu')==='1'?'&menu=1':url.searchParams.get('beer')==='1'?'&beer=1':'')+(preview?'&trail='+route:'')+(['1','house','farm'].includes(url.searchParams.get('draw'))?'&draw='+url.searchParams.get('draw'):'') : '../ver-003/play/editor.html')
        : (candidate ? '../toolbox/publish/?version=004' : '../toolbox/publish/')
    }
    await new Promise((resolve, reject) => {
      frame.onload = resolve
      frame.onerror = reject
      view.panel.append(frame)
    })
    const doc = frame.contentDocument
    if (name === 'design'&&!current) {
      const id = JSON.parse(doc.getElementById('seed').textContent).id
      if (id !== project || !doc.getElementById('editor')) throw Error('Release mismatch')
      watchSave(doc.getElementById('state'))
      designGate=installDock(frame,enter,()=>active==='design'&&sceneId==='layers')
    } else if (!doc?.body || doc.title.startsWith('Page not found')) {
      throw Error('View unavailable')
    }
    view.frame = frame
    view.ready = true
  } catch (error) {
    frame.remove()
    view.error = true
    if(name==='encounters')lift()
    console.error('BlockShire Editor', error)
  }
  view.loading = false
  render()
  if (name === 'encounters') { notify(active === 'play' && !document.hidden);arrival() }
  if(current)notify(active==='play'&&!document.hidden)
  if (name === 'play') notify(active === name && !document.hidden, true)
  if (view.ready && active === name) frame.contentWindow.dispatchEvent(new Event('resize'))
}

function openView(name) {
  if (active === name) return
  active = name
  for (const [key, {tab, panel}] of views) {
    panel.hidden = key !== name
    tab.setAttribute('aria-selected', String(!panel.hidden))
    tab.tabIndex = panel.hidden ? -1 : 0
  }
  if (name === 'design') url.searchParams.delete('view')
  else url.searchParams.set('view', name)
  history.replaceState(history.state, '', url)
  render()
  notify(name === 'play' && !document.hidden, true)
  const view = views.get(name)
  if (view.ready) {
    view.frame.contentWindow.dispatchEvent(new Event('resize'))
    if (name==='encounters')arrival()
    if(name==='design'&&sceneId==='layers')designGate?.sync()
    if (name==='design'||name==='play') view.frame.contentDocument.querySelector('#host iframe, #game:not([inert]) #world iframe')?.contentWindow?.focus()
    if (name === 'review') view.frame.contentDocument.getElementById('refresh')?.click()
  } else if (!view.loading) void mount(name, view)
}

tabs.forEach((tab, index) => {
  tab.onclick = () => openView(tab.dataset.view)
  tab.onkeydown = event => {
    const next = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1}[event.key]
    if (typeof next !== 'number') return
    event.preventDefault()
    const target = tabs[(next + tabs.length) % tabs.length]
    target.focus()
    target.click()
  }
})
el('retry').onclick = () => mount(active, views.get(active))
el('refresh').onclick = () => notify(active === 'play' && !document.hidden, true)
document.addEventListener('visibilitychange', () => notify(active === 'play' && !document.hidden))
window.addEventListener('pagehide', () => notify(false))
window.addEventListener('pageshow', () => notify(active === 'play' && !document.hidden))
addEventListener('message', event=>{
  if(event.origin!==location.origin)return
  const m=event.data
  if(candidate&&design.frame&&event.source===design.frame.contentWindow&&m?.type==='blockshire:encounter:open'){
    if(m.scouted)enter('design',m.region,m.hero,m.house,m.meal,m.season)
    return
  }
  if(candidate&&play.frame&&event.source===play.frame.contentWindow&&m?.type==='blockshire:encounter:open'){
    if(m.scouted)enter('play',m.region,m.hero,m.house,m.meal,m.season)
    return
  }
  if(event.source!==views.get('encounters').frame?.contentWindow)return
  if(m?.type==='blockshire:encounter:landed'&&trip&&m.tripId===trip.tripId){lift();return}
  if(m?.type==='blockshire:encounter:return'&&active==='encounters'){
    const region=m.region
    if(![0,1,2].includes(region))return
    if(trip){
      const home=trip.origin
      url.searchParams.delete('asset')
      if(home==='design')url.searchParams.set('scene','farm-'+trip.region+'-'+(trip.house||0))
      trip=null
      openView(home)
    }else{
      const dest=new URL(location.href)
      dest.searchParams.delete('view');dest.searchParams.delete('asset')
      dest.searchParams.set('scene','farm-'+region+'-0')
      if(views.get('design').ready){
        const a=views.get('design').frame.contentWindow.BS_SCENE?.scene
        if(a?.id)dest.searchParams.set('scene',a.id)
      }
      url.href=dest.href
      if(candidate&&sceneId!=='layers'&&!design.ready){
        sceneId=designStart(url)
        showSceneTools()
      }
      openView('design')
    }
    return
  }
  if(m?.type!=='blockshire:encounter:selected')return
  if(active!=='encounters'||!/^Wildlife\/1\/([1-9]|1[0-5])$/.test(event.data.asset))return
  url.searchParams.set('asset',event.data.asset)
  history.replaceState(history.state,'',url)
})
const requested = url.searchParams.get('view')
openView(views.has(requested) ? requested : 'design')
