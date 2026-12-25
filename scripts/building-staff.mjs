// Run node scripts/building-staff.mjs after editing these shopkeeper recipes.
// The game frame and the Studio archive use the same small native pixel strips.
// Derive each pose from the public rig, never a player's character or loadout.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {fresh} from '../tools/toolbox/studio/model.mjs'
import {pixels,W,H,ground} from '../tools/toolbox/studio/human.mjs'

const recipes={
 forge:{gender:0,skin:3,hair:8,color:'#b54c32',eyes:3,iris:4,mouth:0,outfit:2},
 smithyard:{gender:0,skin:1,hair:10,color:'#6e3629',eyes:2,iris:4,mouth:6,outfit:2},
 fishery:{gender:0,skin:1,hair:10,color:'#534344',eyes:2,iris:2,mouth:6,outfit:3},
 tailor:{gender:1,skin:1,hair:9,color:'#863457',eyes:2,iris:3,mouth:6,outfit:4},
 furnisher:{gender:0,skin:0,hair:2,color:'#acada6',eyes:2,iris:1,mouth:2,outfit:2}
}
const inks={k:'#1d1220',b:'#663037',h:'#ac5930',g:'#f4a23e',y:'#ffe082',i:'#fff2c1',
  s:'#506178',w:'#b7e0e4',n:'#26344e',t:'#147173',l:'#48c3b7',a:'#a3404a',r:'#ef7755'}
export function clerkFrame(id,frame){
 const spec=recipes[id],rig={...fresh(spec.gender),...spec}
 const a=Array.from(pixels(rig,'front',frame,false),color=>color||null)
 // Follow the head and wrists through the rig's idle cycle.
 const crown=Math.floor(a.findIndex(Boolean)/W)
 const hands=a.findIndex((v,i)=>v&&i%W===7&&i>=30*W)
 const palm=hands===-1?31:Math.floor(hands/W)
 function stamp(x,y,...rows){
   for(const [j,row] of rows.entries())for(const [i,ink] of [...row].entries()){
     if(ink!=='.')a[(y+j)*W+x+i]=inks[ink]
   }
 }
 // Apron buttons, work gloves and the tools held in the right hand belong
 // to the uniforms. The colour changes do not alter any equippable item.
 if(id==='forge'||id==='smithyard'){
   stamp(11,palm+2,'g.bbbbhh.g','b.hggggh.b','..hbygbh..')
   stamp(20,palm-7,'..kkkkkkk','..kwiwwsk','..kswsssk','..knsnnnk','..kkhgkkk','....hhk..','....hgk..','....hgk..','....hgk..','....hgk..','....bbk..','....kkk..')
   if(id==='forge'){
     stamp(8,crown+6,'.kkkkkkkkkkkkkk.','kbbhggggggggghbk','kaggbbbbbbbbggrk','kkkkkkkkkkkkkkkk')
     stamp(14,crown+4,'kkkkk','kwnsk','ksnsk','kgggk','kkkkk')
   }else{
     stamp(6,crown+3,'.kkkkkkkkkkkkkkkkkk.','kbbbhhhhhhhhhhhhbbbk','kbhbbkkkkbbkkkkbbhbk','kkbbkgwwgkkgwwgkbbkk','..kkkgwsgkkgwsgkkk..','.....kkkk..kkkk.....')
     stamp(8,palm-3,'hgyg','bggb','kbbk')
   }
 }else if(id==='fishery'){
   stamp(6,crown+1,'.....kkkkkkkkkk.....','...kkttllllltttkk...','..kttllllltttttnnk..','.ktlllttttttttnnnnk.','.ktttttttttttnnnnnk.',
     'knnnnnnnnnnnnnnnnnnk','ktltltltltltltltltnk','ktttttttttttttttttnk','kkkkkkkkkkkkkkkkkkkk')
   stamp(9,palm-4,'tlt..nnnn..tlt','ttt..tiit..ttt','ntt...tt...ttn','..t........t..','..gnnnnnnnng..','..ntlllltttn..','..nttnnnnttn..','..nttttttttn..')
   stamp(23,palm-9,'.k..','.hk.','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.hgk','.bbk','.kk.')
   stamp(21,palm-8,'kkk','kir','kia','knk','k..')
 }else if(id==='tailor'){
   stamp(18,crown+3,'..k..k..','.kggkgk.','..kgygkk','.kbyygk.','..kgkggk','..k..kk.')
   stamp(11,palm-3,'y........g','g........y','y........g','g........y','y........g','g.........','y.........','g.........','b.........')
   stamp(23,palm-6,'k....k','kw..wk','kswwsk','.kwwk.','..gg..','.gggg.','g.ag.g','.gg.gg')
 }else{
   stamp(7,crown+9,'yg','hg','bh','bh','bh','bh','bh','bk')
   stamp(11,palm+1,'g..h..b..g','bhhhttlltb','hgggtttttb','bbhbttttbb')
   stamp(23,palm-9,'kbk','kgk','kyk','khk','kyk','kgk','khk','kgk','kyk','khk','kyk','kgk','khk','kgkkk','kyyyk','kkkkk')
 }
 return a
}

// Index colours once per strip. A frame stores only the differing pixels
// from the previous cel, as (transparent skip, count, palette indices).
function pack(id){
 const frames=Array.from({length:9},(_,i)=>clerkFrame(id,i))
 const palette=[null,...new Set(frames.flat().filter(Boolean))]
 if(palette.length>255||frames.some(a=>a.length!==W*H))throw Error('Invalid strip '+id)
 const bytes=[palette.length-1,...palette.slice(1).flatMap(hex=>[...Buffer.from(hex.slice(1),'hex')])]
 let prev=Array(W*H).fill(null)
 for(const frame of frames){
   for(let i=0;i<frame.length;){
     const start=i
     while(i<frame.length&&frame[i]===prev[i])i++
     if(i===frame.length)break
     let skip=i-start
     while(skip>255){bytes.push(255,0);skip-=255}
     const at=i
     while(i<frame.length&&frame[i]!==prev[i]&&i-at<255)i++
     bytes.push(skip,i-at,...frame.slice(at,i).map(c=>palette.indexOf(c)))
   }
   bytes.push(0,0)
   prev=frame
 }
 return Buffer.from(bytes).toString('base64')
}

export function makeStaff(){
 if(W!==32||H!==42||ground!==40)throw Error('Update the actor anchor')
 return 'const clerkSheets={\n'+Object.keys(recipes).map(id=>'  '+id+":'"+pack(id)+"'").join(',\n')+'\n}'
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const path=new URL('../tools/toolbox/studio/buildings/inn.js',import.meta.url)
 const old=readFileSync(path,'utf8')
 if(!old.includes('const clerkSheets={'))throw Error('Missing staff sheet block')
 writeFileSync(path,old.replace(/const clerkSheets=\{[\s\S]*?\n\}/,makeStaff()))
}
