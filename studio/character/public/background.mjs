import {normalizeBackground} from './generations.mjs'

const colors=[
 ['Midnight','#212641'],['Slate','#3c5776'],
 ['Sage','#8ba589'],['Honey','#eab978'],['Coral','#cd7774'],
 ['Heather','#a88aba'],['Mist','#e4e8da']
]
const $=id=>document.getElementById(id)
function light(hex){
 const channels=hex.slice(1).match(/../g).map(c=>{
   const x=parseInt(c,16)/255
   return x<=.04045?x/12.92:((x+.055)/1.055)**2.4
 })
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]>.21
}
export function createBackground(onChange){
 const stage=$('world'),picker=$('bgPicker'),field=$('bgHex'),presets=$('bgPresets')
 let value,slot
 function paint(hex){
   value=hex
   stage.style.backgroundColor=hex
   stage.classList.toggle('lightBg',light(hex))
   if(picker.value!==hex)picker.value=hex
   if(document.activeElement!==field)field.value=hex.toUpperCase()
   for(const b of presets.children)b.setAttribute('aria-pressed',String(b.value===hex))
 }
 function change(hex){
   if(!hex||hex===value)return
   paint(hex)
   onChange()
 }
 function option([name,hex]){
   const button=document.createElement('button')
   button.type='button'
   button.value=hex
   button.className='chip'
   button.style.setProperty('--tint',hex)
   button.style.color=light(hex)?'#15172b':'#fff'
   button.title=name+' · '+hex.toUpperCase()
   button.setAttribute('aria-label',button.title)
   button.onclick=()=>change(hex)
   return button
 }
 picker.oninput=picker.onchange=()=>change(normalizeBackground(picker.value))
 field.onfocus=()=>field.select()
 field.oninput=()=>{
   const text=field.value.trim()
   const hex=normalizeBackground(text.startsWith('#')?text:'#'+text)
   field.setAttribute('aria-invalid',String(!hex))
   change(hex)
 }
 field.onblur=()=>{
   field.removeAttribute('aria-invalid')
   field.value=value.toUpperCase()
 }
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
 return {
   get value(){return value},
   set(token,hex){
     if(slot!==token){
       slot=token
       presets.replaceChildren(...[['Token default',token.background],...colors].map(option))
       presets.scrollLeft=0
     }
     paint(hex)
   }
 }
}
