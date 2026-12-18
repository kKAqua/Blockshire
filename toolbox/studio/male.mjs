// Human 01 · Silver crop / amber mail.
// Male layers reconstructed on the 22 × 34 Blue Lantern rig.
// The outer 32 × 42 page reserves margin for other hair silhouettes.
// Native ground contact is the lower edge of y=39, centered on x=16.
export const malePalette = {
  "K": "#110916",
  "M": "#391e2b",
  "D": "#4b343a",
  "U": "#817895",
  "H": "#9a99b1",
  "J": "#706b88",
  "S": "#d1919e",
  "T": "#b27181",
  "G": "#965464",
  "E": "#d4bdd4",
  "B": "#242044",
  "X": "#353767",
  "C": "#845044",
  "O": "#b87e4d",
  "Y": "#d4a367",
  "Z": "#e7be89",
  "R": "#8f2449",
  "I": "#671d3d",
  "V": "#986349",
  "N": "#694139",
  "F": "#603d48"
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

// Torso, arms and legs under the tunic. Each row starts at the first
// native pixel, with transparent right padding omitted. Chest shading
// changes with the camera. The three front poses are also used in reverse.
const anatomy={
 stillFront:[
  '.....KKKKKKKKKKKK',
  '....KSSSTTTTTTSSSK',
  '...KSSSSSSSSSSSSSSK',
  '...KSSKSSSSSSSSKSSK',
  '...KSTKSTSSSSTSKTSK',
  '...KSTKTSSSSSSTKTSK',
  '..KSSSKTSSSSSSTKSSSK',
  '..KSSSKTSSSSSSTKSSSK',
  '..KTSTKSSSSSSSSKTSTK',
  '...KKKKSSSSSSSSKKKK',
  '......KSSSKKSSSK',
  '......KSTK..KTSK',
  '......KSTK..KTSK',
  '.....KSSK....KSSK',
  '.....KKK......KKK'
 ],
 front1:[
  '.....KKKKKKKKKKKK',
  '....KSSSTTTTTTSSSK',
  '...KSSSSSSSSSSSSSSK',
  '...KSSKSSSSSSSSKSSK',
  '...KSTKSTSSSSTSKTSK',
  '...KSTKTSSSSSSTKTK',
  '..KSSSKTSSSSSSTKTSTK',
  '..KSSTKTSSSSSSTKKSSTK',
  '..KSSTKSSSSSSSSKKTTTK',
  '...KKKKSSSSSSSSKKKKK',
  '......KTTTKTSSSK',
  '.....KTSSTKKTSSSK',
  '.....KSSSK.KTSSK',
  '......KKK..KSSSK',
  '............KKKK',
 ],
 front2:[
  '.....KKKKKKKKKKKK',
  '....KSSSTTTTTTSSSK',
  '...KSSSSSSSSSSSSSSK',
  '...KSTKSSSSSSSSKTSK',
  '..KSSKKSTSSSSTSKTSK',
  '..KSTKKTSSSSSSTKSSSK',
  '..KSTKKTSSSSSSTKTSSK',
  '...KK.KTSSSSSSTKTTSK',
  '......KSSSSSSSSKKKK',
  '......KSSSSSSSSK',
  '......KSSSTTTTTK',
  '.....KSSSK.KTTTK',
  '.....KSSSK.KTTK',
  '.....KSSSK.KKK',
  '......KKK'
 ],
 front3:[
  '.....KKKKKKKKKKKK',
  '....KSSSTTTTTTSSSK',
  '...KSSSSSSSSSSSSSSK',
  '...KSTKSSSSSSSSKSSK',
  '..KSTKKSTSSSSTKSSSK',
  '..KSK.KTSSSSSSKTSSK',
  '...KK.KTSSSSSSKTSSK',
  '......KTSSSSSSTKKKK',
  '.....KSSSSSSSSSK',
  '.....KSSSSSSSSSK',
  '....KTSSSSTTSSSK',
  '....KSSSSKKTTTK',
  '.....KSSSK.KTTK',
  '......KKK...KK'
 ],
 stillSide:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '....KSSSSSSSSSSSK',
  '...KTSSSSSSKSSSSK',
  '..KTKSTSSSTKTSSSK',
  '..KTKSSSSSTKTKSSSK',
  '..KTKSSSSSTTKKSSTK',
  '...KKSSSSSSSTKSSTK',
  '.....KSSSSSSSTKKK',
  '.....KTTSSSSSTK',
  '.....KTTTKSSSTK',
  '.....KTTK.KSSTK',
  '.....KTTK.KSTK',
  '.....KKK...KSSK',
  '............KKK'
 ],
 step1:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '....KSSSSSSSSSSSK',
  '....KTSSSSSKSSSSK',
  '....KSTSSSTKTSSSSK',
  '..KKTSSSSSTTKSSSTK',
  '.KSSKSSSSSSTTKKSSTK',
  '.KTTKSSSSSSSTTKSSTK',
  '.KTTKKSSSSSSTTKSTTK',
  '..KK.KSSSSSSSTKKKK',
  '......KTTKSSSTK',
  '.......KSSSTK',
  '.......KSSSK',
  '........KSSK',
  '.........KK'
 ],
 step2:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '...KSSSSSSSSSSSSK',
  '.KKTTSSSSSSKSSSSSK',
  'KSSSKSTSSSTTTKSSSK',
  'KSSTKSSSSSSTTTKKSSTK',
  'KTSTKSSSSSSSTTTKTTTK',
  '.KKKKSSSSSSSSTTKTSTK',
  '.....KSSSSSSSTTKKKK',
  '.....KSSSSSSTTK',
  '......KSSSSTK',
  '......KSSSTK',
  '......KSSSK',
  '.......KSSK',
  '........KK'
 ],
 step3:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '....KSSSSSSSSSSK',
  '....KSSSSSKSSSSK',
  '....KSTSSSKSSSSK',
  '....KSSSSKKSSSK',
  '....KSSSSKSSSKTK',
  '....KSSSSKSSTKTK',
  '....KSSSSKSSTKTTK',
  '....KSSSSSKKKTTTK',
  '....KSSSSSTTTTTK',
  '....KSSKKKKTTTTK',
  '...KSSSK...KTTTK',
  '...KSSK.....KTTTK',
  '...KKK.......KKKK'
 ],
 step4:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '....KSSSSSSSSSSK',
  '....KSSSSSKSSSSK',
  '....KSTSSSKSSSSK',
  '....KSSSSSKSSSK',
  '....KSSSSSKSSSK',
  '....KSSSSSSKSSSK',
  '....KSSSSSSSKSSSTK',
  '.....KSSSSSTKSSSTK',
  '.....KSSSTTTTKKKK',
  '.....KSSSKTTTTK',
  '.....KSSK.KTTTK',
  '.....KSSK..KKK',
  '......KK'
 ],
 step5:[
  '.....KKKKKKKKKKK',
  '....KSTTTTSSSSSK',
  '....KSSSSSSSSSSSK',
  '....KSSSSSSKSSSSSK',
  '....KSTSSSTKTSSSSK',
  '...KTSSSSSSTKSSSK',
  '..KTKSSSSSSTTKSSK',
  '..KTKSSSSSSSTKSSSK',
  '...KKSSSSSSSTKSTTK',
  '....KTTSSSSSSTKKK',
  '....KTTTKSSSSTK',
  '....KTTTKKSSSTK',
  '.....KKKKKSSSK',
  '........KKSSSK',
  '.........KKKK'
 ]
}

