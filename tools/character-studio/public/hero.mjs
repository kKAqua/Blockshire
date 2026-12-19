// Adventurer. 22 × 34 native pixel cells, anchored between the boots.
// South and profile cels sampled from the supplied clip and palette-cleaned.
// North is the matching reverse angle, with the scarf visible under the hair.
const palette = {
  "K": "110916",
  "M": "391e2b",
  "D": "4b343a",
  "U": "817895",
  "H": "9a99b1",
  "J": "706b88",
  "S": "d1919e",
  "T": "b27181",
  "G": "965464",
  "E": "d4bdd4",
  "B": "242044",
  "X": "353767",
  "C": "845044",
  "O": "b87e4d",
  "Y": "d4a367",
  "Z": "e7be89",
  "R": "8f2449",
  "I": "671d3d",
  "V": "986349",
  "N": "694139",
  "F": "603d48"
}
const pixels = {
  south: [
    '......KKK.KK.K........',
    '....KKJHHKHHKHKKK.....',
    '...KJHHHHHHHHHHHJKK...',
    '...KHHHHHHHHHHHHHHHK..',
    '..KJHHHHHHHHHHHHHHHK..',
    '.KJJHHHHHJHHHHHHHJHK..',
    '.KJJJHHHJJJJHJJHHHJK..',
    '.KJJJJHJJJJJJJJJJJJK..',
    '.KJJJJJJJJSSSSSJJJK...',
    '..KJJJJJSSSSSSSSJJK...',
    '..KJJJTSSSSSSSSTJJK...',
    '...KJTTSSSSSSSSTTJK...',
    '...KSTKKKKGGKKKKTSK...',
    '...KSTEBXTSSTXBETTK...',
    '....KSSSSSSSSSSSSK....',
    '....KSSSSSSSSSSSSK....',
    '....KSSSSSSSSSSSSK....',
    '.....KSSSSGGSSSSK.....',
    '......KSSSSSSSSK......'
  ],
  west: [
    '.......K.K..KK........',
    '......KHKHKKHHKK......',
    '....KKHHHHHHHHHHK.....',
    '...KHHHHHHHHHHHHHK....',
    '..KJHHHHJJHHHHHHHHK...',
    '.KHHJJHHJJJHHHJJHHK...',
    '.KJJJJJJJJJJHHHJJJJK..',
    '.KJJJJSSSJJJJHHHJJJK..',
    '..KJJJSSSSSJJJJJJJK...',
    '...KSSSSSSSSJJJJJJK...',
    '...KSSSSSSSSJJJJJJK...',
    '...KKKGGKKKTTJJTSK....',
    '...KXETTBXETTJJSSK....',
    '..KSSSSSSSSTTTJSSK....',
    '..KSSSSSSSSSTTTTK.....',
    '..KSSSSSSSSSTTTK......',
    '..KSSSGGSSSSTTGK......',
    '...KSSSSSSSTGGK.......',
    '....KKGGGGGGKK........'
  ],
  stillFront: [
    '...KOYOKGMMMMGKOYOK...',
    '..KCCOOKMIRRIMKOOCCK..',
    '.KCCZYYKMKMMKMKYYZCCK.',
    '.KCCOVMOOZZZZOOMVOCCK.',
    '..KOOKVOOZZZZOOVKOOK..',
    '...KKKOOMMMMMMOOKKK...',
    '..KSSSKMIRRRRIMKSSSK..',
    '..KSSSKYYZZZZYYKSSSK..',
    '..KTSTKDMIIRRMDKTSTK..',
    '...KKKDDDDDDDDDDKKK...',
    '.....KDDDMKKMDDDK.....',
    '.....KDZZK..KZZDK.....',
    '.....KCOVK..KCYCK.....',
    '.....KOYK....KOYK.....',
    '.....KKK......KKK.....'
  ],
  stillSide: [
    '...KVFKDIIIKNONK......',
    '..KYOCMIRRIMOOCCK.....',
    '..KCCKCKKKNCVYYCCK....',
    '...KKVYYYOONMVCCCK....',
    '..KTKOYYOOOOCMKKK.....',
    '..KTKOMMMMMNCKSSSK....',
    '..KTIOVYYYOOCKSSTK....',
    '...KRIIRRRKKDKSSTK....',
    '....KKDDDDDDDDKKK.....',
    '.....KMMDDDDDDK.......',
    '.....KMMMKDDDDK.......',
    '.....KTCKKMZZDK.......',
    '.....KCNK.KCOCK.......',
    '.....KKK...KVOK.......',
    '............KKK.......'
  ],
  step1: [
    '...KOCKIIIIKKVOCK.....',
    '..KYOGMRRRIRKOOCCK....',
    '..KCCKOMMMGCKOZYCCK...',
    '...KKOYYYOONCMTVCCK...',
    '....KOYZOOOOVCMTTK....',
    '..KKKOKKMMMCCCCKKK....',
    '.KSSKMIIIIIKKGKSSTK...',
    '.KTTKOOYYZOOGDKSSTK...',
    '.KTTIFIRRRMMDFKSTTK...',
    '..KKIKDFDDDDDDKKKK....',
    '....KKMMKDNFDDKK......',
    '......KKYZNFFK........',
    '.......KOOCDK.........',
    '........KFCK..........',
    '.........KK...........'
  ],
  step2: [
    '...KONKDIIIKKCOCK.....',
    '..KYONMRRRICKOOCCK....',
    '..KCCKOKKKCCKOZYCCK...',
    '.KKKKOYYYOONCKTCCCK...',
    'KSSSKOYYOOOOVCKTKKK...',
    'KSSTKOMMMMMNNGCKSSTK..',
    'KTSTKOOZZZYOCIDKTTTK..',
    '.KKKRIIRRRMMIIDKTSTK..',
    '....KFIFIRRDIDDKKKK...',
    '.....KDDFDDFDFK.......',
    '.....KDKYYDFFK........',
    '......KTCCCFK.........',
    '......KGCCCK..........',
    '.......KCCK...........',
    '........KK............'
  ],
  step3: [
    '...KONKIIIIKNOCK......',
    '..KYTNKIRRIKOOCCK.....',
    '..KNCKTMMMCMOYYCCK....',
    '...KKOYYYOONKTCCCK....',
    '....KOYSVOOOCMTTK.....',
    '....KTMMMKKKKCGK......',
    '....KMDIMKSSSKMK......',
    '....KYYOYKSSTKFK......',
    '...KNNIRRKSSTKMDK.....',
    '...KKDDFFDKKKMFKK.....',
    '....KDDDDDDDDDDK......',
    '...KKMDKKKKMDDDK......',
    '...KVCMK...KDDNCK.....',
    '...KCCK.....KFCOK.....',
    '...KKK.......KCVK.....'
  ],
  step4: [
    '...KOCKIIIIKVOCK......',
    '..KYOCKIRRIMOOCCK.....',
    '..KCNKOMMMCMOYYCCK....',
    '...KKTYYYYONKTCCCK....',
    '....KOYYOOOOVKOOK.....',
    '....KTMMMMDCCCFK......',
    '....KKMMMMMKMNMK......',
    '...KITOZZYOOCKKKK.....',
    '...KFNNRRRMMKSSSTK....',
    '....KKDDFFFDKSSSTK....',
    '.....KMMDDFDDKKKK.....',
    '.....KMDMKDDDCTK......',
    '.....KTVK.KDDCK.......',
    '.....KGCK..KKK........',
    '......KK..............'
  ],
  step5: [
    '...KOCKFIIIKKCYCK.....',
    '..KYOCKRRRIGMOOCCK....',
    '..KGGKVKKKCCKTZZCCK...',
    '...KMOYYZOOCCKOCCCK...',
    '....KOZZOOOYCCMOYK....',
    '...KKOMMMMMCVCCKK.....',
    '..KTKKIIIIIKMCKKK.....',
    '..KTDOOZYYOOGMSSSK....',
    '...KRNIRRRKKDKSTTK....',
    '....KFDFDFDDDDKKK.....',
    '....KMMDKFDDDDK.......',
    '....KCCMKDMNNDK.......',
    '.....KCCDKOCCK........',
    '........KKOOCK........',
    '.........KGCK.........'
  ],
  front1: [
    '...KCONKGDDDMGKGOCK...',
    '..KCCOOKMIRRFMMTONCK..',
    '.KCCYYTKNMKMMGMTYYCCK.',
    '.KCCCVKOOZZZZOOKOCCCK.',
    '..KOOMNOOZZZOOOCKOOK..',
    '...KKKTTMMMKMMYOCK....',
    '..KSSSKKMIRRIMKKFKKK..',
    '..KSSTKYYZZZYOONKSSTK.',
    '..KSSTKDMIINRMMNKTTTK.',
    '...KKKDDDDDDIDDDKKKK..',
    '.....KDDDDDDDDDDK.....',
    '.....KCYZCKKDDDDK.....',
    '.....KOOOK.KOONK......',
    '......KKK..KCCCK......',
    '............KOOK......'
  ],
  front2: [
    '...KVOVKMIRRFMMCOCK...',
    '..KCCOOMCMMMMCKOOCCK..',
    '.KCCZYYKOYYYYOKOYYCCK.',
    '.KGKKVKTOYYYOOOKONCCK.',
    '..KSSKOOMMMMMKTTKKKK..',
    '..KSTKMKDDDIMIKKSSSK..',
    '..KSTKCTYYYZZYTKTSSK..',
    '...KKDFDMIINFMDKTTSK..',
    '...KDKDDDDDFDDDFKKK...',
    '....KKMMDDDFDDDFK.....',
    '.....KTOTCKKDMMMK.....',
    '....KTCVVK.KDMMK......',
    '....KCCVCK.KVVCK......',
    '.....KCVVK.KGCK.......',
    '......KKK.............'
  ],
  front3: [
    '...KCVCKGMMMMGMCTCK...',
    '..KCCOOKMIRRIMKOOCGK..',
    '.KGCYYYNCMMMMCMOYYCGK.',
    '.KCKCTKOOZZZYOOKKKCCK.',
    '..KSTMCYOZYYOOKSSSK...',
    '..KSKNYOMMMKMMKTSSK...',
    '...KFFGOOYZZZOKTSSK...',
    '...KDMNNIMRIIMMKKKK...',
    '....KMDNMRRRIIDDDK....',
    '.....KZYZNNFFIDDK.....',
    '....KCCVVODDDDMMK.....',
    '....KNCCCCKKMMMK......',
    '.....KGVVK.KCCK.......',
    '......KKK...KK........'
  ],
  north: [
    '......KKK.KK.K........',
    '....KKJHHKHHKHKKK.....',
    '...KJHHHHHHHHHHHJKK...',
    '...KHHHHHHHHHHHHHHHK..',
    '..KJHHHHHHHHHHHHHHHK..',
    '.KJJHHHHHJHHHHHHHJHK..',
    '.KJJJHHHJJJJHJJHHHJK..',
    '.KJJJJHJJJJJJJJJJJJK..',
    '.KJJJJJJJJJJJJJJJJK...',
    '..KJJJJJJJJJJJJJJJK...',
    '..KJJUJJJJJJJJJJJJK...',
    '...KTJJJJJJJJJJJJTK...',
    '...KSJJJJJJJJJJJJSK...',
    '...KSTJJJJJJJJJJTSK...',
    '....KJJJJJJJJJJJJK....',
    '....KJJJJJJJJJJJJK....',
    '....KKJJJJJJJJJJKK....',
    '.....KKMJJJJJJMKK.....',
    '......KIIIIIIIIK......'
  ]
}
// Back view of the same pauldrons and tunic. The belt and boots keep the
// contact frames of the forward walk, with the opposite leg advancing.
function rear(body) {
  const cape = [
    'IIIIIIII', 'IRRRRRRI', 'IRRRRRRI', 'IIRRRRII',
    'OYYRRYYO', 'OMMMMMMO', 'MIRIIRIM', 'YYZZZZYY', 'DMIIRRMD'
  ]
  return body.map((row, i) => i >= cape.length ? row :
    row.slice(0,7) + cape[i] + row.slice(15))
}

