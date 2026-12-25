// Routes point to the game, never editor snapshots of a rendered scene.
const houses=['小木屋','别墅','树屋']
const terrain=['平原','海岸','雪地']
const rooms=[['起居室'],['大厅','厨房','主卧'],['树根厅','炼金室','花房','卧室','观星室']]
const shops=[['tavern','蓝灯酒馆'],['forge','锻造工坊'],['tailor','服装店'],['furnisher','家具店'],['fishery','河岸鱼铺']]
export const groups=[
  ['广场',[
    ['layout','广场布置'],
    ['market','河畔广场 · 定稿','plaza=1'],
    ['stalls','果蔬摊','plaza=1&spot=stalls'],
    ['trade','交易摊','plaza=1&spot=trade'],
    ['camp','旅商营地','plaza=1&spot=camp'],
    ['news','公告栏','plaza=1&spot=news'],
    ['bridge','河畔石桥','plaza=1&spot=bridge']
  ]],
  ['商铺室内',shops.flatMap(([id,name])=>['inside','upper'].map((mode,i)=>[
    id+'-'+i,name+(i?' · 二楼':' · 一楼'),'plaza=1&spot='+mode+'-'+id
  ]))],
  ['入场',[['entry','连接钱包','entry=1'],['draw','创世抽卡','draw=1']]],
  ...terrain.map((name,i)=>[name,[
    ...houses.map((house,j)=>['farm-'+i+'-'+j,name+' · '+house,'trail='+i+'&house='+j]),
    ['ranch-'+i,name+' · 牧场','trail='+i+'&district=ranch']
  ]]),
  ...rooms.map((list,i)=>[houses[i]+'室内',list.map((name,j)=>[
    'room-'+i+'-'+j,houses[i]+' · '+name,'interior='+i+'-'+j
  ])])
]
export const scenes=new Map(groups.flatMap(([,rows])=>rows.map(([id,label,params])=>[id,{label,params}])))
export function currentVersion(url){
  return url.searchParams.get('version')!=='003'||/^[012]$/.test(url.searchParams.get('trail'))
}
export function designStart(url){
  const p=url.searchParams,scene=p.get('scene')
  if(p.get('layers')==='1'||p.has('project')||p.has('asset')&&!p.get('asset').startsWith('Wildlife/'))return 'layers'
  if(scene==='plaza'||p.get('view')==='arrange'||url.hash.startsWith('#layout/'))return 'layout'
  if(scene==='tavern')return 'tavern-0'
  if(scene==='workshop')return 'forge-0'
  if(!scene)return 'layout'
  return scenes.has(scene)?scene:'layers'
}
export function designTarget(id,url,game){
  if(id==='layout'){
    const hash=url.hash.startsWith('#layout/')?url.hash:'#arrange'
    return '../toolbox/studio/buildings/?workspace=editor&v=street4'+hash
  }
  if(id==='draft')return game+'&plaza=1&previewLayout=1'
  if(scenes.has(id))return game+'&'+scenes.get(id).params
  return null
}