const walkFront=[
 ['front1',0,false],['front2',0,false],['front3',2,false],['front1',1,true],
 ['front1',0,true],['front2',0,true],['front3',2,true],['front1',1,false]
]
const walkSide=[
 ['step5',0],['step4',1],['step1',1],['step2',2],
 ['step2',0],['step5',0],['step3',1],['step3',2]
]

// Each head is segmented by shape, so eye contour and hairline can
// both use the same ink. Repaint the skin underneath the fringe.
function portrait(result,head,offset){
 const rows=pixels[head],profile=head==='west',back=head==='north'
 const {face,hair,expression,body}=result
 for(let y=0;y<rows.length;y++){
   const row=rows[y]
   const rowStart=offset+32*y
   const left=profile?[7,5,4,4,4,4,4,3,3]:[8,6,5,4,4,4,4,4,4,4,4,4]
   const l=y<2?0:left[y-2]??row.indexOf('K')
   const r=y<2?-1:[13,15,16,17,17,17,17,17,17][y-2]??row.lastIndexOf('K')
   if(!(back&&y===18))for(let x=l;x<=r;x++){
     if(row[x]!=='.')face[rowStart+x]=malePalette[x===l||x===r||y===2?'K':x===r-1||y===18?'T':'S']
   }
   for(let x=0;x<row.length;x++){
     const p=row[x],i=rowStart+x
     if(p==='.')continue
     let target
     if(back){
       if(y===18){body[i]=malePalette[p==='K'?'K':'T'];continue}
       target='ST'.includes(p)?face:hair
     }else if(profile){
       target='JHU'.includes(p)||p==='K'&&(y<=8||x>=17&&y<=10)?hair:
         y===11&&x>=4&&x<=10||y===12&&x>=4&&x<=10||y===16&&x>=6&&x<=7?expression:face
     }else{
       target='JHU'.includes(p)||p==='K'&&y<=11?hair:
         (y===12||y===13)&&x>=6&&x<=15||y===17&&x>=10&&x<=11?expression:face
     }
     if(target===expression)face[i]=malePalette.S
     target[i]=malePalette[p]
   }
 }
}
export function maleFrame(dir='front',step=0,walking=false){
 const right=dir==='right',side=right||dir==='left',back=dir==='back'
 const [key,lift,flip]=walking?(side?walkSide:walkFront)[step&7]:[side?'stillSide':'stillFront',0,false]
 const rise=!walking&&(step&1)
 const offset=5+(21-pixels[key].length-lift-Number(rise))*32
 const result={hair:Array(1344),face:Array(1344),expression:Array(1344),body:Array(1344)}
 portrait(result,side?'west':back?'north':'south',offset)
 const dressed=back?rear(pixels[key]):pixels[key]
 for(let y=0;y<dressed.length+Number(rise);y++){
   const v=y-Number(rise&&y>6)
   const base=anatomy[key][v],row=dressed[v]
   for(let x=0;x<22;x++){
     const source=walking&&(back!==!!flip)?21-x:x
     const i=offset+(19+y)*32+x
     const raw=row[source]
     if(raw==='.')continue
     let p=base[source]
     if(back&&source>=7&&source<=14&&v>0&&v<8){
       if(v===4)p='S'
       if(source===10&&v>=2&&v<=4)p='T'
     }
     // The hands keep the original palette below the sleeves.
     if((raw==='S'||raw==='T')&&v>=4&&v<=9&&p&&p!=='.'&&p!=='K')p=raw
     if(p&&p!=='.')result.body[i]=malePalette[p]
   }
 }
 if(right)for(const k in result){
   const mirrored=Array(1344)
   result[k].forEach((c,i)=>mirrored[i^31]=c)
   result[k]=mirrored
 }
 return result
}