const {south,north,west,stillFront,stillSide,front1,front2,front3,
  step1,step2,step3,step4,step5} = pixels

// Collapse neighbouring pixels into precomputed horizontal spans. No image
// requests or DOM canvas allocation are needed in either renderer.
function frame(head, body, lift = 0, mirror = false, breathe = false) {
  const rows = [...head,...body]
  if (breathe) rows.splice(25,0,rows[25])
  const spans = {}
  const top = -rows.length - lift
  rows.forEach((row, i) => {
    const line = mirror && i>=head.length ? [...row].reverse().join('') : row
    for (let j = 0; j < line.length;) {
      let end = j+1
      while (line[end] === line[j]) end++
      const tone = line[j]
      if (tone !== '.') (spans[tone] ||= []).push(j-11, top+i, end-j)
      j = end
    }
  })
  return Object.entries(spans).map(([key,runs]) => ['#'+palette[key],runs])
}

function build(head, idle, walk) {
  return {
    rest: [frame(head,idle),frame(head,idle,0,false,true)],
    run: walk.map(([body, lift, mirror])=>frame(head,body,lift,mirror))
  }
}
const forward = [
  [front1,0,false], [front2,0,false], [front3,2,false], [front1,1,true],
  [front1,0,true], [front2,0,true], [front3,2,true], [front1,1,false]
]
const front = build(south,stillFront,forward)
const back = build(north,rear(stillFront),forward.map(([body,lift,flip])=>[rear(body),lift,!flip]))
const side = build(west,stillSide,[
  [step5,0], [step4,1], [step1,1], [step2,2],
  [step2,0], [step5,0], [step3,1], [step3,2]
])

