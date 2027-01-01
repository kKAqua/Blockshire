import {kinds,keyOf,shopId,designPaths,designTemplate,packed,keyId,unpack,encode,decode,readDrafts,saveDraft,shareConfirmed,draftKey,
  validate,validateRegistration} from './catalog-codec.mjs'

const templates={7:'Houses',8:'Farms',9:'Wildlife',10:'Farm',11:'Items',12:'Farm'}
const instructions={
  1:'保存后在服装店设置 SEED 单价和付费销售上限。穿上并保存即随角色转让。',
  2:'保存后在服装店设置售价和销售上限。头饰商品编号为款式 ID 加 100。',
  3:'登记后可在衣柜选择发型。换色也用于后发层，逐点修改用于前发层。',
  4:'登记后可在衣柜选择虹膜。请在眼睛图层换色或绘制。',
  5:'家具编号为款式 ID 加 1000。沿用模板尺寸和功能，布置并保存即随房屋转让。',
  6:'角色外观来自所选种族。先登记新种族，再用这里的世代、编号和种族新增角色。',
  7:'沿用模板户型。在 NFT 管理中使用下一房屋编号登记，房屋不设气候。',
  8:'模板 0、1、2 对应平原、海岸、高地。请用下一农场编号和对应气候登记。',
  9:'请用本世代的下一宠物编号登记。模板为物种，个体外观以实际宠物为准。',
  10:'与畜牧共用编号。以同模板的基础资产按 1∶1 转换。',
  11:'使用下一道具编号登记，然后在 NFT 管理中配置发行。',
  12:'与农作物共用编号。以同模板的基础资产按 1∶1 转换。',
  13:'只编辑身体图层。登记后可用该种族编号新增角色。'
}
const markup='<dialog aria-labelledby="catalogHeading">'+
  '<header><div><small>BLOCKSHIRE · VER. 005</small><h2 id="catalogHeading">设计目录 · Design catalog</h2></div>'+
    '<button id="close" aria-label="关闭">×</button></header>'+
  '<main><section><label>载入设计<select id="saved"></select></label>'+
    '<label>类型<select id="kind"></select></label><div class="line">'+
    '<label id="gen">世代<input id="generation" inputmode="numeric" value="2"></label>'+
    '<label>款式 ID<input id="number" inputmode="numeric"></label></div>'+
    '<label>链上名称 · English<input id="name" maxlength="48" autocomplete="off"></label>'+
    '<label>初始模板<select id="base"></select></label>'+
    '<small id="key"></small><p id="hint"></p><small id="mode"></small></section>'+
  '<section class="preview"><div class="frame"><canvas width="32" height="42" id="paper"></canvas></div>'+
    '<small id="stats"></small><button id="png">导出 PNG · 1024 × 1024</button>'+
    '<button id="template" hidden>导出款式模板 JSON</button>'+
    '<button id="animal" hidden>导出对应活体模板 JSON</button>'+
    '<small id="files" style="overflow-wrap:anywhere"></small></section>'+
  '<section><fieldset id="tools"><legend>图层 · 32 × 42</legend>'+
    '<label class="inline"><input type="checkbox" id="blank">从透明图层绘制</label>'+
    '<label>画笔<select id="tool"><option value="paint">画笔</option><option value="erase">橡皮</option>'+
    '<option value="restore">恢复原点</option><option value="pick">吸取原色</option></select></label>'+
    '<div class="line"><label>原色<input type="color" id="from" value="#203652"></label>'+
    '<label>画笔 / 新色<input type="color" id="color" value="#e6af52"></label></div>'+
    '<button id="swap">替换原色</button><div id="pairs"></div>'+
    '<div class="line"><button id="undo">撤销</button><button id="clear">还原模板</button></div>'+
    '<small>最多 16 组换色、16 种新颜色和 512 处修改。点选原色后可整体替换。</small></fieldset>'+
    '<label>导入设计 JSON<input id="file" type="file" accept=".json,application/json"></label>'+
    '<small>只导入款式字段。不会导入合约地址或交易参数。</small></section></main>'+
  '<footer><output role="status"></output><div class="actions">'+
    '<button id="json">导出登记配方 JSON</button><button id="save">保存本机草稿</button>'+
    '<button id="register" class="primary">预览上链登记</button><a id="dashboard">前往 Dashboard ↗</a></div></footer></dialog>'

