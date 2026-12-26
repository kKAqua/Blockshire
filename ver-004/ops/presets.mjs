import {poolPrices} from './fiscal.mjs?v=bb31ec4f7f16'
import { petBase, allFields, flatten, specialRow, tagNames } from './talents.mjs?v=bb31ec4f7f16'
import { current, effects, kindNames, races, units, fixedWaterDays, cropCare, climates, initialPetRule, recipesFor, initialDurability, initialMaterial } from './model.mjs?v=bb31ec4f7f16'

import { cleanupFee, tiers, worldDefaults, elapsedText } from './world.mjs?v=bb31ec4f7f16'
import { cropWater } from './economy-data.mjs?v=bb31ec4f7f16'

export const labels = ['热带', '花卉', '寒带']
export const tagText = (mask) => tagNames(mask, labels) || '无标签'
export const describe = (k, n) =>
  k === 'wearReduction'
    ? '工具损耗 −' + pct(n)
    : effects[allFields.indexOf(k)] + (k === 'luckyHarvest' ? ' ' : ' +') + pct(n)
export const hints = [
  '所有作物',
  '首次浇水的相对加成',
  '施肥进度的相对加成',
  '仅海岸农场',
  '投喂时按基础驯服率计算',
  '仅增幅宠物的基础生长效果',
  '仅热带标签，与农场气候无关',
  '播种时锁定概率。存活且有产量才额外收获 1 份。',
  '基础遭遇率由全局参数控制，侦察时锁定，最高 100%。不改变物种权重。',
  '每 900 个游戏刻仅后 450 刻加速，跨昼夜分段结算。',
  '仅花卉标签，可叠加寒带等标签。',
  '减少水壶与水桶每次成功使用的损耗，保留小数。',
  '仅寒带标签，与农场气候无关。','仅平原农场。','仅高地农场。',
]
export const sections = [
  ['道具', [8, 10, 11, 12, 13, 14, 15]],
  ['角色', [0]],
  ['房屋', [1]],
  ['农场', [2]],
  ['宠物', [3]],
  ['种子与作物', [4, 5]],
  ['动物与畜产品', [6, 7]],
  ['建议值', []],
]
export const isSuggested = (r) => r.g === 1 && (r.c === 1 || r.c === 2)
export function presetRows(s, i) {
  const types = sections[i][1]
  return s.rows.filter((r) => r.g === 1 && (types.length ? types.includes(r.c) : isSuggested(r)))
}
const pct = (n) => Number(n) / 100 + '%'
const boost = (base, relative) =>
  pct(Math.min(10000, Math.floor((base * (10000 + Number(relative))) / 10000)))
const grow = (blocks, rate) => (rate ? Math.ceil((blocks * rate) / 10).toLocaleString('en-US') : '不适用')
const regions = ['平原', '海岸', '高地']
const durations = (x, t) =>
  regions.map((n, i) => n + ' ' + grow(t, [x.plains, x.coast, x.highlands][i])).join(' · ')
