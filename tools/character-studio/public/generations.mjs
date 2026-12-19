// One registry for the Studio, saved records and future editions.
// IDs are scoped to this generation. Each edition can supply its own token list.
export const generations=[{id:1,label:'Genesis',tokens:[
  {"id":0,"name":"Aqua","race":"Human","code":"RACE-01","variant":0,"background":"#3c5776"},
  {"id":1,"name":"Elowen","race":"Elf","code":"RACE-02","variant":1,"background":"#8ba589"},
  {"id":2,"name":"Kael","race":"Drakari","code":"RACE-03","variant":2,"background":"#cd7774"},
  {"id":3,"name":"Luna","race":"Lunari","code":"RACE-04","variant":3,"background":"#a88aba"},
  {"id":4,"name":"Orion","race":"Flugel","code":"RACE-05","variant":4,"background":"#f4b8b8"},
  {"id":5,"name":"Nyx","race":"Vampire","code":"RACE-06","variant":5,"background":"#352d4d"},
  {"id":6,"name":"Flint","race":"Dwarf","code":"RACE-07","variant":6,"background":"#233d4a"},
  {"id":7,"name":"Marina","race":"Maridian","code":"RACE-08","variant":7,"background":"#8ac1ce"},
  {"id":8,"name":"Fenrir","race":"Wildkin","code":"RACE-09","variant":8,"background":"#e4e8da"},
  {"id":9,"name":"Flora","race":"Floralis","code":"RACE-10","variant":9,"background":"#244639"},
  {"id":10,"name":"Zero","race":"Automata","code":"RACE-11","fixed":true,"variant":10,"background":"#212641"},
  {"id":11,"name":"Yuki","race":"Nivara","code":"RACE-12","variant":11,"background":"#a6e3e1"},
  {"id":12,"name":"Void","race":"Aetherborn","code":"RACE-13","variant":12,"background":"#332e4b"}
]}]
export const editionFor=id=>generations.find(g=>g.id===id)
export const tokenFor=(generation,id)=>editionFor(generation)?.tokens.find(t=>t.id===id)
export const draftKey=(generation,id)=>'blockshire:studio:draft:'+generation+':'+id
export function cleanName(value){
 if(typeof value!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return ''
 const name=value.normalize('NFC').trim()
 return name.length<=48&&/[^\s\p{Cf}]/u.test(name)?name:''
}

// A background belongs to a token revision, independently of its wearable parts.
export const normalizeBackground=value=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value.toLowerCase():null
export function backgroundOf(token,look){
 return normalizeBackground(look?.backgroundColor)
   ??normalizeBackground(look?.traits?.find?.(x=>x?.trait_type==='Background Color')?.value)
   ??token.background
}