function download(href,name){
  const link=document.createElement('a')
  link.href=href
  link.download=name
  link.click()
}
function copyScaled(source){
  const result=document.createElement('canvas')
  result.width=result.height=1024
  const ctx=result.getContext('2d'),scale=1024/Math.max(source.width,source.height)
  const w=Math.round(source.width*scale),h=Math.round(source.height*scale)
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(source,Math.floor((1024-w)/2),Math.floor((1024-h)/2),w,h)
  return result.toDataURL('image/png')
}
function apply(canvas,recipe,texture){
  const ctx=canvas.getContext('2d'),image=ctx.getImageData(0,0,canvas.width,canvas.height)
  texture(image.data,canvas.width,canvas.height,{...recipe,clear:recipe.blank})
  ctx.putImageData(image,0,0)
}
async function imageLayer(source){
  const image=new Image()
  image.src=source
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=image.naturalWidth
  canvas.height=image.naturalHeight
  canvas.getContext('2d').drawImage(image,0,0)
  return canvas
}
async function template(kind,base,rows,art,texture,assets,root){
  if(kind===5)return imageLayer(art.stock(base).art)
  if(templates[kind]){
    const row=(await assets()).find(r=>r.collection===templates[kind]&&Number(r.id)===base)
    if(!row?.image)throw Error('未找到模板图片')
    const url=new URL(row.image,root)
    if(url.origin!==location.origin)throw Error('预览仅支持本站模板')
    return imageLayer(url)
  }
  const race=kind===6&&base>=13?rows.find(r=>r.kind===13&&Number(r.id)===base):null
  if(kind===6&&base>=13&&!race)throw Error('请先载入对应种族')
  const frame=art.designFrame(kinds[kind].slot||'race',race?.base??base)
  const canvas=document.createElement('canvas')
  canvas.width=32
  canvas.height=42
  const ctx=canvas.getContext('2d')
  frame.forEach((color,i)=>{
    if(color){ctx.fillStyle=color;ctx.fillRect(i%32,Math.floor(i/32),1,1)}
  })
  if(race)apply(canvas,decode(race.pixels),texture)
  return canvas
}