export function disposalFacts(breed, rule=[500,2,10]) {
  return [
    ['死亡清理费', cleanupFee(breed.cost,rule) + ' SEED / 只 · 基础购价的 '+pct(rule[0])+' 向下取整，最低 '+rule[1]+'、最高 '+rule[2]+' SEED'],
    ['释放槽位', '死亡动物停止生产，可免费出栏并保留或转让 NFT。付费清理会销毁个体，须向 RoundPolicy 精确授权。'],
  ]
}
export function careFacts(crop, ratios, cost=1) {
  if (fixedWaterDays(crop))
    return [['旧版供水', '常速 ' + crop.waterDays * 24 + ' 小时后减产，' + crop.waterDays * 48 + ' 小时后枯死']]
  const facts = [['有效缺水时长', '从播种或最近一次补水起算。雨天和雷雨天持续自动浇水。首次减产后本茬无法恢复满产。']]
  for (const [i, region] of climates.entries()) {
    const care = cropCare(crop, region, ratios)
    if (!care) continue
    const parts = [['提醒', care.due], ['减产', care.damage], ['枯死', care.death]]
    facts.push([regions[i] + ' · 刻', parts.map(([key, n]) => key + ' ' + n.toLocaleString('en-US')).join(' · ')])
  }
  facts.push(['收获与清理', '每格消耗镰刀 '+cost+' 点耐久。清理死亡作物没有产出。'])
  return facts
}
import { initialSpawnRule, spawnFacts } from './spawn.mjs?v=bb31ec4f7f16'
const tierNames = ['普通', '稀有', '史诗', '传说', '神话']
export function provenance(data, s, r, live) {
  if (live) return '链上'
  if (r.g !== 1) return '自定义'
  if (r.c < 4) {
    if (r.c === 3 && (Object.entries(initialPetRule(Number(r.id))).some(([k,v])=>s.petRules[r.id][k] !== v) ||
        Object.entries(initialSpawnRule(Number(r.id))).some(([k,v])=>s.spawnRules[r.id][k] !== v)))
      return '已调整'
    const matches = (p) => {
      const id = Number(r.id)
      const t = r.c === 3 ? {...petBase(p,id),...flatten(p.special[specialRow(3,id)])} : [p.characters, p.houses, p.farms][r.c][id]
      return (
        !((r.c === 0 && p.races[id] !== r.variant) || (r.c === 2 && p.climates[id] !== r.climate)) &&
        allFields.every(
          (k) => Number(current(s, r)[k]??0) === Number(t[k] ?? flatten(p.special[specialRow(r.c, id)])[k] ?? 0),
        )
      )
    }
    if (matches(data.original)) return '原定'
    if (matches(data.plan) && isSuggested(r)) return '建议'
    return '已调整'
  }
  const p = s.plan,
    q = data.original,
    i = Number(r.id) % 1000
  const same = (x, y) => Object.keys(y).every((k) => x[k] === y[k])
  if (r.c >= 11 && r.c <= 15 && s.durability[r.id] !== initialDurability[r.id]) return '已调整'
  if ((r.c === 5 || r.c === 7) && s.materialCost[r.id] !== (initialMaterial[r.id] || 0)) return '已调整'
  if ((r.c === 8 || r.c === 10) && Object.keys(s.materialCost).some(n =>
    (Number(n) < 6000 ? 7001 : 7000) === Number(r.id) && s.materialCost[n] !== (initialMaterial[n] || 0))) return '已调整'
  const {world}=worldDefaults(q)
  const changed=key=>!same(s.world[key],world[key])
  if ([4,6].includes(r.c)&&s.world['maxLifespan-'+r.id]&&changed('maxLifespan-'+r.id)) return '已调整'
  if ([4,5].includes(r.c)&&changed('cropCare-'+i)) return '已调整'
  if ([6,7].includes(r.c)&&(changed('animalCare-'+i)||changed('feederPrice'))) return '已调整'
  if ([11,12,15].includes(r.c)&&changed('actionWear-'+r.id)) return '已调整'
  if ([13,14].includes(r.c)&&Object.keys(world).some(k=>k.startsWith('expansion-'+(r.c===14)+'-')&&changed(k))) return '已调整'
  const original =
    r.c === 4 || r.c === 5
      ? same(p.crops[i], q.crops[i]) && p.cropTags[i] === q.cropTags[i] && s.cropWater[i] === cropWater[i]
      : r.c === 6 || r.c === 7
        ? same(p.breeds[i], q.breeds[i]) && p.thirst[i] === q.thirst[i] && s.breedUnits[i] === 1
        : r.c === 8
          ? p.fertilizerBps === q.fertilizerBps
          : r.c === 10
            ? p.feedBps === q.feedBps
            : r.c === 11
              ? same(p.can, q.can) && p.wateringBps === q.wateringBps
              : r.c !== 12 || same(p.bucket, q.bucket)
  return original ? '原定' : '已调整'
}

