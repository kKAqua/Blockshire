// Shared character rig. Component codes are stable across saves and assets. Only indices
// into these catalogs are stored in a live selection. Zero is *not* an empty
// core slot. The outfit and headwear slots alone can be empty.
export const parts={
 race:[['RACE-01','Human'],['RACE-02','Elf'],['RACE-13','Aetherborn'],['RACE-03','Drakari'],['RACE-04','Lunari'],['RACE-05','Flugel'],['RACE-06','Vampire'],['RACE-07','Dwarf'],['RACE-08','Maridian'],['RACE-09','Wildkin'],['RACE-10','Floralis'],['RACE-12','Nivara']],
 gender:[['GENDER-01','Male'],['GENDER-02','Female'],['GENDER-03','Neutral']],
 skin:[['SKIN-01','Dusty rose'],['SKIN-02','Peach bloom'],['SKIN-03','Petal'],['SKIN-04','Umber'],['SKIN-05','Pure Black'],['SKIN-06','Ember']],
 hair:[['HAIR-01','Buzz Cut'],['HAIR-02','Twin Buns'],['HAIR-03','Side Bangs'],
       ['HAIR-04','High Ponytail'],['HAIR-05','Bear Hood'],['HAIR-06','Short Bob'],['HAIR-07','Long Blunt Bangs'],['HAIR-08','Bald'],['HAIR-09','Full Beard'],['HAIR-10','Long Curls'],['HAIR-11','Short Curls']],
 dye:[['DYE-01','Pewter'],['DYE-02','Black plum'],['DYE-03','Chestnut'],['DYE-04','Ember'],
      ['DYE-05','Honey'],['DYE-06','Jade'],['DYE-07','Sky'],['DYE-08','Orchid'],
      // DYE-09 is reserved for saved custom colors.
      ['DYE-10','Gold'],['DYE-11','Silver White'],['DYE-12','Frost']],
 eyes:[['EYES-01','Blank'],['EYES-02','Sweet'],['EYES-03','Cute'],['EYES-04','Angry'],['EYES-05','Glowing Eyes']],
 mouth:[['MOUTH-01','Flat'],['MOUTH-02','Dot'],['MOUTH-03','Mustache'],
        ['MOUTH-04','Wicked'],['MOUTH-05','Drool'],['MOUTH-06','Bunny Teeth'],['MOUTH-07','Smile'],['MOUTH-08','Twin Fangs']],
 iris:[['EYE-01','Midnight'],['EYE-02','Olive'],['EYE-03','Sapphire'],['EYE-04','Emerald'],
       ['EYE-05','Amber'],['EYE-06','Ruby'],['EYE-07','Violet'],['EYE-08','Ice Blue']],
 outfit:[['OUTFIT-00','None'],['OUTFIT-01','Maid Dress'],['OUTFIT-02','Overalls'],['OUTFIT-03','Farmer'],['OUTFIT-04','Fairy Dress'],['OUTFIT-05','Grand Robe'],['OUTFIT-06','Dragonscale Armor'],['OUTFIT-07','Moon Silk'],['OUTFIT-08','High Collar Cloak'],['OUTFIT-09','Shell Bikini'],['OUTFIT-10','Leaf Dress'],['OUTFIT-11','Snow Robe']],
 hat:[['HAT-00','None'],['HAT-01','Golden Eggshell'],['HAT-02','Snowflake'],['HAT-03','Crescent'],['HAT-04','Halo'],['HAT-05','Flower Crown']],
 tool:[['TOOL-00','None']]
}
// DYE-12 · blue shadow, ice, snow and reflected light.
export const frost=['#627fb6','#8fc9eb','#d4f6ff','#f9fdff']
export const dyeHex=['#817895','#372944','#8d4d36','#d6644e','#edba56','#57ae86','#668cd9','#ac79c6','#f2c05b','#e5e4e0',frost[2]]
export const slots=Object.keys(parts)
const required=['race','gender','skin','hair','dye','eyes','mouth','iris']
const hex=value=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value.toLowerCase():null

