// Cross-tool read-only view of a confirmed public snapshot. All mutation
// and player lookup stays inside the verified Dashboard wallet context.
export function attachUnlocks(tool,bs){
  const studio=tool==='studio'
  const host=document.querySelector(studio?'.studioNav':'#route-options')
  if(!host||document.getElementById('unlock-directory'))return
  const launch=document.createElement('button')
  launch.id='unlock-directory'
  launch.type='button'
  launch.textContent=studio?'Unlocks':'查看全部解锁项目'
  if(studio)launch.className='metal'
  host.append(launch)
  launch.onclick=async()=>{
    await bs.ready
    const dialog=document.createElement('dialog')
    dialog.setAttribute('aria-label','解锁目录')
    document.body.append(dialog)
    const ui=dialog.attachShadow ? document.createElement('div') : dialog
    if(ui!==dialog)dialog.append(ui)
    const wrap=ui.attachShadow({mode:'open'})
    function add(parent,tag,text){
      const el=document.createElement(tag)
      if(text!=null)el.textContent=text
      parent.append(el)
      return el
    }
    add(wrap,'style',`
      :host{display:block;width:min(580px,76vw);font:14px/1.55 system-ui,sans-serif;color:#173c33;text-align:left}
      section{background:#fffdf6;padding:16px;border-radius:10px;max-height:70vh;overflow:auto}
      header,article{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      h2{font-size:19px;margin:0}p{color:#50665d;margin:8px 0}code{color:#27684d;overflow-wrap:anywhere}
      article{border-top:1px solid #c7d4ca;padding:12px 0}article div{min-width:0;overflow-wrap:anywhere}
      small,code{display:block;font-size:13px}button,input{font:inherit;border-radius:5px;padding:6px 10px}
      button{cursor:pointer;border:0;background:#255d4a;color:white}input{width:100%;box-sizing:border-box;margin:6px 0 12px;border:1px solid #759085;color:#173c33;background:white}
      a{color:#255d4a;font-weight:600}
    `)
    const body=add(wrap,'section'),top=add(body,'header')
    add(top,'h2','解锁目录')
    add(top,'button','关闭').onclick=()=>dialog.close()
    const meta=add(body,'p'),filter=add(body,'input')
    filter.placeholder='搜索名称或入口标识'
    filter.setAttribute('aria-label',filter.placeholder)
    const list=add(body,'div')
    const dashboard=add(body,'a','打开 Dashboard · 参数 → 解锁管理')
    dashboard.href=new URL('../ver-005/#world',import.meta.url)
    dashboard.target='_blank'
    dashboard.rel='noopener'
    function draw(){
      const data=bs.read('unlocks','ver-005-dev')
      list.replaceChildren()
      if(!data?.rows?.length){
        meta.textContent='尚未同步。请在 Dashboard 的解锁管理中同步至工具箱。'
        return
      }
      meta.textContent='仅供预览 · 区块 #'+data.block+' · '+data.catalog.slice(0,8)+'…'+data.catalog.slice(-6)
      const query=filter.value.trim().toLowerCase()
      for(const row of data.rows.filter(e=>(e.key+' '+e.title).toLowerCase().includes(query))){
        const line=add(list,'article'),text=add(line,'div')
        add(text,'strong',row.title)
        add(text,'code',row.key)
        add(text,'small',[['区域','设施','功能'][row.kind],row.scope?'农场 NFT':'钱包',
          !row.open?'停售':row.price==='0'?'免费':row.price+' SEED',
          row.prerequisite?'需先解锁 #'+row.prerequisite:'','版本 '+row.revision].filter(Boolean).join(' · '))
        const copy=add(line,'button','复制标识')
        copy.onclick=async()=>{
          try{await navigator.clipboard.writeText(row.key);copy.textContent='已复制'}
          catch{copy.textContent='请手动复制左侧标识'}
        }
      }
      if(!list.childElementCount)add(list,'p','没有匹配的项目。')
    }
    const off=bs.on(change=>{if(change.topic==='unlocks')draw()})
    filter.oninput=draw
    dialog.onclose=()=>{off();dialog.remove()}
    draw()
    dialog.showModal()
    filter.focus()
  }
}