// Values come from the active plan and talent overlays. Crafting recipes come from the selected snapshot.
// Pet materials mirror Bestiary.recipe. SEED prices are not treated as bonuses.
export function mechanics(s, r) {
  const p = s.plan,
    id = Number(r.id),
    i = id % 1000
  const name = (n) => s.rows.find((x) => x.collection === 'Farm' && x.id === String(n))?.zh ?? '#' + n
  const crop = (k) => name(4000 + k)
  const price = units(r.price.buyback) + ' SEED' + (r.price.enabled ? ' · 受日预算限制' : ' · 回购关闭')
  if (r.c < 4) {
    const b = current(s, r)
    const active = allFields.flatMap((k) => (Number(b[k]) ? [describe(k, b[k])] : []))
    const facts = []
    if (r.c === 0) facts.push(['种族', races[r.variant]])
    if (r.c === 1) facts.push(['房型', [1, 3, 5][id] + ' 个室内场景'])
    if (r.c === 2) facts.push(['气候', regions[r.climate - 1] + ' · 农田 1 → 9 格 · 牧场 0 → 3 栏，每栏 3 位'])
    if (r.c === 3) {
      const tier = (id - 1) % 5
      const rule = s.petRules[id]
      const extra = rule.extraUnits ? ' + ' + crop(rule.extra) + ' × ' + rule.extraUnits : ''
      facts.push(
        ['栖息地', regions[Math.floor((id - 1) / 5)] + ' · ' + tierNames[tier]],
        ...spawnFacts(s.spawnRules[id],crop),
        ['驯服材料', crop(rule.crop) + ' × ' + rule.units + extra],
        ['基础驯服率', pct(rule.chance) + ' · ' + rule.window + ' 个游戏刻内投喂'],
        ['生效方式', '仅装配生效，最多 '+s.world.equipLimit[0]+' 只。跟随选择不影响加成'],
        ['官方回购价', price],
      )
    }
    for (const [k, mask] of [
      ['tropicalGrowth', 1],
      ['flowerGrowth', 2],
      ['coldGrowth', 4],
    ])
      if (b[k])
        facts.push([
          effects[allFields.indexOf(k)],
          p.cropTags.flatMap((v, i) => (v & mask ? [crop(i)] : [])).join('、') || '暂无对应作物',
        ])
    if (b.nightGrowth) facts.push(['生效区间', '每个游戏日第 450–899 刻，跨日按实际夜间刻数累计'])
    if (b.luckyHarvest)
      facts.push(['幸运收获', '播种锁定，存活且有产量时有 ' + pct(b.luckyHarvest) + ' 概率多收 1 份'])
    if (b.encounter) facts.push(['遭遇概率', pct(s.world.encounterRate[0])+' → ' + boost(s.world.encounterRate[0], b.encounter) + ' · 侦察时锁定'])
    if (b.wearReduction)
      facts.push(['单次损耗', [7002,7003].map((id,i)=>['水壶','水桶'][i]+' '+(10000-b.wearReduction)*s.world['actionWear-'+id][0]/10000+' 点').join(' · ')])
    if (b.firstWater)
      facts.push(['首次浇水', pct(p.wateringBps) + ' → ' + boost(p.wateringBps, b.firstWater) + ' 进度'])
    if (b.fertilize)
      facts.push(['施肥进度', pct(p.fertilizerBps) + ' → ' + boost(p.fertilizerBps, b.fertilize)])
    if (b.taming) facts.push(['驯服示例', '基础 5% → ' + boost(500, b.taming)])
    if (b.petAmplifier)
      facts.push([
        '宠物示例',
        '合计 +20% → +' + pct(Math.floor((2000 * (10000 + Number(b.petAmplifier))) / 10000)),
      ])
    if (b.coastGrowth) facts.push(['海岸生长', '在海岸共 +' + pct(Number(b.growth) + Number(b.coastGrowth))])
    if (r.c < 3) facts.push(['领取方式', '首轮最多 13 套。房屋和农场的剩余供应可分批开放，玩家从许愿池抽取。'])
    return { value: active.join(' · ') || '无额外加成', facts }
  }
  const lifespan=s.world['maxLifespan-'+r.id]?.[0]
  if (r.c === 4) {
    const x = p.crops[i]
    return {
      value: '基础收获 ' + x.units + ' 份' + crop(i),
      facts: [
        ['购买', x.seedCost + ' SEED / 份'],
        ...(s.regrowth?[['单次播种',s.regrowth[i][0]===1?'采收一次后清空地块':'最多采收 '+s.regrowth[i][0]+' 次，再生用时为首茬的 '+pct(s.regrowth[i][1])]]:[]),
        ...(lifespan==null?[]:[['极限寿命',lifespan.toLocaleString('en-US')+' 刻 · 播种时锁定，背包中的种子不计时。浇水不会重置寿命，收获物不会枯萎。']]),
        ['作物标签', tagText(p.cropTags[i])],
        ['基础周期', x.baseBlocks.toLocaleString('en-US') + ' 个游戏刻'],
        ['地区周期 · 刻', durations(x, x.baseBlocks)],
        ...(fixedWaterDays(x) ? [] : [['手浇用水', '每格 ' + s.cropWater[i] + ' 份 · 每壶容量 ' + p.can.uses + ' 份']]),
        ...careFacts(x,s.world['cropCare-'+i],s.world['actionWear-7006'][0]),
      ],
    }
  }
  if (r.c === 6) {
    const x = p.breeds[i]
    const [hunger,stop,critical,death,capacity] = s.world['animalCare-'+i]
    const when = ticks => elapsedText(ticks,s.speed)
    return {
      value: '产出' + name(id + 1000) + ' · 基础 ' + s.breedUnits[i] + ' 份',
      facts: [
        [lifespan==null?'购买':'领养券', x.cost + (lifespan==null?' SEED / 只':' SEED / 张')],
        ...(lifespan==null?[]:[['极限寿命',lifespan.toLocaleString('en-US')+' 刻 · 兑换领养券铸造 NFT 时锁定，出栏仍计时。未兑换的券不计时，喂食和转让不会重置寿命。']]),
        ['基础投喂', crop(x.food) + ' × ' + x.amount],
        ['照料期限 · '+(s.speed??1)+'×', '从领养或上次进食起约 '+when(hunger)+' 饥饿减产、'+when(stop)+' 停产、'+when(critical)+' 濒死、'+when(death)+' 饿死。'],
        ['自动喂食槽', '每栏一次性支付 '+s.world.feederPrice[0]+' SEED，手动喂食不收 SEED。每栏最多存 '+capacity+' 餐，供 3 只共用，合计 '+x.amount*capacity+' 份'+crop(x.food)+'。'],
        ['自动进食', '从启动生产到收取产物，每到饥饿门槛（约 '+when(hunger)+'）吃一餐。空闲时到濒死门槛（约 '+when(critical)+'）才吃一餐。每只单独计时，先到进食时间的先吃。'],
        ['共享储粮', '同一刻余粮不足时轮流优先，补粮不追补漏餐。单只离栏时余粮留在栏内，整栏清空时自动退还。'],
        ['手动操作', '玩家仍需启动生产、收取产物和补水。收取不会重置进食时间。天气仍会影响动物。'],
        ['水槽耗水', '每只每刻 ' + p.thirst[i] + '，雨天和雷雨天持续自动补满'],
        ['地区周期 · 刻', durations(x, x.blocks)],
        ...disposalFacts(x,s.world.disposalRule),
      ],
    }
  }
  if (r.c === 5 || r.c === 7) {
    const craft = s.materialCost[id] && [s.materialCost[id], id < 6000 ? '饲料' : '肥料']
    const animals =
      r.c === 5 ? p.breeds.flatMap((b, j) => (b.food === i ? [name(5000 + j) + ' × ' + b.amount] : [])) : []
    const facts = [['来源', name(id - 1000) + (r.c === 5 ? ' · 采收' : ' · 收取畜产品')]]
    if (r.c === 5) facts.push(['作物标签', tagText(p.cropTags[i])])
    if (animals.length) facts.push(['基础投喂', animals.join('、') + '（每次用量）'])
    const petFood = r.c === 5 && Object.values(s.petRules).some(x=>x.crop===i || (x.extraUnits && x.extra===i))
    if (petFood) facts.push(['额外用途', '宠物驯服材料'])
    const pool=poolPrices(s,r)
    if(pool)facts.push(['卖一份 · 税后',pool.sell+' SEED'],['买一份 · 含税',pool.buy+' SEED'],['结算','按商品池实际余额计算，数量变化会改变成交价。'])
    else facts.push(['官方回购价', price], ['回购去向', '自动入库并按官方售价上架。管理员可下架或永久销毁官方库存。'])
    return {
      value: craft
        ? craft[0] + ' 份可合成 1 份' + craft[1]
        : animals.length
          ? '牧场基础食物'
          : petFood
            ? '宠物驯服材料'
            : '可交易的' + kindNames[r.c],
      facts,
    }
  }
  if (r.c === 8 || r.c === 10) {
    const fert = r.c === 8
    return {
      value: fert ? '增加 ' + pct(p.fertilizerBps) + ' 作物进度' : '缩短 ' + pct(p.feedBps) + ' 生产周期',
      facts: [
        ['合成配方', recipesFor(s,id).map(n => name(n) + ' × ' + s.materialCost[n]).join(' 或 ') || '暂无开放配方'],
        ['使用限制', fert ? '每次种植限用 1 份' : '每轮限用 1 份，仍需基础投喂'],
        ['获取方式', '在支持合成的 NPC 处每次合成 1 份，或购买官方在售库存'],
      ],
    }
  }
  if (r.c === 11 || r.c === 12) {
    const can = r.c === 11,
      x = can ? p.can : p.bucket
    return {
      value:
        '取水 ' +
        pct(x.costBps) +
        (can ? ' · 可装 ' + x.uses + ' 份水' : ' · 可补满 ' + x.uses + ' 个水槽'),
      facts: [
        [
          can ? '首次浇水' : '蓄水方式',
          can ? '增加 ' + pct(p.wateringBps) + ' 作物进度' : '每栏共用 1 槽，共 3 槽',
        ],
        ['使用限制', can ? '每格浇水消耗 1 至 3 份。可补足余量，水井消耗按补充份数向上取整。' : '余量未满时可补水。每次使用补满一栏。'],
        ['工具耐久', s.durability[id] + ' 点，减损天赋可延长寿命。耐久耗尽即销毁，不可维修'],
        ['获取方式', '激活后每种可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  if (r.c === 13 || r.c === 14) {
    const hoe = r.c === 13
    return {
      value: (hoe ? '开拓农田' : '解锁牧栏') + ' · ' + s.durability[id] + ' 点耐久',
      facts: [
        ['拓展范围', hoe ? '默认 1 格，按顺序开拓至 9 格' : '默认 0 栏，最多 3 栏，每栏 3 个槽位'],
        ['逐级费用 · SEED', tiers(s,!hoe).map(row=>row[0]).join(' / ')],
        ['每级消耗', tiers(s,!hoe).map(row=>row[1]).join(' / ')+' 点耐久'],
        ['工具耐久', '开拓不受减损天赋影响，耐久耗尽即销毁'],
        ['获取方式', '激活后每种可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  if (r.c === 15) {
    return {
      value: '收获与清理 · ' + s.durability[id] + ' 点耐久',
      facts: [
        ['收获消耗', '每收获一格扣 '+s.world['actionWear-7006'][0]+' 点耐久，与收获数量无关。耐久耗尽即销毁'],
        ['死亡作物', '每清理一格死亡作物消耗镰刀 '+s.world['actionWear-7006'][0]+' 点耐久，没有产出'],
        ['获取方式', '激活后可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  return { value: '自定义道具', facts: [] }
}
