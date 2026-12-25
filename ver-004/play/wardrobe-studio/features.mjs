import {frost} from './model.mjs?v=3631afc03772e338'
// Human head · native 32 × 42 cells. Layouts below are independent alpha
// masks. A dot leaves the layer underneath visible, including the far eye.
// Register against the resting head, then apply its own translation once.
export function stamp(rows,y,palette,dx,dy){
 const layer=Array(32*42)
 rows.forEach(([x,line],r)=>{
   const at=(y+r+dy)*32+x+dx
   for(let i=0;i<line.length;i++)if(line[i]!=='.')layer[at+i]=palette[line[i]]
 })
 return layer
}

// HAIR-03. The fringe is parted left of center. Four indices sample the
// deep shadow, midtone, lit strands and outline on all three projections.
const front=[
 [15,'K'],
 [13,'KKHKKKKK'],
 [11,'KKHHHHHHHK'],
 [10,'KHSHSHHHHHKKK'],
 [8,'KKHSSHHHHHHHHHSKK'],
 [7,'KSSHHSHHHHHSHHHHSHK'],
 [7,'KSHHHSSHHHHHSHHHHK'],
 [7,'KSHHSDSHHHHHHHSSSSK'],
 [7,'KSSHHSDHDSHHHSHHHDSK'],
 [7,'KSSHHHSSDSSHHSSHHHDK'],
 [5,'KKDSHSHD...DSHHHSSHHK'],
 [7,'KHSSHD....DSHHHSHHK'],
 [7,'KSDS.......DDHHHSSDK'],
 [8,'KDS..........DDDKK'],
 [8,'KDD'],
 [9,'KK']
]
const profile=[
 [14,'K'],
 [13,'KHKKKKK'],
 [11,'KKHHHHHHHK'],
 [10,'KHHSHSHHHHHKK'],
 [8,'KKHSSHHHHHHSHHSKK'],
 [7,'KSSSSHHSHHHHHSHHSHK'],
 [7,'DDSSHHHSSHHHHHHHHK'],
 [6,'KSSSSHHSDSSHHHHHHHHK'],
 [5,'KDDDSSHSSSDSHHSHHSHHK'],
 [6,'KDSDSSHHSDDHDSHHSSHHK'],
 [6,'KSDDSSHHHDDDDSSHHSSSK'],
 [5,'KDDDDSHSHS....DSHHHSK'],
 [6,'KKDSHSSHD.....DSHHHK'],
 [7,'KDSSDSS.......DDHHHK'],
 [8,'KDDSSD.........DDD'],
 [8,'KDDSS'],
 [9,'KKSS'],
 [11,'KK']
]
// The crest reverses across the nape. Keep the head opaque from behind.
const back=[
 [16,'K'],
 [11,'KKKKKHKK'],
 [10,'KHHHHHHHKK'],
 [8,'KKKHHHHHSHSHK'],
 [7,'KKSHHHHHHHHSSHKK'],
 [6,'KHSHHHHSHHHHHSHHSSK'],
 [7,'KHHHHSHHHHHSSHHHSK'],
 [6,'KSSSHHHHHHHSDSHHSHK'],
 [5,'KSDHHHSHHHSHHDSHHSSK'],
 [5,'KDHHHSSHHSSDHSSHHHSSK'],
 [6,'KHHSSHHHSDHSSHSHHSHSDKK'],
 [6,'KHHSHHHSDHSSHHSHHSSHK'],
 [6,'KDSSHHHDSHSHHSSHSSDSK'],
 [7,'KKDDHSSSHHSDSSHHSSDK'],
 [8,'KDSSDSHSSSHHDSHDDDK'],
 [9,'KDDSSHHDSHHSDSDDK'],
 [9,'KDDHSSSDSSDSDDK'],
 [9,'KKDDSSDDDDDDDK'],
 [10,'KKDDDDDDDDKK'],
 [13,'KKKKKK']
]
const blend=(color,tint,k)=>'#'+color.slice(1).match(/../g).map((s,i)=>{
 const v=parseInt(s,16)
 return Math.round(v+(tint[i]-v)*k).toString(16).padStart(2,'0')
}).join('')
function shades(t,palettes){
 const K='#110916'
 if(t.color===frost[2])return {K,D:frost[0],S:frost[1],H:frost[2]}
 if(t.color==='#e5e4e0')return {K,D:'#8e7c70',S:'#b1a596',H:t.color}
 if(t.color==='#f2c05b')return {K,D:'#a66336',S:'#dd9645',H:t.color}
 if(!t.color){
   const p=palettes.dye[t.dye]
   return t.dye?{K,D:p[1],S:p[2],H:p[3]}:{K,D:'#504964',S:p[0],H:p[2]}
 }
 const C=t.color
 const [r,g,b]=C.slice(1).match(/../g).map(s=>parseInt(s,16))
 // Keep the selected swatch even at the black and white endpoints.
 if(.30*r+.59*g+.11*b<54)return {K,D:C,S:blend(C,[185,169,207],.22),H:blend(C,[205,195,216],.38)}
 return {K,D:blend(C,[41,33,49],.76),S:blend(C,[65,48,63],.52),H:C}
}
export function sideBangs(t,dir,dx,dy,palettes){
 const right=dir==='right'
 return stamp(right?profile:dir==='back'?back:front,right?6:5,shades(t,palettes),dx,dy)
}