// Accept both the compact state and a recipe imported by its catalog codes.
const legacyCodes={
 'SKIN-15':'SKIN-01','SKIN-16':'SKIN-02','SKIN-17':'SKIN-03','SKIN-18':'SKIN-04',
 'HAIR-15':'HAIR-01','HAIR-16':'HAIR-02',
 'DYE-16':'DYE-01','DYE-17':'DYE-02','DYE-18':'DYE-09',
 'EYE-13':'EYE-01','EYE-14':'EYE-02'
}
const currentCode=id=>Object.hasOwn(legacyCodes,id)?legacyCodes[id]:id
function index(key,value){
 // Pre-v4 equipment codes still resolve to the approved first outfit.
 const old=value?.code??value
 if(key==='outfit'&&(old==='OUTFIT-12'||old==='OUTFIT-13'))return 1
 if(Number.isInteger(value))return value>=0&&value<parts[key].length?value:-1
 const code=currentCode(old)
 return parts[key].findIndex(([id])=>id===code)
}
export function fresh(gender=0){
 const form=Math.max(0,index('gender',gender)),i=form===1?1:0
 return {race:0,gender:form,skin:i,hair:i,dye:i,eyes:i,mouth:i,iris:i,outfit:1,hat:0,tool:0,color:null}
}
// A preset is a normal selection. Changing race never changes equipment.
export function nivaraPreset(){
 return {...fresh(1),race:11,skin:2,hair:10,dye:10,eyes:2,iris:2,mouth:0,outfit:11,hat:2}
}
export function floralisPreset(){
 return {...fresh(1),race:10,skin:2,hair:2,color:'#db7795',eyes:2,iris:3,mouth:6,outfit:10,hat:5}
}
export function wildkinPreset(){
 return {...fresh(0),race:9,skin:1,hair:2,color:'#d6c5d5',eyes:3,iris:7,mouth:0,outfit:2}
}
export function maridianPreset(){
 return {...fresh(1),race:8,skin:2,hair:9,color:'#d96771',eyes:2,iris:3,mouth:6,outfit:9}
}
export function dwarfPreset(){
 return {...fresh(0),race:7,hair:8,skin:1,eyes:0,mouth:0,iris:1,dye:9,outfit:3}
}
export function redBeardPreset(){
 return {...dwarfPreset(),dye:0,color:'#b55170',eyes:3}
}
export function vampirePreset(){
 return {...fresh(1),race:6,skin:2,hair:2,color:'#713c64',eyes:3,iris:5,mouth:7,outfit:8}
}
export function flugelPreset(){
 return {...fresh(1),race:5,skin:2,hair:6,color:'#ed8cbd',eyes:1,iris:5,mouth:6,outfit:1,hat:4}
}
export function lunariPreset(){
 return {...fresh(1),race:4,skin:2,hair:5,color:'#9064b6',eyes:1,iris:6,mouth:1,outfit:7,hat:3}
}
export function drakariPreset(){
 return {...fresh(0),race:3,skin:5,hair:0,dye:1,eyes:3,iris:4,mouth:0,outfit:6}
}
export function voidPreset(){
 return {...fresh(2),race:2,skin:4,hair:7,eyes:4,iris:6,mouth:0,outfit:5,hat:0,dye:1}
}
export function look(gender=0,equipped=false){
 const t=fresh(gender)
 if(!equipped)t.outfit=0
 return t
}
export function normalize(input){
 const t=fresh(input?.gender)
 // Old studio drafts and recipes had a single expression selector.
 const legacy=input?.face?.code??input?.face
 if(legacy===0||legacy==='FACE-15')t.eyes=t.mouth=0
 if(legacy===1||legacy==='FACE-16')t.eyes=t.mouth=1
 for(const key of required){
   const i=index(key,input?.[key])
   if(i>=0)t[key]=i
 }
 t.outfit=Math.max(0,index('outfit',input?.outfit))
 t.color=hex(input?.color)??(currentCode(input?.dye?.code)==='DYE-09'?hex(input.dye.hex):null)
 t.hat=Math.max(0,index('hat',input?.hat))
 // Previous builds stored preset swatches in the free color slot.
 if(t.color&&dyeHex.indexOf(t.color)>=2){
   t.dye=dyeHex.indexOf(t.color)
   t.color=null
 }
 return t
}
export function update(input,key,value){
 const t=normalize(input)
 if(key==='color'){
   const color=hex(value)
   if(!color)return t
   const preset=dyeHex.indexOf(color)
   if(preset>=2){t.dye=preset;t.color=null}
   else t.color=color
 }else if(slots.includes(key)){
   const i=index(key,value)
   if(i<0)return t
   if(key==='dye')t.color=null
   t[key]=i
 }
 return t
}
export function describe(input){
 const t=normalize(input)
 const result={}
 for(const key of [...required,...(t.outfit?['outfit']:[]),...(t.hat?['hat']:[])]){
   const [code,name]=parts[key][t[key]]
   result[key]={code,name}
 }
 if(t.color)result.dye={code:'DYE-09',name:'Custom',hex:t.color}
 else result.dye.hex=dyeHex[t.dye]
 return result
}
