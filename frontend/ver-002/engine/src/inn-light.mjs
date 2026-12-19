import {passageArrow} from './interior.mjs'
import {unit,left} from './inn-map.mjs'

const lanterns=[
  [[168,159],[373,76],[491,94],[310,216],[145,351],[219,316],[401,397],[594,315],[118,281],[658,168]],
  [[100,237],[92,357],[519,141],[314,171]]
]
export function lightRoom(c,floor,time,dusk,reduced){
  const [fx,fy]=floor?[616,250]:[631,222]
  const t=reduced?0:time
  c.save();c.translate(left,0);c.scale(unit,unit)
  function glow(x,y,r,a,color='#ff9232'){
    const g=c.createRadialGradient(x,y,1,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color+'00')
    c.globalAlpha=a;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  if(dusk){
    c.fillStyle='#160f3563';c.fillRect(0,0,768,512)
    if(floor){
      c.save();c.beginPath();c.arc(330,141,63,0,Math.PI*2);c.clip()
      c.fillStyle='#18205987';c.fillRect(260,72,140,135);c.restore()
    }
  }
  c.globalCompositeOperation='lighter'
  const flicker=Math.sin(t*8)*.04+Math.sin(t*13+.45)*.034
  glow(fx,fy,62,.17+flicker)
  glow(fx,fy,23,.14-flicker)
  for(const [x,y] of lanterns[floor])glow(x,y,27,(dusk ? .3 : .11)+Math.sin(x+t*7)*.034)
  for(const [x,y] of lanterns[floor])glow(x,y,10,.12+flicker,'#ffcb64')
  if(!reduced){
    for(let i=0;i<8;i++){
      const p=(t*(.45+i*.08)+i*.33)%1
      c.globalAlpha=.7*Math.sin(p*Math.PI)
      c.fillStyle='#ffae53';c.fillRect(Math.floor(fx-10+3*i+Math.sin(5*p+i)*3),Math.floor(fy+6-26*p),1,1.8)
    }
    for(let i=0;i<48;i++){
      const p=(t*.105+i*.618)%1
      c.globalAlpha=.38*Math.sin(p*Math.PI);c.fillStyle='#ffe9bc'
      c.fillRect(121+(i*83)%537+Math.cos(i+3*p)*5,145+i*37%330-87*p,1.1,1.1)
    }
    if(floor){
      for(let i=0;i<3;i++){
        c.lineWidth=1;c.strokeStyle='#ffe6c4';c.globalAlpha=.2
        c.beginPath()
        for(let j=0;j<17;j++)c.lineTo(529+i*3+Math.sin(j*.37+t*2+i)*2,378-j*1.45)
        c.stroke()
      }
    }
  }
  c.restore()
}
export function arrow(c,[x,y],up,t){
  c.save();c.translate(x,y);c.scale(unit,unit)
  passageArrow(c,0,0,up?'up':'down',t)
  c.restore()
}
