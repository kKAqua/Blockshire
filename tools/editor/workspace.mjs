import {installDock} from './dock.mjs?v=2'
const el = id => document.getElementById(id)
const tabs = [...document.querySelectorAll('[role=tab]')]
const url = new URL(location.href)
const candidate = url.searchParams.get('version') === '004'
const other = new URL(url)
other.searchParams.set('view', 'play')
other.searchParams.set('version', candidate ? '003' : '004')
el('version-switch').href = other.href
if (candidate) {
  document.title = 'BlockShire Editor · Ver. 004 RC4'
  document.querySelector('[role=tablist]').setAttribute('aria-label', 'Ver. 004 制作流程')
  el('tab-play').lastChild.textContent = 'Ver. 004 试玩'
  el('version-switch').textContent = '试玩 003 ↗'
}
const views = new Map(tabs.map(tab => [tab.dataset.view, {
  tab, panel: el(tab.dataset.view), title: tab.textContent.trim()
}]))
const play = views.get('play')
const review = views.get('review')
let active, saveState = '', trip=null, pending=null
function arrival(){
  const view=views.get('encounters')
  if(!pending||!view.ready||active!=='encounters')return
  view.frame.contentWindow.postMessage({type:'blockshire:encounter:arrive',...pending},location.origin)
  pending=null
}
function enter(origin,region,hero,house){
  if(active!==origin||![0,1,2].includes(region)||!Number.isInteger(hero)||hero<0||hero>12)return
  trip={origin,region,hero,house}
  pending=trip
  url.searchParams.set('asset','Wildlife/1/'+(region*5+1))
  openView('encounters')
  arrival()
}
for (const img of document.images) img.src = document.querySelector('link[rel=icon]').href

function render() {
  const view = views.get(active)
  el('status').hidden = !!view.ready
  el('status').querySelector('p').textContent = view.error
    ? view.title + '载入失败，请稍后重试。'
    : '正在载入' + view.title + '…'
  el('retry').hidden = !view.error
  el('refresh').hidden = active !== 'play' || !view.ready
  const warning = /正在保存|受限|不可用|冲突|失败/.test(saveState)
  const hint = active === 'encounters' ? '遭遇预览 · 不消耗道具' : active === 'play' ? '本机试玩 · 仅加载已保存的场景' :
    active === 'review' ? '核对本机定稿 · 不会自动发布' : '请先保存场景，再试玩和核对'
  el('hint').toggleAttribute('data-warn', warning)
  el('hint').textContent = warning ? saveState : hint
}

function notify(visible, refresh = false) {
  const encounter = views.get('encounters')
  if (encounter.ready) encounter.frame.contentWindow.postMessage({type:'blockshire:encounter:visible', visible:active==='encounters'&&!document.hidden},location.origin)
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
  try {
    if (name === 'design') {
      const res = await fetch('./release.json?t=' + Date.now(), {cache: 'no-store'})
      if (!res.ok) throw Error('Release unavailable')
      const release = await res.json()
      project = release.project
      if (!project || !/^[a-f0-9]{16}$/.test(release.build)) throw Error('Invalid release')
      const query = new URLSearchParams({v: release.build})
      for (const key of ['asset', 'scene', 'project']) {
        if (url.searchParams.has(key) && !(key==='asset' && url.searchParams.get(key).startsWith('Wildlife/'))) query.set(key, url.searchParams.get(key))
      }
      frame.src = './app.html?' + query
    } else if (name === 'encounters') {
      const params = new URLSearchParams({v:'pet5'})
      const asset = url.searchParams.get('asset')
      if (/^Wildlife\/1\/([1-9]|1[0-5])$/.test(asset)) params.set('asset', asset)
      frame.src = './encounters/?'+params
    } else {
      frame.src = name === 'play'
        ? (candidate ? '../ver-004/play/editor.html?v=starter1-rc4'+(url.searchParams.get('draw')==='1'?'&draw=1':'') : '../ver-003/play/editor.html')
        : (candidate ? '../toolbox/publish/?version=004' : '../toolbox/publish/')
    }
    await new Promise((resolve, reject) => {
      frame.onload = resolve
      frame.onerror = reject
      view.panel.append(frame)
    })
    const doc = frame.contentDocument
    if (name === 'design') {
      const id = JSON.parse(doc.getElementById('seed').textContent).id
      if (id !== project || !doc.getElementById('editor')) throw Error('Release mismatch')
      watchSave(doc.getElementById('state'))
      installDock(frame,enter,()=>active==='design')
    } else if (!doc?.body || doc.title.startsWith('Page not found')) {
      throw Error('View unavailable')
    }
    view.frame = frame
    view.ready = true
  } catch (error) {
    frame.remove()
    view.error = true
    console.error('BlockShire Editor', error)
  }
  view.loading = false
  render()
  if (name === 'encounters') { notify(active === 'play' && !document.hidden);arrival() }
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
    if (name==='design'||name==='play') view.frame.contentDocument.querySelector('#host iframe, #world iframe')?.contentWindow?.focus()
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
  if(candidate&&play.frame&&event.source===play.frame.contentWindow&&m?.type==='blockshire:encounter:open'){
    enter('play',m.region,m.hero,m.house)
    return
  }
  if(event.source!==views.get('encounters').frame?.contentWindow)return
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
      url.href=dest.href;openView('design')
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
