// Residents, their portraits and the anchor for each sprite.
// Positions are in the unscaled plaza image, measured at the feet.
export const npc = {
  inn: {
    name: 'Marina', actor: 7, x: 344, y: 395, size: 63,
    en: 'I post three requests each morning and trade in ranch produce.',
    zh: '每天清晨我都会贴出三张委托，畜产品也可以在这儿买卖。'
  },
  seeds: {
    name: 'Fenrir', actor: 8, x: 435, y: 700, size: 68,
    en: 'Bring in your harvest or pick up crops for the kitchen.',
    zh: '刚收的庄稼可以卖给我，厨房缺的作物也能在这儿买到。'
  },
  trade: {
    name: 'Void', actor: 12, x: 1074, y: 556, size: 67,
    en: 'List your goods or browse what other players are selling.',
    zh: '想卖什么，来我这儿挂个单，也可以看看其他玩家的货。'
  },
  forge: {
    name: 'Flint', actor: 6, x: 1062, y: 366, size: 66,
    en: 'With the right ingredients I can make feed or fertilizer.',
    zh: '带齐材料，我就能帮你做饲料或肥料。'
  },
  camp: {
    name: 'Aqua', actor: 0, x: 1125, y: 885, size: 66,
    en: 'You can change your companion here. Who will walk with you today?',
    zh: '在这儿可以更换随行宠物。今天想让谁陪你？'
  },
  home: {
    name: 'Elowen', actor: 1, x: 791, y: 331, size: 64,
    en: 'Heading home? I can show you the way to your farm or ranch.',
    zh: '要回家吗？去农场或牧场的路，我都熟。'
  },
  guest: {name:'Yuki', actor:11, x:579, y:426, size:60, ambient:true},
  passer: {name:'Luna', actor:3, x:542, y:595, size:64, ambient:true}
}

if(globalThis.BS?.studio)for(const resident of Object.values(npc)){
  resident.name=globalThis.BS.cast?.[resident.actor]?.name??resident.name
}

export function residentVisible(id,studio){
  const key='npc-'+id,edit=studio?.settings?.props?.[key]
  return edit?.deleted!==true&&!edit?.hidden&&studio?.visible?.(key)!==false
}
