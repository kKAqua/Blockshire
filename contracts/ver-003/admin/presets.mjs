import { allFields, flatten, specialRow, tagNames } from '../scripts/talents.mjs'
import { current, effects, kindNames, races, units, fixedWaterDays, cropCare, climates } from './model.mjs?v=v3rc3'

import { disposalFee } from '../scripts/economy-data.mjs?v=v3rc3'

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
  '基础遭遇率 20%，侦察时锁定，最高 100%。不改变物种权重。',
  '每 900 个游戏刻仅后 450 刻加速，跨昼夜分段结算。',
  '仅花卉标签，可叠加寒带等标签。',
  '减少水壶与水桶每次成功使用的损耗，保留小数。',
  '仅寒带标签，与农场气候无关。',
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
export function disposalFacts(breed) {
  return [
    ['死亡清理费', disposalFee(breed.cost) + ' SEED / 只 · 基础购价的 5% 向下取整，最低 2、最高 10 SEED'],
    ['释放槽位', '死亡动物会占用槽位。向 Wildlife 精确授权所需 SEED 后，单独确认清理。'],
  ]
}
export function careFacts(crop) {
  if (fixedWaterDays(crop))
    return [['旧版供水', '常速 ' + crop.waterDays * 24 + ' 小时后减产，' + crop.waterDays * 48 + ' 小时后枯死']]
  const facts = [['有效缺水时长', '从播种或最近一次补水起算。雨天和雷雨天持续自动浇水。首次减产后本茬无法恢复满产。']]
  for (const [i, region] of climates.entries()) {
    const care = cropCare(crop, region)
    if (!care) continue
    const parts = [['提醒', care.due], ['减产', care.damage], ['枯死', care.death]]
    facts.push([regions[i] + ' · 刻', parts.map(([key, n]) => key + ' ' + n.toLocaleString('en-US')).join(' · ')])
  }
  facts.push(['收获与清理', '每格消耗镰刀 1 点耐久。清理死亡作物没有产出。'])
  return facts
}
const tierNames = ['普通', '稀有', '史诗', '传说', '神话']
const petCrops = [0, 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14]
const craftInput = { 4000: [2, '饲料'], 4004: [1, '饲料'], 6000: [2, '肥料'], 6001: [1, '肥料'] }
export function provenance(data, s, r, live) {
  if (live) return '链上'
  if (r.g !== 1) return '自定义'
  if (r.c < 4) {
    const matches = (p) => {
      const id = Number(r.id)
      const t = r.c === 3 ? { growth: p.petGrowth[id - 1] } : [p.characters, p.houses, p.farms][r.c][id]
      return (
        !((r.c === 0 && p.races[id] !== r.variant) || (r.c === 2 && p.climates[id] !== r.climate)) &&
        allFields.every(
          (k) => Number(current(s, r)[k]) === Number(t[k] ?? flatten(p.special[specialRow(r.c, id)])[k] ?? 0),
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
  const original =
    r.c === 4 || r.c === 5
      ? same(p.crops[i], q.crops[i]) && p.cropTags[i] === q.cropTags[i]
      : r.c === 6 || r.c === 7
        ? same(p.breeds[i], q.breeds[i]) && p.thirst[i] === q.thirst[i]
        : r.c === 8
          ? p.fertilizerBps === q.fertilizerBps
          : r.c === 10
            ? p.feedBps === q.feedBps
            : r.c === 11
              ? same(p.can, q.can) && p.wateringBps === q.wateringBps
              : r.c !== 12 || same(p.bucket, q.bucket)
  return original ? '原定' : '已调整'
}

// Values come from the active plan and talent overlays. Fixed recipes mirror
// Workshop.recipe and Bestiary.recipe. SEED prices are not treated as bonuses.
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
      const extra = tier !== 4 ? '' : ' + ' + crop(id === 5 ? 14 : id === 10 ? 15 : 10) + ' × 10'
      facts.push(
        ['栖息地', regions[Math.floor((id - 1) / 5)] + ' · ' + tierNames[tier]],
        ['驯服材料', crop(petCrops[id - 1]) + ' × ' + [5, 10, 15, 30, 50][tier] + extra],
        ['基础驯服率', [80, 50, 30, 15, 5][tier] + '% · ' + [900, 600, 450, 300, 150][tier] + ' 个游戏刻内投喂'],
        ['生效方式', '持有即生效，跟随选择不影响加成'],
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
    if (b.encounter) facts.push(['遭遇概率', '20% → ' + boost(2000, b.encounter) + ' · 侦察时锁定'])
    if (b.wearReduction)
      facts.push(['单次损耗', (10000 - b.wearReduction) / 10000 + ' 点 · 水壶和水桶各有 100 点耐久'])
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
    if (r.c < 3) facts.push(['领取方式', '普通玩家每类一次，管理员可重复抽，均受创世余量限制'])
    return { value: active.join(' · ') || '无额外加成', facts }
  }
  if (r.c === 4) {
    const x = p.crops[i]
    return {
      value: '基础收获 ' + x.units + ' 份' + crop(i),
      facts: [
        ['购买', x.seedCost + ' SEED / 份'],
        ['作物标签', tagText(p.cropTags[i])],
        ['基础周期', x.baseBlocks.toLocaleString('en-US') + ' 个游戏刻'],
        ['地区周期 · 刻', durations(x, x.baseBlocks)],
        ...careFacts(x),
      ],
    }
  }
  if (r.c === 6) {
    const x = p.breeds[i]
    return {
      value: '产出' + name(id + 1000) + ' · 基础 1 份',
      facts: [
        ['购买', x.cost + ' SEED / 只'],
        ['基础投喂', crop(x.food) + ' × ' + x.amount],
        ['照料期限', '从入栏或上次投喂起，经过当地 2 个基础周期饥饿、3 个周期死亡。饲料加速不缩短照料期限。'],
        ['水槽耗水', '每只每刻 ' + p.thirst[i] + '，雨天和雷雨天持续自动补满'],
        ['地区周期 · 刻', durations(x, x.blocks)],
        ...disposalFacts(x),
      ],
    }
  }
  if (r.c === 5 || r.c === 7) {
    const craft = craftInput[id]
    const animals =
      r.c === 5 ? p.breeds.flatMap((b, j) => (b.food === i ? [name(5000 + j) + ' × ' + b.amount] : [])) : []
    const facts = [['来源', name(id - 1000) + (r.c === 5 ? ' · 采收' : ' · 收取畜产品')]]
    if (r.c === 5) facts.push(['作物标签', tagText(p.cropTags[i])])
    if (animals.length) facts.push(['基础投喂', animals.join('、') + '（每次用量）'])
    if (r.c === 5 && petCrops.includes(i)) facts.push(['额外用途', '宠物驯服材料'])
    facts.push(['官方回购价', price])
    return {
      value: craft
        ? craft[0] + ' 份可合成 1 份' + craft[1]
        : animals.length
          ? '牧场基础食物'
          : r.c === 5 && petCrops.includes(i)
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
        ['合成配方', fert ? '鸡蛋 × 2 或牛奶 × 1' : '小麦 × 2 或玉米 × 1'],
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
        (can ? ' · 可浇 ' + x.uses + ' 格土地' : ' · 可补满 ' + x.uses + ' 个水槽'),
      facts: [
        [
          can ? '首次浇水' : '蓄水方式',
          can ? '增加 ' + pct(p.wateringBps) + ' 作物进度' : '每栏共用 1 槽，共 3 槽',
        ],
        ['使用限制', '本次水量用完仍有耐久时可再次取水'],
        ['工具耐久', '100 点，通常可用 100 次，减损天赋可延长寿命。耐久耗尽即销毁，不可维修'],
        ['获取方式', '激活后每种可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  if (r.c === 13 || r.c === 14) {
    const hoe = r.c === 13
    return {
      value: hoe ? '开拓农田 · 100 点耐久' : '解锁牧栏 · 一次性',
      facts: [
        ['拓展范围', hoe ? '默认 1 格，按顺序开拓至 9 格' : '默认 0 栏，最多 3 栏，每栏 3 个槽位'],
        ['逐级费用 · SEED', hoe ? '550 / 900 / 1400 / 2100 / 3000 / 4200 / 5600 / 7500' : '350 / 1200 / 3200'],
        ['每级消耗', hoe ? '5 / 10 / 15 / 20 / 25 / 30 / 40 / 55 点耐久，可跨把扣减' : '1 把锤子'],
        ['工具耐久', '开拓不受减损天赋影响，耐久耗尽即销毁'],
        ['获取方式', '激活后每种可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  if (r.c === 15) {
    return {
      value: '收获与清理 · 100 点耐久',
      facts: [
        ['收获消耗', '每收获一格扣 1 点耐久，与收获数量无关。耐久耗尽即销毁'],
        ['死亡作物', '每清理一格死亡作物消耗镰刀 1 点耐久，没有产出'],
        ['获取方式', '激活后可免费领取 1 次。加工铺新购按官方售价 ' + units(r.price.sale) + ' SEED / 件'],
      ],
    }
  }
  return { value: '自定义道具', facts: [] }
}