// EYES-01 · Blank. Two flat four-cell lids with a two-cell bridge.
// The reference uses a single midtone for both cells of each iris.
const blankFront=[
 [11,'DDDDGGDDDD'],
 [11,'WIITSSTIIW']
]
const blankRight=[
 [15,'DDDGGDD'],
 [15,'WIITTWI']
]
export function blankEyes(side,p,[,iris],dx,dy){
 const petal=p.S==='#facccc'
 const palette={
   D:'#27202f',W:'#d8e3d0',I:iris==='#2f9a58'?'#3b7a30':iris,
   G:petal?'#de8789':p.G,T:petal?'#f1a9a9':p.T,S:petal?'#f9cccc':p.S
 }
 return stamp(side?blankRight:blankFront,side?17:18,palette,dx,dy)
}

// EYES-03. Blush belongs to the eyes. The same iris swatches work behind
// every fringe. On a turn the visible eye stays three cells wide.
const eyesFront=[
 [11,'DDDD..DDDD'],
 [10,'DWBBGGGGBBWD'],
 [11,'WXXG..GXXW'],
 [11,'FFF....FFF']
]
const eyesRight=[
 [15,'DDD..DD'],
 [15,'WBBGGWB'],
 [15,'WXX..WX'],
 [15,'FFF..FF']
]
export function cuteEyes(side,p,[shadow,iris],dx,dy){
 const light=iris==='#353767'?[105,155,214]:iris==='#858979'?[183,190,115]:[255,249,246]
 const palette={D:blend(shadow,[38,31,46],.91),W:'#e0e8dc',B:iris,X:blend(iris,light,.45),G:p.T,F:blend(p.F,[246,117,157],.38)}
 return stamp(side?eyesRight:eyesFront,side?16:17,palette,dx,dy)
}

// MOUTH-03. One short arch, turned tips and the lip inset move together.
// Use the complexion for contrast, so changing hair color is independent.
export function mustache(side,p,dx,dy){
 const palette={M:blend(p.G,[32,10,7],.77),L:p.G}
 return stamp(side?[[18,'MMM'],[17,'M.LLM']]:[[14,'MMMM'],[13,'M.LL.M']],side?21:22,palette,dx,dy)
}

// EYES-04 · a stepped inner brow and a narrow strip of exposed iris.
// The temple and far pupil remain separate when the bangs move above them.
const scowlFront=[
 [10,'DD........DD'],
 [11,'DDD....DDD'],
 [12,'GBDDGGDDBG'],
 [11,'WXXG..GXXW']
]
const scowlRight=[
 [15,'DD....D'],
 [16,'DD..DD'],
 [16,'BDDGDB'],
 [15,'WXX..WX']
]
export function angryEyes(side,p,[B,X],dx,dy){
 return stamp(side?scowlRight:scowlFront,side?16:17,
   {D:'#261b2f',G:p.G,B,X,W:'#e4e9d6'},dx,dy)
}

// A raised corner, a broken trail of water, or two front teeth. Keep the
// highlights and dark inner lip inside the mouth asset, over the shared jaw.
const expressions=[
 {front:[[13,'G'],[14,'GGG']],right:[[16,'G'],[17,'GG']]},
 {front:[[15,'GG'],[14,'A..A'],[14,'B.A']],right:[[18,'GG'],[17,'A..A'],[17,'B.A']]},
 {front:[[13,'DKWWKD'],[14,'GKDD']],right:[[17,'DWWD'],[17,'GGDK']]}
]
export function expression(id,side,p,dx,dy){
 const style=expressions[id-3]
 const colors={G:p.G,D:'#372032',K:'#201728',W:'#f4f2df',A:'#6fe3ef',B:'#30aec7'}
 return stamp(side?style.right:style.front,side?(id===4?22:21):22,colors,dx,dy)
}
