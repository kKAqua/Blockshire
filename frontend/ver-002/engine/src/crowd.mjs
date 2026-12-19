// Residents share the player's forty-pixel directional sprites. All anchors
// are the feet on the 1672 × 941 background, before camera transforms.
import {npc} from './npc.mjs'

export function paintLocals(c,t,cast,restore,hero,reduced,hosts=npc,customBackground=false,editing=false) {
  const now=reduced?1.3:t, f=Math.floor(now*12)/12
  const {round,sin,cos,PI}=Math
  const person=(id,...args)=>cast(!globalThis.BS?.studio&&id===Number(hero)?5:id,...args)
  // Keep merchants matched to their portraits even if a player switches hero.
  const resident=({actor,x,y,size,hidden,custom},direction,shadow=false)=>{
    if(!hidden)cast(actor,x,y,direction,size,false,0,shadow||custom)
  }
  const sq=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(round(x),round(y),w,h)}
  const blink=(period,phase=0)=>!reduced && ((f+phase)%period)<.34
  const line=(x,y,u,v,width,color)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2))
    for(let i=0;i<=n;i++)sq(x+(u-x)*i/n,y+(v-y)*i/n,width,width,color)
  }
  const face='#ffcf94', ink='#3b232a'
  c.save()
  c.imageSmoothingEnabled=false

  // A host leans on the balcony. The rail covers the lower body.
  resident(hosts.inn,(f+1.5)%10>7?'right':'front')
  if(!hosts.inn.custom&&!hosts.inn.hidden){
    restore(308,377,71,21)
    if ((f+1.5)%10<=7)for(const x of [330,352]){
      sq(x,374,7,6,ink);sq(x+1,375,5,4,face)
    }
  }

  // Guest on the veranda, seated between the two tables.
  const {guest,passer}=hosts
  if(!guest.hidden){
    person(guest.actor,guest.x,guest.y,(f+3)%13<2?'front':'right',guest.size,false,0,!!guest.custom)
    if(!guest.custom){
      restore(591,395,17,34)
      restore(552,421,17,8)
      restore(569,424,9,5)
    }
  }
  if(!customBackground){
    for(const [x,y] of [[549,423],[623,386]]){
      for(let j=0;j<3;j++){
        const p=(f*.51+x*.019+j/3)%1
        c.globalAlpha=.47*sin(PI*p)
        sq(x+sin(p*7)*3,y-p*17,3,4,'#fff6ca')
      }
    }
    c.globalAlpha=1
  }

  // A fruit seller takes a bite and then lowers the apple again.
  resident(hosts.seeds,'left')
  if(!hosts.seeds.custom&&!hosts.seeds.hidden){
    const bite=(f+2.3)%7.7
    const lift=Math.max(0,Math.min(1,(bite-1.9)*2,(3.5-bite)*2))
    const ax=round(407+lift*12),ay=round(681-lift*15)
    line(431,675,ax+1,ay+4,6,ink);line(432,676,ax+2,ay+5,4,'#ac6551')
    sq(ax-4,ay+2,9,6,ink);sq(ax-3,ay+3,7,4,face)
    sq(ax-5,ay-5,11,10,ink);sq(ax-6,ay-3,13,6,ink)
    sq(ax-4,ay-4,9,7,'#a52432');sq(ax-4,ay-3,6,5,'#ed4041')
    sq(ax-3,ay-3,2,2,'#ffd78e');sq(ax,ay-8,2,4,ink);sq(ax+2,ay-8,4,3,'#658831')
    if(bite>2.7 && bite<6.9)sq(ax+3,ay-4,3,4,'#ffe5a5')
    restore(401,691,69,12)
    restore(410,688,8,5)
    restore(418,685,3,7)
    restore(424,687,6,6)
    restore(436,687,4,5)
    restore(450,688,14,6)
  }

  // Brasswork beside the hearth. Short bursts, followed by a rest.
  resident(hosts.forge,'right',true)
  if(!hosts.forge.custom&&!hosts.forge.hidden){
    restore(1071,337,17,31)
    const beat=(f+1.4)%5.2
    if(beat<3 && !reduced){
      const fall=beat%1
      const angle=-1.48+1.86*(fall<.34?fall/.34:1-(fall-.34)/.66)
      const x=1076+round(20*cos(angle)),y=340+round(13*sin(angle))
      line(1074,340,x,y,5,ink);line(1075,341,x+1,y+1,3,'#b57143')
      sq(x-4,y-5,12,9,ink);sq(x-3,y-4,10,6,'#9392ab');sq(x-3,y-4,10,2,'#d2d0ce')
      if(fall>.33 && fall<.66){
        const p=(fall-.33)*3
        for(const k of [-1,0,1])sq(1101+k*p*14,335-p*(1-p)*(k?31:51),2,3,'#ffdf66')
      }
    }
  }

  // The overhanging canvas and ledger frame the clerk.
  resident(hosts.trade,blink(8,2)?'right':'front')
  if(!hosts.trade.custom&&!hosts.trade.hidden){
    restore(1043,484,57,5)
    restore(1043,532,60,28)
  }

  // Camp musician and a little pixel lute with a moving strumming hand.
  resident(hosts.camp,'front',true)
  if(!hosts.camp.custom&&!hosts.camp.hidden){
    restore(1102,852,14,20)
    restore(1136,852,14,24)
    const x=1127,y=862
    line(x-24,y-13,x,y,7,ink);line(x-23,y-12,x+1,y+1,4,'#b57644')
    sq(x-24,y-15,7,7,ink);sq(x-23,y-14,4,4,'#edb854')
    sq(x-6,y-9,15,20,ink);sq(x-9,y-6,21,14,ink);sq(x-10,y-3,23,8,ink)
    sq(x-5,y-7,13,16,'#a35a32');sq(x-7,y-5,17,12,'#d28740')
    sq(x-5,y-6,12,11,'#f3b955');sq(x-5,y-3,6,6,ink)
    line(x-19,y-9,x+5,y+2,2,'#fde397')
    sq(x-17,y-9,6,6,ink);sq(x-16,y-8,4,4,face)
    const strum=round(3*sin(f*9))
    sq(x+2,y-3+strum,7,7,ink);sq(x+3,y-2+strum,5,4,face)
    if(!reduced){
      for (let i=0;i<2;i++){
        const p=(f+i*.63)%3.7/1.78
        if(p>=1)continue
        const nx=1154+sin(p*4+i)*8,ny=838-p*45
        c.globalAlpha=.92*sin(p*PI)
        for(const [d,color] of [[2,ink],[0,i?'#ffdb7a':'#fff5c0']]){
          sq(nx,ny+d,6,4,color);sq(nx+4,ny-8+d,2,10,color);sq(nx+6,ny-8+d,4,3,color)
        }
      }
      c.globalAlpha=1
    }
  }

  // A guide watches the road from the grassy verge beside the north gate.
  resident(hosts.home,(f+2)%9>6?'right':'front',true)

  if(!passer.hidden){
    // Hold the sprite at its editable anchor. The original route only fits
    // the unmodified square, so a repositioned passer stays at the new spot.
    const fixed=editing||passer.moved||customBackground
    const pass=fixed?0:(now+1.12)%17
    const u=Math.min(1,pass/5,Math.max(0,(13-pass)/5))
    const walking=!fixed&&!reduced && (pass<5||(pass>8&&pass<13))
    const look=pass<5?'right':pass<8?'back':pass<13?'left':'front'
    person(passer.actor,round(passer.x+244*u),round(passer.y-116*u+8*sin(PI*u)),look,passer.size,walking,u*272,true)
  }

  c.restore()
}