// Blit the native grid as a single sprite so fractional camera translation
// cannot create hairline seams between adjacent coloured cells.
const nativeSprites=new WeakMap()
function paint(ctx,cel) {
  for(const [color,runs] of cel) {
    ctx.fillStyle = color
    for(let i=0;i<runs.length;i+=3) ctx.fillRect(runs[i],runs[i+1],runs[i+2],1)
  }
}
function sprite(cel) {
  let img=nativeSprites.get(cel)
  if(img) return img
  if(typeof OffscreenCanvas==='function') img=new OffscreenCanvas(22,37)
  else if(typeof document!=='undefined') {
    img=document.createElement('canvas')
    img.width=22
    img.height=37
  } else return null
  const brush=img.getContext('2d')
  brush.translate(11,37)
  paint(brush,cel)
  nativeSprites.set(cel,img)
  return img
}

export function hero(ctx, x, y, scale, dir, t, distance, moving) {
  const facing = dir === 'front' ? front : dir === 'back' ? back : side
  const cel = moving
    ? facing.run[Math.floor(Math.abs(distance) / scale * 8 / 62) % 8]
    : facing.rest[Math.floor(t / .39) & 1]
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(dir === 'right' ? -scale : scale, scale)
  const img=sprite(cel)
  if(img) {
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(img,-11,-37)
  } else paint(ctx,cel)
  ctx.restore()
}