export async function openCatalog({root=new URL('../ver-005/',import.meta.url),data,published=[],live=false,
    register,suggest,changed}={}){
  const [art,{texture}]=await Promise.all(['wardrobe-art','catalog-furniture'].map(file=>
    import(new URL('play/'+file+'.mjs',root).href)))
  const host=document.createElement('div'),shadow=host.attachShadow({mode:'open'})
  host.id='design-catalog'
  shadow.innerHTML=markup
  const styles=document.createElement('link')
  styles.rel='stylesheet'
  styles.href=new URL('./catalog.css',import.meta.url).href
  shadow.prepend(styles)
  const el=id=>shadow.getElementById(id)
  const modal=shadow.querySelector('dialog'),status=shadow.querySelector('output')
  const canvas=el('paper'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const kind=()=>Number(el('kind').value),base=()=>Number(el('base').value)
  const id=()=>keyId(kind(),el('number').value,el('generation').value)
  const option=(value,text)=>new Option(text,String(value))
  const report=error=>{status.textContent=error.message||String(error);status.className='error'}
  const success=message=>{status.textContent=message;status.className=''}
  const guard=fn=>async event=>{try{await fn(event)}catch(error){report(error)}}
  let assetsPromise
  const assets=()=>data?.rows??(assetsPromise??=fetch(new URL('data.json',root)).then(async response=>{
    if(!response.ok)throw Error('未找到该版素材表')
    return (await response.json()).rows
  }))
  let options=[],prior,background,revision=0,history=[],edits=new Map(),pairs=new Map(),drawing=false
  const recipe=()=>({blank:el('blank').checked,pairs:[...pairs],edits:[...edits]})
  const row=()=>validate({kind:kind(),id:id(),base:base(),name:el('name').value,pixels:encode(recipe())})
  function optionsList(selected){
    let drafts=[]
    try{drafts=readDrafts()}catch{
      el('mode').textContent='本机草稿无法读取。仍可浏览已登记的设计和导出文件。'
    }
    options=[...published,...drafts]
    el('saved').replaceChildren(option('','＋ 新设计'),...options.map((r,i)=>
      option(i,(i<published.length?'本轮已登记':'本机')+' · '+kinds[r.kind].label.split(' ')[0]+' #'+r.id+' '+r.name)))
    const i=selected&&options.findIndex((r,i)=>i>=published.length&&keyOf(selected)===keyOf(r))
    if(i>=0)el('saved').value=String(i)
  }
  function keyInfo(){
    el('files').textContent=''
    el('template').hidden=el('animal').hidden=true
    try{
      const record={kind:kind(),id:id()},item=shopId(record),paths=designPaths(record)
      el('template').hidden=!paths
      el('animal').hidden=kind()!==12
      el('files').textContent=paths?'素材库封面 '+paths.image+' · 款式模板 '+paths.metadata:
        '此图层没有独立 NFT。PNG 仅供预览。'
      el('key').textContent='目录键 '+kind()+' / '+id()+(item?' · ERC-1155 #'+item:'')
    }catch(error){el('key').textContent=error.message}
  }
  function draw(){
    if(!background)return
    canvas.width=background.width
    canvas.height=background.height
    ctx.drawImage(background,0,0)
    apply(canvas,recipe(),texture)
    el('stats').textContent=pairs.size+' / 16 组换色 · '+edits.size+' / 512 处修改'
    el('pairs').replaceChildren(...[...pairs].map(([from,to])=>{
      const b=document.createElement('button')
      b.textContent=from+' → '+to+' ×'
      b.onclick=()=>{snapshot();pairs.delete(from);draw()}
      return b
    }))
    el('undo').disabled=history.length===0
    el('swap').disabled=el('blank').checked
  }
  async function reload(){
    const stamp=++revision
    background=null
    ctx.clearRect(0,0,canvas.width,canvas.height)
    el('png').disabled=true
    try{
      const image=await template(kind(),base(),options,art,texture,assets,root)
      if(revision!==stamp)return
      background=image
      draw()
      el('png').disabled=false
    }catch(error){if(revision===stamp)report(error)}
  }
  function reset({blank=false,pairs:replacements=[],edits:points=[]}={}){
    el('blank').checked=blank
    pairs=new Map(replacements)
    edits=new Map(points)
    draw()
  }
  function snapshot(){
    history.push(recipe())
    if(history.length>40)history.shift()
  }
  function changeKind(source){
    const k=kind(),spec=kinds[k],values=source?unpack(source):suggest?.(k)
    el('gen').hidden=!packed(k)
    el('generation').value=values?.generation??2
    el('number').value=values?.design??spec.min
    if(!source)while(options.some(r=>r.kind===k&&r.id===id())&&+el('number').value<spec.max)
      el('number').value=Number(el('number').value)+1
    el('number').placeholder=spec.min+'–'+spec.max
    el('name').value=source?.name??''
    const names=[null,art.outfits,art.headwear,art.hairStyles,art.eyeColors][k]
    const bases=spec.bases.filter(n=>k!==6||n<13||n===source?.base||options.some(r=>r.kind===13&&Number(r.id)===n))
    el('base').replaceChildren(...bases.map(n=>{
      const title=names?.find(r=>r.id===n)?.name??(k===5?art.stock(n)?.name:
        k===13||k===6?art.raceNames?.[n]??options.find(r=>r.kind===13&&Number(r.id)===n)?.name:
        k===8?['平原','海岸','高地'][n]:k===7?['Cabin','Villa','Treehouse'][n]:
        data?.rows?.find(r=>r.collection===templates[k]&&Number(r.id)===n)?.name)
      return option(n,'#'+n+(title?' · '+title:''))
    }))
    if(source)el('base').value=String(source.base)
    el('tools').disabled=k===6
    el('hint').textContent=instructions[k]
    history=[]
    reset(source?decode(source.pixels):undefined)
    keyInfo()
    return reload()
  }
  function load(source,fromDraft=false){
    prior=fromDraft?source:undefined
    if(source)el('kind').value=String(source.kind)
    success(source&&!fromDraft?'保存本机草稿即可同步预览。修改后请用新编号登记。':'')
    return changeKind(source)
  }
  el('mode').textContent=live?'本轮目录 '+published.length+' 项后续设计。草稿不会更改链上显示。':
    '本机草稿在同源的 Dashboard、NFT Studio 和 Editor 间共享。上链需在 Dashboard 核对并签名。'
  el('kind').replaceChildren(...kinds.slice(1).map((k,i)=>option(i+1,k.label)))
  el('kind').onchange=guard(()=>{el('saved').value='';return load()})
  el('saved').onchange=guard(()=>{
    const value=el('saved').value
    return load(options[value],value!==''&&Number(value)>=published.length)
  })
  el('number').oninput=el('generation').oninput=keyInfo
  el('base').onchange=guard(reload)
  el('file').onchange=guard(async()=>{
    const file=el('file').files[0]
    if(!file)return
    if(file.size>12000)throw Error('单条设计文件过大')
    const imported=validate(JSON.parse(await file.text()))
    el('saved').value=''
    await load(imported)
    success('已导入预览，尚未保存。')
  })
  el('blank').onchange=()=>{
    const next=el('blank').checked
    el('blank').checked=!next
    snapshot()
    reset({blank:next})
  }
  el('swap').onclick=guard(()=>{
    const replacements=new Map(pairs).set(el('from').value,el('color').value)
    encode({...recipe(),pairs:[...replacements]})
    snapshot()
    pairs=replacements
    draw()
  })
  el('undo').onclick=()=>{if(history.length)reset(history.pop())}
  el('clear').onclick=()=>{snapshot();reset()}
  function point(event){
    if(!drawing||!background||kind()===6)return
    const rect=canvas.getBoundingClientRect(),u=(event.clientX-rect.left)/rect.width,v=(event.clientY-rect.top)/rect.height
    if(u<0||u>=1||v<0||v>=1)return
    const index=Math.floor(v*42)*32+Math.floor(u*32),tool=el('tool').value
    if(tool==='pick'){
      const [r,g,b,a]=background.getContext('2d').getImageData(Math.floor(u*canvas.width),Math.floor(v*canvas.height),1,1).data
      if(a)el('from').value='#'+[r,g,b].map(c=>c.toString(16).padStart(2,'0')).join('')
      return
    }
    const points=new Map(edits)
    if(tool==='restore'||tool==='erase'&&el('blank').checked)points.delete(index)
    else points.set(index,tool==='erase'?null:el('color').value)
    try{
      if(!el('blank').checked||points.size)encode({...recipe(),edits:[...points]})
      edits=points
      draw()
    }catch(error){report(error)}
  }
  canvas.onpointerdown=event=>{
    if(!background||kind()===6)return
    canvas.setPointerCapture(event.pointerId)
    drawing=true
    if(el('tool').value!=='pick')snapshot()
    point(event)
  }
  canvas.onpointermove=point
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false}
  el('png').onclick=guard(()=>{
    if(!background)throw Error('请稍候，正在载入模板')
    const paths=designPaths({kind:kind(),id:id()})
    download(copyScaled(canvas),paths?paths.image.split('/').pop():'layer-'+kind()+'-'+id()+'.png')
    success(paths?'请将封面保存到 '+paths.image+'。导出不会自动发布文件。':'已导出图层预览。')
  })
  function exportTemplate(animal){
    const {path,doc}=designTemplate(row(),animal)
    download('data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(doc,null,2)+'\n'),
      path.split('/').pop())
    success('请将模板保存到 '+path+'。导出不会发布文件或修改链上属性。')
  }
  el('template').onclick=guard(()=>exportTemplate(false))
  el('animal').onclick=guard(()=>exportTemplate(true))
  el('json').onclick=guard(()=>{
    const record=row()
    download('data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(record,null,2)),
      'BlockShire-recipe-'+record.kind+'-'+record.id+'.json')
    success('已导出登记配方。请勿用配方覆盖 NFT 模板。')
  })
  el('save').onclick=guard(async()=>{
    const record=row(),expected=prior&&keyOf(record)===keyOf(prior)?prior:undefined
    const known=published.find(r=>keyOf(record)===keyOf(r))
    if(known){
      if(JSON.stringify(record)!==JSON.stringify(known))throw Error('此设计已登记，请另选编号')
      await shareConfirmed(known)
      optionsList(record)
      success('已将本轮设计复制到本机，供 NFT Studio 和 Editor 预览。')
      return
    }
    const save=()=>saveDraft(record,expected)
    if(navigator.locks)await navigator.locks.request(draftKey,save)
    else save()
    prior=record
    optionsList(record)
    success('已保存到本机。请在 Dashboard 预览并完成登记。')
    changed?.()
  })
  el('register').hidden=!register
  el('register').onclick=guard(()=>{
    const record=validateRegistration(row(),published)
    register(record)
    modal.close()
  })
  el('dashboard').href=new URL('#wardrobe',root).href
  el('dashboard').hidden=!!data
  el('close').onclick=()=>modal.close()
  modal.onclose=()=>host.remove()
  optionsList()
  document.body.append(host)
  modal.showModal()
  await load()
}

export function launchButton(tool){
  const nav=document.querySelector(tool==='editor'?'#routes':'.studioNav')
  if(!nav||document.getElementById('catalogLaunch'))return
  const button=document.createElement('button')
  button.type='button'
  button.id='catalogLaunch'
  button.textContent=tool==='editor'?'设计目录':'Design catalog'
  if(tool==='studio')button.className='metal'
  button.onclick=()=>openCatalog().catch(error=>alert(error.message))
  if(tool==='editor')nav.after(button)
  else nav.append(button)
}
