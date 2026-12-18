export const groups={GenesisCharacters:'角色',Houses:'房屋',Farms:'农场',Wildlife:'宠物',Farm:'农牧物资',Items:'道具'}
export function node(tag,text='',className=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=className
  return el
}
export function icon(url,alt=''){
  const el=node('img')
  el.src=url
  el.alt=alt
  return el
}
export function assetLink(tool,key,text,cls='action'){
  const el=node('a',text,cls)
  el.href=window.BS.link(tool,key)
  return el
}
