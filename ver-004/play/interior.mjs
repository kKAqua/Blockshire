import {FURNITURE,HOMES,pack,unpack,basics,objects,elementary,footprint,bedroom} from './furniture.mjs?v=17198e80dbb45e37'
import {PORTALS,ROOM_PLANS} from './room-plans.mjs?v=17198e80dbb45e37'

export function inside(poly,x,y){
  let yes=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j]
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes
  }
  return yes
}
function overlaps(a,b){
  // Closed convex floor diamonds. A narrow shared edge is allowed.
  return [a,b].every(poly=>poly.every(([x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length]
    const proj=([m,n])=>m*(v-y)-n*(u-x)
    const left=a.map(proj),right=b.map(proj)
    return Math.max(...left)>Math.min(...right)&&Math.max(...right)>Math.min(...left)
  }))
}
export function connected(sheet,blocks){
  const {walk}=ROOM_PLANS[sheet],points=PORTALS[sheet]
  const step=6
  const open=(x,y)=>inside(walk,x,y)&&!blocks.some(poly=>inside(poly,x,y))
  const [x,y]=points[0],todo=[[x,y]],seen=new Set([y*768+x])
  const need=points.slice(1)
  for(let i=0;i<todo.length&&need.length;i++){
    const [u,v]=todo[i]
    for(let n=need.length-1;n>=0;n--)if(Math.hypot(u-need[n][0],v-need[n][1])<=11)need.splice(n,1)
    for(const [a,b] of [[u+step,v],[u-step,v],[u,v+step],[u,v-step]]){
      const key=b*768+a
      if(seen.has(key))continue
      seen.add(key)
      if(open(a,b))todo.push([a,b])
    }
  }
  return !need.length
}
export function placement(sheet,p,list,preview=false){
  const {block,walk}=ROOM_PLANS[sheet]
  const peers=list.filter(q=>q!==p&&q.room===p.room)
  const {x,y,width:w,height:h}=p
  if(x<w/2+14||x>754-w/2||y<h+10||y>490)return 'Keep the whole piece inside the room.'
  if(p.kind==='bed'&&!['hearth-room','canopy-suite','bough-bedroom'].includes(sheet))return 'Beds belong in the bedroom.'
  if(elementary(p)){
    let foot=0
    for(let t=50;t<480;t+=2)if(inside(walk,x,t)){foot=t;break}
    if(!foot||y>foot+6||y<foot-140)return 'Choose a wall just above the floor.'
    if(peers.some(q=>elementary(q)&&Math.abs(q.x-x)<(w+q.width)*.42&&Math.abs(q.y-q.height/2-y+h/2)<(h+q.height)*.4))
      return 'Leave space between wall pieces.'
    if(PORTALS[sheet].slice(1).some(([a,b])=>Math.abs(a-x)<w*.45+21&&Math.abs(b-y)<80))return 'Keep the doorway visible.'
    return ''
  }
  if(p.kind==='accent'&&peers.some(q=>(q.kind==='table'||q.kind==='shelf')&&
    Math.abs(x-q.x)<=q.width*.45&&Math.abs(y-(q.y-q.height*.72))<q.height*.28))return ''
  const base=footprint(p),mid=base?base[0][1]:p.kind==='rug'?y-h/2:y-3
  if(!inside(walk,x,mid)||block.some(b=>inside(b,x,mid)))return 'Choose a spot on the floor.'
  if(!base){
    if(p.kind==='rug'&&[[x-w*.43,mid],[x+w*.43,mid],[x,y-h*.86],[x,y-6]].some(([u,v])=>!inside(walk,u,v)))
      return 'Move the rug away from the edge.'
    return ''
  }
  if(!inside(walk,x,y-4)||!inside(walk,x-w*.31,mid+6)||!inside(walk,x+w*.31,mid+6))
    return 'Leave a little more space beside the wall.'
  const obstacles=[...block,...peers.map(footprint).filter(Boolean)]
  if(obstacles.some(other=>overlaps(base,other)))return 'That space is occupied.'
  if(PORTALS[sheet].some(([a,b])=>Math.abs(x-a)/(w*.42+14)+Math.abs(mid-b)/(mid-base[1][1]+14)<1))
    return 'Keep the entrance and landing clear.'
  if(!preview&&!connected(sheet,[...obstacles,base]))return 'Leave a path to the exit.'
  return ''
}
export async function readInterior(contract,token,at){
  const [version,items]=await contract.layout(token,at)
  const house=Number(BigInt(token)&0xffffffffn)
  return {token,version,decor:version?Array.from(items,Number):basics(house)}
}
export async function furnitureBag({c,account,provider},home){
  const at={blockTag:await provider.getBlockNumber()},ids=FURNITURE.map(p=>1000+p.id)
  const counts=await c.Wardrobe.balanceOfBatch(ids.map(()=>account),ids,at)
  const stock={}
  const used=home.decor.map(unpack).filter(p=>!p.starter)
  for(let i=0;i<ids.length;i+=8)await Promise.all(ids.slice(i,i+8).map(async(id,j)=>{
    if(!counts[i+j])return
    const locked=await c.Wardrobe.worn(account,id,at)
    stock[id-1000]=Number(counts[i+j]-locked)+used.filter(p=>p.id===id-1000).length
  }))
  return stock
}
export function arrangePlan({token,version},words){
  return {title:'Save home layout',summary:'House #'+token+' · '+words.length+
    ' pieces. Placed NFTs stay in your wallet and are reserved until put away. No SEED fee.',
    steps:[{target:'Wardrobe',method:'arrange',args:[BigInt(token),words,BigInt(version)]}]}
}
export function localHomes(){
  const saves=new Map()
  return {
    decor(key,house){return saves.get(key)??basics(house)},
    save(key,words){saves.set(key,[...words])},
    inventory(key,owned,studio){
      const stock=studio?Object.fromEntries(FURNITURE.map(p=>[p.id,8+(owned?.[p.id]??0)])):{...owned}
      for(const [token,words] of saves)if(token!==key)for(const word of words){
        const p=unpack(word)
        if(!p.starter)stock[p.id]=Math.max(0,(stock[p.id]||0)-1)
      }
      return stock
    }
  }
}
export function roomItems(house,room,words){return objects(words,house).filter(p=>p.room===room)}
export function resetRoom(house,room,words){
  return [...words.filter(n=>unpack(n).room!==room),...(room===bedroom(house)?basics(house):[])]
}
export function placed(p,x,y){return pack({...p,x:Math.round(x),y:Math.round(y)})}
