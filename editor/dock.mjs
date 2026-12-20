import {extendFarm} from './trails/patch.mjs?v=crossings4'
import {mountGate,paid} from './trails/gate.mjs?v=crossings4'
// Extend only this Editor instance. Never rewrite its saved scenes, export
// bundle, NFT artwork, or active character and house selections.
export function installDock(frame,enter,current){
  const doc=frame.contentDocument,win=frame.contentWindow
  const host=()=>doc.querySelector('#host iframe')
  const adapter=()=>win.BS_SCENE
  const farm=()=>adapter()?.scene?.kind==='farm'
  const region=()=>farm()?adapter().scene.region:-1
  const proto=win.HTMLIFrameElement.prototype
  const descriptor=Object.getOwnPropertyDescriptor(proto,'srcdoc')
  const scripts=['forest','coast','bridge','crossing'].map(k=>'<script src="'+new URL('../ver-004/play/'+k+'.js?v=crossings4',import.meta.url).href+'"></script>').join('')
  let cache
  Object.defineProperty(proto,'srcdoc',{...descriptor,set(value){
    if(farm()&&typeof value==='string'&&value.includes('function createEstate(canvas,hooks={})')){
      if(!cache||cache.original!==value){
        cache={original:value,extended:extendFarm(value).replace('<body>','<body>'+scripts)}
      }
      value=cache.extended
    }
    descriptor.set.call(this,value)
  }})
  let timeout
  const gate=mountGate({
    doc,frame:host,region,active:()=>current()&&farm()&&adapter().preview,
    balance:()=>1000-paid(region()),debit(){},
    notice(message){
      doc.getElementById('trail-message')?.remove()
      const box=doc.createElement('div')
      box.id='trail-message';box.textContent=message
      box.style.cssText='position:absolute;top:16%;left:50%;transform:translateX(-50%);width:max-content;max-width:86%;background:#201c2f;color:#ffe0a0;padding:8px 12px;border:2px solid #be8655;z-index:99;pointer-events:none'
      doc.getElementById('viewport').append(box)
      clearTimeout(timeout);timeout=setTimeout(()=>box.remove(),3000)
    },
    go:()=>enter('design',region(),Number(adapter().loadout?.hero)||0,adapter().scene.house)
  })
  if(farm()&&host()&&!adapter()?.preview)doc.querySelector('[data-cmd="design"]')?.click()
  return gate
}
