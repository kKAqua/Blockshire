// Compile a Ver. 004 design shell alongside the legacy editor. Do not migrate
// users' scene documents or bake any starter objects into the shared artwork.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
import {HOMES,basics,objects,sortObjects,footprint} from '../frontend/ver-004/game/furniture.mjs'
import {ROOM_PLANS} from '../frontend/ver-004/game/room-plans.mjs'
import {OUTLINES} from '../frontend/ver-004/game/room-outlines.mjs'
import {installHomeFrame,installHomeVoid} from '../frontend/ver-004/game/world/room-camera.mjs'

function swap(text,needle,replacement){
  const pos=text.indexOf(needle)
  assert(pos>=0&&text.lastIndexOf(needle)===pos,'Editor changed near '+needle)
  return text.slice(0,pos)+replacement+text.slice(pos+needle.length)
}

// Render independently of the project's image layers. Alternate backgrounds
// remain the author's own, and the avatar can still pass behind the wardrobe.
function furnish(c,s,actor,front,left,unit){
  if(s.customBG||!s.art.starters?.length)return
  c.save()
  c.translate(left,0)
  c.scale(unit,unit)
  c.imageSmoothingEnabled=false
  for(const {sprite,x,y,width,height,crop,base} of s.art.starters){
    if(Boolean(actor&&!s.heroHidden&&actor.y<y*unit)!==front)continue
    c.save()
    c.translate(x,y)
    if(base){
      c.fillStyle='#1d0c2948'
      c.beginPath()
      for(const [u,v] of base)c.lineTo(u-x,v-y)
      c.closePath()
      c.fill()
    }
    if(front&&s.night)c.globalAlpha=.88
    if(crop)c.drawImage(sprite,...crop,-width/2,-height,width,height)
    else c.drawImage(sprite,-width/2,-height,width,height)
    c.restore()
  }
  c.restore()
}

export function stageInteriors(site,revision){
  assert.match(revision,/^[a-f0-9]{12}$/)
  let html=readFileSync(new URL('../tools/editor/app.html',import.meta.url),'utf8')
  const start='<script type="application/json" id="data">'
  const offset=html.indexOf(start)+start.length
  const end=html.indexOf('</script>',offset)
  assert(offset>=start.length&&end>offset)
  const data=JSON.parse(html.slice(offset,end))
  let farm=installHomeFrame(data.pages.farm,'s.art.starters')
  farm=installHomeVoid(farm,OUTLINES)
  const placements={}
  data.interiorArt={}
  function art(path,name){
    assert(existsSync(join(site,'ver-004/play',name)),'Missing room module '+name)
    return data.interiorArt[path]='../ver-004/play/'+name+'?v='+revision
  }
  HOMES.forEach((sheets,house)=>{
    const inventory=objects(basics(house),house)
    sheets.forEach((sheet,room)=>{
      const key='estate/'+sheet+'.webp'
      data.thumbs[key]=art(key,'interiors/'+sheet+'.webp')
      const props=sortObjects(inventory.filter(p=>p.room===room))
      placements[sheet]=props.map(p=>{
        const path='furniture-items/'+new URL(p.art).pathname.split('/').at(-1)
        art(path,path)
        const {x,y,width,height,crop}=p
        return {path,x,y,width,height,crop,base:footprint(p)}
      })
      const plan=ROOM_PLANS[sheet]
      const geometry={...plan,block:[...plan.block,...props.map(footprint).filter(Boolean)]}
      const match=farm.match(new RegExp("'"+sheet+"':project[(]([a-z]+)[)]"))
      assert(match,'Missing Editor room '+sheet)
      farm=swap(farm,match[0],"'"+sheet+"':project({..."+match[1]+",..."+JSON.stringify(geometry)+"})")
    })
  })
  const sheet="const sheet=await imageFor('estate/'+homes[s.house][index].sheet+'.webp')"
  farm=swap(farm,sheet,`const roomName=homes[s.house][index].sheet
        const modules=${JSON.stringify(placements)}
        const [sheet,...starters]=await Promise.all([
          imageFor('estate/'+roomName+'.webp'),
          ...modules[roomName].map(async item=>({...item,sprite:await imageFor(item.path)}))
        ])`)
  farm=swap(farm,'s.art.rooms=sheet','s.art.rooms=sheet; s.art.starters=starters')
  farm=swap(farm,'function indoor(c,s,v,t){',furnish.toString()+'\nfunction indoor(c,s,v,t){')
  farm=swap(farm,'    roomLights(c,s,room,t)','    furnish(c,s,a,false,roomLeft,roomUnit)\n    roomLights(c,s,room,t)')
  const hero='hero(c,s,v.actorScale??s.actorScale??1)'
  farm=swap(farm,hero,hero+'\n  furnish(c,s,a,true,roomLeft,roomUnit)')
  for(const [,script] of farm.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(script)
  data.pages.farm=farm
  html=html.slice(0,offset)+JSON.stringify(data).replaceAll('<','\\u003c')+html.slice(end)
  html=swap(html,'function asset(path){',`function asset(path){
 if(Object.hasOwn(DATA.interiorArt,path))return DATA.interiorArt[path]`)
  const label='<div id="frame-label" class="row"><span></span>'
  html=swap(html,label,label+'<a id="arrange-room" hidden target="_blank" rel="noopener" style="margin-left:12px;color:#a0ebbc" title="在 Ver. 004 试玩中布置本室">布置本室 ↗</a>')
  const mount='const id=seq,s=scene(),g=gear()'
  html=swap(html,mount,mount+`
 const arrange=$('#arrange-room')
 arrange.hidden=s.kind!=='room'||!Number.isInteger(s.house)||!Number.isInteger(s.room)
 if(!arrange.hidden)arrange.href='./?view=play&version=004&interior='+s.house+'-'+s.room`)
  html=html.replace(/bridge\.js\?v=[\w.-]+/g,'bridge.js?v='+revision)
  new Script(html.split('<script id="program">')[1].split('</script>')[0])
  writeFileSync(join(site,'editor/app-004.html'),html)
}
