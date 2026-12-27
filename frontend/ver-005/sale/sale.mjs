import {parseTarget,reader,snapshot,lockState} from './snapshot.mjs'

const $ = id => document.getElementById(id)
const el = (tag,text,host) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  host.append(node)
  return node
}
function button(host,text,fn) {
  const b = el('button',text,host)
  b.type = 'button'
  b.onclick = fn
  return b
}
const mark = (node,active) => node.setAttribute('aria-pressed',String(active))
const date = seconds => new Date(Number(seconds)*1000).toISOString().slice(0,19).replace('T',' ')+' UTC'
const assets = new URL('../../ver-004/nft/images/',import.meta.url)
const houseNames = ['Cabin','Villa','Treehouse']
const floors = [[1],[1,1,2],[1,2,2,3,3]]
const title = sheet => sheet === 'great-room' ? 'Grand Hall' :
  sheet.split('-').map(s => s[0].toUpperCase()+s.slice(1)).join(' ')
const roomsOf = (design,art) => art.HOMES[design].map((sheet,i) => ({
  sheet,label:floors[design][i]+'F · '+title(sheet)
}))
function status(data) {
  const state = lockState(data,BigInt(Math.floor(Date.now()/1000)))
  $('lock').textContent = state
  $('lock').dataset.state = state
  $('expiry').textContent = state === 'Mismatch' ? 'Contents differ from the lock. Do not rely on this preview.' :
    state === 'Locked' ? 'Until '+date(data.until) :
    state === 'Expired' ? 'Expired '+date(data.until)+' · Contents can change.' :
    'Contents can change before transfer.'
}
function proof(data) {
  $('collection').textContent = data.collection
  $('block').textContent = 'Base Sepolia · Block '+data.block
  const dl = $('proof')
  dl.replaceChildren()
  for (const [label,value] of [
    ['Collection',data.collection],['Token ID',data.id],[data.kind==='house'?'Furniture':'Apparel',data.source],
    ['Game',data.game],['Owner',data.owner],['Block time',date(data.timestamp)],['Block hash',data.blockHash],
    ['Sale digest',data.digest],['Lock digest',data.locked]
  ]) {
    el('dt',label,dl)
    el('dd',value,dl)
  }
}
const images = new Map()
function load(src) {
  if (!images.has(src)) {
    const img = new Image()
    img.src = src
    images.set(src,img.decode().then(() => img).catch(() => {images.delete(src); return null}))
  }
  return images.get(src)
}

// Reuse the published room plates and oriented sprite frames. The source
// layout has already been reduced to the copies that follow this house.
async function draw(canvas,art,sheet,pieces,selected,pick) {
  const [background,...sprites] = await Promise.all([
    load(art.background(sheet)),...pieces.map(p => load(p.art))
  ])
  if (!canvas.isConnected) return
  if (!background || sprites.some(s => !s)) {
    canvas.replaceWith('Room art unavailable. Check the included item numbers.')
    return
  }
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(background,0,0,768,512)
  for (const [i,p] of pieces.entries()) {
    ctx.drawImage(sprites[i],...(p.crop??[]),p.x-p.width/2,p.y-p.height,p.width,p.height)
  }
  if (selected) {
    const {x,y,width,height} = selected
    ctx.strokeStyle = '#ffdf78'
    ctx.lineWidth = 2
    ctx.setLineDash([8,5])
    ctx.strokeRect(x-width/2-3,y-height-3,width+6,height+6)
    ctx.fillStyle = '#ffdf78'
    for (let i=0;i<5;i++) ctx.fillRect(x-10+i*2,y-height-21+i*2,20-i*4,2)
  }
  // Hit-test visible pixels, from the front to the back. Some sandboxed
  // embeds disallow pixel reads, so preserve bounds-based selection there.
  const mask = document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  mask.imageSmoothingEnabled = false
  const hit = event => {
    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX-rect.left)*768/rect.width
    const y = (event.clientY-rect.top)*512/rect.height
    return pieces.findLast((p,i) => {
      const u = x-p.x+p.width/2,v = y-p.y+p.height
      if (u<0 || v<0 || u>=p.width || v>=p.height) return false
      mask.clearRect(0,0,1,1)
      mask.drawImage(sprites[i],...(p.crop??[]),-u,-v,p.width,p.height)
      try {return mask.getImageData(0,0,1,1).data[3] > 0} catch {return true}
    })
  }
  canvas.onpointermove = event => canvas.classList.toggle('over',!!hit(event))
  canvas.onclick = event => {const piece = hit(event); if (piece) pick(piece.index)}
}

