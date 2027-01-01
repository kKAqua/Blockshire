import {baseSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {FURNITURE,HOMES,pack,unpack,basics,objects,elementary,footprint,bedroom,supports,isBound,placementWord,bundleSummary,hasCloset,background,sortObjects} from './furniture.mjs?v=d04b8ba9a86d74f4'
import {PORTALS,ROOM_PLANS} from './room-plans.mjs?v=d04b8ba9a86d74f4'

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
  if(p.kind==='accent'&&peers.some(q=>supports(q,p)))return ''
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
  const [[version,items],issued]=await Promise.all([contract.layout(token,at),contract.issued(token,at)])
  return {token,version,issued,decor:Array.from(items,Number)}
}
export function claimHomePlan(token){
  return {title:'Claim furnishings · House #'+token,
    summary:'Receive the original bed and curtain wardrobe once. Both start placed and transfer with this house. Claiming cancels any in-game house listing.',
    steps:[{target:'Furniture',method:'claim',args:[BigInt(token)]}]}
}
export async function furnitureBag({c,account,provider},home){
  const at={blockTag:await provider.getBlockNumber()},ids=FURNITURE.map(p=>1000+p.id)
  const counts=await c.Furniture.balanceOfBatch(ids.map(()=>account),ids,at)
  const stock={}
  const used=home.decor.map(unpack)
  for(let i=0;i<ids.length;i+=8)await Promise.all(ids.slice(i,i+8).map(async(id,j)=>{
    if(!counts[i+j])return
    const locked=await c.Furniture.worn(account,id,at)
    stock[id-1000]=Number(counts[i+j]-locked)+used.filter(p=>p.id===id-1000).length
  }))
  return stock
}
export function arrangePlan({token,version},draft){
  const words=draft.map(placementWord)
  return {title:'Save home layout',summary:'House #'+token+' · '+words.length+
    ' placed. '+bundleSummary(words)+' All placed furniture transfers with the house. Store a piece and save to release it. This cancels any in-game house listing. No SEED fee.',
    steps:[{target:'Furniture',method:'arrange',args:[BigInt(token),words,BigInt(version)]}]}
}
// One issuance per full house token. All saved furniture travels on a
// practice sale, along with its saved positions, room numbers and facings.
export function localHomes(){
  const saves=new Map(),away=new Set(),revisions=new Map()
  function move(state,words,amount){
    const bag=state.furniture??={}
    for(const word of words){
      const id=unpack(word).id
      bag[id]=(bag[id]??0)+amount
    }
  }
  function save(key,words){
    saves.set(key,words.map(placementWord))
    revisions.set(key,(revisions.get(key)??0)+1)
  }
  return {
    issue(state,key,house){
      if(saves.has(key))throw Error('House already furnished.')
      const words=basics(house)
      move(state,words,1)
      save(key,words)
    },
    decor(key){return saves.get(key)??[]},
    hasWardrobe(){
      for(const [key,words] of saves)if(!away.has(key)&&hasCloset(words))return true
      return false
    },
    revision(key){return revisions.get(key)??0},
    save,
    transfer(state,key,buy){
      const bundle=saves.get(key)??[]
      move(state,bundle,buy?1:-1)
      if(buy)away.delete(key)
      else away.add(key)
      save(key,bundle)
    },
    inventory(key,owned){
      const stock={...owned}
      for(const [token,words] of saves)if(token!==key&&!away.has(token))for(const word of words){
        const p=unpack(word)
        stock[p.id]=Math.max(0,(stock[p.id]||0)-1)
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

// A listing previews only the pieces that the buyer will receive. Draw lazily
// from the same plates and sprite frames as the live room, never listing URLs.
export function showBundle(host,houseDesign,words){
  const design=baseSlot(7,houseDesign),sheets=HOMES[design]
  if(!sheets)return
  const details=document.createElement('details')
  details.className='house-tour'
  const summary=document.createElement('summary')
  summary.textContent='Preview rooms after transfer'
  details.append(summary)
  host.append(details)
  details.ontoggle=()=>{
    if(!details.open)return
    details.ontoggle=null
    const bound=words.filter(isBound),pieces=objects(bound,design)
    if(bound.length!==pieces.length){
      const note=document.createElement('p')
      note.textContent='Some included designs do not have published artwork. Check the NFT numbers above.'
      details.append(note)
    }
    const images=new Map()
    const load=src=>{
      if(!images.has(src)){
        const img=new Image()
        img.src=src
        images.set(src,img.decode().then(()=>img))
      }
      return images.get(src)
    }
    for(const [room,sheet] of sheets.entries()){
      const local=sortObjects(pieces.filter(p=>p.room===room))
      const caption=document.createElement('small')
      caption.textContent='Room '+(room+1)+' · '+sheet.replaceAll('-',' ')+' · '+local.length+' visible'
      const view=document.createElement('canvas')
      view.width=768
      view.height=512
      view.setAttribute('aria-label',caption.textContent)
      details.append(caption,view)
      Promise.all([load(background(sheet)),...local.map(p=>load(p.art))]).then(([plate,...sprites])=>{
        const c=view.getContext('2d')
        c.imageSmoothingEnabled=false
        c.drawImage(plate,0,0,768,512)
        local.forEach(({crop,x,y,width,height},i)=>{
          c.drawImage(sprites[i],...(crop??[]),x-width/2,y-height,width,height)
        })
      }).catch(()=>{view.remove();caption.textContent+=' · Preview unavailable'})
    }
  }
}
