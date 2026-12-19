// Original bitmap logotype, with three layers of relief and a sprout above the i.
const font={
 B:['1111110','1100011','1100011','1100011','1111110','1100011','1100011','1100011','1111110'],
 l:['111','011','011','011','011','011','011','011','0111'],
 o:['011110','110011','110011','110011','110011','011110'],
 c:['011110','110011','110000','110000','110011','011110'],
 k:['110000','110000','110000','110011','110110','111100','111110','110111','110011'],
 S:['0111110','1100011','1100000','1110000','0111110','0000111','0000011','1100011','0111110'],
 h:['110000','110000','110000','111110','110011','110011','110011','110011','110011'],
 i:['11','00','11','11','11','11','11','11'],
 r:['11011','11111','11000','11000','11000','11000'],
 e:['011110','110011','111111','110000','110011','011110']
}
export function lettering(canvas){
  const ctx=canvas.getContext('2d')
  const cells=[]
  let x0=0,sprout
  for(const ch of 'BlockShire'){
    const rows=font[ch]
    if(ch==='i')sprout=x0
    if(ch==='S')x0+=1
    rows.forEach((row,y)=>[...row].forEach((bit,x)=>{
      if(bit==='1' && !(ch==='i'&&y===0))cells.push([x+x0,y+9-rows.length])
    }))
    x0+=Math.max(...rows.map(r=>r.length))+1
  }
  canvas.width=(x0+3)*10;canvas.height=160
  const square=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  const has=(x,y)=>cells.some(([a,b])=>a===x&&b===y)
  ctx.translate(20,40)
  for(const [pad,down,color] of [[8,16,'#39262a'],[8,0,'#39262a'],[4,13,'#80422b'],[4,8,'#bf662e'],[4,4,'#794228'],[3,0,'#fff0ac']]){
    for(const [x,y] of cells)square(x*10-pad,y*10-pad+down,10+pad*2,10+2*pad,color)
  }
  const shades=['#fffaac','#ffef97','#ffe783','#ffe575','#ffda67','#ffd358','#ffcb4e','#ffb539','#fc9e32']
  for(const [x,y] of cells){
    square(x*10,y*10,10,10,shades[y])
    if(!has(x,y-1))square(x*10,y*10,10,4,'#fffbd7')
    if(!has(x,y+1))square(x*10,y*10+7,10,3,'#f6942b')
    if(!has(x-1,y))square(x*10,y*10,3,10,'#fff1ab')
  }
  const leaf=['          11111','         155541','11111   1554431','155541 1544431 ','1544431144331  ',' 13443133311   ','  1133111      ','    1111       ']
  leaf.forEach((row,y)=>[...row].forEach((v,x)=>{if(+v)square(sprout*10-30+x*6,-40+y*6,6,6,['','#29382a','','#3f872f','#83be31','#d4f64a'][v])}))
}
export function title(){
  document.querySelectorAll('.brand').forEach(lettering)
  const breeze=document.getElementById('breeze')
  for(let i=0;i<22;i++){
    const mote=document.createElement('i')
    mote.style.cssText='left:'+((i*73)%100)+'%;top:'+((i*43+5)%100)+'%;animation-delay:-'+i*1.23+'s;animation-duration:'+(5+i%7)+'s'
    breeze.append(mote)
  }
  const audio=document.getElementById('audio')
  let ac, timer,n=0
  const notes=[62,66,69,73,71,69,66,0,64,66,69,71,69,66,64,0,59,62,66,69,66,62,61,0,57,61,64,66,64,61,57,0]
  function ring(note,amp,span,type='triangle'){
    if(!note)return
    const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
    o.type=type;o.frequency.value=440*2**((note-69)/12)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.028)
    g.gain.exponentialRampToValueAtTime(.0001,t+span)
    o.connect(g).connect(ac.destination);o.start();o.stop(t+span+.01)
  }
  const draw=()=>{
    audio.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9h4l6-5v16l-6-5H2Z"/><path stroke="currentColor" stroke-width="2.4" fill="none" d="'+(timer?'M15 8q4 4 0 8M18 4q8 8 0 16':'M15 9l7 7m0-7-7 7')+'"/></svg>'
    audio.setAttribute('aria-label',timer?'Mute music':'Play music')
  }
  audio.onclick=()=>{
    if(timer){clearInterval(timer);timer=null;ac.suspend()}
    else {
      ac??=new AudioContext();ac.resume()
      const beat=()=>{if(document.hidden)return;ring(notes[n],.065,.76);if(n%4===0)ring([38,45,40,45,35,42,33,40][n/4],.055,1.5,'sine');n=(n+1)%32}
      beat();timer=setInterval(beat,355)
    }
    draw()
  }
  draw()
}