function show(data,art) {
  const house = data.kind === 'house'
  const rooms = house ? roomsOf(data.design,art) : []
  const pieces = house ? art.objects(data.words,data.design) : []
  const items = house ? data.words.map(word => {
    const {id,room} = art.unpack(word)
    return {id:1000+id,name:art.stock(id)?.name ?? 'Furniture',room}
  }) : data.items
  const buttons = new Map(),groups = new Map()
  items.forEach(({id},index) => {
    if (!groups.has(id)) groups.set(id,[])
    groups.get(id).push(index)
  })
  const nav = $('rooms'), stage = $('stage'), list = $('items'), detail = $('selection')
  nav.replaceChildren()
  list.replaceChildren()
  $('count').textContent = String(items.length)
  $('hint').textContent = items.length ? (house ? 'All placed furniture transfers with the house. Refresh before buying.' : 'All worn outfits and headwear transfer with the character. Refresh before buying.') :
    house ? 'No furniture is placed in this house.' : 'This character is wearing no apparel.'
  if (house && pieces.length !== data.words.length)
    $('hint').textContent += ' Some furniture has no published artwork. All numbers are listed.'
  let room = items[0]?.room ?? 0, selected
  function choose(index) {
    selected = index
    if (house && index != null) room = items[index].room
    display()
  }
  function display() {
    detail.replaceChildren()
    const item = items[selected]
    for (const [id,b] of buttons) mark(b,item?.id === id)
    if (house) {
      const local = art.sortObjects(pieces.filter(p => p.room === room))
      for (const [i,b] of [...nav.children].entries()) mark(b,i===room)
      const canvas = document.createElement('canvas')
      canvas.width = 768
      canvas.height = 512
      canvas.setAttribute('aria-label',rooms[room].label+' · Select furniture here or in the included items list.')
      stage.replaceChildren(canvas)
      void draw(canvas,art,rooms[room].sheet,local,local.find(p => p.index===selected),choose)
      if (!item) detail.textContent = local.length ? 'Select a piece in the room or list to inspect it.' :
        items.some(p => p.room===room) ? 'Artwork unavailable for this room’s items.' : 'No furniture in this room.'
    } else if (!item) detail.textContent = 'On-chain portrait · Worn apparel included'
    if (!item) return
    const group = groups.get(item.id), position = group.indexOf(selected)
    const p = el('div',null,detail)
    el('strong',item.name+' #'+item.id,p)
    el('span',house ? rooms[room].label : item.type+' · Transfers with character',p)
    if (group.length>1) button(detail,'Copy '+(position+1)+' / '+group.length+' →',
      () => choose(group[(position+1)%group.length]))
  }
  if (house) {
    rooms.forEach(({label},i) => {
      button(nav,label,() => {room=i;choose(null)})
    })
  } else {
    stage.replaceChildren()
    const image = el('img',null,stage)
    image.alt = 'Character #'+data.id+' as transferred'
    image.onerror = () => image.replaceWith('Portrait unavailable. Check the included item numbers.')
    image.src = data.portrait
  }
  for (const [id,indices] of groups) {
    const {name,type} = items[indices[0]]
    const row = button(list,null,() => choose(indices[0]))
    buttons.set(id,row)
    const image = el('img',null,row)
    image.alt = ''
    image.onerror = () => image.replaceWith(Object.assign(document.createElement('span'),{textContent:'#'+id}))
    image.src = new URL((house?'Furniture':'Apparel')+'/'+id+'.png',assets)
    const label = el('span',null,row)
    el('strong',name,label)
    el('small',(type??'Furniture')+' #'+id,label)
    el('b','×'+indices.length,row)
  }
  proof(data)
  $('heading').textContent = (house?houseNames[data.design]:'Character')+' #'+data.id
  $('preview').hidden = false
  display()
}

let timer,minimum = 0n
async function refresh() {
  clearInterval(timer)
  $('refresh').disabled = true
  $('notice').hidden = false
  $('notice').textContent = 'Reading the latest Base Sepolia block…'
  $('preview').hidden = true
  try {
    const target = parseTarget(location.search)
    const [ethers,art] = await Promise.all([
      import('../ethers.min.js'),
      target.kind === 'house' ? import('../../ver-004/play/furniture.mjs') : null
    ])
    const data = await snapshot(target,reader(ethers),minimum)
    minimum = data.block
    status(data)
    show(data,art)
    $('notice').hidden = true
    timer = setInterval(() => status(data),1000)
  } catch (error) {
    $('notice').textContent = error.message?.length < 150 ? error.message :
      'Preview unavailable. Confirm the NFT address and refresh.'
  } finally {
    $('refresh').disabled = false
  }
}
$('refresh').onclick = refresh
void refresh()
